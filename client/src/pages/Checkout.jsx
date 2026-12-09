
"use client"

import { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { useLocation } from "react-router-dom"
import axios from "axios"
import { useCart } from "../context/CartContext"
import { useAuth } from "../context/AuthContext"
import { useLanguage } from "../context/LanguageContext"
import { useCurrency } from "../context/CurrencyContext"
import { useLoyalty } from "../context/LoyaltyContext"
import LoyaltyRedeemModal from "../components/LoyaltyRedeemModal"
import GrabCoin from "../components/GrabCoin"
import { useReferral } from "../context/ReferralContext"
import ReferralRewardModal from "../components/ReferralRewardModal"
import { getProvincesForCountry } from "../utils/countryStates"
import { DEFAULT_VAT_RATE } from "../utils/vat"
import AddressAutocomplete from "../components/AddressAutocomplete"
import { resolveDeliveryCharge, selectDeliveryMethod, describeDeliveryBlock } from "../utils/deliveryCharge"
import { Truck, Shield, MapPin, ChevronDown, ChevronUp, Banknote, Clock, X, Plus, Minus, Trash2, Gift, Percent, Copy, Check, Ticket, Pencil, StickyNote, CreditCard } from "lucide-react"
import { Dialog } from "@headlessui/react"
import { Fragment } from "react"
import { getFullImageUrl } from "../utils/imageUtils"
import { pushPurchase } from "../utils/gtmTracking"
import { readMetaAttribution } from "../utils/metaAttribution"
import TranslatedText from "../components/TranslatedText"
import PhoneInput from 'react-phone-number-input'
import PromoPopup from "../components/PromoPopup"
import 'react-phone-number-input/style.css'
import '../styles/phoneInput.css'

import config from "../config/config"
import { STORES } from "../data/stores"
// One look for every field in the address modal.
const addressLabelClass = "mb-1 block text-xs font-medium text-gray-700"
const addressInputClass =
  "h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#dfa742] focus:outline-none focus:ring-2 focus:ring-[#dfa742]/30"
const addressSelectClass = addressInputClass + " appearance-none pr-9"

// UAE-only phone normalization (+971 + max 9 local digits, e.g. +971501234567).
const clampUaePhone = (value = "") => {
  const raw = String(value || "").trim().replace(/[\s()-]/g, "")
  if (!raw) return ""
  let local = raw
  if (local.startsWith("+971")) local = local.slice(4)
  else if (local.startsWith("00971")) local = local.slice(5)
  else if (local.startsWith("971")) local = local.slice(3)
  else if (local.startsWith("+")) return "" // Reject non-UAE country codes
  local = local.replace(/\D/g, "").replace(/^0+/, "").slice(0, 9)
  return local ? `+971${local}` : ""
}

const isValidUaePhone = (phone = "") => {
  const normalized = clampUaePhone(phone)
  if (!normalized.startsWith("+971")) return false
  const local = normalized.slice(4)
  return local.length >= 8 && local.length <= 9
}

const toUaeLocalDigits = (phone = "") => {
  const normalized = clampUaePhone(phone)
  return normalized.startsWith("+971") ? normalized.slice(4) : ""
}

const withDialCode = (phone) => clampUaePhone(phone)

const UAE_PHONE_INPUT_PROPS = {
  international: true,
  defaultCountry: "AE",
  countries: ["AE"],
  addInternationalOption: false,
  countryCallingCodeEditable: false,
  limitMaxLength: true,
  countrySelectProps: {
    disabled: true,
    "aria-label": "United Arab Emirates (+971)",
  },
}

const UAE_STATES = ["Abu Dhabi", "Ajman", "Al Ain", "Dubai", "Fujairah", "Ras Al Khaimah", "Sharjah", "Umm al-Qaywain"]


const PAYMENT_METHODS = [
  {
    id: "myfatoorah",
    name: "Debit / Credit Card & Apple Pay",
    description: "Pay securely with Visa, Mastercard, Apple Pay, Mada, or Debit/Credit Card.",
    iconUrls: [
      {
        src: "https://res.cloudinary.com/dyfhsu5v6/image/upload/v1757764222/master_visa_card_q9zo4b.webp",
        size: "big",
      },
    ],
    color: "",
  },
  {
    id: "cod",
    name: "Cash on Delivery",
    description: "Pay in cash when your order arrives.",
    iconUrls: [],
    color: "",
  },
]

const bounceKeyframes = `
@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-30px); }
}`
if (typeof document !== "undefined" && !document.getElementById("bounce-keyframes")) {
  const style = document.createElement("style")
  style.id = "bounce-keyframes"
  style.innerHTML = bounceKeyframes
  document.head.appendChild(style)
}

const renderPaymentLogos = (id) => {
  switch (id) {
    case "myfatoorah":
      return (
        <div className="flex items-center gap-1.5">
          {/* Visa */}
          <div className="bg-[#0033a0] text-white px-2 py-0.5 rounded font-extrabold italic text-[9px] tracking-wider flex items-center justify-center h-5 w-10 select-none">
            VISA
          </div>
          {/* Mastercard */}
          <div className="bg-[#141414] px-1.5 py-0.5 rounded flex items-center justify-center h-5 w-10 select-none">
            <svg width="20" height="12" viewBox="0 0 24 15" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="7" cy="7.5" r="7" fill="#EB001B"/>
              <circle cx="17" cy="7.5" r="7" fill="#F79E1B" fillOpacity="0.8"/>
            </svg>
          </div>
          {/* Apple Pay */}
          <div className="bg-black text-white px-2 py-0.5 rounded flex items-center justify-center h-5 text-[9px] font-semibold tracking-tight select-none">
            Pay
          </div>
          {/* Mada */}
          <div className="bg-[#007b8a] text-white px-1.5 py-0.5 rounded flex items-center justify-center h-5 text-[9px] font-bold select-none">
            mada
          </div>
        </div>
      );
    case "stripe":
      return (
        <div className="flex items-center gap-1.5">
          {/* Stripe Badge */}
          <div className="bg-[#635BFF] text-white font-extrabold px-2 py-0.5 rounded flex items-center justify-center h-5 text-[9px] tracking-tight select-none">
            stripe
          </div>
          {/* Visa */}
          <div className="bg-[#0033a0] text-white px-2 py-0.5 rounded font-extrabold italic text-[9px] tracking-wider flex items-center justify-center h-5 w-10 select-none">
            VISA
          </div>
          {/* Mastercard */}
          <div className="bg-[#141414] px-1.5 py-0.5 rounded flex items-center justify-center h-5 w-10 select-none">
            <svg width="20" height="12" viewBox="0 0 24 15" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="7" cy="7.5" r="7" fill="#EB001B"/>
              <circle cx="17" cy="7.5" r="7" fill="#F79E1B" fillOpacity="0.8"/>
            </svg>
          </div>
        </div>
      );
    case "card":
      return (
        <div className="flex items-center gap-1.5">
          {/* Visa */}
          <div className="bg-[#0033a0] text-white px-2 py-0.5 rounded font-extrabold italic text-[9px] tracking-wider flex items-center justify-center h-5 w-10 select-none">
            VISA
          </div>
          {/* Mastercard */}
          <div className="bg-[#141414] px-1.5 py-0.5 rounded flex items-center justify-center h-5 w-10 select-none">
            <svg width="20" height="12" viewBox="0 0 24 15" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="7" cy="7.5" r="7" fill="#EB001B"/>
              <circle cx="17" cy="7.5" r="7" fill="#F79E1B" fillOpacity="0.8"/>
            </svg>
          </div>
          {/* Samsung Pay */}
          <div className="bg-white border border-gray-200 px-1 py-0.5 rounded flex flex-col items-center justify-center h-5 w-10 select-none leading-none">
            <span className="text-[5px] font-black text-black tracking-tighter">SAMSUNG</span>
            <span className="text-[4px] font-medium text-gray-500 tracking-tighter">Pay</span>
          </div>
          {/* UnionPay */}
          <div className="bg-[#007989] rounded flex items-center justify-center h-5 w-10 select-none">
            <svg width="22" height="12" viewBox="0 0 28 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M4 4H12L9 12H4V4Z" fill="#D0121B"/>
              <path d="M11.5 4H18.5L15.5 12H11.5L11.5 4Z" fill="#002D62"/>
              <path d="M18 4H24L21 12H15L18 4Z" fill="#0A5B9B"/>
            </svg>
          </div>
        </div>
      );
    case "tabby":
      return (
        <div className="bg-[#39F3BB] text-[#040404] font-black px-2 py-0.5 rounded flex items-center justify-center h-5 w-11 text-[9px] tracking-tighter select-none">
          tabby
        </div>
      );
    case "tamara":
      return (
        <div className="bg-black text-white px-2 py-0.5 rounded flex items-center justify-center h-5 w-11 select-none">
          <svg width="18" height="10" viewBox="0 0 20 10" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M7 5C7 7.2 5.2 9 3 9C0.8 9 0 7.2 0 5C0 2.8 2.2 1 4 1C6.2 1 7 2.8 7 5Z" fill="white"/>
            <circle cx="14" cy="5" r="4" fill="white"/>
          </svg>
        </div>
      );
    case "cod":
      return (
        <div className="bg-[#dfa742] text-black font-black px-2 py-0.5 rounded flex items-center justify-center h-5 w-11 text-[9px] tracking-tight select-none">
          CASH
        </div>
      );
    default:
      return null;
  }
};

// A completed checkout step shown folded on the payment step: number, title and a
// one-line readback in the header, the full editable form underneath when opened.
// `extra` renders full width ABOVE the header, open or closed.
// It is the choice the rest of the section depends on, so it reads first; and it
// needs the whole card width, which the summary column -- wedged between the step
// badge and Change, about 230px on a phone -- cannot give it.
// Which steps of the checkout accordion are open when the page loads. None:
// the page shows only Review your items + the invoice. A step opens only when
// the shopper asks for it -- an Edit link in the invoice, "Type your name",
// or a failed validation on Place your order -- and closes again on save.
const DEFAULT_OPEN_SECTIONS = []

const ReviewSection = ({ id, number, title, summary, extra, open, onToggle, children }) => (
  <div id={id} className={`scroll-mt-4 rounded-2xl border bg-white transition-all duration-200 ${open ? "border-[#dfa742] shadow-md shadow-[#dfa742]/10" : "border-gray-200"}`}>
    {extra && <div className="px-4 pt-3">{extra}</div>}
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="w-full flex items-center gap-2.5 px-4 py-3 text-left"
    >
      <span className="w-6 h-6 flex-shrink-0 flex items-center justify-center rounded-full bg-[#dfa742] text-black text-xs font-bold shadow-sm">
        {number}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-gray-900">{title}</span>
        {!open && <span className="mt-0.5 block text-[13px] text-gray-500">{summary}</span>}
      </span>
      <span className="flex-shrink-0 text-sm font-semibold text-[#b38743] hover:text-[#dfa742]">
        <TranslatedText>{open ? "Close" : "Change"}</TranslatedText>
      </span>
    </button>
    {open && <div className="border-t border-gray-100 px-4 py-3">{children}</div>}
  </div>
)

const Checkout = () => {
  const navigate = useNavigate()
  const { user } = useAuth()
  const {
    cartItems,
    cartTotal,
    clearCart,
    calculateFinalTotal,
    deliveryOptions,
    setDeliveryOptions,
    selectedDelivery,
    setSelectedDelivery,
    coupon,
    setCoupon,
    couponDiscount,
    setCouponDiscount,
    removeFromCart,
    updateQuantity,
    loyaltyPointsToRedeem,
    loyaltyDiscount,
    applyLoyaltyRedemption,
    clearLoyaltyRedemption,
  } = useCart()
  const { getLocalizedPath, isArabic } = useLanguage()
  const { formatPrice: formatCurrencyPrice, countries, currentCountry } = useCurrency()
  const { isEnabled: loyaltyEnabled, refreshBalance: refreshLoyaltyBalance } = useLoyalty()
  const {
    isEnabled: referralEnabled,
    selectedRewardId: referralRewardId,
    referralDiscount,
    applyReward: applyReferralReward,
    clearReward: clearReferralReward,
    refreshSummary: refreshReferralSummary,
  } = useReferral()
  const location = useLocation()

  const [tax, setTax] = useState(null)
  const [paymentChargesList, setPaymentChargesList] = useState({})

  const [formData, setFormData] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    country: "",
  })

  // Fetch tax and payment charges on mount
  useEffect(() => {
    const fetchTax = async () => {
      try {
        const { data } = await axios.get(`${config.API_URL}/api/tax`, {
          params: { countryCode: currentCountry?.code },
        })
        if (data && data.length > 0) setTax(data[0])
      } catch (err) {
        // handle error
      }
    }
    fetchTax()

    const fetchPaymentCharges = async () => {
      try {
        // Country specific fees where configured, otherwise the default rule.
        const { data } = await axios.get(`${config.API_URL}/api/payment-charges/active`, {
          params: { countryCode: currentCountry?.code },
        })
        const chargesMap = {}
        data.forEach(item => {
          chargesMap[item.paymentMethod] = item
        })
        setPaymentChargesList(chargesMap)
      } catch (err) {
        console.error("Failed to fetch payment charges", err)
      }
    }
    fetchPaymentCharges()
  }, [currentCountry?.code])

  // The VAT rate charged on delivery/handling fees. Same source and same fallback as
  // the server, so the amount shown here is the amount the order is created with.
  useEffect(() => {
    axios
      .get(`${config.API_URL}/api/settings`)
      .then(({ data }) => {
        const rate = Number(data?.taxRate)
        setStoreVatRate(Number.isFinite(rate) && rate > 0 ? rate : DEFAULT_VAT_RATE)
      })
      .catch(() => setStoreVatRate(DEFAULT_VAT_RATE))
  }, [])

  // Fetch country-specific delivery options when country changes or on mount
  useEffect(() => {
    const activeCountry = formData.country || currentCountry?.name || "United Arab Emirates"
    const fetchDeliveryOptions = async () => {
      try {
        const { data } = await axios.get(`${config.API_URL}/api/delivery-charges`, {
          params: {
            country: activeCountry,
            countryCode: currentCountry?.code,
          },
        })
        setDeliveryOptions(data)
        if (data.length > 0) {
          setSelectedDelivery(data[0])
        } else {
          setSelectedDelivery(null)
        }
      } catch (err) {
        console.error("Error fetching country delivery charges:", err)
      }
    }
    fetchDeliveryOptions()
  }, [formData.country, currentCountry?.name, currentCountry?.code])

  const [savedAddresses, setSavedAddresses] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [deliveryType, setDeliveryType] = useState("home")
  const [showAddressModal, setShowAddressModal] = useState(false)
  const [editingAddressId, setEditingAddressId] = useState(null)
  const [addressDetails, setAddressDetails] = useState({
    name: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    country: "",
    isDefault: false,
  })
  const [pickupDetails, setPickupDetails] = useState({
    phone: "",
    location: "",
    storeId: "",
  })
  const [selectedStore, setSelectedStore] = useState(null)
  // Phone only: whether the branch panel is showing. Open while a branch is
  // being chosen; Done closes it, leaving the chosen branch on the section
  // header summary. Tapping Pickup From Store opens it again.
  const [showStorePicker, setShowStorePicker] = useState(true)
  const [step, setStep] = useState(1)
  // On the payment step the two earlier steps sit folded above the payment methods;
  // this is the one currently opened for editing (1, 2 or null).
  const [openReviewStep, setOpenReviewStep] = useState(null)
  // The accordion: which stacked section is open (1 Delivery · 2 Order notes · 3 Payment).
  // A section renders only while it is open, so the page is just Review your
  // items + the invoice until the shopper taps an Edit link or "Type your name".
  const [openSections, setOpenSections] = useState(DEFAULT_OPEN_SECTIONS)
  const isSectionOpen = (n) => openSections.includes(n)
  const toggleSection = (n) =>
    setOpenSections((cur) => (cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n]))
  const closeSection = (n) => setOpenSections((cur) => cur.filter((x) => x !== n))
  // Open a step and scroll it into view. Opening alone is not enough: the summary
  // that carries the Edit buttons sits well below the steps, so the panel would
  // expand off-screen and look like the tap did nothing.
  const editSection = (n) => {
    setOpenSections((cur) => (cur.includes(n) ? cur : [...cur, n]))
    // After paint, or the element is still collapsed when its position is read.
    requestAnimationFrame(() => {
      document.getElementById(`checkout-step-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }

  // On the delivery step the saved-address grid stays hidden -- only the chosen address
  // shows -- until the shopper taps "Change" to pick another.
  const [showAddressList, setShowAddressList] = useState(false)
  // The item pending removal from the review list, shown in a confirmation modal.
  const [itemToDelete, setItemToDelete] = useState(null)
  // The store's VAT rate, used to charge VAT on delivery and handling fees. Read from
  // the same public settings the order endpoint uses so both totals agree.
  const [storeVatRate, setStoreVatRate] = useState(DEFAULT_VAT_RATE)
  // "Use Grabian Points" modal, opened from the payment section.
  const [showPointsModal, setShowPointsModal] = useState(false)
  // "Use Referral Discount" modal, opened from the payment section.
  const [showReferralModal, setShowReferralModal] = useState(false)
  const [showAllItems, setShowAllItems] = useState(false)
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("myfatoorah")
  const [allowedPaymentMethods, setAllowedPaymentMethods] = useState(["myfatoorah", "cod"])
  // The payment link the gateway returned for this order. Once it exists the
  // page stops redirecting and shows it as a QR instead, so the shopper can
  // scan it, tap it, or share it on WhatsApp. The order already exists, so
  // the Place order button stays hidden while this is showing.
  const [paymentLink, setPaymentLink] = useState(null)
  const [paymentLinkCopied, setPaymentLinkCopied] = useState(false)

  // Show the payment link as a QR instead of leaving the page for the gateway.
  const showPaymentLink = (url, orderId) => {
    setPaymentLinkCopied(false)
    setPaymentLink({ url, orderId, method: selectedPaymentMethod })
    // The link showing means the order and the payment are done, so the
    // button must stop spinning -- nothing else resets loading on this path.
    setLoading(false)
  }

  const copyPaymentLink = async () => {
    if (!paymentLink?.url) return
    try {
      await navigator.clipboard.writeText(paymentLink.url)
      setPaymentLinkCopied(true)
      setTimeout(() => setPaymentLinkCopied(false), 2000)
    } catch {
      // Clipboard needs a secure context; the link text below stays selectable.
    }
  }

  // Only the name is asked for at checkout, through "Type your name" in the
  // review footer. Whether the name input is showing right now.
  const [editingName, setEditingName] = useState(false)

  useEffect(() => {
    // Country rules still apply when there is nothing to price against the cart,
    // so ask for the country list rather than assuming card + cash on delivery.
    const fetchCountryFallbackMethods = async () => {
      try {
        const { data } = await axios.get(`${config.API_URL}/api/country-payment-methods/resolve`, {
          params: { countryCode: currentCountry?.code },
        })
        if (Array.isArray(data?.paymentMethods) && data.paymentMethods.length > 0) {
          const filtered = data.paymentMethods.filter(m => m === "myfatoorah" || m === "cod")
          return filtered.length > 0 ? filtered : ["myfatoorah", "cod"]
        }
      } catch (err) {
        console.error("Failed to fetch country payment methods:", err)
      }
      return ["myfatoorah", "cod"]
    }

    const fetchAllowedPaymentMethods = async () => {
      if (!cartItems || cartItems.length === 0) {
        setAllowedPaymentMethods(await fetchCountryFallbackMethods())
        return
      }

      try {
        const productIds = cartItems
          .filter(item => !item.isProtection && item._id)
          .map(item => item._id)

        if (productIds.length === 0) {
          setAllowedPaymentMethods(await fetchCountryFallbackMethods())
          return
        }

        const { data } = await axios.post(`${config.API_URL}/api/product-payment-methods/resolve`, {
          productIds,
          countryCode: currentCountry?.code,
        })

        if (data && Array.isArray(data.paymentMethods)) {
          const filtered = data.paymentMethods.filter(m => m === "myfatoorah" || m === "cod")
          setAllowedPaymentMethods(filtered.length > 0 ? filtered : ["myfatoorah", "cod"])
          // The shopper's Card/Cash choice is left alone: resetting it here
          // would flip Cash back to Card whenever the cart changes.
        }
      } catch (err) {
        console.error("Failed to fetch allowed payment methods:", err)
        setAllowedPaymentMethods(await fetchCountryFallbackMethods())
      }
    }

    fetchAllowedPaymentMethods()
  }, [cartItems, currentCountry?.code])
  const [cardDetails, setCardDetails] = useState({
    cardNumber: "",
    expiryDate: "",
    cvv: "",
    cardholderName: "",
  })
  const [customerNotes, setCustomerNotes] = useState("")
  const [couponInput, setCouponInput] = useState("")
  const [couponLoading, setCouponLoading] = useState(false)
  const [couponError, setCouponError] = useState("")

  // "Available Coupons" modal — the public list of coupons a shopper can browse and apply.
  const [showCouponsModal, setShowCouponsModal] = useState(false)
  const [publicCoupons, setPublicCoupons] = useState([])
  const [loadingCoupons, setLoadingCoupons] = useState(false)
  const [couponModalError, setCouponModalError] = useState(null)
  const [couponCopied, setCouponCopied] = useState(null)

  const COUPON_COLORS = [
    { main: "bg-gradient-to-r from-yellow-50 to-yellow-100", stub: "bg-yellow-300", border: "border-yellow-300", text: "text-yellow-800" },
    { main: "bg-gradient-to-r from-blue-50 to-blue-100", stub: "bg-blue-300", border: "border-blue-300", text: "text-blue-800" },
    { main: "bg-gradient-to-r from-green-50 to-green-100", stub: "bg-green-300", border: "border-green-300", text: "text-green-800" },
    { main: "bg-gradient-to-r from-purple-50 to-purple-100", stub: "bg-purple-300", border: "border-purple-300", text: "text-purple-800" },
  ]

  // Tax is included in prices, no separate calculation needed
  const taxAmount = "included"

  const formatPrice = (price) => {
    return formatCurrencyPrice(price, isArabic)
  }

  // Respect bundlePrice, bundleDiscount (25%), then the product price
  const getItemPrice = (item) => {
    const original = Number(item.originalPrice)
    const bundlePrice = Number(item.bundlePrice)
    const hasBundlePrice = item.isBundleItem && !Number.isNaN(bundlePrice) && bundlePrice > 0

    if (hasBundlePrice) {
      return bundlePrice
    }
    if (item.bundleDiscount && !Number.isNaN(original) && original > 0) {
      return original * 0.75
    }
    return Number(item.price) || 0
  }

  const getItemPricingDetails = (item) => {
    const basePrice = Number(item.originalPrice || item.basePrice || item.price) || 0
    const currentPrice = getItemPrice(item)

    const savings = basePrice > currentPrice ? basePrice - currentPrice : 0
    const discountPercentage = savings > 0 ? Math.round((savings / (basePrice || 1)) * 100) : 0

    return {
      basePrice,
      currentPrice,
      savings,
      discountPercentage,
      hasDiscount: savings > 0,
    }
  }

  const calculateCartTotals = () => {
    let totalBasePrice = 0
    let totalOfferPrice = 0
    let totalSavings = 0

    cartItems.forEach((item) => {
      const pricingDetails = getItemPricingDetails(item)
      totalBasePrice += pricingDetails.basePrice * item.quantity
      totalOfferPrice += pricingDetails.currentPrice * item.quantity
      totalSavings += pricingDetails.savings * item.quantity
    })

    return {
      totalBasePrice,
      totalOfferPrice,
      totalSavings,
    }
  }

  const cartTotals = calculateCartTotals()

  // Filter out protection items from cart display
  const protectionItems = cartItems.filter(item => item.isProtection)
  const regularCartItems = cartItems.filter(item => !item.isProtection)

  // Calculate protection items total
  const protectionTotal = protectionItems.reduce((sum, item) => sum + (item.price * item.quantity), 0)

  const hasAdminDeliveryCharges = (deliveryOptions?.length || 0) > 0

  // The goods subtotal every delivery band is measured against. Items only -- the same
  // figure the server derives from the database, so the two agree on the shipping.
  // Discounts are deliberately excluded: a band is about the size of the basket.
  const deliveryGoodsSubtotal = cartTotals.totalOfferPrice + protectionTotal

  // Resolved through the shared rules, so what the shopper is quoted is what the order
  // endpoint will charge. Honours their pick while it is still valid for this basket and
  // otherwise falls to the cheapest usable method.
  const resolvedDelivery = useMemo(
    () => selectDeliveryMethod(deliveryOptions || [], deliveryGoodsSubtotal, selectedDelivery?._id),
    [deliveryOptions, deliveryGoodsSubtotal, selectedDelivery?._id],
  )

  const fallbackDelivery = resolvedDelivery.method || selectedDelivery || deliveryOptions?.[0]
  const deliveryCharge = deliveryType === "home" && hasAdminDeliveryCharges ? resolvedDelivery.charge : 0

  // Home delivery is off the table for this basket -- too small for every method the shop
  // has configured. Store pickup, which has no charge and no bands, stays available.
  const deliveryBlocked = deliveryType === "home" && hasAdminDeliveryCharges && !resolvedDelivery.available
  const deliveryBlockedMessage = deliveryBlocked ? describeDeliveryBlock(resolvedDelivery, formatPrice) : ""

  // Dynamic payment charges calculation
  const currentPaymentChargesData = selectedPaymentMethod ? paymentChargesList[selectedPaymentMethod] : null;
  const paymentChargesTotal = currentPaymentChargesData?.charges?.reduce((sum, charge) => {
    let amount = Number(charge.amount) || 0;
    if (charge.type === "percentage") {
      amount = (cartTotals.totalOfferPrice + protectionTotal) * (amount / 100);
    }
    return sum + amount;
  }, 0) || 0;
  
  // A referral reward comes off the goods only -- never delivery or payment fees -- and
  // only what is left after any coupon. Same order the server applies them in.
  const referralEligibleAmount = Math.max(0, cartTotals.totalOfferPrice + protectionTotal - couponDiscount)
  const appliedReferralDiscount = Math.min(referralDiscount, referralEligibleAmount)

  // Points come off the goods only -- never delivery or payment fees -- so the panel is
  // capped against this figure and the discount is clamped to it.
  const loyaltyEligibleAmount = Math.max(0, referralEligibleAmount - appliedReferralDiscount)
  const appliedLoyaltyDiscount = Math.min(loyaltyDiscount, loyaltyEligibleAmount)

  // Only ONE discount may be active at a time: coupon OR referral OR Grabian Points.
  // Each control is blocked while another is applied.
  const couponApplied = !!coupon
  const referralApplied = !!referralRewardId
  const pointsApplied = loyaltyPointsToRedeem > 0
  const blockCoupon = !couponApplied && (referralApplied || pointsApplied)
  const blockReferral = !referralApplied && (couponApplied || pointsApplied)
  const blockPoints = !pointsApplied && (couponApplied || referralApplied)

  // Product prices already carry their VAT, but delivery and handling fees are held
  // exclusive of it, so VAT on those two is added on top. The rate comes from the same
  // public settings the order endpoint reads, so this total and the one the server
  // recalculates can never disagree -- a mismatch would charge the card a different
  // amount from the order it is paying for.
  const feesExcludingVat = deliveryCharge + paymentChargesTotal
  const feesVat = Number(((feesExcludingVat * storeVatRate) / 100).toFixed(2))

  const finalTotal = Math.max(
    0,
    cartTotals.totalOfferPrice +
      protectionTotal +
      deliveryCharge +
      paymentChargesTotal +
      feesVat -
      couponDiscount -
      appliedReferralDiscount -
      appliedLoyaltyDiscount,
  )

  // Coupon logic. Takes the code so the coupons modal can apply one directly.
  const applyCouponCode = async (code) => {
    const trimmed = String(code || "").trim()
    if (!trimmed) return false
    setCouponLoading(true)
    setCouponError("")
    try {
      // Filter out protection items for coupon validation (only validate actual products)
      const cartApiItems = cartItems
        .filter((item) => !item.isProtection)
        .map((item) => ({ product: item._id, qty: item.quantity }))
      const { data } = await axios.post(`${config.API_URL}/api/coupons/validate`, {
        code: trimmed,
        cartItems: cartApiItems,
      })
      // Only ONE discount at a time: coupon, referral OR Grabian Points. Applying a coupon
      // drops any referral reward and any redeemed points so the total never counts two.
      clearReferralReward()
      clearLoyaltyRedemption()
      setCoupon(data.coupon)
      setCouponDiscount(data.discountAmount)
      setCouponInput(trimmed)
      setCouponError("")
      return true
    } catch (err) {
      setCoupon(null)
      setCouponDiscount(0)
      setCouponError(err.response?.data?.message || "Invalid coupon")
      return false
    } finally {
      setCouponLoading(false)
    }
  }

  const handleApplyCoupon = () => applyCouponCode(couponInput)

  // Available Coupons modal
  const handleOpenCouponsModal = async () => {
    setShowCouponsModal(true)
    setLoadingCoupons(true)
    setCouponModalError(null)
    try {
      const response = await axios.get(`${config.API_URL}/api/coupons`)
      setPublicCoupons(response.data)
    } catch (error) {
      console.error("Error fetching coupons:", error)
      setCouponModalError("Failed to load coupons")
    } finally {
      setLoadingCoupons(false)
    }
  }

  const handleCloseCouponsModal = () => {
    setShowCouponsModal(false)
    setCouponCopied(null)
  }

  const handleCopyCoupon = (couponCode, couponId) => {
    navigator.clipboard.writeText(couponCode)
    setCouponCopied(couponId)
    setTimeout(() => setCouponCopied(null), 2000)
  }

  const handleUseCoupon = async (couponCode) => {
    const ok = await applyCouponCode(couponCode)
    if (ok) handleCloseCouponsModal()
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData({
      ...formData,
      [name]: value,
    })
  }

  const handleCardDetailsChange = (e) => {
    const { name, value } = e.target
    setCardDetails({
      ...cardDetails,
      [name]: value,
    })
  }

  // Shared validation for both Home Delivery and Store Pickup.
  // Only the name is required to place an order. Email, phone and the
  // delivery address are optional for everyone -- checked for format only
  // when one was given, so a missing address never blocks checkout: if the
  // shopper adds one it is used, if not the order still goes through.
  const validateCheckoutDelivery = () => {
    const trimmedName = String(formData.name || "").trim()
    const trimmedEmail = String(formData.email || "").trim()
    const activePhone = deliveryType === "pickup" ? pickupDetails.phone : formData.phone

    const fail = (msg) => {
      setError(msg)
      return false
    }

    if (!trimmedName) {
      // No name and no delivery form any more: open the name input in the
      // review footer so it can be typed right there.
      setEditingName(true)
      return fail("Please enter your full name")
    }

    if (trimmedEmail && !/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      return fail("Please enter a valid email address")
    }
    if (clampUaePhone(activePhone) && !isValidUaePhone(activePhone)) {
      return fail("Please enter a valid UAE phone number (+971)")
    }

    // The delivery address is optional: if the shopper adds one (the invoice
    // Edit opens the address modal) it is used; if not, the order still goes
    // through and the shop follows up for the address. So no address check here.
    if (deliveryType === "pickup") {
      if (!pickupDetails.storeId) {
        return fail("Please select a collection store")
      }
    }

    return true
  }

  const validateHomeDelivery = () => validateCheckoutDelivery()

  const validatePickup = () => validateCheckoutDelivery()

  const validatePayment = () => {
    if (!selectedPaymentMethod) {
      setError("Please select a payment method")
      return false
    }
    // Card details validation removed for N-Genius redirect flow
    return true
  }

  const processPayment = async (orderData) => {
    try {
      switch (selectedPaymentMethod) {
        case "tamara":
          return await processTamaraPayment(orderData)
        case "tabby":
          return await processTabbyPayment(orderData)
        case "card":
          return await processCardPayment(orderData)
        case "cod":
          return await processCODPayment(orderData)
        default:
          throw new Error("Invalid payment method")
      }
    } catch (error) {
      console.error("Payment processing error:", error)
      throw error
    }
  }

  const processTamaraPayment = async (orderData) => {
    const tamaraPayload = {
      total_amount: {
        amount: finalTotal,
        currency: "AED",
      },
      shipping_amount: {
        amount: deliveryCharge,
        currency: "AED",
      },
      tax_amount: {
        amount: 0, // VAT is included in prices
        currency: "AED",
      },
      order_reference_id: `ORDER_${Date.now()}`,
      order_number: `ORD_${Date.now()}`,
      description: `Order for ${cartItems.length} items from Trend Saloon`,
      country_code: "AE",
      payment_type: "PAY_BY_INSTALMENTS",
      instalments: 3,
      locale: "en_US",
      platform: "Trend Saloon",
      is_mobile: window.innerWidth <= 768,
      consumer: {
        first_name: formData.name.split(" ")[0] || "Customer",
        last_name: formData.name.split(" ").slice(1).join(" ") || "User",
        phone_number: withDialCode(formData.phone),
        email: formData.email,
      },
      billing_address: {
        city: formData.city || "Dubai",
        country_code: "AE",
        first_name: formData.name.split(" ")[0] || "Customer",
        last_name: formData.name.split(" ").slice(1).join(" ") || "User",
        line1: formData.address || "Dubai, UAE",
        line2: "",
        phone_number: withDialCode(formData.phone),
        region: formData.state || "Dubai",
      },
      shipping_address: {
        city: formData.city || "Dubai",
        country_code: "AE",
        first_name: formData.name.split(" ")[0] || "Customer",
        last_name: formData.name.split(" ").slice(1).join(" ") || "User",
        line1: formData.address || "Dubai, UAE",
        line2: "",
        phone_number: withDialCode(formData.phone),
        region: formData.state || "Dubai",
      },
      items: cartItems.map((item) => ({
        name: item.name,
        type: "Physical",
        reference_id: item._id,
        sku: item._id,
        quantity: item.quantity,
        unit_price: {
          amount: item.price,
          currency: "AED",
        },
        total_amount: {
          amount: item.price * item.quantity,
          currency: "AED",
        },
      })),
      merchant_url: {
        success: `${window.location.origin}${getLocalizedPath("/payment/success")}`,
        failure: `${window.location.origin}${getLocalizedPath("/payment/cancel")}`,
        cancel: `${window.location.origin}${getLocalizedPath("/payment/cancel")}`,
        notification: `${config.API_URL}/api/payment/tamara/webhook`,
      },
    }

    const token = localStorage.getItem("token")
    const axiosConfig = {}
    if (token) {
      axiosConfig.headers = { Authorization: `Bearer ${token}` }
    }

    const response = await axios.post(`${config.API_URL}/api/payment/tamara/checkout`, tamaraPayload, axiosConfig)
    return response.data
  }

  const processTabbyPayment = async (orderData) => {
    const tabbyPayload = {
      payment: {
        amount: finalTotal.toString(),
        currency: "AED",
        description: `Order payment for ${cartItems.length} items`,
        buyer: {
          phone: withDialCode(formData.phone),
          email: formData.email,
          name: formData.name,
        },
        shipping_address: {
          city: formData.city,
          address: formData.address,
          zip: formData.zipCode,
        },
        order: {
          tax_amount: taxAmount.toString(),
          shipping_amount: deliveryCharge.toString(),
          discount_amount: "0.00",
          updated_at: new Date().toISOString(),
          reference_id: `ORDER_${Date.now()}`,
          items: cartItems.map((item) => ({
            title: item.name,
            description: item.description || item.name,
            quantity: item.quantity,
            unit_price: item.price.toString(),
            discount_amount: "0.00",
            reference_id: item._id,
            image_url: item.image,
            product_url: `${window.location.origin}${getLocalizedPath("/product/" + (item.slug || item._id))}`,
            category: item.category || "Electronics",
          })),
        },
        order_history: [],
        meta: {
          order_id: `ORDER_${Date.now()}`,
          customer: formData.email,
        },
      },
      lang: "en",
      merchant_code: process.env.REACT_APP_TABBY_MERCHANT_CODE,
      merchant_urls: {
        success: `${window.location.origin}${getLocalizedPath("/orders")}?success=true`,
        cancel: `${window.location.origin}${getLocalizedPath("/checkout")}`,
        failure: `${window.location.origin}${getLocalizedPath("/checkout")}?error=payment_failed`,
      },
    }

    const response = await axios.post(`${config.API_URL}/api/payment/tabby/checkout`, tabbyPayload)
    return response.data
  }

  const processCardPayment = async (orderData) => {
    // Call backend to create Stripe Checkout session using the correct API URL
    const response = await axios.post(`${config.API_URL}/api/payment/stripe/create-checkout-session`, {
      amount: finalTotal,
      currency: "AED",
      orderId: orderData?._id,
      customerEmail: formData.email,
      successUrl: `${window.location.origin}${getLocalizedPath("/payment/success")}?payment_method=stripe&session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${window.location.origin}${getLocalizedPath("/payment/cancel")}?payment_method=stripe`,
    })

    const paymentUrl = response.data?.url
    if (paymentUrl) {
      showPaymentLink(paymentUrl, orderData?._id)
    } else {
      throw new Error(response.data?.message || "Payment URL not received from Stripe")
    }
  }

  const processCODPayment = async (orderData) => {
    const token = localStorage.getItem("token")
    try {
      const axiosConfig = {}
      if (token) {
        axiosConfig.headers = { Authorization: `Bearer ${token}` }
      }
      const response = await axios.post(
        `${config.API_URL}/api/orders`,
        {
          ...orderData,
          paymentMethod: "cod",
          actualPaymentMethod: "cod",
          paymentStatus: "pending",
          isPaid: false,
        },
        axiosConfig,
      )
      return { success: true, order: response.data }
    } catch (error) {
      console.error("[Checkout] Order error:", error, error.response?.data)
      throw error
    }
  }

  // New function to create order first, then initiate payment
  const createOrderThenPay = async () => {
    setLoading(true)
    setError(null)
    try {
      const token = localStorage.getItem("token")

      const actualPaymentMethod = selectedPaymentMethod

      // Prepare order data
      const orderData = {
        orderItems: cartItems.map((item) => {
          const orderItem = {
            name: item.name,
            image: item.image,
            // Persist the same effective unit price used for checkout totals.
            price: getItemPrice(item),
            quantity: item.quantity,
          }
          
          // Add color variation data if present
          if (item.selectedColorData) {
            orderItem.selectedColorIndex = item.selectedColorIndex
            orderItem.selectedColorData = {
              color: item.selectedColorData.color,
              image: item.selectedColorData.image,
              price: item.selectedColorData.price,
              offerPrice: item.selectedColorData.offerPrice,
              sku: item.selectedColorData.sku,
            }
          }
          
          // Add DOS/Windows variation data if present
          if (item.selectedDosData) {
            orderItem.selectedDosIndex = item.selectedDosIndex
            orderItem.selectedDosData = {
              dosType: item.selectedDosData.dosType,
              image: item.selectedDosData.image,
              price: item.selectedDosData.price,
              offerPrice: item.selectedDosData.offerPrice,
              sku: item.selectedDosData.sku,
            }
          }
          
          // Handle buyer protection items separately
          if (item.isProtection) {
            orderItem.isProtection = true
            orderItem.protectionFor = item.protectionFor
            orderItem.protectionData = item.protectionData?._id
          } else {
            orderItem.product = item._id
          }
          
          return orderItem
        }),
        itemsPrice: cartTotal,
        // The server recomputes the discount from this code -- it never trusts the
        // total we send -- so a coupon the shopper applied has to travel with the order
        // or it is silently lost and the two sides disagree on what is owed.
        couponCode: coupon?.code || undefined,
        referralRewardId: referralRewardId || undefined,
        loyaltyPointsRedeemed: loyaltyPointsToRedeem,
        shippingPrice: deliveryCharge,
        deliveryChargeId: deliveryType === "home" ? (fallbackDelivery?._id || undefined) : undefined,
        totalPrice: finalTotal,
        deliveryType: deliveryType,
        paymentMethod: actualPaymentMethod, // Use actual payment method (card for tabby)
        actualPaymentMethod: selectedPaymentMethod, // Store the original selected payment method (tabby, tamara, card, cod)
        paymentStatus: "pending",
        isPaid: false,
        customerNotes: customerNotes.trim() || undefined,
        // Dynamic payment charges
        paymentCharges: currentPaymentChargesData?.charges || [],
        currency: currentCountry?.currencyCode || "AED",
        currencySymbol: currentCountry?.currencySymbol || currentCountry?.currencyCode || "AED",
        // Lets the server enforce the country payment method rules.
        countryCode: currentCountry?.code,
        // The pixel cookies, so the server can report this sale to Meta as the
        // same person the browser pixel reported.
        metaAttribution: readMetaAttribution(),
      }

      const resolvedCustomerName =
        (formData.name || "").trim() ||
        `${formData.firstName || ""} ${formData.lastName || ""}`.trim() ||
        (formData.email ? formData.email.split("@")[0] : "Valued Customer")

      if (deliveryType === "home") {
        const activeCountryName = currentCountry?.name || "UAE"
        orderData.shippingAddress = {
          name: resolvedCustomerName,
          email: formData.email.trim(),
          phone: formData.phone,
          address: formData.address,
          city: formData.city,
          state: formData.state,
          zipCode: formData.zipCode,
          country: (formData.country && formData.country !== "UAE") ? formData.country : activeCountryName,
        }
        orderData.billingAddress = { ...orderData.shippingAddress }
      } else if (deliveryType === "pickup") {
        const store = STORES.find((s) => s.storeId === pickupDetails.storeId)
        orderData.pickupDetails = {
          phone: pickupDetails.phone,
          // A collection has no shippingAddress, so the customer is recorded
          // here or the order has no record of who placed it.
          name: resolvedCustomerName,
          email: formData.email.trim(),
          location: store?.name || pickupDetails.location,
          storeId: pickupDetails.storeId,
          storeAddress: store?.address,
          storePhone: store?.phone,
        }
      }

      // Create order first
      const axiosConfig = {}
      if (token) {
        axiosConfig.headers = { Authorization: `Bearer ${token}` }
      }
      const orderRes = await axios.post(`${config.API_URL}/api/orders`, orderData, axiosConfig)
      const createdOrder = orderRes.data
      const orderId = createdOrder._id

      // Card / Tamara / Tabby orders are tracked on the payment success page,
      // once the gateway has confirmed the charge.

      // Now initiate payment based on selected method
      if (selectedPaymentMethod === "myfatoorah") {
        const response = await axios.post(
          `${config.API_URL}/api/payment/myfatoorah/execute-payment`,
          {
            amount: finalTotal,
            currency: currentCountry?.currencyCode || "AED",
            orderId: orderId,
            customerEmail: formData.email.trim(),
            customerName: resolvedCustomerName,
            customerPhone: deliveryType === "pickup" ? (pickupDetails.phone || formData.phone) : formData.phone,
            successUrl: `${window.location.origin}${getLocalizedPath("/payment/success")}?orderId=${orderId}&payment_method=myfatoorah`,
            cancelUrl: `${window.location.origin}${getLocalizedPath("/payment/cancel")}?orderId=${orderId}&payment_method=myfatoorah`,
          },
          axiosConfig,
        )
        const paymentUrl = response.data?.url || response.data?.paymentUrl
        if (paymentUrl) {
          showPaymentLink(paymentUrl, orderId)
          return true
        } else {
          throw new Error(response.data?.message || "Payment URL not received from MyFatoorah")
        }
      } else if (selectedPaymentMethod === "stripe" || selectedPaymentMethod === "card") {
        const response = await axios.post(
          `${config.API_URL}/api/payment/stripe/create-checkout-session`,
          {
            amount: finalTotal,
            currency: currentCountry?.currencyCode || "AED",
            orderId: orderId,
            customerEmail: formData.email,
            successUrl: `${window.location.origin}${getLocalizedPath("/payment/success")}?orderId=${orderId}&payment_method=stripe&session_id={CHECKOUT_SESSION_ID}`,
            cancelUrl: `${window.location.origin}${getLocalizedPath("/payment/cancel")}?orderId=${orderId}&payment_method=stripe`,
          },
          axiosConfig,
        )
        const paymentUrl = response.data?.url
        if (paymentUrl) {
          showPaymentLink(paymentUrl, orderId)
          return
        } else {
          throw new Error(response.data?.message || "Payment URL not received from Stripe")
        }
      } else if (selectedPaymentMethod === "tabby") {
        const tabbyPayload = {
          payment: {
            amount: Number(finalTotal).toFixed(2),
            currency: "AED",
            description: `Order payment for ${cartItems.length} items`,
            buyer: {
              phone: withDialCode(formData.phone),
              email: formData.email,
              name: formData.name,
            },
            shipping_address: {
              city: formData.city,
              address: formData.address,
              zip: formData.zipCode || "00000",
            },
            order: {
              tax_amount: taxAmount === "included" ? "0.00" : Number(taxAmount).toFixed(2),
              shipping_amount: Number(deliveryCharge).toFixed(2),
              discount_amount: "0.00",
              updated_at: new Date().toISOString(),
              reference_id: orderId,
              items: cartItems.map((item) => ({
                title: item.name,
                description: item.description || item.name,
                quantity: item.quantity,
                unit_price: Number(getItemPrice(item)).toFixed(2),
                discount_amount: "0.00",
                reference_id: item._id,
                image_url: item.image,
                product_url: `${window.location.origin}${getLocalizedPath("/product/" + (item.slug || item._id))}`,
                category: item.category?.name || "Electronics",
              })),
            },
            order_history: [],
            meta: {
              order_id: orderId,
              customer: formData.email,
            },
          },
          lang: "en",
          merchant_code: "AE",
          merchant_urls: {
            // The order id has to travel back, or the returning page cannot confirm
            // the order or report the purchase to GTM.
            success: `${window.location.origin}${getLocalizedPath("/orders")}?success=true&orderId=${orderId}&payment_method=tabby`,
            cancel: `${window.location.origin}${getLocalizedPath("/checkout")}`,
            failure: `${window.location.origin}${getLocalizedPath("/checkout")}?error=payment_failed`,
          },
        }

        const tabbyConfig = {}
        if (token) {
          tabbyConfig.headers = { Authorization: `Bearer ${token}` }
        }

        const response = await axios.post(`${config.API_URL}/api/payment/tabby/checkout`, tabbyPayload, tabbyConfig)
        
        const configuration = response.data?.configuration
        const webUrl = configuration?.available_products?.installments?.[0]?.web_url 
          || response.data?.payment?.instructions?.web_url

        if (webUrl) {
          showPaymentLink(webUrl, orderId)
        } else {
          throw new Error("Payment URL not received from Tabby")
        }
      } else if (selectedPaymentMethod === "tamara") {
        // Tamara payment logic
        const tamaraPayload = {
          total_amount: {
            amount: finalTotal,
            currency: "AED",
          },
          shipping_amount: {
            amount: deliveryCharge,
            currency: "AED",
          },
          tax_amount: {
            amount: 0, // VAT is included in prices
            currency: "AED",
          },
          order_reference_id: orderId,
          order_number: `ORD_${orderId}`,
          description: `Order for ${cartItems.length} items from Trend Saloon`,
          country_code: "AE",
          payment_type: "PAY_BY_INSTALMENTS",
          instalments: 3,
          locale: "en_US",
          platform: "Trend Saloon",
          is_mobile: window.innerWidth <= 768,
          consumer: {
            first_name: formData.name.split(" ")[0] || "Customer",
            last_name: formData.name.split(" ").slice(1).join(" ") || "User",
            phone_number: withDialCode(formData.phone),
            email: formData.email,
          },
          billing_address: {
            city: formData.city || "Dubai",
            country_code: "AE",
            first_name: formData.name.split(" ")[0] || "Customer",
            last_name: formData.name.split(" ").slice(1).join(" ") || "User",
            line1: formData.address || "Dubai, UAE",
            line2: "",
            phone_number: withDialCode(formData.phone),
            region: formData.state || "Dubai",
          },
          shipping_address: {
            city: formData.city || "Dubai",
            country_code: "AE",
            first_name: formData.name.split(" ")[0] || "Customer",
            last_name: formData.name.split(" ").slice(1).join(" ") || "User",
            line1: formData.address || "Dubai, UAE",
            line2: "",
            phone_number: withDialCode(formData.phone),
            region: formData.state || "Dubai",
          },
          items: cartItems.map((item) => ({
            name: item.name,
            type: "Physical",
            reference_id: item._id,
            sku: item._id,
            quantity: item.quantity,
            unit_price: {
              amount: item.price,
              currency: "AED",
            },
            total_amount: {
              amount: item.price * item.quantity,
              currency: "AED",
            },
          })),
          merchant_url: {
            success: `${window.location.origin}${getLocalizedPath("/payment/success")}?orderId=${orderId}&payment_method=tamara&amount=${finalTotal}`,
            failure: `${window.location.origin}${getLocalizedPath("/payment/cancel")}?orderId=${orderId}&payment_method=tamara`,
            cancel: `${window.location.origin}${getLocalizedPath("/payment/cancel")}?orderId=${orderId}&payment_method=tamara`,
            notification: `${config.API_URL}/api/payment/tamara/webhook`,
          },
        }

        const axiosConfig = {}
        if (token) {
          axiosConfig.headers = { Authorization: `Bearer ${token}` }
        }

        const response = await axios.post(`${config.API_URL}/api/payment/tamara/checkout`, tamaraPayload, axiosConfig)
        const paymentUrl = response.data?.checkout_url || response.data?.payment_url
        if (paymentUrl) {
          showPaymentLink(paymentUrl, orderId)
        } else {
          throw new Error("Payment URL not received from Tamara")
        }
      }
    } catch (error) {
      setError(
        error.response?.data?.message ||
          // The payment endpoints report failures as `error`, the order endpoints as
          // `message`. Without both, a real reason becomes "Request failed with status
          // code 400" on screen.
          error.response?.data?.error ||
          error.message ||
          "Failed to process order/payment. Please try again.",
      )
      setLoading(false)
      return false
    }
    return false
  }

  // The payment link is made BEFORE the order is placed: as soon as the
  // checkout is ready, an order is created and MyFatoorah returns its link,
  // so the QR is already in the square when the shopper looks at it. Any
  // change to what the link depends on (cart, total, name, method) makes a
  // fresh order + link right away, after a short pause so typing and
  // quantity taps do not spam orders. Each fresh link is a new pending order
  // in the admin (and its stock stays moved) until it is cancelled there.
  const [paymentLinkSignature, setPaymentLinkSignature] = useState("")
  const wantedPaymentLinkSignature = JSON.stringify({
    items: (cartItems || []).map((item) => [item._id, item.quantity, getItemPrice(item)]),
    total: finalTotal,
    delivery: deliveryCharge,
    type: deliveryType,
    method: selectedPaymentMethod,
    coupon: coupon?.code || null,
    loyalty: loyaltyPointsToRedeem,
    referral: referralRewardId,
    name: formData.name,
    email: formData.email,
    phone: formData.phone,
    country: currentCountry?.code,
  })

  useEffect(() => {
    if (selectedPaymentMethod !== "myfatoorah") return
    if (deliveryBlocked) return
    if (!cartItems || cartItems.length === 0) return
    if (!finalTotal || finalTotal <= 0) return
    if (wantedPaymentLinkSignature === paymentLinkSignature) return
    const timer = setTimeout(async () => {
      const ok = await createOrderThenPay()
      if (ok) setPaymentLinkSignature(wantedPaymentLinkSignature)
    }, 1200)
    return () => clearTimeout(timer)
    // createOrderThenPay is re-created every render; the signature above is
    // the real trigger, and the closure is fresh whenever it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantedPaymentLinkSignature, paymentLinkSignature, deliveryBlocked])

  const handlePaymentMethodSelect = (paymentMethod) => {
    // Keep the visual selection as-is, but map tabby to card internally for processing
    setSelectedPaymentMethod(paymentMethod)

    // Cash has no payment link: drop the card link (and its signature) so the
    // square shows the cash message, and switching back to Card makes a fresh link.
    if (paymentMethod === "cod") {
      setPaymentLink(null)
      setPaymentLinkSignature("")
    }

    // For tracking purposes, use actual payment method (map tabby to card)
    const actualPaymentMethod = paymentMethod === "tabby" ? "card" : paymentMethod

    // Track add payment info event
    if (cartItems.length > 0) {
      const paymentChargesData = paymentChargesList[paymentMethod];
      const methodPaymentChargesTotal = paymentChargesData?.charges?.reduce((sum, charge) => sum + (Number(charge.amount) || 0), 0) || 0;
      const trackedTotal = cartTotal + deliveryCharge + methodPaymentChargesTotal - couponDiscount
      window.dataLayer = window.dataLayer || []
      window.dataLayer.push({
        event: "add_payment_info",
        ecommerce: {
          currency: "AED",
          value: trackedTotal,
          payment_type: actualPaymentMethod, // Use the actual payment method for tracking
          items: cartItems.map((item) => ({
            item_id: item._id,
            item_name: item.name,
            item_category: item.parentCategory?.name || item.category?.name || "Uncategorized",
            item_brand: item.brand?.name || "Unknown",
            price: getItemPrice(item),
            quantity: item.quantity,
          })),
        },
      })

      console.log("Add payment info tracked:", actualPaymentMethod) // For debugging
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (cartItems.length === 0) {
      setError("Your cart is empty")
      return
    }

    // Validate based on delivery type
    if (deliveryType === "home" && !validateHomeDelivery()) {
      return
    }

    if (deliveryType === "pickup" && !validatePickup()) {
      return
    }

    // Validate payment method
    if (!validatePayment()) {
      return
    }

    try {
      setLoading(true)
      setError(null)

      const token = localStorage.getItem("token")

      const orderData = {
        orderItems: cartItems.map((item) => {
          const orderItem = {
            name: item.name,
            image: item.image,
            // Persist the same effective unit price used for checkout totals.
            price: getItemPrice(item),
            quantity: item.quantity,
          }
          
          // Add color variation data if present
          if (item.selectedColorData) {
            orderItem.selectedColorIndex = item.selectedColorIndex
            orderItem.selectedColorData = {
              color: item.selectedColorData.color,
              image: item.selectedColorData.image,
              price: item.selectedColorData.price,
              offerPrice: item.selectedColorData.offerPrice,
              sku: item.selectedColorData.sku,
            }
          }
          
          // Add DOS/Windows variation data if present
          if (item.selectedDosData) {
            orderItem.selectedDosIndex = item.selectedDosIndex
            orderItem.selectedDosData = {
              dosType: item.selectedDosData.dosType,
              image: item.selectedDosData.image,
              price: item.selectedDosData.price,
              offerPrice: item.selectedDosData.offerPrice,
              sku: item.selectedDosData.sku,
            }
          }
          
          // Handle buyer protection items separately
          if (item.isProtection) {
            orderItem.isProtection = true
            orderItem.protectionFor = item.protectionFor
            orderItem.protectionData = item.protectionData?._id
          } else {
            orderItem.product = item._id
          }
          
          return orderItem
        }),
        itemsPrice: cartTotal,
        // The server recomputes the discount from this code -- it never trusts the
        // total we send -- so a coupon the shopper applied has to travel with the order
        // or it is silently lost and the two sides disagree on what is owed.
        couponCode: coupon?.code || undefined,
        referralRewardId: referralRewardId || undefined,
        loyaltyPointsRedeemed: loyaltyPointsToRedeem,
        shippingPrice: deliveryCharge, // Include delivery charge
        deliveryChargeId: deliveryType === "home" ? (fallbackDelivery?._id || undefined) : undefined,
        totalPrice: finalTotal, // Include delivery charge + COD fees
        deliveryType: deliveryType,
        paymentMethod: selectedPaymentMethod,
        customerNotes: customerNotes.trim() || undefined, // Only include if not empty
        // Dynamic payment charges
        paymentCharges: currentPaymentChargesData?.charges || [],
        currency: currentCountry?.currencyCode || "AED",
        currencySymbol: currentCountry?.currencySymbol || currentCountry?.currencyCode || "AED",
        // Lets the server enforce the country payment method rules.
        countryCode: currentCountry?.code,
        // The pixel cookies, so the server can report this sale to Meta as the
        // same person the browser pixel reported.
        metaAttribution: readMetaAttribution(),
      }

      const resolvedCustomerName =
        (formData.name || "").trim() ||
        (formData.email ? formData.email.split("@")[0] : "Valued Customer")

      if (deliveryType === "home") {
        orderData.shippingAddress = {
          name: resolvedCustomerName,
          email: formData.email.trim(),
          phone: formData.phone,
          address: formData.address,
          city: formData.city,
          state: formData.state,
          zipCode: formData.zipCode,
        }
        // For COD, billing address is same as shipping
        if (selectedPaymentMethod === "cod") {
          orderData.billingAddress = { ...orderData.shippingAddress }
        }
      } else if (deliveryType === "pickup") {
        const store = STORES.find((s) => s.storeId === pickupDetails.storeId)
        orderData.pickupDetails = {
          phone: pickupDetails.phone,
          // A collection has no shippingAddress, so the customer is recorded
          // here or the order has no record of who placed it.
          name: resolvedCustomerName,
          email: formData.email.trim(),
          location: store?.name || pickupDetails.location,
          storeId: pickupDetails.storeId,
          storeAddress: store?.address,
          storePhone: store?.phone,
        }
      }

      // Process payment
      const paymentResult = await processPayment(orderData)

      if (selectedPaymentMethod === "cod") {
        // For COD, order is created directly

        // Fire the GA4/Google Ads purchase event while the cart is still in
        // hand -- once clearCart() runs there is nothing left to report.
        pushPurchase({
          orderId: paymentResult?.order?._id,
          value: finalTotal,
          items: cartItems,
          paymentMethod: "cod",
          shipping: deliveryCharge,
          tax: 0, // VAT is included in the prices
          coupon: coupon?.code || null,
          currency: currentCountry?.currencyCode || "AED",
        })

        clearCart()
        // The order just spent points and queued more as pending, so the header balance
        // would otherwise show the pre-checkout figure. The redemption is cleared too, or
        // the next basket would open with points already applied.
        clearLoyaltyRedemption()
        refreshLoyaltyBalance()
        // The reward has been spent on this order. Clearing it stops the next basket
        // opening with a discount the customer no longer holds.
        clearReferralReward()
        refreshReferralSummary()
        localStorage.removeItem("guestInfo")
        localStorage.removeItem("savedShippingAddress")
        if (!token) {
          // Guest: redirect to GuestOrder page
          if (paymentResult && paymentResult.order && paymentResult.order._id) {
            navigate(
              getLocalizedPath(`/guest-order?success=true&orderId=${paymentResult.order._id}&email=${encodeURIComponent(formData.email)}`),
            )
          } else {
            navigate(getLocalizedPath(`/guest-order?success=true&email=${encodeURIComponent(formData.email)}`))
          }
        } else {
          // Logged-in user
          if (paymentResult && paymentResult.order && paymentResult.order._id) {
            navigate(getLocalizedPath(`/orders?success=true&orderId=${paymentResult.order._id}`))
          } else {
            navigate(getLocalizedPath(`/orders?success=true`))
          }
        }
      } else {
        // For other payment methods, redirect to payment gateway
        if (
          paymentResult &&
          (paymentResult.checkout_url ||
            paymentResult.payment_url ||
            paymentResult._links?.payment?.href ||
            paymentResult.paymentUrl)
        ) {
          const paymentUrl =
            paymentResult.checkout_url ||
            paymentResult.payment_url ||
            paymentResult._links?.payment?.href ||
            paymentResult.paymentUrl
          showPaymentLink(paymentUrl, paymentResult?.order?._id)
        } else {
          throw new Error("Payment URL not received")
        }
      }
    } catch (error) {
      console.error("Error processing order:", error)
      setError(
        error.response?.data?.message ||
          // The payment endpoints report failures as `error`, the order endpoints as
          // `message`. Without both, a real reason becomes "Request failed with status
          // code 400" on screen.
          error.response?.data?.error ||
          error.message ||
          "Failed to process order. Please try again.",
      )
    } finally {
      setLoading(false)
    }
  }

  // The single "Place your order" action for the stacked layout. It runs the same checks
  // the old step flow enforced at each transition -- the step gate is gone, so card / Tabby
  // / Tamara (which go through createOrderThenPay and do NOT self-validate) must be gated
  // here, or an order could be created with a missing address or no payment method.
  const handlePlaceOrder = (e) => {
    if (e && typeof e.preventDefault === "function") e.preventDefault()
    if (cartItems.length === 0) {
      setError("Your cart is empty")
      return
    }
    if (!validatePayment()) return

    if (selectedPaymentMethod === "cod") {
      // handleSubmit runs the full home/pickup validation itself, then creates the COD
      // order directly -- exactly as the old step-3 "Place Order" button did.
      handleSubmit(e || { preventDefault() {} })
      return
    }

    if (!validateCheckoutDelivery()) {
      return
    }
    setError(null)
    createOrderThenPay()
  }

  // Guests can create an account from checkout; after signing up (and
  // verifying) they come straight back to this page instead of landing on
  // home. The return path travels in the route state to /register and is
  // forwarded to /verify-email, where the existing post-auth redirect reads it.
  const goToSignup = () => {
    navigate(getLocalizedPath("/register"), {
      state: { from: { pathname: location.pathname, search: location.search } },
    })
  }

  const openAddressModal = () => {
    setEditingAddressId(null)
    setAddressDetails((prev) => ({
      ...prev,
      name: prev.name || formData.name || "Home",
      phone: toUaeLocalDigits(formData.phone) || toUaeLocalDigits(prev.phone) || "",
      address: prev.address || formData.address || "",
      city: prev.city || formData.city || "",
      state: prev.state || formData.state || "",
      zipCode: prev.zipCode || formData.zipCode || "",
      country: prev.country || formData.country || currentCountry?.name || "UAE",
    }))
    setShowAddressModal(true)
  }

  const handleEditAddressClick = (e, addr) => {
    e.stopPropagation()
    setEditingAddressId(addr._id)
    setAddressDetails({
      name: addr.name || "",
      phone: toUaeLocalDigits(addr.phone) || toUaeLocalDigits(formData.phone) || "",
      address: addr.address || "",
      city: addr.city || "",
      state: addr.state || "",
      zipCode: addr.zipCode || "",
      country: addr.country || currentCountry?.name || "UAE",
      isDefault: addr.isDefault || false,
    })
    setShowAddressModal(true)
  }

  // Update handleAddressModalSubmit to only save to localStorage for guests, and always update formData
  const handleAddressModalSubmit = async (e) => {
    e.preventDefault()
    const newAddress = {
      address: addressDetails.address,
      city: addressDetails.city,
      state: addressDetails.state,
      zipCode: addressDetails.zipCode,
      country: addressDetails.country || currentCountry?.name || "UAE",
    }

    if (user) {
      try {
        const token = localStorage.getItem("token")
        const payload = {
          name: addressDetails.name || "Home",
          phone: addressDetails.phone || formData.phone || user.phone || "",
          email: formData.email || user.email || "",
          address: addressDetails.address,
          city: addressDetails.city,
          state: addressDetails.state,
          zipCode: addressDetails.zipCode,
          country: addressDetails.country || currentCountry?.name || "UAE",
          isDefault: addressDetails.isDefault,
        }
        
        let response
        if (editingAddressId) {
          response = await axios.put(`${config.API_URL}/api/users/addresses/${editingAddressId}`, payload, {
            headers: { Authorization: `Bearer ${token}` },
          })
        } else {
          response = await axios.post(`${config.API_URL}/api/users/addresses`, payload, {
            headers: { Authorization: `Bearer ${token}` },
          })
        }
        setSavedAddresses(response.data)
      } catch (err) {
        // ignore/handle error
      }
    }

    const resolvedModalPhone = clampUaePhone(addressDetails.phone)

    setFormData((prev) => ({
      ...prev,
      ...newAddress,
      name: prev.name || addressDetails.name || "",
      phone: resolvedModalPhone || prev.phone || "",
    }))

    // Only save to localStorage if not logged in
    if (!user) {
      localStorage.setItem(
        "savedShippingAddress",
        JSON.stringify({
          ...formData,
          ...newAddress,
          name: formData.name || addressDetails.name || "",
          phone: resolvedModalPhone || formData.phone || "",
        }),
      )
    }
    setShowAddressModal(false)
    setEditingAddressId(null)
    // Do NOT advance step here; let main form handle it
  }

  // In handleContinueToSummary, always save address/phone to backend for logged-in users when deliveryType is 'home'
  const handleContinueToSummary = async (e) => {
    e.preventDefault()
    if (!validateCheckoutDelivery()) {
      return
    }
    if (deliveryType === "home") {
      // Save to backend if logged in
      if (user) {
        try {
          const token = localStorage.getItem("token")
          const payload = {
            phone: formData.phone,
            address: {
              street: formData.address,
              city: formData.city,
              state: formData.state,
              zipCode: formData.zipCode,
              country: formData.country || currentCountry?.name || "UAE",
            },
          }
          await axios.put(`${config.API_URL}/api/users/profile`, payload, {
            headers: { Authorization: `Bearer ${token}` },
          })
        } catch (err) {
          // Optionally show error
        }
      }
    } else if (deliveryType === "pickup") {
      // Optionally, save phone to backend if logged in
      if (user && pickupDetails.phone) {
        try {
          const token = localStorage.getItem("token")
          const payload = { phone: pickupDetails.phone }
          await axios.put(`${config.API_URL}/api/users/profile`, payload, {
            headers: { Authorization: `Bearer ${token}` },
          })
        } catch (err) {
          // Optionally show error
        }
      }
    }
    setError(null)
    // Edited from the folded section on the payment step: stay there and fold it up.
    if (step === 3) {
      setOpenReviewStep(null)
      return
    }
    setStep(2)
  }

  const handleContinueToPayment = () => {
    setStep(3)
  }

  // Save the delivery section of the stacked accordion: validate the essentials, run the
  // existing backend save, then close this section and return to the review-only view.
  const handleSaveDelivery = (e) => {
    if (e && typeof e.preventDefault === "function") e.preventDefault()
    if (!validateCheckoutDelivery()) {
      return
    }
    setError(null)
    // Reuse the existing side effects (saves phone/address to the profile for logged-in
    // users). It re-validates the same way and its internal setStep is harmless here.
    handleContinueToSummary(e || { preventDefault() {} })
    setShowAddressList(false)
    closeSection(1)
  }

  const handleStoreSelection = (store) => {
    setPickupDetails({
      ...pickupDetails,
      storeId: store.storeId,
      location: store.name,
    })
    setSelectedStore(store)
  }

  const toggleShowAllItems = () => {
    setShowAllItems(!showAllItems)
  }

  useEffect(() => {
    // Load address from localStorage if available
    const savedAddress = localStorage.getItem("savedShippingAddress")
    if (savedAddress) {
      const parsed = JSON.parse(savedAddress)
      setFormData((prev) => ({ ...prev, ...parsed }))
    }
  }, [])

  useEffect(() => {
    if (!user) {
      const guestInfo = localStorage.getItem("guestInfo")
      if (guestInfo) {
        try {
          const parsed = JSON.parse(guestInfo)
          setFormData((prev) => ({
            ...prev,
            name: parsed.name || prev.name,
            email: parsed.email || prev.email,
            phone: parsed.phone || prev.phone,
          }))
          setPickupDetails((prev) => ({
            ...prev,
            phone: prev.phone || parsed.phone || "",
          }))
        } catch { }
      }
      // Missing details are NOT auto-opened any more: the invoice panel says
      // "No delivery address selected yet" and the shopper opens step 1 with
      // its Edit link (or "Type your name"). Place your order still opens it
      // for them when validation fails.
    }
  }, [user])

  // On mount, check for step query param
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const stepParam = Number.parseInt(params.get("step"), 10)
    if ([1, 2, 3].includes(stepParam)) {
      setStep(stepParam)
    }
  }, [location.search])

  // Fetch user profile and pre-fill address/phone if logged in
  useEffect(() => {
    const fetchUserProfile = async () => {
      if (user) {
        try {
          const token = localStorage.getItem("token")
          const { data } = await axios.get(`${config.API_URL}/api/users/profile`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          
          const userAddresses = data.addresses || []
          setSavedAddresses(userAddresses)

          const defaultAddr = userAddresses.find((a) => a.isDefault) || userAddresses[0]

          // Where a returning shopper lands. The address that will actually be used
          // is the default one, so that is the one judged complete -- any address on
          // file is not the same thing as the one checkout is about to use. If it is
          // missing, the invoice panel says so and the shopper opens step 1 with
          // its Edit link; nothing pops open on its own.

          // Fill formData and pickupDetails.phone
          setFormData((prev) => ({
            ...prev,
            name: defaultAddr?.name || data.name || prev.name,
            email: defaultAddr?.email || data.email || prev.email,
            phone: defaultAddr?.phone || data.phone || prev.phone || "",
            address: defaultAddr ? defaultAddr.address : (data.address?.street || prev.address || ""),
            city: defaultAddr ? defaultAddr.city : (data.address?.city || prev.city || ""),
            state: defaultAddr ? defaultAddr.state : (data.address?.state || prev.state || ""),
            zipCode: defaultAddr ? defaultAddr.zipCode : (data.address?.zipCode || prev.zipCode || ""),
            country: currentCountry?.name || defaultAddr?.country || data.address?.country || prev.country || "UAE",
          }))
          setPickupDetails((prev) => ({
            ...prev,
            phone: defaultAddr?.phone || data.phone || prev.phone || "",
          }))
        } catch (err) {
          // ignore error
        }
      }
    }
    fetchUserProfile()
  }, [user])

  // Sync phone number between forms when switching delivery type
  useEffect(() => {
    if (deliveryType === "pickup" && !pickupDetails.phone && formData.phone) {
      setPickupDetails((prev) => ({ ...prev, phone: formData.phone }))
    } else if (deliveryType === "home" && !formData.phone && pickupDetails.phone) {
      setFormData((prev) => ({ ...prev, phone: pickupDetails.phone }))
    }
  }, [deliveryType])

  // Switching to pickup with no store chosen yet auto-selects the first available store, so
  // the shopper lands on a usable selection instead of an empty picker.
  useEffect(() => {
    if (deliveryType !== "pickup" || pickupDetails.storeId) return
    const first = STORES.find((s) => s.visible !== false)
    if (first) handleStoreSelection(first)
    // handleStoreSelection is stable within a render; re-running on its identity is unwanted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliveryType])

  const bounceStyle = {
    animation: "bounce 1s infinite",
  }

  // Track begin_checkout event
  useEffect(() => {
    if (cartItems.length > 0) {
      window.dataLayer = window.dataLayer || []
      window.dataLayer.push({
        event: "begin_checkout",
        ecommerce: {
          currency: "AED",
          value: finalTotal,
          coupon: coupon?.code || undefined,
          items: cartItems.map((item) => ({
            item_id: item._id,
            item_name: item.name,
            item_category: item.parentCategory?.name || item.category?.name || "Uncategorized",
            item_brand: item.brand?.name || "Unknown",
            price: getItemPrice(item),
            quantity: item.quantity,
          })),
        },
      })

      console.log("Begin checkout tracked, total:", finalTotal) // For debugging
    }
  }, []) // Run only once when component mounts

  if (cartItems.length === 0) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 text-center">
        <h2 className="text-2xl font-bold mb-4"><TranslatedText>Your cart is empty</TranslatedText></h2>
        <p className="text-gray-600 mb-6"><TranslatedText>Add some items to your cart before checkout.</TranslatedText></p>
        <button onClick={() => navigate(getLocalizedPath("/"))} className="bg-[#dfa742] hover:bg-[#c99535] text-black font-bold rounded-full px-6 py-2.5 shadow-md shadow-[#dfa742]/20 transition-all">
          <TranslatedText>Continue Shopping</TranslatedText>
        </button>
      </div>
    )
  }

  // Determine which items to show (exclude protections)
  const itemsToShow = showAllItems ? regularCartItems : regularCartItems.slice(0, 2)
  const remainingItemsCount = regularCartItems.length - 2

  // ---- The three steps' bodies, as functions so the payment step can show the first
  //      two folded up and still editable. `inline` swaps the navigation buttons for
  //      Save/Done and drops what the folded section already shows.
  // Desktop only. On a phone the same choice sits above the section header as a
  // pair of buttons, and showing both meant the control moved and changed shape
  // depending on whether the section happened to be open.
  const renderDeliveryTypeRadios = () => (
              <div className="hidden md:flex gap-8 mb-6">
                <label className="flex items-center cursor-pointer">
                  <input
                    type="radio"
                    name="deliveryType"
                    value="home"
                    checked={deliveryType === "home"}
                    onChange={() => setDeliveryType("home")}
                    className="accent-[#dfa742] mr-2"
                  />
                  <span className="font-semibold text-sm"><TranslatedText>Home Delivery</TranslatedText></span>
                </label>
                <label className="flex items-center cursor-pointer">
                  <input
                    type="radio"
                    name="deliveryType"
                    value="pickup"
                    checked={deliveryType === "pickup"}
                    onChange={() => setDeliveryType("pickup")}
                    className="accent-[#dfa742] mr-2"
                  />
                  <span className="font-semibold text-sm"><TranslatedText>Collect From Store</TranslatedText></span>
                </label>
              </div>
  )

  const renderShippingForm = (inline = false, hideActions = false) => (
    <>
                  {deliveryType === "home" && (
                    <form onSubmit={handleContinueToSummary}>
                      <h3 className="font-bold text-sm mb-3"><TranslatedText>Contact Details</TranslatedText></h3>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                        <div>
                          <label className="block text-xs font-medium mb-1"><TranslatedText>Full Name</TranslatedText> *</label>
                          <input
                            type="text"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            placeholder="Enter your full name"
                            className="w-full border rounded-lg px-3 py-2 text-sm"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">
                            <TranslatedText>E-mail</TranslatedText> {user ? "*" : <span className="text-gray-400 font-normal">(Optional)</span>}
                          </label>
                          <input
                            type="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder="your@email.com (optional)"
                            className="w-full border rounded-lg px-3 py-2 text-sm"
                            required={Boolean(user)}
                          />
                        </div>
                        <div>
                          <label className="block -mt-2 text-sm font-medium mb-2 ">
                            <TranslatedText>Phone number</TranslatedText> {user ? "*" : <span className="text-xs text-gray-400 font-normal">(Optional)</span>}
                          </label>
                          <PhoneInput
                            {...UAE_PHONE_INPUT_PROPS}
                            value={withDialCode(formData.phone) || "+971"}
                            onChange={(value) => setFormData({ ...formData, phone: clampUaePhone(value) })}
                            className="w-full -mt-2 rounded-lg px-3 py-2 text-sm"
                            placeholder="+971 50 123 4567"
                          />
                        </div>
                      </div>

                      {!formData.address && (!user || savedAddresses.length === 0) && (
                        <div className="mb-4">
                          <button
                            type="button"
                            onClick={openAddressModal}
                            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed border-[#dfa742] bg-amber-50/40 px-4 py-2.5 text-sm font-bold text-[#8f641e] hover:bg-amber-50 transition-colors"
                          >
                            <Plus size={16} />
                            <TranslatedText>{user ? "Add Delivery Address" : "Add Delivery Address (Optional)"}</TranslatedText>
                          </button>
                        </div>
                      )}

                      {/* Amazon-style address block: only the chosen address shows; "Change"
                          reveals the full list to pick another, edit, or add one. */}
                      {user && savedAddresses.length > 0 && (
                        <div className="mb-4">
                          {!showAddressList ? (
                            <>
                              <div className="mb-2 flex items-center justify-between">
                                <h4 className="text-sm font-bold text-gray-900">
                                  <TranslatedText>Delivery address</TranslatedText>
                                </h4>
                                <button
                                  type="button"
                                  onClick={() => setShowAddressList(true)}
                                  className="text-sm font-bold text-[#b38743] hover:text-[#dfa742] hover:underline"
                                >
                                  <TranslatedText>Change / Edit</TranslatedText>
                                </button>
                              </div>
                              {(() => {
                                const selectedAddr =
                                  savedAddresses.find(
                                    (a) => a.address === formData.address && a.city === formData.city,
                                  ) || savedAddresses[0]
                                if (!selectedAddr) return null
                                return (
                                  <div className="flex items-start gap-3 rounded-2xl border-2 border-[#dfa742] bg-amber-50/40 p-4">
                                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-[#dfa742]">
                                      <span className="h-2.5 w-2.5 rounded-full bg-[#dfa742]" />
                                    </span>
                                    <div className="min-w-0">
                                      <p className="font-bold text-gray-900">{selectedAddr.name}</p>
                                      <p className="text-sm text-gray-700">
                                        {[selectedAddr.address, selectedAddr.city, selectedAddr.state, selectedAddr.country]
                                          .filter(Boolean)
                                          .join(", ")}
                                      </p>
                                      {selectedAddr.phone && (
                                        <p className="text-sm text-gray-700">
                                          <TranslatedText>Phone number:</TranslatedText> {selectedAddr.phone}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                )
                              })()}
                            </>
                          ) : (
                            <>
                              <h4 className="mb-3 text-sm font-bold text-gray-900">
                                <TranslatedText>Delivery addresses</TranslatedText> ({savedAddresses.length})
                              </h4>
                              <div className="space-y-1">
                                {savedAddresses.map((addr) => {
                                  const isSelected = formData.address === addr.address && formData.city === addr.city
                                  return (
                                    <label
                                      key={addr._id}
                                      className="flex cursor-pointer items-start gap-3 rounded-lg p-2 hover:bg-gray-50"
                                    >
                                      <input
                                        type="radio"
                                        name="deliveryAddress"
                                        checked={isSelected}
                                        onChange={() => {
                                          setFormData((prev) => ({
                                            ...prev,
                                            address: addr.address,
                                            city: addr.city,
                                            state: addr.state,
                                            zipCode: addr.zipCode,
                                            country: addr.country || currentCountry?.name || "UAE",
                                          }))
                                          // Amazon collapses back to the chosen address once picked.
                                          setShowAddressList(false)
                                        }}
                                        className="mt-1 h-4 w-4 shrink-0 accent-[#dfa742]"
                                      />
                                      <div className="min-w-0">
                                        <p className="font-bold text-gray-900">{addr.name}</p>
                                        <p className="text-sm text-gray-700">
                                          {[addr.address, addr.city, addr.state, addr.country].filter(Boolean).join(", ")}
                                        </p>
                                        {addr.phone && (
                                          <p className="text-sm text-gray-700">
                                            <TranslatedText>Phone number:</TranslatedText> {addr.phone}
                                          </p>
                                        )}
                                        <div className="mt-1 flex items-center gap-2 text-sm">
                                          <button
                                            type="button"
                                            onClick={(e) => handleEditAddressClick(e, addr)}
                                            className="font-bold text-[#b38743] hover:text-[#dfa742] hover:underline"
                                          >
                                            <TranslatedText>Edit address</TranslatedText>
                                          </button>
                                        </div>
                                      </div>
                                    </label>
                                  )
                                })}
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAddressId(null)
                                  setAddressDetails({
                                    name: formData.name || "",
                                    phone: toUaeLocalDigits(formData.phone) || "",
                                    address: "",
                                    zip: "",
                                    country: currentCountry?.name || "UAE",
                                    state: "",
                                    city: "",
                                    isDefault: false,
                                  })
                                  setShowAddressModal(true)
                                }}
                                className="mt-3 flex items-center gap-1.5 text-sm font-bold text-[#b38743] hover:text-[#dfa742] hover:underline"
                              >
                                <Plus size={16} />
                                <TranslatedText>Add a new delivery address</TranslatedText>
                              </button>
                            </>
                          )}
                        </div>
                      )}

                      {formData.address && (!user || savedAddresses.length === 0) && (
                        <div className="mb-4 bg-gray-50 p-3 rounded-lg">
                          <h4 className="font-semibold mb-1"><TranslatedText>Shipping Address</TranslatedText></h4>
                          <div className="text-gray-700">{formData.address}</div>
                          <div className="text-gray-700">
                            {formData.city}, {formData.state} {formData.zipCode}
                          </div>
                          <button
                            type="button"
                            onClick={openAddressModal}
                            className="text-[#b38743] hover:text-[#dfa742] font-semibold text-sm mt-2 mr-4"
                          >
                            <TranslatedText>Edit Address</TranslatedText>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFormData((prev) => ({
                                ...prev,
                                address: "",
                                city: "",
                                state: "",
                                zipCode: "",
                              }))
                              localStorage.removeItem("savedShippingAddress")
                            }}
                            className="text-red-500 text-sm mt-2"
                          >
                            <TranslatedText>Remove Address</TranslatedText>
                          </button>
                        </div>
                      )}

                      {!hideActions && (
                      <div className="mt-8 flex gap-4 ">
                        {!inline && (
                          <button
                            type="button"
                            onClick={() => navigate("/cart")}
                            className="flex-1 border border-gray-300 hover:bg-gray-100 text-gray-700 bg-red-500 font-semibold lg:py-3 lg:px-6 py-2 px-3 rounded-lg transition duration-300"
                          >
                            <TranslatedText>Back to Cart</TranslatedText>
                          </button>
                        )}
                        <button
                          type="submit"
                          className="flex-1 bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] hover:brightness-105 text-black font-bold lg:py-3 lg:px-6 py-2.5 px-3 rounded-full shadow-md shadow-[#dfa742]/20 transition-all"
                        >
                          {inline ? (
                            <TranslatedText>Save changes</TranslatedText>
                          ) : (
                            <>
                              <span className="block lg:hidden"><TranslatedText>Continue Summary</TranslatedText></span> {/* Mobile */}
                              <span className="hidden lg:block"><TranslatedText>Continue to Summary</TranslatedText></span> {/* Desktop */}
                            </>
                          )}
                        </button>
                      </div>
                      )}
                    </form>
                  )}

                  {deliveryType === "pickup" && (
                    <form onSubmit={handleContinueToSummary}>
                      <h3 className="font-bold text-sm mb-3"><TranslatedText>Where do you want to pick up?</TranslatedText></h3>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                        <div>
                          <label className="block text-xs font-medium mb-1">
                            <TranslatedText>Full Name</TranslatedText> {!user && "*"}
                          </label>
                          <input
                            type="text"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            placeholder="Enter your full name"
                            className="w-full border rounded-lg px-3 py-2 text-sm"
                            required={!user}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">
                            <TranslatedText>E-mail</TranslatedText> {user ? "*" : <span className="text-gray-400 font-normal">(Optional)</span>}
                          </label>
                          <input
                            type="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder="your@email.com (optional)"
                            className="w-full border rounded-lg px-3 py-2 text-sm"
                            required={Boolean(user)}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">
                            <TranslatedText>Phone number</TranslatedText> {user ? "*" : <span className="text-gray-400 font-normal">(Optional)</span>}
                          </label>
                          <PhoneInput
                            {...UAE_PHONE_INPUT_PROPS}
                            value={withDialCode(pickupDetails.phone) || "+971"}
                            onChange={(value) => setPickupDetails({ ...pickupDetails, phone: clampUaePhone(value) })}
                            className="w-full border rounded-lg px-3 py-2 text-sm"
                            placeholder="+971 50 123 4567"
                          />
                        </div>
                      </div>

                      {/* Desktop only -- the phone picks its branch above the
                          header, where the map fits and the cards are sized for
                          a narrow screen. */}
                      <div className="mb-4 hidden md:block">
                        <h4 className="font-semibold mb-4 flex items-center gap-2">
                          <MapPin className="h-5 w-5 text-[#dfa742]" />
                          <TranslatedText>Select Store</TranslatedText> *
                        </h4>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                          {/* Store Selection */}
                          <div className="space-y-4">
                            {STORES.filter(store => store.visible !== false).map((store) => (
                              <div
                                key={store.storeId}
                                className={`border rounded-xl p-4 cursor-pointer transition-all ${pickupDetails.storeId === store.storeId
                                    ? "border-[#dfa742] bg-amber-50/50"
                                    : "border-gray-200 hover:border-gray-300"
                                  }`}
                              >
                                <label className="flex items-start gap-3 cursor-pointer">
                                  <input
                                    type="radio"
                                    name="store"
                                    checked={pickupDetails.storeId === store.storeId}
                                    onChange={() => handleStoreSelection(store)}
                                    className="mt-1 accent-[#dfa742]"
                                  />
                                  <div className="flex-1">
                                    <div className="font-semibold text-gray-900">{store.name}</div>
                                    <div className="text-sm text-gray-600 mt-1 leading-relaxed">{store.address}</div>
                                    <div className="text-sm text-[#b38743] mt-2 font-bold">{store.phone}</div>
                                  </div>
                                </label>
                              </div>
                            ))}
                          </div>

                          {/* Map Display */}
                          <div className="lg:sticky lg:top-4">
                            {selectedStore ? (
                              <div className="border rounded-lg overflow-hidden">
                                <div className="bg-gray-50 p-3 border-b">
                                  <h5 className="font-semibold text-gray-900">{selectedStore.name}</h5>
                                  <p className="text-sm text-gray-600 mt-1">{selectedStore.phone}</p>
                                </div>
                                <div className="h-64">
                                  <iframe
                                    className="w-full h-full border-0"
                                    src={selectedStore.mapEmbedUrl}
                                    loading="lazy"
                                    allowFullScreen
                                    referrerPolicy="no-referrer-when-downgrade"
                                    title={`Map of ${selectedStore.name}`}
                                  ></iframe>
                                </div>
                              </div>
                            ) : (
                              <div className="border rounded-lg h-80 flex items-center justify-center bg-gray-50">
                                <div className="text-center text-gray-500">
                                  <MapPin className="h-12 w-12 mx-auto mb-3 text-gray-400" />
                                  <p className="font-medium"><TranslatedText>Select a store to view location</TranslatedText></p>
                                  <p className="text-sm"><TranslatedText>Choose from the stores on the left</TranslatedText></p>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {!hideActions && (
                      <button
                        type="submit"
                        className="bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] hover:brightness-105 text-black font-bold rounded-full px-8 py-2.5 shadow-md shadow-[#dfa742]/20 disabled:opacity-50 transition-all"
                        disabled={
                          !pickupDetails.storeId ||
                          (user ? !formData.email || !pickupDetails.phone : !String(formData.name || "").trim())
                        }
                      >
                        {inline ? <TranslatedText>Save changes</TranslatedText> : <TranslatedText>Continue</TranslatedText>}
                      </button>
                      )}
                    </form>
                  )}
    </>
  )

  const renderSummaryContent = (inline = false, hideActions = false) => (
    <div>
                  {/* Inline on the payment step the delivery details already sit in the
                      section above, so only the notes are repeated. */}
                  {!inline && (
                    <>
                  <h3 className="font-bold text-sm mb-3"><TranslatedText>Order Summary</TranslatedText></h3>
                  <div className="mb-4">
                    <h4 className="font-semibold mb-2"><TranslatedText>Delivery Details</TranslatedText></h4>
                    {deliveryType === "home" ? (
                      <div className="bg-gray-50 p-3 rounded-lg">
                        <div className="font-medium"><TranslatedText>Home Delivery</TranslatedText></div>
                        <div className="text-sm text-gray-600 mt-1">
                          {formData.name && <div>{formData.name}</div>}
                          <div>{formData.email}</div>
                          <div>{withDialCode(formData.phone)}</div>
                          <div>{formData.address}</div>
                          <div>
                            {formData.city}, {formData.state} {formData.zipCode}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-amber-50/70 border border-amber-200/80 p-3.5 rounded-xl">
                        <div className="font-bold text-amber-950 flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-amber-600" />
                          <TranslatedText>Collect From Store</TranslatedText>
                        </div>
                        <p className="text-xs text-amber-800 mt-1 mb-2 font-medium">
                          Please note: You will collect this order directly from the store branch below:
                        </p>
                        <div className="text-sm text-gray-700 bg-white/90 p-2.5 rounded-lg border border-amber-100">
                          <div><TranslatedText>Phone:</TranslatedText> {withDialCode(pickupDetails.phone)}</div>
                          {selectedStore && (
                            <>
                              <div className="font-bold text-gray-900 mt-2">{selectedStore.name}</div>
                              <div className="text-xs text-gray-600 mt-0.5">{selectedStore.address}</div>
                              <div className="text-xs text-[#b38743] font-bold mt-1">📞 {selectedStore.phone}</div>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                    </>
                  )}

                  <div className="mb-4">
                    <h4 className="font-semibold mb-2"><TranslatedText>Order Notes (Optional)</TranslatedText></h4>
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <label className="block text-xs font-medium mb-2"><TranslatedText>Add a note to your order:</TranslatedText></label>
                      <textarea
                        value={customerNotes}
                        onChange={(e) => setCustomerNotes(e.target.value)}
                        className="w-full border rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#dfa742] focus:border-[#dfa742]"
                        rows="3"
                        placeholder="Special delivery instructions, gift message, or any other notes..."
                        maxLength="500"
                      />
                      <div className="text-xs text-gray-500 mt-1">{customerNotes.length}/500 characters</div>
                    </div>
                  </div>

                  {!hideActions && (inline ? (
                    <button
                      type="button"
                      onClick={() => setOpenReviewStep(null)}
                      className="bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] hover:brightness-105 text-black font-bold rounded-full shadow-md shadow-[#dfa742]/20 px-8 py-2.5 transition-all"
                    >
                      <TranslatedText>Done</TranslatedText>
                    </button>
                  ) : (
                    <div className="flex gap-4">
                      <button
                        onClick={() => setStep(1)}
                        className="border border-gray-300 text-gray-700 rounded-full px-6 py-2.5"
                      >
                        <TranslatedText>Back</TranslatedText>
                      </button>
                      <button
                        onClick={handleContinueToPayment}
                        className="bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] hover:brightness-105 text-black font-bold rounded-full shadow-md shadow-[#dfa742]/20 px-8 py-2.5 transition-all"
                      >
                        <TranslatedText>Continue to Payment</TranslatedText>
                      </button>
                    </div>
                  ))}
    </div>
  )

  // One-line readbacks for the folded sections on the payment step.
  // The collapsed delivery card: the two delivery choices as radio pills (the picked one
  // filled) plus the chosen address / store on the line below -- a readback, not a control;
  // tapping the card (or "Change") reopens the section to edit it.
  const deliveryDetailLine =
    deliveryType === "home"
      ? formData.address
        ? [formData.address, formData.city, formData.state, formData.country].filter(Boolean).join(", ")
        : "No delivery address selected yet"
      : selectedStore
        ? [selectedStore.name, selectedStore.address].filter(Boolean).join(" · ")
        : "No pickup store selected yet"
  const deliveryRadioDot = (active) => (
    <span
      className={`grid h-4 w-4 place-items-center rounded-full border-2 ${active ? "border-[#dfa742]" : "border-gray-300"}`}
    >
      {active && <span className="h-2 w-2 rounded-full bg-[#dfa742]" />}
    </span>
  )
  // The Home Delivery / Pickup toggle, shown in the collapsed card too. It uses clickable
  // spans (not inputs) so it stays valid inside the section-header button; stopPropagation
  // keeps a tap from also toggling the accordion.
  const selectDelivery = (type) => (e) => {
    e.stopPropagation()
    setDeliveryType(type)
    if (type === "pickup") setShowStorePicker(true)
  }

  // Phone: two buttons on their own full-width row under the header, the same
  // shape and height as the Add to Cart / Buy Now pair on the product page.
  // Real buttons, because out here they are not nested inside the header button.
  const deliveryTypeButtons = (
    <div className="md:hidden">
      <div className="flex items-stretch gap-2" role="radiogroup" aria-label="Delivery method">
        {[
          { type: "home", label: "Home Delivery" },
          { type: "pickup", label: "Collect From Store" },
        ].map(({ type, label }) => (
          <button
            key={type}
            type="button"
            role="radio"
            aria-checked={deliveryType === type}
            onClick={selectDelivery(type)}
            className={`flex h-12 flex-1 items-center justify-center rounded-xl border-2 px-2 text-center text-sm font-bold leading-tight transition-all ${
              deliveryType === type
                ? "border-[#dfa742] bg-[#dfa742] text-black shadow-sm"
                : "border-gray-300 bg-white text-gray-700"
            }`}
          >
            <TranslatedText>{label}</TranslatedText>
          </button>
        ))}
      </div>

      {/* Choosing collection raises the question "from where?" immediately, so
          the branch is picked here rather than only inside the opened section.
          These are the same store cards the opened section uses, driven by the
          same handleStoreSelection -- one picker in two places, not two pickers
          that can disagree. Done closes the panel; the chosen branch stays on
          the section header summary underneath. */}
      {deliveryType === "pickup" && showStorePicker && (
        <div className="mt-2 space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-gray-500">
            <MapPin className="h-4 w-4 text-[#dfa742]" />
            <TranslatedText>Collect from</TranslatedText>
          </p>

          {STORES.filter((store) => store.visible !== false).map((store) => (
            <div
              key={store.storeId}
              className={`rounded-xl border-2 p-3 transition-all ${
                pickupDetails.storeId === store.storeId
                  ? "border-[#dfa742] bg-amber-50/50"
                  : "border-gray-200 bg-white"
              }`}
            >
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="radio"
                  name="store-mobile"
                  checked={pickupDetails.storeId === store.storeId}
                  onChange={() => handleStoreSelection(store)}
                  className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[#dfa742]"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-gray-900">{store.name}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-gray-600">{store.address}</span>
                  <span className="mt-1 block text-xs font-bold text-[#b38743]">{store.phone}</span>
                </span>
              </label>
            </div>
          ))}

          {/* The map of whichever branch is selected. An address alone does not
              tell anyone whether a branch is the one near them; the map does it
              at a glance. */}
          {selectedStore?.mapEmbedUrl && (
            <div className="overflow-hidden rounded-lg border-2 border-gray-200">
              <iframe
                className="h-48 w-full border-0"
                src={selectedStore.mapEmbedUrl}
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
                title={`Map of ${selectedStore.name}`}
              />
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${selectedStore.name} ${selectedStore.address}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block border-t border-gray-200 bg-white px-3 py-2.5 text-center text-sm font-bold text-[#b38743] hover:text-[#dfa742]"
              >
                <TranslatedText>Get directions</TranslatedText>
              </a>
            </div>
          )}

          {selectedStore && (
            <button
              type="button"
              onClick={() => {
                setShowStorePicker(false)
                closeSection(1)
              }}
              className="h-12 w-full rounded-full bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] text-base font-bold text-black transition-all hover:brightness-105 shadow-md shadow-[#dfa742]/20"
            >
              <TranslatedText>Done</TranslatedText>
            </button>
          )}
        </div>
      )}
    </div>
  )

  const deliveryTypeToggle = (
    <>
      {/* Desktop keeps the inline radios it has always had. */}
      <span className="hidden flex-wrap items-center gap-x-5 gap-y-1 md:flex">
        <span
          onClick={selectDelivery("home")}
          className={`inline-flex cursor-pointer items-center gap-1.5 font-semibold ${deliveryType === "home" ? "text-gray-900" : "text-gray-500"}`}
        >
          {deliveryRadioDot(deliveryType === "home")}
          <TranslatedText>Home Delivery</TranslatedText>
        </span>
        <span
          onClick={selectDelivery("pickup")}
          className={`inline-flex cursor-pointer items-center gap-1.5 font-semibold ${deliveryType === "pickup" ? "text-gray-900" : "text-gray-500"}`}
        >
          {deliveryRadioDot(deliveryType === "pickup")}
          <TranslatedText>Collect From Store</TranslatedText>
        </span>
      </span>
    </>
  )
  const deliverySummaryNode = (
    <span className="block">
      {deliveryTypeToggle}
      {deliveryType === "home" && formData.name && (
        <span className="mt-1 block text-gray-600">
          <TranslatedText>Delivering to</TranslatedText> {formData.name}
        </span>
      )}
      <span className="mt-0.5 block truncate text-gray-500">{deliveryDetailLine}</span>
    </span>
  )
  const notesSummary = customerNotes.trim() ? `Note: ${customerNotes.trim()}` : "No order notes"
  // Everything that is not a product: where it goes and what to do on arrival,
  // restated here with a way straight back to whichever part is wrong. Payment
  // is not restated -- it is chosen right here, Card or Cash, with no
  // separate payment step to open.
  const orderDetailRows = [
    {
      step: 1,
      icon: MapPin,
      label: deliveryType === "home" ? "Delivering to" : "Collecting from",
      lines:
        deliveryType === "home"
          ? [formData.name, deliveryDetailLine, withDialCode(formData.phone), formData.email]
          : [selectedStore?.name, selectedStore?.address, withDialCode(pickupDetails.phone)],
      // No delivery step any more: Edit opens the address modal instead.
      onEdit: () => openAddressModal(),
    },
    {
      step: 2,
      icon: StickyNote,
      label: "Order note",
      lines: [customerNotes.trim() || "No order notes"],
    },
  ]

  const orderDetailsBlock = (
    <div className="mb-4 divide-y divide-gray-100 rounded-lg border border-gray-200">
      {orderDetailRows.map(({ step, icon: Icon, label, lines, onEdit }) => (
        <div key={step} className="flex items-start gap-2.5 px-3 py-2.5">
          <Icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#dfa742]" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              <TranslatedText>{label}</TranslatedText>
            </p>
            {lines.filter(Boolean).map((line, index) => (
              <p
                key={index}
                className={`${index === 0 ? "mt-0.5 font-medium text-gray-900" : "text-gray-600"} break-words text-xs leading-snug`}
              >
                {line}
              </p>
            ))}
          </div>
          <button
            type="button"
            onClick={onEdit || (() => editSection(step))}
            className="flex flex-shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs font-bold text-[#b38743] hover:text-[#dfa742] hover:bg-amber-50/60 transition-colors"
          >
            <Pencil size={12} />
            <TranslatedText>Edit</TranslatedText>
          </button>
        </div>
      ))}
      {/* Payment method — Card or Cash, picked right here in the invoice. */}
      <div className="px-3 py-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
          <TranslatedText>Payment method</TranslatedText>
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handlePaymentMethodSelect("myfatoorah")}
            className={`flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-all ${
              selectedPaymentMethod === "myfatoorah"
                ? "bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] text-black shadow-md shadow-[#dfa742]/20"
                : "border border-gray-300 bg-white text-gray-700 hover:border-[#dfa742]"
            }`}
          >
            <CreditCard size={15} />
            <TranslatedText>Card</TranslatedText>
          </button>
          <button
            type="button"
            onClick={() => handlePaymentMethodSelect("cod")}
            className={`flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-all ${
              selectedPaymentMethod === "cod"
                ? "bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] text-black shadow-md shadow-[#dfa742]/20"
                : "border border-gray-300 bg-white text-gray-700 hover:border-[#dfa742]"
            }`}
          >
            <Banknote size={15} />
            <TranslatedText>Cash</TranslatedText>
          </button>
        </div>
      </div>
    </div>
  )

  const paymentSummary =
    PAYMENT_METHODS.find((m) => m.id === selectedPaymentMethod)?.name || "Choose how you'd like to pay"

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 text-sm">
      <div className="mb-5 px-2 sm:px-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-3">
            {error && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">{error}</div>
            )}

            {/* Delivery details used to live here as step 1. It is gone: the only
                thing checkout asks for is the name, through "Type your name" in
                the review footer. Email and phone are optional, and an address is
                added through the address modal (invoice Edit / Place your order). */}

            {/* 2 — Order notes. Rendered only while the shopper is editing it. */}
            {isSectionOpen(2) && (
            <ReviewSection
              id="checkout-step-2"
              number="2"
              title={<TranslatedText>Delivery Notes / Delivery Instruction</TranslatedText>}
              summary={notesSummary}
              open={isSectionOpen(2)}
              onToggle={() => toggleSection(2)}
            >
              {renderSummaryContent(true, true)}
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => closeSection(2)}
                  className="w-full sm:w-auto bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] hover:brightness-105 text-black font-bold rounded-full shadow-md shadow-[#dfa742]/20 px-8 py-2.5 transition-all"
                >
                  <TranslatedText>Save &amp; continue</TranslatedText>
                </button>
              </div>
            </ReviewSection>
            )}

            {/* 3 — Payment method. Rendered only while the shopper is editing it. */}
            {isSectionOpen(3) && (
            <ReviewSection
              id="checkout-step-3"
              number="3"
              title={<TranslatedText>Payment method</TranslatedText>}
              summary={paymentSummary}
              open={isSectionOpen(3)}
              onToggle={() => toggleSection(3)}
            >
                  {/* Offers & rewards — coupon section hidden as requested; loyalty / referral shown only if enabled */}
                  {((loyaltyEnabled && !blockPoints) || (referralEnabled && !blockReferral)) && (
                    <div className="mb-4 border-b border-gray-100 pb-4">
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                        {loyaltyEnabled && !blockPoints && (
                          <button
                            type="button"
                            onClick={() => setShowPointsModal(true)}
                            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#b38743] hover:text-[#dfa742] hover:underline"
                          >
                            <GrabCoin size={16} />
                            <TranslatedText>Use Trend Points</TranslatedText>
                            {loyaltyPointsToRedeem > 0 && (
                              <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                                − {formatPrice(appliedLoyaltyDiscount)}
                              </span>
                            )}
                          </button>
                        )}
                        {/* Referral discount — hidden while points are applied. */}
                        {referralEnabled && !blockReferral && (
                          <button
                            type="button"
                            onClick={() => setShowReferralModal(true)}
                            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#b38743] hover:text-[#dfa742] hover:underline"
                          >
                            <Gift size={16} />
                            <TranslatedText>Use Referral Discount</TranslatedText>
                            {referralRewardId && appliedReferralDiscount > 0 && (
                              <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                                − {formatPrice(appliedReferralDiscount)}
                              </span>
                            )}
                          </button>
                        )}
                      </div>

                      {/* Sync + apply referral rewards. Mounted whenever a referral discount is
                          allowed so a basket change keeps the value correct; the link opens it. */}
                      {referralEnabled && !blockReferral && (
                        <ReferralRewardModal
                          open={showReferralModal}
                          onClose={() => setShowReferralModal(false)}
                          eligibleAmountAed={referralEligibleAmount}
                          selectedRewardId={referralRewardId}
                          onApply={applyReferralReward}
                          onClear={clearReferralReward}
                          formatPrice={formatPrice}
                        />
                      )}
                    </div>
                  )}

                  <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white">
                    {PAYMENT_METHODS.filter(method => allowedPaymentMethods.includes(method.id)).map((method) => {
                      const isSelected = selectedPaymentMethod === method.id;
                      return (
                        <div
                          key={method.id}
                          className={`transition-all duration-200 ${
                            isSelected
                              ? "border-2 border-[#dfa742] -mt-px -mx-px z-10 relative first:rounded-t-2xl last:rounded-b-2xl bg-white shadow-sm"
                              : "border-b border-gray-200 last:border-b-0"
                          }`}
                        >
                          {/* Header row */}
                          <div
                            className={`flex items-center justify-between px-4 py-2.5 cursor-pointer select-none ${
                              isSelected ? "bg-amber-50/40" : "hover:bg-gray-50/50"
                            }`}
                            onClick={() => handlePaymentMethodSelect(method.id)}
                          >
                            <div className="flex items-center gap-3">
                              {/* Custom Radio Button */}
                              <div className="flex items-center justify-center">
                                {isSelected ? (
                                  <div className="w-5 h-5 rounded-full border-2 border-[#dfa742] flex items-center justify-center bg-white">
                                    <div className="w-2.5 h-2.5 rounded-full bg-[#dfa742]" />
                                  </div>
                                ) : (
                                  <div className="w-5 h-5 rounded-full border-2 border-gray-300 bg-white" />
                                )}
                              </div>
                              <span className="font-semibold text-gray-900 text-sm">
                                <TranslatedText>{method.name}</TranslatedText>
                              </span>
                            </div>

                            {/* Logos on right */}
                            <div>
                              {renderPaymentLogos(method.id)}
                            </div>
                          </div>

                          {/* Expandable redirect message */}
                          {isSelected && (
                            <div className="bg-gray-50 border-t border-gray-200 px-10 py-3">
                              <p className="text-sm font-medium text-gray-700">
                                <TranslatedText>{method.description}</TranslatedText>
                              </p>
                              {currentPaymentChargesData?.charges?.length > 0 && (
                                <div className="mt-2 space-y-1">
                                  {currentPaymentChargesData.charges.map((charge, idx) => {
                                    let computedAmount = Number(charge.amount) || 0;
                                    if (charge.type === "percentage") {
                                      computedAmount = (cartTotals.totalOfferPrice + protectionTotal) * (computedAmount / 100);
                                    }
                                    return (
                                      <p key={idx} className="text-xs font-semibold text-red-600" lang="en" dir="ltr">
                                        • {charge.name}: {charge.type === "percentage" ? `${charge.amount}% (${formatPrice(computedAmount)})` : formatPrice(charge.amount)}
                                      </p>
                                    )
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
            </ReviewSection>
            )}

            {/* Review items — the products in this order, with quantity controls. */}
            <section className="rounded-lg border border-gray-200 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-2.5 sm:px-5">
                <h2 className="text-sm font-bold text-gray-900">
                  <TranslatedText>Review your items</TranslatedText>
                </h2>
                {!user && (
                  <button
                    type="button"
                    onClick={goToSignup}
                    className="text-right text-xs font-bold text-gray-900 hover:text-[#b38743] sm:text-sm"
                  >
                    <TranslatedText>create customer account for regular purchasing and discounts</TranslatedText>
                  </button>
                )}
              </div>
              <div className="flex flex-col lg:flex-row">
              <div className="divide-y divide-gray-100 lg:flex-1 lg:min-w-0">
                {regularCartItems.map((item) => {
                  const pd = getItemPricingDetails(item)
                  return (
                    <div key={item._id} className="relative flex gap-3 px-4 py-3 sm:px-5">
                      {/* Delete lives on its own in the top-right corner, behind a
                          confirmation, so it can never be hit by tapping the minus. */}
                      <button
                        type="button"
                        aria-label="Delete item"
                        title="Delete item"
                        onClick={() => setItemToDelete(item)}
                        className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full text-gray-400 hover:bg-red-50 hover:text-red-600 sm:right-4"
                      >
                        <Trash2 size={16} />
                      </button>
                      <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg border border-gray-100 bg-white">
                        <img
                          src={getFullImageUrl(item.image) || "/placeholder.svg?height=64&width=64"}
                          alt={item.name}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="pr-8 text-sm font-semibold text-gray-900 line-clamp-2">
                          <TranslatedText text={item.name} />
                        </p>
                        {item.selectedColorData && (
                          <p className="mt-0.5 text-xs text-purple-600 font-medium">
                            <TranslatedText>Color:</TranslatedText> {item.selectedColorData.color}
                          </p>
                        )}
                        {item.selectedDosData && (
                          <p className="mt-0.5 text-xs text-blue-600 font-medium">
                            <TranslatedText>OS:</TranslatedText> {item.selectedDosData.dosType}
                          </p>
                        )}

                        {/* Per-item price breakdown */}
                        <div className="mt-1.5 max-w-[16rem] space-y-0.5 text-xs">
                          {pd.hasDiscount && (
                            <div className="flex justify-between gap-6">
                              <span className="text-gray-500"><TranslatedText>Sale Price</TranslatedText></span>
                              <span className="text-gray-400 line-through">{formatPrice(pd.basePrice * item.quantity)}</span>
                            </div>
                          )}
                          <div className="flex justify-between gap-6">
                            <span className="text-gray-500"><TranslatedText>Our Offer Price</TranslatedText></span>
                            <span className="font-semibold text-red-600">{formatPrice(pd.currentPrice * item.quantity)}</span>
                          </div>
                          {pd.hasDiscount && (
                            <div className="flex justify-between gap-6 text-green-600">
                              <span><TranslatedText>You Save</TranslatedText></span>
                              <span className="font-semibold">- {formatPrice(pd.savings * item.quantity)}</span>
                            </div>
                          )}
                        </div>

                        {/* Quantity controls — minus only lowers quantity; at 1 it is
                            disabled, deletion is the separate corner button. */}
                        <div className="mt-2 inline-flex items-center overflow-hidden rounded-full border border-gray-300">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => updateQuantity(item._id, item.quantity - 1)}
                            disabled={item.quantity <= 1}
                            className="grid h-7 w-8 place-items-center bg-gray-100 text-gray-700 hover:bg-[#dfa742] hover:text-black disabled:bg-gray-100 disabled:text-gray-300 disabled:cursor-not-allowed transition-colors"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="min-w-[2rem] px-1 text-center text-sm font-bold text-gray-900">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => updateQuantity(item._id, item.quantity + 1)}
                            className="grid h-7 w-8 place-items-center bg-gray-100 text-gray-700 hover:bg-[#dfa742] hover:text-black disabled:bg-gray-100 disabled:text-gray-300 disabled:cursor-not-allowed transition-colors"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Delivery options — sits to the right of the products (Amazon-style). */}
              {deliveryType === "home" && hasAdminDeliveryCharges && (
                <div className="border-t border-gray-100 p-4 sm:p-5 lg:border-t-0 lg:border-l lg:w-72 lg:flex-shrink-0">
                  <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-gray-900">
                    <Truck size={15} className="text-gray-500" />
                    <TranslatedText>Delivery Options</TranslatedText>
                  </label>
                  <div className="space-y-2">
                    {deliveryOptions.map((opt) => {
                      const quote = resolveDeliveryCharge(opt, deliveryGoodsSubtotal)
                      const isSelected = (selectedDelivery?._id || fallbackDelivery?._id) === opt._id
                      const priceLabel = !quote.available
                        ? `min ${formatPrice(quote.minRequired)}`
                        : quote.isFree
                          ? "Free"
                          : formatPrice(quote.charge)
                      return (
                        <label
                          key={opt._id}
                          className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-sm ${
                            isSelected ? "border-[#dfa742] bg-amber-50/50" : "border-gray-200 hover:border-gray-300"
                          } ${!quote.available ? "cursor-not-allowed opacity-50" : ""}`}
                        >
                          <input
                            type="radio"
                            name="checkoutDeliveryOption"
                            className="mt-0.5 accent-[#dfa742]"
                            checked={isSelected}
                            disabled={!quote.available}
                            onChange={() => setSelectedDelivery(opt)}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium text-gray-900">{opt.name}</span>
                            {opt.deliveryTime && (
                              <span className="block text-xs text-gray-500">{opt.deliveryTime}</span>
                            )}
                          </span>
                          <span className={`whitespace-nowrap font-semibold ${quote.isFree ? "text-green-600" : "text-gray-900"}`}>
                            {priceLabel}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              )}
              </div>

              {/* Place order footer (Amazon-style) at the end of the items list.
                  The gold button asks for just the name, and guests can create an
                  account from here instead (they come back to this page after
                  signing up). Tapping the name button hides the order total on the
                  right and opens the name input across the footer. The order
                  itself is placed from the invoice panel. */}
              <div className="border-t border-gray-100 px-4 py-4 sm:px-5">
                <div className="flex flex-col gap-3 sm:flex-row-reverse sm:items-start sm:justify-between">
                  {!editingName && (
                    <div className="text-right">
                      <p className="text-sm font-bold text-gray-900">
                        <TranslatedText>Order total</TranslatedText> {formatPrice(finalTotal)}
                      </p>
                      <p className="text-xs text-gray-500">
                        <TranslatedText>By placing your order, you agree to our Terms &amp; Conditions.</TranslatedText>
                      </p>
                    </div>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                    {editingName ? (
                      <div className="flex w-full items-center gap-2">
                        <input
                          type="text"
                          value={formData.name}
                          autoFocus
                          onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") setEditingName(false)
                          }}
                          placeholder="Your full name"
                          aria-label="Your full name"
                          className="h-11 min-w-0 flex-1 rounded-full border border-[#dfa742] bg-white px-4 text-sm font-bold text-gray-900 placeholder:font-normal placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#dfa742]/30"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingName(false)}
                          className="rounded-full bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] hover:brightness-105 px-5 py-2.5 text-sm font-bold text-black shadow-md shadow-[#dfa742]/20 transition-all"
                        >
                          <TranslatedText>Save</TranslatedText>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingName(true)}
                        className="rounded-full bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] hover:brightness-105 px-6 py-2.5 text-sm font-bold text-black shadow-md shadow-[#dfa742]/20 flex items-center justify-center gap-2 transition-all"
                      >
                        <TranslatedText>Type your name</TranslatedText>
                      </button>
                    )}
                    {!user && (
                      <button
                        type="button"
                        onClick={goToSignup}
                        className="text-left text-xs font-bold text-gray-900 hover:text-[#b38743]"
                      >
                        <TranslatedText>create customer account for regular purchasing and discounts</TranslatedText>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-1 mt-4">
            <div className="rounded-lg border border-gray-200 shadow-sm p-4 lg:sticky lg:top-[130px] text-sm">
              <div className="flex items-center mb-4">
                <div className="bg-amber-50 border border-[#dfa742]/40 p-1.5 rounded-full">
                  <Truck className="h-5 w-5 text-[#dfa742]" />
                </div>
                <div className="ml-2.5">
                  <h2 className="text-base font-bold text-black"><TranslatedText>Your Invoice</TranslatedText></h2>
                  <p className="text-xs text-gray-500"><TranslatedText>Review your order</TranslatedText></p>
                </div>
              </div>

              {orderDetailsBlock}

              <div className="space-y-2">
                {/* Detailed Price Breakdown */}
                {cartTotals.totalBasePrice > cartTotals.totalOfferPrice && (
                  <>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600"><TranslatedText>Sale Price Total</TranslatedText></span>
                      <span className="text-gray-500 line-through">{formatPrice(cartTotals.totalBasePrice)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600"><TranslatedText>Our Offer Price</TranslatedText></span>
                      <span className="text-red-600 font-medium">{formatPrice(cartTotals.totalOfferPrice)}</span>
                    </div>
                    <div className="flex justify-between text-sm text-green-600">
                      <span className="font-medium"><TranslatedText>You Save</TranslatedText></span>
                      <span className="font-medium">- {formatPrice(cartTotals.totalSavings)}</span>
                    </div>
                    <div className="border-t pt-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600"><TranslatedText>Subtotal</TranslatedText></span>
                        <span className="text-black font-medium">{formatPrice(cartTotal)}</span>
                      </div>
                    </div>
                  </>
                )}

                {/* Simple subtotal when no discounts */}
                {cartTotals.totalBasePrice <= cartTotals.totalOfferPrice && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600"><TranslatedText>Subtotal</TranslatedText></span>
                    <span className="text-black">{formatPrice(cartTotal)}</span>
                  </div>
                )}

                {hasAdminDeliveryCharges && deliveryType === "home" && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">
                      <TranslatedText>Shipping</TranslatedText>
                      {fallbackDelivery?.name ? ` (${fallbackDelivery.name})` : ""}
                    </span>
                    <span className={deliveryCharge === 0 ? "font-semibold text-green-600" : "text-black"}>
                      {deliveryCharge === 0 ? <TranslatedText>Free</TranslatedText> : formatPrice(deliveryCharge)}
                    </span>
                  </div>
                )}

                {/* The basket is under the minimum on every method the shop has set up.
                    Said here, in the summary, because that is where the shopper is looking
                    at the total they cannot yet pay. */}
                {deliveryBlocked && (
                  <div className="my-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <p className="text-sm font-semibold text-amber-800">
                      <TranslatedText>Delivery not available for this order</TranslatedText>
                    </p>
                    <p className="mt-0.5 text-xs text-amber-700">{deliveryBlockedMessage}</p>
                  </div>
                )}

                {currentPaymentChargesData?.charges?.map((charge, idx) => {
                  let computedAmount = Number(charge.amount) || 0;
                  if (charge.type === "percentage") {
                    computedAmount = (cartTotals.totalOfferPrice + protectionTotal) * (computedAmount / 100);
                  }
                  return (
                    <div key={idx} className="flex justify-between text-sm">
                      <span className="text-gray-600" lang="en" dir="ltr">{charge.name} {charge.type === "percentage" && `(${charge.amount}%)`}</span>
                      <span className="text-black" lang="en" dir="ltr">{formatPrice(computedAmount)}</span>
                    </div>
                  )
                })}

                {/* Protection Plans Section */}
                {protectionItems.length > 0 && (
                  <div className="border-t pt-4">
                    <h3 className="text-sm font-semibold text-gray-900 mb-3"><TranslatedText>Protection Plans</TranslatedText></h3>
                    <div className="space-y-2">
                      {protectionItems.map((item) => (
                        <div key={item._id} className="flex items-start justify-between bg-blue-50 p-3 rounded-lg border border-blue-200">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <Shield size={16} className="text-blue-600" />
                              <p className="text-sm font-medium text-gray-900">{item.protectionData?.name || item.name}</p>
                            </div>
                            <p className="text-xs text-gray-600 ml-6">
                              {item.protectionData?.duration} - For: {item.name.split(' for ')[1] || 'Product'}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-semibold text-red-600">{formatPrice(item.price)}</span>
                            <button
                              onClick={() => removeFromCart(item._id)}
                              className="text-red-500 hover:text-red-700 p-1"
                              title="Remove protection"
                              type="button"
                            >
                              <X size={16} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-between text-sm">
                  <span className="text-gray-600"><TranslatedText>VAT Included</TranslatedText></span>
                  <span className="text-gray-600">✓</span>
                </div>

                {/* Discounts applied here as read-only rows -- the coupon field, referral
                    reward and Grabian Points controls live in the Payment method step. */}
                {coupon && (
                  <div className="flex justify-between text-sm text-green-600">
                    <span><TranslatedText>Coupon:</TranslatedText> {coupon.code}</span>
                    <span>- {formatPrice(couponDiscount)}</span>
                  </div>
                )}

                {appliedReferralDiscount > 0 && (
                  <div className="flex justify-between text-sm text-green-600">
                    <span><TranslatedText>Referral discount</TranslatedText></span>
                    <span>- {formatPrice(appliedReferralDiscount)}</span>
                  </div>
                )}

                {appliedLoyaltyDiscount > 0 && (
                  <div className="flex justify-between text-sm text-green-600">
                    <span><TranslatedText>Points applied</TranslatedText></span>
                    <span>- {formatPrice(appliedLoyaltyDiscount)}</span>
                  </div>
                )}

                <div className="border-t pt-3 flex justify-between font-bold text-base">
                  <span className="text-black"><TranslatedText>Total Amount</TranslatedText></span>
                  <span className="text-black">{formatPrice(finalTotal)}</span>
                </div>

                {hasAdminDeliveryCharges && deliveryType === "home" && deliveryCharge === 0 && (
                  <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
                    <span className="text-lg">🎉</span>
                    <p className="text-sm text-green-700 font-medium"><TranslatedText>Free shipping is applied to this order.</TranslatedText></p>
                  </div>
                )}
              </div>

              {/* Place order / Pay now — the single action for the stacked (Amazon-style)
                  layout. The payment link is made by itself when the checkout opens, so
                  once it exists this button opens it (Pay now) instead of making another
                  order. With no link yet it validates and places the order (card/Tabby/
                  Tamara through createOrderThenPay, Cash through the COD flow), exactly as
                  the old step-3 buttons did. */}
              <button
                onClick={
                  paymentLink && selectedPaymentMethod !== "cod"
                    ? (e) => {
                        e.preventDefault()
                        window.location.href = paymentLink.url
                      }
                    : handlePlaceOrder
                }
                disabled={loading || !selectedPaymentMethod || deliveryBlocked}
                className="mt-4 w-full bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] hover:brightness-105 text-black font-bold rounded-full shadow-lg shadow-[#dfa742]/20 px-6 py-3 text-sm disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-black" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    <TranslatedText>Processing...</TranslatedText>
                  </>
                ) : deliveryBlocked ? (
                  <TranslatedText>Order too small to deliver</TranslatedText>
                ) : !selectedPaymentMethod ? (
                  <TranslatedText>Select a payment method</TranslatedText>
                ) : paymentLink && selectedPaymentMethod !== "cod" ? (
                  `Pay now - ${formatPrice(finalTotal)}`
                ) : (
                  `Place your order - ${formatPrice(finalTotal)}`
                )}
              </button>
              {/* Payment QR — the black-bordered square below the Place order button.
                  The link is made by itself when the checkout opens, so the square
                  fills with the payment link's QR, the link text below it, Copy,
                  WhatsApp share and Pay now without the shopper placing the order. */}
              <div className="mt-4 rounded-2xl border-2 border-black bg-white p-4">
                {paymentLink && selectedPaymentMethod !== "cod" ? (
                  <>
                    <p className="text-sm font-bold text-gray-900">
                      <TranslatedText>Scan to pay</TranslatedText>
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      <TranslatedText>Order</TranslatedText> #{String(paymentLink.orderId || "").slice(-6) || "—"} · {formatPrice(finalTotal)}
                    </p>
                    <div className="mt-3 flex justify-center">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&ecc=M&margin=1&data=${encodeURIComponent(paymentLink.url)}`}
                        alt="Payment link QR code"
                        className="h-44 w-44"
                        width={176}
                        height={176}
                      />
                    </div>
                    <p className="mt-3 break-all text-center text-xs text-gray-600">{paymentLink.url}</p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={copyPaymentLink}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-gray-300 px-3 py-2 text-xs font-bold text-gray-900 hover:bg-gray-50"
                      >
                        {paymentLinkCopied ? <Check size={15} className="text-green-600" /> : <Copy size={15} />}
                        <TranslatedText>{paymentLinkCopied ? "Copied" : "Copy link"}</TranslatedText>
                      </button>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(`Pay for your Trend Saloon order (${formatPrice(finalTotal)}): ${paymentLink.url}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#25d366] px-3 py-2 text-xs font-bold text-white hover:brightness-105"
                      >
                        <img src="/whatsapp.webp" alt="" className="h-4 w-4" />
                        <TranslatedText>Share on WhatsApp</TranslatedText>
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        window.location.href = paymentLink.url
                      }}
                      className="mt-2 w-full bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] hover:brightness-105 text-black font-bold rounded-full shadow-lg shadow-[#dfa742]/20 px-6 py-3 text-sm flex items-center justify-center gap-2 transition-all"
                    >
                      <TranslatedText>Pay now</TranslatedText> - {formatPrice(finalTotal)}
                    </button>
                  </>
                ) : selectedPaymentMethod === "cod" ? (
                  <div className="flex min-h-[180px] items-center justify-center">
                    <p className="text-center text-xs text-gray-400">
                      <TranslatedText>Cash on delivery — pay in cash when your order arrives.</TranslatedText>
                    </p>
                  </div>
                ) : (
                  <div className="flex min-h-[180px] items-center justify-center">
                    <p className="text-center text-xs text-gray-400">
                      <TranslatedText>{loading ? "Preparing your payment QR…" : "Your payment QR will appear here in a moment."}</TranslatedText>
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-6 bg-amber-50/40 border border-[#dfa742]/30 p-4 rounded-2xl">
                <div className="flex items-start">
                  <div className="flex-shrink-0">
                    <Shield className="h-7 w-7 text-[#dfa742]" />
                  </div>
                  <div className="ml-2">
                    <p className="text-xs text-gray-700">
                      <TranslatedText>Your order is secure and encrypted. We never store your payment information.</TranslatedText>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Address Modal for Home Delivery */}
        <Dialog as={Fragment} open={showAddressModal} onClose={() => setShowAddressModal(false)}>
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4">
            {/* Header and footer stay put; only the fields scroll, so the buttons are always
                reachable however small the screen is. */}
            <Dialog.Panel className="flex w-full max-w-xl max-h-[92vh] sm:max-h-[90vh] flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
                <Dialog.Title className="text-lg font-bold text-gray-900">
                  <TranslatedText>{editingAddressId ? "Edit Address" : "Add Address"}</TranslatedText>
                </Dialog.Title>
                <button
                  type="button"
                  className="-mr-2 rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                  onClick={() => setShowAddressModal(false)}
                  aria-label="Close"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleAddressModalSubmit} className="flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className={addressLabelClass}>
                        <TranslatedText>Address Label</TranslatedText> <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        className={addressInputClass}
                        value={addressDetails.name}
                        onChange={(e) => setAddressDetails({ ...addressDetails, name: e.target.value })}
                        placeholder="Home, Office…"
                        required
                      />
                    </div>
                    <div>
                      <label className={addressLabelClass}>
                        <TranslatedText>Phone (UAE +971)</TranslatedText> {user && <span className="text-red-500">*</span>}
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={9}
                        className={addressInputClass}
                        value={addressDetails.phone}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 9)
                          setAddressDetails({ ...addressDetails, phone: digits })
                        }}
                        placeholder="501234567"
                        required={Boolean(user)}
                      />
                    </div>
                  </div>

                  <div className="mt-4">
                    <label className={addressLabelClass}>
                      <TranslatedText>Country</TranslatedText> <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      className={`${addressInputClass} bg-gray-100 text-gray-700 cursor-not-allowed font-medium`}
                      value="UAE"
                      readOnly
                      disabled
                    />
                  </div>

                  <div className="mt-4">
                    <label className={addressLabelClass}>
                      <TranslatedText>Street / Building</TranslatedText> <span className="text-red-500">*</span>
                    </label>
                    <AddressAutocomplete
                      value={addressDetails.address}
                      onChange={(v) => setAddressDetails({ ...addressDetails, address: v })}
                      onSelect={(sel) =>
                        setAddressDetails({
                          ...addressDetails,
                          address: sel.address,
                          city: sel.city || addressDetails.city,
                          state: sel.state || addressDetails.state,
                          zipCode: sel.zipCode || addressDetails.zipCode,
                        })
                      }
                      countryName="UAE"
                      countryCode="AE"
                      inputClassName={addressInputClass}
                      placeholder="Start typing your street or building"
                      required
                    />
                    <p className="mt-1.5 text-xs text-gray-500">
                      <TranslatedText>Pick your street or building from the list, then add your villa or flat number.</TranslatedText>
                    </p>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className={addressLabelClass}>
                        <TranslatedText>State / Emirate</TranslatedText> <span className="text-red-500">*</span>
                      </label>
                      {(() => {
                        const provinces = getProvincesForCountry("UAE")
                        if (provinces && provinces.length > 0) {
                          return (
                            <div className="relative">
                              <select
                                className={addressSelectClass}
                                value={addressDetails.state}
                                onChange={(e) => setAddressDetails({ ...addressDetails, state: e.target.value })}
                                required
                              >
                                <option value="">Select</option>
                                {provinces.map((prov) => (
                                  <option key={prov} value={prov}>
                                    {prov}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            </div>
                          )
                        }
                        return (
                          <input
                            type="text"
                            className={addressInputClass}
                            value={addressDetails.state}
                            onChange={(e) => setAddressDetails({ ...addressDetails, state: e.target.value })}
                            placeholder="State / Province"
                            required
                          />
                        )
                      })()}
                    </div>
                    <div>
                      <label className={addressLabelClass}>
                        <TranslatedText>City</TranslatedText> <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        className={addressInputClass}
                        value={addressDetails.city}
                        onChange={(e) => setAddressDetails({ ...addressDetails, city: e.target.value })}
                        placeholder="City"
                        required
                      />
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className={addressLabelClass}>
                        <TranslatedText>Post Code</TranslatedText>{" "}
                        <span className="font-normal text-gray-400">
                          (<TranslatedText>optional</TranslatedText>)
                        </span>
                      </label>
                      <input
                        type="text"
                        className={addressInputClass}
                        value={addressDetails.zipCode}
                        onChange={(e) => setAddressDetails({ ...addressDetails, zipCode: e.target.value })}
                        placeholder="00000"
                      />
                    </div>
                    <label className="flex items-center gap-2.5 self-end rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={addressDetails.isDefault}
                        onChange={(e) => setAddressDetails({ ...addressDetails, isDefault: e.target.checked })}
                        className="h-4 w-4 rounded border-gray-300 text-[#dfa742] focus:ring-[#dfa742] accent-[#dfa742]"
                      />
                      <TranslatedText>Set as default address</TranslatedText>
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setShowAddressModal(false)}
                    className="rounded-full border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <TranslatedText>Cancel</TranslatedText>
                  </button>
                  <button type="submit" className="rounded-full bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] hover:brightness-105 px-6 py-2.5 text-sm font-bold text-black shadow-md shadow-[#dfa742]/20 transition-all">
                    <TranslatedText>Save Address</TranslatedText>
                  </button>
                </div>
              </form>
            </Dialog.Panel>
          </div>
        </Dialog>

        {/* Delete-item confirmation */}
        <Dialog as={Fragment} open={Boolean(itemToDelete)} onClose={() => setItemToDelete(null)}>
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4">
            <Dialog.Panel className="w-full max-w-sm rounded-t-2xl sm:rounded-2xl bg-white p-5 shadow-2xl">
              <div className="flex items-start gap-3">
                <div className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-full bg-red-50 text-red-600">
                  <Trash2 size={18} />
                </div>
                <div className="min-w-0">
                  <Dialog.Title className="text-base font-bold text-gray-900">
                    <TranslatedText>Remove item?</TranslatedText>
                  </Dialog.Title>
                  <p className="mt-1 text-sm text-gray-600">
                    <TranslatedText>Are you sure you want to delete this product from your order?</TranslatedText>
                  </p>
                  {itemToDelete && (
                    <p className="mt-2 line-clamp-2 text-xs font-medium text-gray-500">
                      <TranslatedText text={itemToDelete.name} />
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setItemToDelete(null)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <TranslatedText>Cancel</TranslatedText>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (itemToDelete) removeFromCart(itemToDelete._id)
                    setItemToDelete(null)
                  }}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                >
                  <TranslatedText>Delete</TranslatedText>
                </button>
              </div>
            </Dialog.Panel>
          </div>
        </Dialog>

        {/* Use Grabian Points modal */}
        <LoyaltyRedeemModal
          open={showPointsModal}
          onClose={() => setShowPointsModal(false)}
          eligibleAmountAed={loyaltyEligibleAmount}
          appliedPoints={loyaltyPointsToRedeem}
          onChange={applyLoyaltyRedemption}
          formatPrice={formatPrice}
        />

        {/* Available Coupons modal */}
        {showCouponsModal && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
            onClick={handleCloseCouponsModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="checkout-coupons-title"
          >
            <div
              className="bg-white w-full sm:max-w-2xl max-h-[85vh] rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                <h2 id="checkout-coupons-title" className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Gift size={18} className="text-amber-500" />
                  <TranslatedText>Available Coupons</TranslatedText>
                </h2>
                <button
                  type="button"
                  className="p-2 -mr-2 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                  onClick={handleCloseCouponsModal}
                  aria-label="Close"
                >
                  <X size={22} />
                </button>
              </div>

              <div className="overflow-y-auto px-5 py-4">
                {loadingCoupons ? (
                  <div className="flex justify-center items-center h-32">
                    <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-amber-500"></div>
                  </div>
                ) : couponModalError ? (
                  <div className="text-red-600 text-center py-8">{couponModalError}</div>
                ) : publicCoupons.length === 0 ? (
                  <div className="text-gray-500 text-center py-8">
                    <TranslatedText>No coupons available at the moment.</TranslatedText>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {publicCoupons.map((item, idx) => {
                      const color = COUPON_COLORS[idx % COUPON_COLORS.length]
                      const categories =
                        item.categories && item.categories.length > 0
                          ? item.categories.map((cat) => cat.name || cat).join(", ")
                          : "All Categories"
                      const isApplied = coupon?.code === item.code
                      return (
                        <div key={item._id || idx} className={`flex rounded-xl border ${color.border} overflow-hidden`}>
                          {/* Stub */}
                          <div className={`flex flex-col items-center justify-center px-3 py-3 ${color.stub} min-w-[84px] text-center`}>
                            <span className="text-[10px] font-semibold tracking-widest text-gray-700">GIFT COUPON</span>
                            <span className={`mt-1 text-xl font-bold leading-none ${color.text} flex items-center`}>
                              {item.discountType === "percentage" && <Percent className="w-4 h-4 mr-0.5" />}
                              {item.discountType === "percentage" ? `${item.discountValue}%` : `AED ${item.discountValue}`}
                            </span>
                            <span className="mt-1 text-[10px] font-semibold tracking-widest text-gray-700">OFF</span>
                          </div>
                          {/* Body */}
                          <div className={`flex-1 min-w-0 ${color.main} px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3`}>
                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] font-semibold tracking-widest text-gray-500">PROMO CODE</p>
                              <div className="mt-1 flex items-center gap-2 flex-wrap">
                                <span className={`inline-block bg-white border ${color.border} rounded-md px-2.5 py-1 font-mono text-sm font-bold ${color.text} tracking-widest`}>
                                  {item.code}
                                </span>
                                <button
                                  type="button"
                                  className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                  onClick={() => handleCopyCoupon(item.code, item._id)}
                                >
                                  {couponCopied === item._id ? <Check size={12} className="text-green-600" /> : <Copy size={12} />}
                                  {couponCopied === item._id ? "Copied!" : "Copy"}
                                </button>
                              </div>
                              {item.description && <p className="mt-1.5 text-xs text-gray-700">{item.description}</p>}
                              <p className="mt-1 text-[11px] text-gray-500">
                                Min: AED {item.minOrderAmount || 0} · Valid: {new Date(item.validFrom).toLocaleDateString()} -{" "}
                                {new Date(item.validUntil).toLocaleDateString()}
                              </p>
                              <p className="text-[11px] font-semibold text-gray-700">{categories}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleUseCoupon(item.code)}
                              disabled={couponLoading || isApplied}
                              className="self-start sm:self-center whitespace-nowrap rounded-lg bg-gray-900 px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {isApplied ? <TranslatedText>Applied</TranslatedText> : <TranslatedText>Apply</TranslatedText>}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
                {couponError && showCouponsModal && <p className="mt-3 text-xs text-red-600 text-center">{couponError}</p>}
              </div>
            </div>
          </div>
        )}

        <PromoPopup pageKey="checkout" delayMs={3000} />
      </div>
    </div>
  )
}

export default Checkout
