import express from "express"
import axios from "axios"
import crypto from "crypto"
import Order from "../models/orderModel.js"
import { optionalProtect } from "../middleware/authMiddleware.js"
import config from "../config/config.js"

const router = express.Router()

// Helper to get MyFatoorah API configuration
const getMyFatoorahConfig = () => {
  const apiKey = (process.env.MYFATOORAH_API_KEY || config.MYFATOORAH_API_KEY || "").trim()
  let baseUrl = (process.env.MYFATOORAH_BASE_URL || config.MYFATOORAH_BASE_URL || "https://api.myfatoorah.com").trim()
  baseUrl = baseUrl.replace(/\/+$/, "")

  // Auto-resolve regional live endpoint from key prefix when using generic default URL
  if (baseUrl === "https://api.myfatoorah.com") {
    if (apiKey.startsWith("SK_ARE_")) baseUrl = "https://api-ae.myfatoorah.com"
    else if (apiKey.startsWith("SK_SAU_")) baseUrl = "https://api-sa.myfatoorah.com"
    else if (apiKey.startsWith("SK_QAT_")) baseUrl = "https://api-qa.myfatoorah.com"
    else if (apiKey.startsWith("SK_EGY_")) baseUrl = "https://api-eg.myfatoorah.com"
  }

  const currency = (process.env.MYFATOORAH_CURRENCY || config.MYFATOORAH_CURRENCY || "AED").trim().toUpperCase()
  const webhookSecret = (process.env.MYFATOORAH_WEBHOOK_SECRET || config.MYFATOORAH_WEBHOOK_SECRET || "").trim()

  return {
    apiKey,
    baseUrl,
    currency,
    webhookSecret,
    isConfigured: Boolean(apiKey),
  }
}

// Helper to parse phone numbers into country code and mobile number (MyFatoorah CustomerMobile max length: 11 digits)
const parsePhoneNumber = (rawPhone = "") => {
  const cleaned = String(rawPhone || "").replace(/[^0-9+]/g, "")
  if (!cleaned) {
    return { countryCode: "971", mobile: "500000000" }
  }

  let digits = cleaned.startsWith("+") ? cleaned.slice(1) : cleaned
  if (digits.startsWith("00")) {
    digits = digits.slice(2)
  }
  digits = digits.replace(/\D/g, "")

  let countryCode = "971"
  let mobile = digits

  const knownCodes = ["971", "966", "965", "974", "973", "968", "962", "961", "92", "91", "20", "44", "1"]
  const hasIntlPrefix = cleaned.startsWith("+") || cleaned.startsWith("00")

  if (hasIntlPrefix) {
    const matchedCode = knownCodes.find((code) => digits.startsWith(code) && digits.length > code.length + 5)
    if (matchedCode) {
      countryCode = matchedCode
      mobile = digits.slice(matchedCode.length)
    } else if (digits.length > 10) {
      countryCode = digits.slice(0, digits.length - 10).slice(0, 3) || "971"
      mobile = digits.slice(-10)
    }
  } else {
    const matchedLocalCode = ["971", "966", "965", "974", "973", "968"].find(
      (code) => digits.startsWith(code) && digits.length > code.length + 6
    )
    if (matchedLocalCode) {
      countryCode = matchedLocalCode
      mobile = digits.slice(matchedLocalCode.length)
    }
  }

  // Strip leading zero after country code extraction and enforce MyFatoorah's 11-char max limit
  mobile = mobile.replace(/^0+/, "")
  if (mobile.length > 11) {
    mobile = mobile.slice(-11)
  }
  if (mobile.length < 5) {
    mobile = "500000000"
  }

  return { countryCode, mobile }
}

/**
 * @desc    Get MyFatoorah public config
 * @route   GET /api/payment/myfatoorah/config
 * @access  Public
 */
router.get("/config", (req, res) => {
  const { apiKey, baseUrl, currency } = getMyFatoorahConfig()
  res.json({
    success: true,
    enabled: Boolean(apiKey),
    currency,
    isTest: baseUrl.includes("test"),
  })
})

