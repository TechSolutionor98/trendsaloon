import config from "../config/config.js"
import api, { endpoints } from "./api.js"

// Tamara Payment Service
export const tamaraPaymentService = {
  createSession: async (orderData) => {
    try {
      const response = await api.post(endpoints.payment.tamara, {
        ...orderData,
        merchant_url: {
          success: `${window.location.origin}/payment/success`,
          failure: `${window.location.origin}/payment/failure`,
          cancel: `${window.location.origin}/payment/cancel`,
          notification: `${config.API_URL}/api/payment/tamara/webhook`,
        },
      })

      const data = await response.json()
      return data
    } catch (error) {
      console.error("Tamara payment error:", error)
      throw error
    }
  },

  redirectToCheckout: (checkoutUrl) => {
    window.location.href = checkoutUrl
  },
}

// Tabby Payment Service
export const tabbyPaymentService = {
  createSession: async (orderData) => {
    try {
      const response = await api.post(endpoints.payment.tabby, {
        ...orderData,
        merchant_code: config.TABBY_MERCHANT_CODE,
        merchant_urls: {
          success: `${window.location.origin}/payment/success`,
          cancel: `${window.location.origin}/payment/cancel`,
          failure: `${window.location.origin}/payment/failure`,
        },
      })

      const data = await response.json()
      return data
    } catch (error) {
      console.error("Tabby payment error:", error)
      throw error
    }
  },

  redirectToCheckout: (checkoutUrl) => {
    window.location.href = checkoutUrl
  },
}

// N-Genius Payment Service
export const ngeniusPaymentService = {
  createOrder: async (orderData) => {
    try {
      const response = await api.post(endpoints.payment.ngenius, orderData)
      const data = await response.json()
      return data
    } catch (error) {
      console.error("N-Genius payment error:", error)
      throw error
    }
  },

  processPayment: (paymentUrl) => {
    window.location.href = paymentUrl
  },
}

// Stripe Payment Service
export const stripePaymentService = {
  createCheckoutSession: async (orderData) => {
    try {
      const token =
        localStorage.getItem("token") ||
        localStorage.getItem("adminToken") ||
        JSON.parse(localStorage.getItem("userInfo") || "{}").token

      const response = await fetch(`${config.API_URL}/api/payment/stripe/create-checkout-session`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(orderData),
      })
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to create Stripe checkout session")
      }
      return data
    } catch (error) {
      console.error("Stripe payment error:", error)
      throw error
    }
  },

  redirectToCheckout: (checkoutUrl) => {
    if (checkoutUrl) {
      window.location.href = checkoutUrl
    }
  },

  verifyPayment: async (orderId, sessionId) => {
    try {
      const query = sessionId ? `?session_id=${encodeURIComponent(sessionId)}` : ""
      const response = await fetch(`${config.API_URL}/api/payment/stripe/verify/${orderId}${query}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      })
      return await response.json()
    } catch (error) {
      console.error("Stripe verification error:", error)
      throw error
    }
  },
}

// MyFatoorah Payment Service
export const myfatoorahPaymentService = {
  executePayment: async (orderData) => {
    try {
      const token =
        localStorage.getItem("token") ||
        localStorage.getItem("adminToken") ||
        JSON.parse(localStorage.getItem("userInfo") || "{}").token

      const response = await fetch(`${config.API_URL}/api/payment/myfatoorah/execute-payment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(orderData),
      })
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to initiate MyFatoorah payment")
      }
      return data
    } catch (error) {
      console.error("MyFatoorah payment error:", error)
      throw error
    }
  },

  redirectToCheckout: (paymentUrl) => {
    if (paymentUrl) {
      window.location.href = paymentUrl
    }
  },

  verifyPayment: async (orderId, paymentId) => {
    try {
      const query = paymentId ? `?paymentId=${encodeURIComponent(paymentId)}` : ""
      const response = await fetch(`${config.API_URL}/api/payment/myfatoorah/verify/${orderId}${query}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      })
      return await response.json()
    } catch (error) {
      console.error("MyFatoorah verification error:", error)
      throw error
    }
  },
}

// Generic Payment Service
export const paymentService = {
  processPayment: async (paymentMethod, orderData) => {
    switch (paymentMethod) {
      case "myfatoorah":
        return await myfatoorahPaymentService.executePayment(orderData)
      case "stripe":
      case "card":
        return await stripePaymentService.createCheckoutSession(orderData)
      case "tamara":
        return await tamaraPaymentService.createSession(orderData)
      case "tabby":
        return await tabbyPaymentService.createSession(orderData)
      case "ngenius":
        return await ngeniusPaymentService.createOrder(orderData)
      default:
        throw new Error("Unsupported payment method")
    }
  },
}

export default paymentService
