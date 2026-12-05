import { Link } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { useLanguage } from "../context/LanguageContext"
import { DEFAULT_SALON_BANNERS } from "../services/salonService"
import useSalonBannerImage from "../hooks/useSalonBannerImage"

export default function SalonCatalogHero({ banner, pageTitle }) {
  const { getLocalizedPath } = useLanguage()
  const { image, mobileImage, imageKey, isBundled, onError } = useSalonBannerImage(banner, DEFAULT_SALON_BANNERS.services)
  const showOverlay = !isBundled && Boolean(banner.title?.trim() || banner.subtitle?.trim())

  return (
    <section className="relative overflow-hidden bg-[#0d0e11] text-white">
      <picture key={imageKey} className="block w-full select-none">
        {mobileImage && <source media="(max-width: 767px)" srcSet={mobileImage} />}
        <img
          src={image}
          alt={isBundled ? "Our Services & Products. Professional Care. Premium Quality." : banner.title || pageTitle}
          fetchpriority="high"
          decoding="async"
          width="1920"
          height={isBundled ? 500 : 450}
          onError={onError}
          className={isBundled
            ? "w-full h-auto"
            : `w-full h-auto object-cover object-center md:min-h-[320px] md:max-h-[460px] ${
              mobileImage ? "" : "min-h-[180px] sm:min-h-[260px] max-h-[460px]"
            }`}
        />
      </picture>

      {showOverlay && (
        <div className="absolute inset-0 flex items-center bg-gradient-to-r from-black/85 via-black/40 to-transparent">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
            <div className="max-w-xl text-left space-y-2.5 py-4">
              {banner.title && (
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-[#dfa742] tracking-tight">
                  {banner.title}
                </h1>
              )}
              {banner.subtitle && (
                <p className="text-gray-200 text-sm sm:text-base font-light tracking-wide">{banner.subtitle}</p>
              )}
              <nav className="flex items-center gap-2 text-xs text-gray-400 pt-1" aria-label="Breadcrumb">
                <Link to={getLocalizedPath("/")} className="hover:text-[#dfa742] transition-colors">Home</Link>
                <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
                <span className="text-gray-200 font-medium">{pageTitle}</span>
              </nav>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
