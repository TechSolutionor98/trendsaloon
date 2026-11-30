import express from "express"
import Stripe from "stripe"
import Order from "../models/orderModel.js"
import { protect, optionalProtect } from "../middleware/authMiddleware.js"
import config from "../config/config.js"

const router = express.Router()

// Lazy helper to get Stripe client instance with configured secret key
export const getStripeClient = () => {
  const secretKey = (process.env.STRIPE_SECRET_KEY || config.STRIPE_SECRET_KEY || "").trim()
  if (!secretKey) {
    return null
  }
  return new Stripe(secretKey)
}

/**
 * @desc    Get Stripe public configuration (publishable key & default currency)
 * @route   GET /api/payment/stripe/config
 * @access  Public
 */
router.get("/config", (req, res) => {
  const publishableKey = (process.env.STRIPE_PUBLISHABLE_KEY || config.STRIPE_PUBLISHABLE_KEY || "").trim()
  const currency = (process.env.STRIPE_CURRENCY || config.STRIPE_CURRENCY || "AED").toUpperCase()
  res.json({
    success: true,
    enabled: Boolean(process.env.STRIPE_SECRET_KEY || config.STRIPE_SECRET_KEY),
    publishableKey,
    currency,
  })
})

/**
 * @desc    Create Stripe Checkout Session for an order
 * @route   POST /api/payment/stripe/create-checkout-session
 * @access  Public / OptionalProtect (supports guest and logged-in users)
 */
router.post("/create-checkout-session", optionalProtect, async (req, res) => {
  try {
    const stripe = getStripeClient()
    if (!stripe) {
      console.error("❌ Stripe error: STRIPE_SECRET_KEY is not configured")
      return res.status(500).json({
        success: false,
        message: "Stripe payment gateway is not configured. Please set STRIPE_SECRET_KEY in server environment.",
      })
    }

    const { orderId, amount, currency: reqCurrency, successUrl, cancelUrl, customerEmail } = req.body

    if (!orderId && !amount) {
      return res.status(400).json({
        success: false,
        message: "Order ID or amount is required to create a Stripe checkout session",
      })
    }

    let order = null
    if (orderId) {
      order = await Order.findById(orderId)
      if (!order) {
        return res.status(404).json({
          success: false,
          message: `Order not found with ID: ${orderId}`,
        })
      }
    }

    // Determine final amount in standard currency units (e.g. 150.00 AED)
    const finalAmount = Number(order?.totalPrice || amount || 0)
    if (finalAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment amount. Amount must be greater than 0.",
      })
    }

    const rawCurrency = String(order?.currency || reqCurrency || config.STRIPE_CURRENCY || "AED").toLowerCase()
    // Stripe expects lowercase ISO currency code, e.g. "aed", "usd", "eur"
    const currency = rawCurrency === "dh" || rawCurrency === "dhs" ? "aed" : rawCurrency

    // Determine base client URL for success/cancel redirects
    const clientUrl =
      req.headers.origin ||
      process.env.CLIENT_URL ||
      config.FRONTEND_URL ||
      "https://trendcosmetica.com"

    const resolvedSuccessUrl =
      successUrl ||
      `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}&orderId=${order?._id || orderId || ""}&payment_method=stripe`
    const resolvedCancelUrl =
      cancelUrl ||
      `${clientUrl}/payment/cancel?orderId=${order?._id || orderId || ""}&payment_method=stripe`

    // Build consolidated line item matching exact order total (prevents any coupon / VAT rounding discrepancies)
    const orderNumberStr = order?._id ? String(order._id).slice(-8).toUpperCase() : "CART"
    const lineItems = [
      {
        price_data: {
          currency,
          product_data: {
            name: `Order #${orderNumberStr}`,
            description:
              order?.orderItems?.length > 0
                ? order.orderItems
                    .map((item) => `${item.name} (x${item.quantity})`)
                    .join(", ")
                    .slice(0, 500)
                : "Trend Saloon Online Order",
          },
          // Stripe requires smallest currency unit (cents / fils, multiplied by 100)
          unit_amount: Math.round(finalAmount * 100),
        },
        quantity: 1,
      },
    ]

    const resolvedEmail =
      customerEmail ||
      order?.shippingAddress?.email ||
      order?.billingAddress?.email ||
      req.user?.email ||
      undefined

    // Create Stripe Checkout Session (without deprecated payment_method_types)
    const sessionParams = {
      line_items: lineItems,
      mode: "payment",
      client_reference_id: order?._id ? String(order._id) : String(orderId || ""),
      metadata: {
        orderId: order?._id ? String(order._id) : String(orderId || ""),
        userId: req.user?._id ? String(req.user._id) : String(order?.user || ""),
        amount: String(finalAmount),
        currency: currency.toUpperCase(),
      },
      success_url: resolvedSuccessUrl,
      cancel_url: resolvedCancelUrl,
    }

    if (resolvedEmail && typeof resolvedEmail === "string" && resolvedEmail.includes("@")) {
      sessionParams.customer_email = resolvedEmail.trim()
    }

    const session = await stripe.checkout.sessions.create(sessionParams)

    // Update order with pending Stripe session details if order exists
    if (order) {
      order.paymentMethod = "stripe"
      order.actualPaymentMethod = "stripe"
      order.paymentResult = {
        ...(order.paymentResult || {}),
        stripe_session_id: session.id,
        status: "PENDING",
        update_time: new Date().toISOString(),
      }
      await order.save()
    }

    console.log(`✅ Stripe Checkout Session created successfully for Order #${order?._id || orderId}: ${session.id}`)

    return res.status(200).json({
      success: true,
      url: session.url,
      sessionId: session.id,
      orderId: order?._id || orderId,
    })
  } catch (error) {
    console.error("❌ Stripe create-checkout-session error:", error)
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create Stripe checkout session",
      error: error.message,
    })
  }
})

