"use client"

import { useState, useEffect } from "react"
import { Link, useNavigate, useSearchParams, useLocation } from "react-router-dom"
import axios from "axios"
import { Gift, Star, ShieldCheck, Sparkles } from "lucide-react"
import { useAuth } from "../context/AuthContext"
import { useLanguage } from "../context/LanguageContext"
import { useCurrency } from "../context/CurrencyContext"
import TranslatedText from "../components/TranslatedText"
import config from "../config/config"
import { useReferral, getPendingReferralCode, setPendingReferralCode, clearPendingReferralCode } from "../context/ReferralContext"
import { TrendLogo } from "../components/TrendHeader"

const Register = () => {
  const { getLocalizedPath } = useLanguage()
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const navigate = useNavigate()
  const location = useLocation()
  const { register } = useAuth()
  const { formatPrice } = useCurrency()
  const { isEnabled: referralEnabled } = useReferral()
  const [searchParams] = useSearchParams()

  // The code the visitor arrived with, and what it is worth. Checked against the server so
  // a mistyped or retired link says so on the form rather than silently signing somebody
  // up with no discount.
  const [referral, setReferral] = useState(null)

  // A code that arrived on a link (or was parked from one earlier in the session) fills
  // the field and locks it: the invite is the reason the visitor is here. Otherwise the
  // field is free for a code a friend passed on by hand.
  const [linkCode, setLinkCode] = useState("")
  const [manualCode, setManualCode] = useState("")
  // idle | checking | valid | invalid -- for the code in the field, whichever way it got there.
  const [codeStatus, setCodeStatus] = useState("idle")

  const checkReferralCode = (code, { fromLink }) => {
    let cancelled = false
    setCodeStatus("checking")
    axios
      .get(`${config.API_URL}/api/referrals/validate/${encodeURIComponent(code)}`)
      .then(({ data }) => {
        if (cancelled) return
        if (data?.valid) {
          setReferral({ ...data, code: data.code })
          setCodeStatus("valid")
        } else {
          setReferral(null)
          setCodeStatus("invalid")
          // A dead link is not worth an error message -- it just does not earn anything --
          // but it must not stay parked and mis-attribute a later registration either.
          if (fromLink) {
            clearPendingReferralCode()
            setLinkCode("")
          }
        }
      })
      .catch(() => {
        // The programme could be unreachable rather than the code wrong, so the code is
        // left in place and still sent; the server decides.
        if (!cancelled) {
          setReferral(null)
          setCodeStatus("idle")
        }
      })
    return () => {
      cancelled = true
    }
  }

  useEffect(() => {
    // A code in the URL wins over one parked earlier in the session: it is the link the
    // visitor is on right now.
    const fromUrl = searchParams.get("ref")
    if (fromUrl) setPendingReferralCode(fromUrl)

    const code = fromUrl || getPendingReferralCode()
    if (!code) return

    setLinkCode(code.toUpperCase())
    return checkReferralCode(code, { fromLink: true })
  }, [searchParams])

  // A hand-typed code is checked once the visitor pauses, so the form can say who it
  // belongs to and what it is worth before they submit.
  useEffect(() => {
    if (linkCode) return
    const code = manualCode.trim()
    if (!code) {
      setReferral(null)
      setCodeStatus("idle")
      return
    }
    let cancel = () => {}
    const timer = setTimeout(() => {
      cancel = checkReferralCode(code, { fromLink: false })
    }, 500)
    return () => {
      clearTimeout(timer)
      cancel()
    }
  }, [manualCode, linkCode])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }))
    }
  }

  const validateForm = () => {
    const newErrors = {}

    // Name validation
    if (!formData.name.trim()) {
      newErrors.name = "Name is required"
    } else if (formData.name.trim().length < 2) {
      newErrors.name = "Name must be at least 2 characters"
    }

    // Email validation
    if (!formData.email.trim()) {
      newErrors.email = "Email is required"
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = "Email is invalid"
    }

    // Password validation
    if (!formData.password) {
      newErrors.password = "Password is required"
    } else if (formData.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters"
    }

    // Confirm password validation
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = "Please confirm your password"
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!validateForm()) {
      return
    }

    // A typed code that was not recognised is not silently dropped: the visitor typed it
    // to get something, so they are told before the account exists without it.
    if (!linkCode && manualCode.trim() && codeStatus === "invalid") {
      setErrors((prev) => ({ ...prev, referralCode: "That referral code was not recognised. Check it or leave the field empty." }))
      return
    }

    setLoading(true)

    try {
      const normalizedEmail = formData.email.trim().toLowerCase()
      const referralCode = referral?.code || (linkCode ? getPendingReferralCode() : manualCode.trim().toUpperCase())

      await register({
        name: formData.name.trim(),
        email: normalizedEmail,
        password: formData.password,
        ...(referralCode ? { referralCode } : {}),
      })

      // The invite has been used. Leaving it parked would attribute the next person to
      // register on this device to the same friend.
      clearPendingReferralCode()

      // Keep email available even if route state is dropped (e.g. redirects/reloads)
      sessionStorage.setItem("pendingVerificationEmail", normalizedEmail)

      // Navigate to email verification page
      // Carry the checkout return path forward: after verifying, the
      // verification page sends the shopper back to where they came from.
      navigate(getLocalizedPath(`/verify-email?email=${encodeURIComponent(normalizedEmail)}`), {
        state: { email: normalizedEmail, from: location.state?.from },
        replace: true,
      })
    } catch (error) {
      setErrors({
        submit: error.message || "Registration failed. Please try again.",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-4xl flex flex-col md:flex-row bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden">
        {/* Left Side: Luxury Salon Visual */}
        <div className="hidden md:block md:w-1/2 relative bg-[#0e0e10] overflow-hidden min-h-[550px]">
          <img
            src="/salon/hero-barber.jpg"
            alt="Trend Salon Grooming"
            className="w-full h-full object-cover filter brightness-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

          <div className="absolute inset-0 p-8 sm:p-10 flex flex-col justify-between text-white z-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 text-[#dfa742] fill-current" />
                ))}
              </div>
              <div className="bg-black/60 backdrop-blur-md border border-[#dfa742]/40 px-3 py-1 rounded-full text-[10px] uppercase font-bold tracking-widest text-[#dfa742]">
                VIP Member
              </div>
            </div>

            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-[#dfa742] font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Look Good • Feel Great</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-serif font-bold text-white leading-snug">
                Join Trend Saloon Exclusive Club
              </h3>
              <p className="text-xs text-gray-300 font-light flex items-center gap-1.5 pt-1">
                <ShieldCheck className="w-4 h-4 text-green-400" />
                <span>Al Yasmeen - Ajman • UAE</span>
              </p>
            </div>
          </div>
        </div>

        {/* Right Side: Register Form */}
        <div className="w-full md:w-1/2 flex items-center justify-center p-6 sm:p-10">
          <div className="max-w-md w-full space-y-6">
            <div className="text-center space-y-2">
              <div className="flex justify-center mb-1">
                <TrendLogo />
              </div>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900 tracking-tight">
                <TranslatedText>Create Account</TranslatedText>
              </h2>
              <p className="text-xs sm:text-sm text-gray-500">
                <TranslatedText>Or</TranslatedText>{" "}
                <Link to={getLocalizedPath("/login")} className="font-bold text-[#b38743] hover:text-[#dfa742]">
                  <TranslatedText>sign in to your existing account</TranslatedText>
                </Link>
              </p>
            </div>

            {/* An invited visitor is told what the link is worth before they fill anything
                in -- it is the reason they clicked it. */}
            {referral?.valid && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-start gap-3">
                  <Gift size={20} className="mt-0.5 shrink-0 text-[#b38743]" />
                  <div className="min-w-0 text-sm">
                    <p className="font-bold text-gray-900">
                      {referral.referrerName} <TranslatedText>invited you</TranslatedText>
                    </p>
                    <p className="mt-0.5 text-gray-700">
                      <TranslatedText>Sign up to get</TranslatedText>{" "}
                      <strong className="text-amber-900">
                        {referral.reward?.discountType === "fixed"
                          ? formatPrice(referral.reward?.discountValue)
                          : `${referral.reward?.discountValue}%`}{" "}
                        <TranslatedText>off your first order</TranslatedText>
                      </strong>
                      {referral.reward?.discountType !== "fixed" && referral.reward?.maxDiscountAed > 0 && (
                        <> ({`up to ${formatPrice(referral.reward.maxDiscountAed)}`})</>
                      )}
                      .
                    </p>
                  </div>
                </div>
              </div>
            )}

            <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
              {errors.submit && (
                <div className="rounded-md bg-red-50 p-4">
                  <div className="flex">
                    <div className="flex-shrink-0">
                      <svg className="h-5 w-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                    <div className="ml-3">
                      <p className="text-sm font-medium text-red-800">{errors.submit}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-4 ">
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                    <TranslatedText>Full Name</TranslatedText>
                  </label>
                  <div className="mt-1">
                    <input
                      id="name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      value={formData.name}
                      onChange={handleChange}
                      className={`appearance-none relative block w-full px-3 py-2 border ${
                        errors.name ? "border-red-300" : "border-gray-300"
                      } placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-[#dfa742] focus:border-[#dfa742] focus:z-10 sm:text-sm`}
                      placeholder="Enter your full name"
                    />
                    {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                    <TranslatedText>Email Address</TranslatedText>
                  </label>
                  <div className="mt-1">
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={formData.email}
                      onChange={handleChange}
                      className={`appearance-none relative block w-full px-3 py-2 border ${
                        errors.email ? "border-red-300" : "border-gray-300"
                      } placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-[#dfa742] focus:border-[#dfa742] focus:z-10 sm:text-sm`}
                      placeholder="Enter your email address"
                    />
                    {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                    <TranslatedText>Password</TranslatedText>
                  </label>
                  <div className="mt-1 relative">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={formData.password}
                      onChange={handleChange}
                      className={`appearance-none relative block w-full px-3 py-2 pr-10 border ${
                        errors.password ? "border-red-300" : "border-gray-300"
                      } placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-[#dfa742] focus:border-[#dfa742] focus:z-10 sm:text-sm`}
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 pr-3 flex items-center"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21"
                          />
                        </svg>
                      ) : (
                        <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                          />
                        </svg>
                      )}
                    </button>
                    {errors.password && <p className="mt-1 text-sm text-red-600">{errors.password}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">
                    <TranslatedText>Confirm Password</TranslatedText>
                  </label>
                  <div className="mt-1 relative">
                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      className={`appearance-none relative block w-full px-3 py-2 pr-10 border ${
                        errors.confirmPassword ? "border-red-300" : "border-gray-300"
                      } placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-[#dfa742] focus:border-[#dfa742] focus:z-10 sm:text-sm`}
                      placeholder="Confirm your password"
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 pr-3 flex items-center"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? (
                        <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21"
                          />
                        </svg>
                      ) : (
                        <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                          />
                        </svg>
                      )}
                    </button>
                    {errors.confirmPassword && <p className="mt-1 text-sm text-red-600">{errors.confirmPassword}</p>}
                  </div>
                </div>

                {referralEnabled && (
                  <div>
                    <label htmlFor="referralCode" className="block text-sm font-medium text-gray-700">
                      <TranslatedText>Referral code</TranslatedText>{" "}
                      <span className="font-normal text-gray-400">
                        (<TranslatedText>optional</TranslatedText>)
                      </span>
                    </label>
                    <div className="mt-1 relative">
                      <Gift size={16} className="pointer-events-none absolute inset-y-0 left-3 my-auto text-[#dfa742]" />
                      <input
                        id="referralCode"
                        name="referralCode"
                        type="text"
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        value={linkCode || manualCode}
                        readOnly={Boolean(linkCode)}
                        onChange={(e) => {
                          setManualCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                          if (errors.referralCode) setErrors((prev) => ({ ...prev, referralCode: "" }))
                        }}
                        className={`appearance-none relative block w-full pl-9 pr-3 py-2 border font-mono uppercase tracking-wider ${
                          errors.referralCode || codeStatus === "invalid"
                            ? "border-red-300"
                            : codeStatus === "valid"
                              ? "border-green-400"
                              : "border-gray-300"
                        } ${linkCode ? "bg-gray-50 text-gray-700 cursor-not-allowed" : "text-gray-900"} placeholder-gray-500 rounded-md focus:outline-none focus:ring-[#dfa742] focus:border-[#dfa742] focus:z-10 sm:text-sm`}
                        placeholder="Enter a friend's code"
                      />
                    </div>
                    {linkCode ? (
                      <p className="mt-1 text-xs text-gray-500">
                        <TranslatedText>Applied from your invite link.</TranslatedText>
                      </p>
                    ) : codeStatus === "checking" ? (
                      <p className="mt-1 text-xs text-gray-500">
                        <TranslatedText>Checking your code…</TranslatedText>
                      </p>
                    ) : codeStatus === "invalid" || errors.referralCode ? (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.referralCode || <TranslatedText>That referral code was not recognised.</TranslatedText>}
                      </p>
                    ) : codeStatus === "valid" ? (
                      <p className="mt-1 text-xs text-green-700">
                        <TranslatedText>Code applied. Your discount is shown above.</TranslatedText>
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-gray-500">
                        <TranslatedText>Have a friend's code? Enter it to get a discount on your first order.</TranslatedText>
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div>
                <button
                  type="submit"
                  disabled={loading}
                  className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-bold rounded-full text-black bg-gradient-to-r from-[#dfa742] via-[#e8be6d] to-[#dfa742] hover:brightness-105 shadow-md shadow-[#dfa742]/20 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#dfa742] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {loading ? (
                    <div className="flex items-center">
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-black" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      <TranslatedText>Creating Account...</TranslatedText>
                    </div>
                  ) : (
                    <TranslatedText>Create Account</TranslatedText>
                  )}
                </button>
              </div>

              {/* Existing users sign in from here instead of registering again.
                  The checkout return path travels with them so they land back
                  on checkout after signing in. */}
              <div className="mt-4">
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-gray-200"></div>
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="px-3 bg-white text-gray-400 uppercase tracking-wider font-semibold">
                      <TranslatedText>Or</TranslatedText>
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="mt-4 w-full flex justify-center items-center gap-2 py-3 px-4 border-2 border-[#dfa742] rounded-full text-xs sm:text-sm font-bold text-[#b38743] hover:bg-amber-50/50 hover:text-[#8f641e] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#dfa742] transition-all"
                  onClick={() =>
                    navigate(getLocalizedPath("/login"), {
                      state: location.state?.from ? { from: location.state.from } : undefined,
                    })
                  }
                >
                  <TranslatedText>Login</TranslatedText>
                </button>
              </div>

              <div className="text-center">
                <p className="text-xs text-gray-500">
                  <TranslatedText>By creating an account, you agree to our</TranslatedText>{" "}
                  <Link to={getLocalizedPath("/terms")} className="text-[#b38743] hover:text-[#dfa742]">
                    <TranslatedText>Terms of Service</TranslatedText>
                  </Link>{" "}
                  <TranslatedText>and</TranslatedText>{" "}
                  <Link to={getLocalizedPath("/privacy")} className="text-[#b38743] hover:text-[#dfa742]">
                    <TranslatedText>Privacy Policy</TranslatedText>
                  </Link>
                </p>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Register
