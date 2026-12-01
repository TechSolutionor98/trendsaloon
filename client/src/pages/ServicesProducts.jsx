"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import { Link } from "react-router-dom"
import { useCart } from "../context/CartContext"
import { useLanguage } from "../context/LanguageContext"
import TrendHeader from "../components/TrendHeader"
import TrendFooter from "../components/TrendFooter"
import { fetchSalonCatalog, getCachedSalonBanners, fetchSalonBanners, DEFAULT_SALON_BANNERS } from "../services/salonService"
import { ArrowRight, Check, ChevronRight, Loader2 } from "lucide-react"
import { getFullImageUrl } from "../utils/imageUtils"

const BATCH_SIZE = 20

export default function ServicesProducts() {
  const { addToCart, openCart } = useCart()
  const { getLocalizedPath } = useLanguage()

  const [services, setServices] = useState([])
  const [loading, setLoading] = useState(true)
  const [addedItemIds, setAddedItemIds] = useState({})
  const [servicesBanner, setServicesBanner] = useState(() => getCachedSalonBanners()?.services || DEFAULT_SALON_BANNERS.services)

  // 20 items at a time state for Services
  const [visibleServicesCount, setVisibleServicesCount] = useState(BATCH_SIZE)
  const [isLoadingMoreServices, setIsLoadingMoreServices] = useState(false)

  const loadMoreServicesRef = useRef(null)

  // Load services catalog dynamically from backend API / MongoDB
  useEffect(() => {
    let isMounted = true
    async function loadCatalog() {
      setLoading(true)
      const data = await fetchSalonCatalog()
      if (isMounted) {
        setServices(data.services || [])
        setLoading(false)
      }
    }
    loadCatalog()

    async function loadBanner() {
      const data = await fetchSalonBanners()
      if (isMounted && data?.services) {
        setServicesBanner((prev) => ({ ...prev, ...data.services }))
      }
    }
    loadBanner()

    return () => {
      isMounted = false
    }
  }, [])

  // Sliced list for 20 items at a time
  const displayedServices = useMemo(() => {
    return services.slice(0, visibleServicesCount)
  }, [services, visibleServicesCount])

  // Scroll observer for Services grid (loads 20 more as user scrolls down if many services exist)
  useEffect(() => {
    const sentinel = loadMoreServicesRef.current
    if (!sentinel) return

    const observer = new IntersectionObserver(
      (entries) => {
        const first = entries[0]
        if (
          first.isIntersecting &&
          visibleServicesCount < services.length &&
          !isLoadingMoreServices &&
          !loading
        ) {
          setIsLoadingMoreServices(true)
          setTimeout(() => {
            setVisibleServicesCount((prev) => Math.min(prev + BATCH_SIZE, services.length))
            setIsLoadingMoreServices(false)
          }, 200)
        }
      },
      { rootMargin: "300px 0px" }
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [visibleServicesCount, services.length, isLoadingMoreServices, loading])

  // Handle adding service to cart
  const handleAddToCart = (item, e) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }

    const fallbackImage = "/salon/hero-barber.jpg"

    const cartPayload = {
      _id: item._id,
      name: item.name,
      price: item.price,
      originalPrice: item.originalPrice || item.price,
      image: item.image || fallbackImage,
      images: Array.isArray(item.images) && item.images.length > 0 ? item.images : [{ url: item.image || fallbackImage }],
      stockStatus: item.stockStatus || "In Stock",
      category: item.category || "Services",
    }

    addToCart(cartPayload, 1)

    // Flash added feedback on button
    setAddedItemIds((prev) => ({ ...prev, [item._id]: true }))
    setTimeout(() => {
      setAddedItemIds((prev) => ({ ...prev, [item._id]: false }))
    }, 1500)

    if (typeof openCart === "function") {
      openCart()
    }
  }

  return (
    <div className="min-h-screen bg-[#fcfcfd] text-gray-900 font-sans selection:bg-[#dfa742] selection:text-black">
      {/* 1. Header Navigation */}
      <TrendHeader active="services" />

      {/* 2. Hero Banner */}
      <section className="relative bg-[#0d0e11] text-white overflow-hidden">
        <div className="relative w-full overflow-hidden select-none">
          <picture key={`services-${servicesBanner?.image || ''}-${servicesBanner?.mobileImage || ''}`} className="w-full block">
            {servicesBanner?.mobileImage && (
              <source
                media="(max-width: 767px)"
                srcSet={getFullImageUrl(servicesBanner.mobileImage)}
              />
            )}
            <img
              src={getFullImageUrl(servicesBanner?.image || servicesBanner?.mobileImage || "") || "/salon/services-banner-full.jpg"}
              alt={servicesBanner?.title || "Our Services"}
              fetchpriority="high"
              decoding="async"
              width="1920"
              height="450"
              onError={(e) => {
                e.currentTarget.src = "/salon/services-banner-full.jpg"
              }}
              className="w-full h-auto min-h-[180px] sm:min-h-[260px] md:min-h-[320px] max-h-[460px] object-cover object-center"
            />
          </picture>

          {Boolean(servicesBanner?.title?.trim() || servicesBanner?.subtitle?.trim()) && (
            <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/40 to-transparent flex items-center">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
                <div className="max-w-xl text-left space-y-2.5 py-4">
                  {servicesBanner?.title && (
                    <h1 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-[#dfa742] tracking-tight">
                      {servicesBanner.title}
                    </h1>
                  )}

                  {servicesBanner?.subtitle && (
                    <p className="text-gray-200 text-sm sm:text-base font-light tracking-wide">
                      {servicesBanner.subtitle}
                    </p>
                  )}

                  {/* Breadcrumbs */}
                  <nav className="flex items-center gap-2 text-xs text-gray-400 pt-1" aria-label="Breadcrumb">
                    <Link to={getLocalizedPath("/")} className="hover:text-[#dfa742] transition-colors">
                      Home
                    </Link>
                    <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
                    <span className="text-gray-200 font-medium">Services</span>
                  </nav>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3. Main Content Area (Full Width Services Grid) */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="space-y-6">
          {/* Section Header */}
          <div className="flex items-center justify-between mb-4">
            <div className="inline-flex items-center gap-3">
              <span className="w-8 h-[1.5px] bg-[#dfa742]" />
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
                Our Services
              </h2>
              <span className="w-8 h-[1.5px] bg-[#dfa742]" />
            </div>

            {services.length > 0 && (
              <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
                {displayedServices.length} of {services.length} Services
              </span>
            )}
          </div>

          {/* Services Grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="bg-white rounded-2xl border border-gray-100 p-4 animate-pulse space-y-3">
                  <div className="w-full aspect-[4/3] bg-gray-200 rounded-xl" />
                  <div className="h-4 bg-gray-200 rounded w-3/4 mx-auto" />
                  <div className="h-4 bg-gray-200 rounded w-1/3 mx-auto" />
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                  {displayedServices.map((service) => {
                    const isAdded = addedItemIds[service._id]

                    return (
                      <div
                        key={service._id}
                        className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1.5 flex flex-col p-3.5 text-center group"
                      >
                        {/* Service Image Frame */}
                        <div className="w-full aspect-[4/3] rounded-xl overflow-hidden mb-2 bg-gray-100">
                          <img
                            src={service.image || "/salon/hero-barber.jpg"}
                            alt={service.name}
                            onError={(e) => {
                              e.currentTarget.onerror = null
                              e.currentTarget.src = "/salon/hero-barber.jpg"
                            }}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            loading="lazy"
                          />
                        </div>

                        {/* Golden Scissors Icon */}
                        <div className="my-1 flex justify-center text-[#dfa742]">
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="6" cy="6" r="3" />
                            <circle cx="6" cy="18" r="3" />
                            <line x1="20" y1="4" x2="8.12" y2="15.88" />
                            <line x1="14.47" y1="14.48" x2="20" y2="20" />
                            <line x1="8.12" y1="8.12" x2="12" y2="12" />
                          </svg>
                        </div>

                        {/* Service Title */}
                        <h3 className="text-sm font-bold text-gray-900 leading-snug min-h-[36px] flex items-center justify-center">
                          {service.name}
                        </h3>

                        {/* Price */}
                        <div className="text-sm font-bold text-gray-900 mt-1 mb-3">
                          AED {service.price}
                        </div>

                        {/* Action Button: Add to Cart */}
                        <button
                          onClick={(e) => handleAddToCart(service, e)}
                          className={`mt-auto w-full py-2 px-3 rounded-full text-xs font-semibold shadow-sm transition-all duration-200 active:scale-95 flex items-center justify-center gap-1.5 ${
                            isAdded
                              ? "bg-green-600 text-white"
                              : "bg-[#dfa742] hover:bg-[#caa638] text-black shadow-[#dfa742]/20"
                          }`}
                        >
                          {isAdded ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Added to Cart</span>
                            </>
                          ) : (
                            <>
                              <span>Add to Cart</span>
                              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                            </>
                          )}
                        </button>
                      </div>
                    )
                  })}
                </div>

                {/* Services Scroll Sentinel & Loader */}
                <div ref={loadMoreServicesRef} className="py-4 text-center">
                  {isLoadingMoreServices && (
                    <div className="inline-flex items-center gap-2 text-xs text-gray-500 py-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#dfa742]" />
                      <span>Loading more services...</span>
                    </div>
                  )}
                  {!isLoadingMoreServices && visibleServicesCount < services.length && (
                    <button
                      type="button"
                      onClick={() => setVisibleServicesCount((prev) => Math.min(prev + BATCH_SIZE, services.length))}
                      className="px-5 py-2 rounded-full border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50 shadow-sm transition-all"
                    >
                      Load More Services ({services.length - visibleServicesCount} more)
                    </button>
                  )}
                </div>
              </>
            )}
        </div>
      </main>

      {/* 4. Footer */}
      <TrendFooter />
    </div>
  )
}