/**
 * @desc    Verify Stripe payment status after customer returns to success page
 * @route   POST /api/payment/stripe/verify/:orderId
 * @access  Public / OptionalProtect
 */
router.post("/verify/:orderId", optionalProtect, async (req, res) => {
  try {
    const { orderId } = req.params
    const sessionId = req.query.session_id || req.body.session_id || req.query.sessionId || req.body.sessionId

    const order = await Order.findById(orderId)
    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Order not found with ID: ${orderId}`,
      })
    }

    // If order is already paid, return success immediately
    if (order.isPaid) {
      return res.json({
        success: true,
        isPaid: true,
        order,
      })
    }

    const stripe = getStripeClient()
    if (!stripe) {
      return res.status(500).json({
        success: false,
        message: "Stripe is not configured",
      })
    }

    // Resolve Stripe session id from request or order
    const resolvedSessionId = sessionId || order.paymentResult?.stripe_session_id
    if (!resolvedSessionId) {
      return res.status(400).json({
        success: false,
        message: "No Stripe session ID available to verify payment",
      })
    }

    const session = await stripe.checkout.sessions.retrieve(resolvedSessionId, {
      expand: ["payment_intent"],
    })

    console.log(`[Stripe Verify] Order #${orderId} session status:`, session.payment_status)

    if (session.payment_status === "paid") {
      const paymentIntentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id || session.id

      order.isPaid = true
      order.paidAt = new Date()
      order.paymentMethod = "stripe"
      order.actualPaymentMethod = "stripe"
      order.paymentResult = {
        ...(order.paymentResult || {}),
        id: paymentIntentId,
        status: "PAID",
        stripe_session_id: session.id,
        stripe_payment_intent: paymentIntentId,
        email_address: session.customer_details?.email || order.paymentResult?.email_address,
        update_time: new Date().toISOString(),
      }

      await order.save()
      console.log(`🎉 Order #${orderId} successfully verified and marked as PAID via Stripe!`)

      return res.json({
        success: true,
        isPaid: true,
        order,
      })
    } else {
      return res.json({
        success: false,
        isPaid: false,
        status: session.payment_status,
        order,
      })
    }
  } catch (error) {
    console.error("❌ Stripe verify error:", error)
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to verify Stripe payment",
      error: error.message,
    })
  }
})

/**
 * @desc    Handle Stripe Webhook events (checkout.session.completed, payment_intent.succeeded)
 * @route   POST /api/payment/stripe/webhook
 * @access  Public (Signature verified)
 */
router.post("/webhook", async (req, res) => {
  const stripe = getStripeClient()
  if (!stripe) {
    return res.status(500).send("Stripe not configured")
  }

  const sig = req.headers["stripe-signature"]
  const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || config.STRIPE_WEBHOOK_SECRET || "").trim()

  let event = null

  if (webhookSecret && sig) {
    try {
      // req.rawBody is captured by captureRawBody middleware; fallback to req.body buffer or string
      const payload = req.rawBody || req.body
      event = stripe.webhooks.constructEvent(payload, sig, webhookSecret)
    } catch (err) {
      console.error("⚠️ Stripe webhook signature verification failed:", err.message)
      return res.status(400).send(`Webhook Error: ${err.message}`)
    }
  } else {
    // If webhook secret is not set, parse payload directly (useful for local development/testing)
    event = typeof req.body === "string" ? JSON.parse(req.body) : req.body
  }

  console.log(`🔔 Stripe Webhook received event: ${event?.type}`)

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object
        const orderId = session.client_reference_id || session.metadata?.orderId

        if (orderId && session.payment_status === "paid") {
          const order = await Order.findById(orderId)
          if (order && !order.isPaid) {
            const paymentIntentId =
              typeof session.payment_intent === "string"
                ? session.payment_intent
                : session.payment_intent?.id || session.id

            order.isPaid = true
            order.paidAt = new Date()
            order.paymentMethod = "stripe"
            order.actualPaymentMethod = "stripe"
            order.paymentResult = {
              ...(order.paymentResult || {}),
              id: paymentIntentId,
              status: "PAID",
              stripe_session_id: session.id,
              stripe_payment_intent: paymentIntentId,
              email_address: session.customer_details?.email || order.paymentResult?.email_address,
              update_time: new Date().toISOString(),
            }
            await order.save()
            console.log(`✅ Order #${orderId} marked as PAID via Stripe webhook (${event.type})`)
          }
        }
        break
      }

      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object
        const orderId = paymentIntent.metadata?.orderId

        if (orderId) {
          const order = await Order.findById(orderId)
          if (order && !order.isPaid) {
            order.isPaid = true
            order.paidAt = new Date()
            order.paymentMethod = "stripe"
            order.actualPaymentMethod = "stripe"
            order.paymentResult = {
              ...(order.paymentResult || {}),
              id: paymentIntent.id,
              status: "PAID",
              stripe_payment_intent: paymentIntent.id,
              update_time: new Date().toISOString(),
            }
            await order.save()
            console.log(`✅ Order #${orderId} marked as PAID via payment_intent.succeeded webhook`)
          }
        }
        break
      }

      default:
        // Ignore unhandled event types cleanly
        break
    }

    res.json({ received: true })
  } catch (error) {
    console.error("❌ Stripe webhook handling error:", error)
    res.status(500).json({ error: "Webhook handler failed" })
  }
})

export default router