/**
 * @desc    Execute MyFatoorah Payment (Create Invoice & get PaymentURL)
 * @route   POST /api/payment/myfatoorah/execute-payment
 * @access  Public / OptionalProtect
 */
router.post("/execute-payment", optionalProtect, async (req, res) => {
  try {
    const { apiKey, baseUrl, currency: defaultCurrency, isConfigured } = getMyFatoorahConfig()
    if (!isConfigured) {
      console.error("❌ MyFatoorah error: MYFATOORAH_API_KEY is not configured")
      return res.status(500).json({
        success: false,
        message: "MyFatoorah is not configured. Please set MYFATOORAH_API_KEY in server environment.",
      })
    }

    const {
      orderId,
      amount,
      currency: reqCurrency,
      successUrl,
      cancelUrl,
      customerEmail,
      customerName,
      customerPhone,
    } = req.body

    if (!orderId && !amount) {
      return res.status(400).json({
        success: false,
        message: "Order ID or amount is required to initiate MyFatoorah payment",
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

    const finalAmount = Number(
      order?.totalPrice !== undefined ? order.totalPrice : amount
    )
    if (isNaN(finalAmount) || finalAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: `Invalid payment amount: ${finalAmount}`,
      })
    }

    const currency = (
      reqCurrency ||
      order?.currency ||
      defaultCurrency ||
      "AED"
    ).toUpperCase()

    // Determine customer info
    const resolvedName =
      customerName ||
      order?.shippingAddress?.name ||
      order?.billingAddress?.name ||
      order?.pickupDetails?.name ||
      req.user?.name ||
      "Valued Customer"

    const resolvedEmail =
      customerEmail ||
      order?.shippingAddress?.email ||
      order?.billingAddress?.email ||
      order?.pickupDetails?.email ||
      req.user?.email ||
      "customer@trendcosmetica.com"

    const rawPhone =
      customerPhone ||
      order?.shippingAddress?.phone ||
      order?.billingAddress?.phone ||
      order?.pickupDetails?.phone ||
      "0500000000"

    const { countryCode, mobile } = parsePhoneNumber(rawPhone)

    // Build return URLs
    const frontendBase = (
      process.env.FRONTEND_URL ||
      process.env.CLIENT_URL ||
      "https://trendcosmetica.com"
    ).replace(/\/+$/, "")

    const orderRef = order?._id ? String(order._id) : String(orderId || "")
    const resolvedSuccessUrl =
      successUrl ||
      `${frontendBase}/payment/success?orderId=${orderRef}&payment_method=myfatoorah`
    const resolvedCancelUrl =
      cancelUrl ||
      `${frontendBase}/payment/cancel?orderId=${orderRef}&payment_method=myfatoorah`

    // Build invoice items
    const invoiceItems =
      order?.orderItems?.length > 0
        ? order.orderItems.map((item) => ({
            ItemName: String(item.name || "Item").slice(0, 100),
            Quantity: Number(item.quantity) || 1,
            UnitPrice: Number((item.price || finalAmount).toFixed(2)),
          }))
        : [
            {
              ItemName: `Order #${order?.orderNumber || orderRef.slice(-6)}`,
              Quantity: 1,
              UnitPrice: Number(finalAmount.toFixed(2)),
            },
          ]

    console.log(`[MyFatoorah] Initiating payment for Order #${orderRef}:`, {
      amount: finalAmount,
      currency: currency,
      customer: resolvedName,
    })

    const headers = {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    }

    const basePayload = {
      CustomerName: resolvedName.trim(),
      DisplayCurrencyIso: currency,
      MobileCountryCode: `+${countryCode}`,
      CustomerMobile: mobile,
      CustomerEmail: resolvedEmail.trim(),
      InvoiceValue: Number(finalAmount.toFixed(2)),
      CallBackUrl: resolvedSuccessUrl,
      ErrorUrl: resolvedCancelUrl,
      Language: "en",
      CustomerReference: orderRef,
      UserDefinedField: orderRef,
    }

    const trySendPayment = async () => {
      const response = await axios.post(
        `${baseUrl}/v2/SendPayment`,
        { ...basePayload, NotificationOption: "LNK" },
        { headers, timeout: 30000 }
      )
      if (response.data?.IsSuccess && (response.data?.Data?.InvoiceURL || response.data?.Data?.PaymentURL)) {
        return {
          paymentUrl: response.data.Data.InvoiceURL || response.data.Data.PaymentURL,
          invoiceId: response.data.Data.InvoiceId,
        }
      }
      return null
    }

    const tryExecutePayment = async (paymentMethodId = 2) => {
      const execResponse = await axios.post(
        `${baseUrl}/v2/ExecutePayment`,
        { ...basePayload, PaymentMethodId: paymentMethodId },
        { headers, timeout: 30000 }
      )
      if (execResponse.data?.IsSuccess && (execResponse.data?.Data?.PaymentURL || execResponse.data?.Data?.InvoiceURL)) {
        return {
          paymentUrl: execResponse.data.Data.PaymentURL || execResponse.data.Data.InvoiceURL,
          invoiceId: execResponse.data.Data.InvoiceId,
        }
      }
      throw new Error(execResponse.data?.Message || "Failed to generate payment URL from MyFatoorah")
    }

    // In Sandbox (apitest) with AED display currency, SendPayment routes cards to UAE Debit Cards (uaecc)
    // which rejects test Visa/Mastercard with MF001; using ExecutePayment (PaymentMethodId: 2) selects VISA/MASTER directly.
    const isSandbox = baseUrl.toLowerCase().includes("apitest.myfatoorah.com")
    let paymentUrl = ""
    let invoiceId = ""

    if (isSandbox) {
      try {
        const execResult = await tryExecutePayment(2)
        paymentUrl = execResult.paymentUrl
        invoiceId = execResult.invoiceId
      } catch (execErr) {
        console.warn("[MyFatoorah] Sandbox ExecutePayment attempt:", execErr.response?.data || execErr.message)
        const sendResult = await trySendPayment().catch(() => null)
        if (sendResult) {
          paymentUrl = sendResult.paymentUrl
          invoiceId = sendResult.invoiceId
        } else {
          throw execErr
        }
      }
    } else {
      try {
        const sendResult = await trySendPayment()
        if (sendResult) {
          paymentUrl = sendResult.paymentUrl
          invoiceId = sendResult.invoiceId
        }
      } catch (sendErr) {
        console.warn("[MyFatoorah] SendPayment attempt:", sendErr.response?.data || sendErr.message)
      }

      if (!paymentUrl) {
        const execResult = await tryExecutePayment(2)
        paymentUrl = execResult.paymentUrl
        invoiceId = execResult.invoiceId
      }
    }

    // Update order with pending payment details
    if (order) {
      order.paymentMethod = "myfatoorah"
      order.actualPaymentMethod = "myfatoorah"
      order.paymentResult = {
        ...(order.paymentResult || {}),
        status: "PENDING_PAYMENT",
        myfatoorah_invoice_id: String(invoiceId),
        update_time: new Date().toISOString(),
      }
      await order.save()
    }

    console.log(`✅ [MyFatoorah] Invoice #${invoiceId} generated successfully`)

    res.json({
      success: true,
      url: paymentUrl,
      paymentUrl,
      invoiceId,
      orderId: orderRef,
    })
  } catch (error) {
    const errorDetails = error.response?.data || error.message
    console.error("❌ MyFatoorah ExecutePayment error:", errorDetails)
    res.status(500).json({
      success: false,
      message: error.response?.data?.Message || error.message || "MyFatoorah payment initiation failed",
      error: errorDetails,
    })
  }
})

/**
 * @desc    Verify MyFatoorah Payment Status
 * @route   POST /api/payment/myfatoorah/verify/:orderId
 * @access  Public / OptionalProtect
 */
router.post("/verify/:orderId", optionalProtect, async (req, res) => {
  try {
    const { orderId } = req.params
    const paymentId =
      req.query.paymentId ||
      req.body.paymentId ||
      req.query.Id ||
      req.body.Id ||
      req.query.payment_id

    const order = await Order.findById(orderId)
    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Order not found with ID: ${orderId}`,
      })
    }

    if (order.isPaid) {
      return res.json({
        success: true,
        isPaid: true,
        order,
      })
    }

    const { apiKey, baseUrl, isConfigured } = getMyFatoorahConfig()
    if (!isConfigured) {
      return res.status(500).json({
        success: false,
        message: "MyFatoorah is not configured",
      })
    }

    // Determine Key and KeyType: prefer PaymentId, fallback to InvoiceId
    const resolvedKey =
      paymentId || order.paymentResult?.myfatoorah_payment_id || order.paymentResult?.myfatoorah_invoice_id
    const keyType =
      paymentId || order.paymentResult?.myfatoorah_payment_id ? "PaymentId" : "InvoiceId"

    if (!resolvedKey) {
      return res.status(400).json({
        success: false,
        message: "No PaymentId or InvoiceId found to verify MyFatoorah payment",
      })
    }

    console.log(`[MyFatoorah Verify] Checking status for Order #${orderId} with ${keyType}: ${resolvedKey}`)

    const statusResponse = await axios.post(
      `${baseUrl}/v2/GetPaymentStatus`,
      {
        Key: String(resolvedKey),
        KeyType: keyType,
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        timeout: 20000,
      }
    )

    const result = statusResponse.data
    if (!result?.IsSuccess || !result.Data) {
      console.warn("[MyFatoorah Verify] Unsuccessful inquiry:", result)
      return res.json({
        success: false,
        isPaid: false,
        message: result?.Message || "Could not verify payment status",
      })
    }

    const invoiceData = result.Data
    const invoiceStatus = String(invoiceData.InvoiceStatus || "").toUpperCase()

    // Check transactions
    const transactions = Array.isArray(invoiceData.InvoiceTransactions)
      ? invoiceData.InvoiceTransactions
      : []
    const successfulTxn = transactions.find((t) =>
      ["SUCCSS", "SUCCESS"].includes(String(t.TransactionStatus || "").toUpperCase())
    )

    const isPaid = invoiceStatus === "PAID" || Boolean(successfulTxn)

    console.log(`[MyFatoorah Verify] Order #${orderId} InvoiceStatus: ${invoiceStatus}, isPaid: ${isPaid}`)

    if (isPaid) {
      const txnId = successfulTxn?.TransactionId || successfulTxn?.PaymentId || invoiceData.InvoiceId

      order.isPaid = true
      order.paidAt = new Date()
      order.paymentMethod = "myfatoorah"
      order.actualPaymentMethod = "myfatoorah"
      order.paymentResult = {
        ...(order.paymentResult || {}),
        id: String(txnId),
        status: "PAID",
        myfatoorah_invoice_id: String(invoiceData.InvoiceId || ""),
        myfatoorah_payment_id: String(successfulTxn?.PaymentId || paymentId || ""),
        update_time: new Date().toISOString(),
      }

      await order.save()
    }

    res.json({
      success: true,
      isPaid,
      invoiceStatus,
      order,
    })
  } catch (error) {
    console.error("❌ MyFatoorah Verify error:", error.response?.data || error.message)
    res.status(500).json({
      success: false,
      message: error.response?.data?.Message || error.message || "Failed to verify MyFatoorah payment",
    })
  }
})

/**
 * @desc    MyFatoorah Webhook Handler
 * @route   POST /api/payment/myfatoorah/webhook
 * @access  Public
 */
router.post("/webhook", async (req, res) => {
  try {
    const { apiKey, baseUrl, webhookSecret } = getMyFatoorahConfig()
    const signature = req.headers["myfatoorah-signature"] || req.headers["MyFatoorah-Signature"]
    const rawBody = req.rawBody || JSON.stringify(req.body)

    console.log("🔔 [MyFatoorah Webhook] Received webhook event:", req.body?.Event)

    // Verify signature if secret key is configured
    if (webhookSecret && signature) {
      try {
        const expectedSig = crypto
          .createHmac("sha256", webhookSecret)
          .update(rawBody)
          .digest("base64")

        if (signature !== expectedSig) {
          console.warn("⚠️ [MyFatoorah Webhook] Signature mismatch, proceeding with status inquiry fallback")
        }
      } catch (sigErr) {
        console.error("❌ [MyFatoorah Webhook] Signature verification error:", sigErr.message)
      }
    }

    const event = req.body?.Event
    const eventData = req.body?.Data || {}
    const invoiceId = eventData.InvoiceId
    const paymentId = eventData.PaymentId
    const customerReference = eventData.CustomerReference || eventData.UserDefinedField
    const transactionStatus = String(eventData.TransactionStatus || "").toUpperCase()

    if (!invoiceId && !paymentId && !customerReference) {
      return res.status(200).json({ received: true, note: "No identifiers found" })
    }

    // Find target order
    let order = null
    if (customerReference) {
      order = await Order.findById(customerReference).catch(() => null)
    }
    if (!order && invoiceId) {
      order = await Order.findOne({ "paymentResult.myfatoorah_invoice_id": String(invoiceId) })
    }

    if (!order) {
      console.warn(`[MyFatoorah Webhook] Order not found for reference: ${customerReference}, invoice: ${invoiceId}`)
      return res.status(200).json({ received: true, note: "Order not found" })
    }

    if (order.isPaid) {
      return res.status(200).json({ received: true, note: "Order already paid" })
    }

    // If transactionStatus indicates success, or verify with GetPaymentStatus
    if (["SUCCSS", "SUCCESS"].includes(transactionStatus)) {
      order.isPaid = true
      order.paidAt = new Date()
      order.paymentMethod = "myfatoorah"
      order.actualPaymentMethod = "myfatoorah"
      order.paymentResult = {
        ...(order.paymentResult || {}),
        id: String(paymentId || invoiceId),
        status: "PAID",
        myfatoorah_invoice_id: String(invoiceId || ""),
        myfatoorah_payment_id: String(paymentId || ""),
        update_time: new Date().toISOString(),
      }
      await order.save()
      console.log(`✅ [MyFatoorah Webhook] Order #${order._id} marked as PAID`)
    } else if (apiKey) {
      // Inquire API directly to verify
      const statusRes = await axios.post(
        `${baseUrl}/v2/GetPaymentStatus`,
        {
          Key: String(paymentId || invoiceId),
          KeyType: paymentId ? "PaymentId" : "InvoiceId",
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          timeout: 15000,
        }
      ).catch(() => null)

      const statusData = statusRes?.data?.Data
      if (statusData && String(statusData.InvoiceStatus).toUpperCase() === "PAID") {
        order.isPaid = true
        order.paidAt = new Date()
        order.paymentMethod = "myfatoorah"
        order.actualPaymentMethod = "myfatoorah"
        order.paymentResult = {
          ...(order.paymentResult || {}),
          id: String(paymentId || invoiceId),
          status: "PAID",
          myfatoorah_invoice_id: String(invoiceId || ""),
          myfatoorah_payment_id: String(paymentId || ""),
          update_time: new Date().toISOString(),
        }
        await order.save()
        console.log(`✅ [MyFatoorah Webhook] Order #${order._id} verified and marked as PAID`)
      }
    }

    res.status(200).json({ received: true })
  } catch (error) {
    console.error("❌ [MyFatoorah Webhook] Error:", error.message)
    res.status(200).json({ received: true, error: error.message })
  }
})

export default router
