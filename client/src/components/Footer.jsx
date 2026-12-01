"use client"

import { Link } from "react-router-dom"
import { Facebook, Instagram, Plus, Minus, Linkedin } from "lucide-react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faPinterest } from "@fortawesome/free-brands-svg-icons"
import { faTiktok } from "@fortawesome/free-brands-svg-icons"
import { faYoutube } from "@fortawesome/free-brands-svg-icons"
import { useState, useEffect } from "react"
import { useTheme } from "../context/ThemeContext"

import { generateShopURL } from "../utils/urlUtils"
import { getCategoryTreeCached } from "../services/categoryTreeCache"
import { useLanguage } from "../context/LanguageContext"

import NewsletterModal from "./NewsletterModal";
import TranslatedText from "./TranslatedText";

const Footer = ({ className = "" }) => {
  const { logos } = useTheme()
  const { getLocalizedPath } = useLanguage()
  // State for mobile accordion sections
  const [openSections, setOpenSections] = useState({
    categories: false,
    legal: false,
    support: false,
    connect: false,
  })
  const [categories, setCategories] = useState([])
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [showNewsletterModal, setShowNewsletterModal] = useState(false);
  const [subCategories, setSubCategories] = useState([])
  const [columnCount, setColumnCount] = useState(5)
  const googlePlayLink = "https://play.google.com/store/apps/details?id=ae.grabatoz1.grabatoz1"
  const appStoreLink = "https://www.apple.com/app-store/"

  // Update column count based on screen width and zoom level
  useEffect(() => {
    const updateColumnCount = () => {
      const width = window.innerWidth

      if (width >= 1536) {
        // 2xl screens - adjust based on viewport width (increases when zooming out)
        if (width >= 2200) {
          // 75% zoom or less
          setColumnCount(6)
        } else if (width >= 1920) {
          // 80% zoom
          setColumnCount(5)
        } else if (width >= 1700) {
          // 90% zoom
          setColumnCount(5)
        } else {
          // 100% zoom
          setColumnCount(5)
        }
      } else {
        setColumnCount(5)
      }
    }

    updateColumnCount()
    window.addEventListener("resize", updateColumnCount)
    return () => window.removeEventListener("resize", updateColumnCount)
  }, [])

  const fetchCategories = async () => {
    try {
      const data = await getCategoryTreeCached()
      const validCategories = data.filter((cat) => {
        const isValid =
          cat &&
          typeof cat === "object" &&
          cat.name &&
          typeof cat.name === "string" &&
          cat.name.trim() !== "" &&
          cat.isActive !== false &&
          !cat.isDeleted &&
          !cat.name.match(/^[0-9a-fA-F]{24}$/)
        return isValid
      })
      validCategories.sort((a, b) => a.name.localeCompare(b.name))
      setCategories(validCategories)

      // Derive a flat subcategory list from the tree to avoid a second heavy API request.
      const derivedSubs = []
      const collectSubcategories = (nodes, parentCategoryName = "", parentCategoryId = null, parentCategorySlug = "") => {
        if (!Array.isArray(nodes)) return
        for (const node of nodes) {
          if (node && node._id && node.name) {
            derivedSubs.push({
              ...node,
              _footerParentCategoryName: parentCategoryName || "",
              _footerParentCategoryId: parentCategoryId || null,
              _footerParentCategorySlug: parentCategorySlug || "",
            })
          }
          if (Array.isArray(node.children)) {
            collectSubcategories(node.children, parentCategoryName, parentCategoryId, parentCategorySlug)
          }
        }
      }
      for (const category of validCategories) {
        if (Array.isArray(category.children)) {
          collectSubcategories(category.children, category.name, category._id, category.slug || category.name)
        }
      }
      setSubCategories(derivedSubs)
    } catch (error) {
      console.error("Error fetching categories:", error)
    }
  }

  useEffect(() => {
    fetchCategories()
  }, [])

  const toggleSection = (section) => {
    setOpenSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }))
  }

  const handleNewsletterInput = (e) => setNewsletterEmail(e.target.value);
  const handleNewsletterSubmit = (e) => {
    e.preventDefault();
    if (newsletterEmail) setShowNewsletterModal(true);
  };

  return (
    <>
      {/* Desktop Footer - Hidden on mobile */}
      <footer className={`hidden md:block text-white  ${className}`}>
        <div className="w-full bg-footer-bg text-footer-text">
          <div className="max-w-[1440px] mx-auto pt-8 pb-9 px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
            <div className={`grid ${columnCount === 6 ? 'grid-cols-6' : 'grid-cols-5'} gap-4 lg:gap-6 xl:gap-8`}>
              {/* Column 1 - Newsletter Subscription */}
              <div className="col-span-1 flex flex-col">
                {/* Logo and Heading */}
                <h3 className="text-lg lg:text-xl xl:text-2xl font-bold mb-3 lg:mb-4">
                  <img
                    src={logos.footer || "/logo.png"}
                    alt={logos.altText || "Logo"}
                    width={logos.footerWidth || 128}
                    height="44"
                    className="h-auto object-contain"
                    style={{ width: `${logos.footerWidth || 128}px`, maxWidth: "100%" }}
                  />
                </h3>
                {/* Text */}
                <p className="text-xs lg:text-sm text-white mb-3 lg:mb-4"><TranslatedText>Subscribe to our newsletter</TranslatedText></p>

                {/* Form */}
                <form className="mb-3 lg:mb-4 p-1 bg-white rounded-full w-full max-w-[280px]" onSubmit={handleNewsletterSubmit}>
                  <div className="flex w-full">
                    {/* Search Input Div */}
                    <div className="flex-grow">
                      <input
                        type="email"
                        placeholder="Your email"
                        className="w-full pl-2 lg:pl-3 py-1.5 lg:py-2 xl:py-3 text-xs lg:text-sm bg-white placeholder-gray-400 rounded-full border-white text-black focus:outline-none focus:ring-0 focus:border-white"
                        value={newsletterEmail}
                        onChange={handleNewsletterInput}
                        required
                      />
                    </div>

                    {/* Button Div */}
                    <div>
                      <button type="submit" className="h-full bg-lime-500 text-white rounded-full px-2 lg:px-3 xl:px-5 text-xs lg:text-sm whitespace-nowrap">
                        <TranslatedText>Subscribe</TranslatedText>
                      </button>
                    </div>
                  </div>
                </form>
                {showNewsletterModal && (
                  <NewsletterModal
                    email={newsletterEmail}
                    onClose={() => setShowNewsletterModal(false)}
                  />
                )}

                {/* Social Icons */}
                <div className="flex flex-wrap gap-2 lg:gap-3 pl-0 lg:pl-2">
                  <a href="https://www.facebook.com/grabatozae/" target="_blank" className="text-white hover:text-footer-link-hover">
                    <Facebook className="w-4 h-4 lg:w-5 lg:h-5" />
                  </a>
                  <a href="https://x.com/GrabAtoz" target="_blank" className="text-white hover:text-footer-link-hover transition-colors duration-200 ease-in-out" aria-label="X (Twitter)">
                    <svg viewBox="0 0 24 24" className="w-4 h-4 lg:w-5 lg:h-5 fill-current" role="img">
                      <path d="M18.25 2h3.5l-7.66 8.73L24 22h-6.87l-5.02-6.58L6.3 22H2.8l8.2-9.34L0 2h7.04l4.54 6.02L18.25 2z" />
                    </svg>
                  </a>
                  <a href="https://www.instagram.com/grabatoz/" target="_blank" className="text-white hover:text-footer-link-hover">
                    <Instagram className="w-4 h-4 lg:w-5 lg:h-5" />
                  </a>
                  <a href="https://www.linkedin.com/company/grabatozae" target="_blank" className="text-white hover:text-footer-link-hover">
                    <Linkedin className="w-4 h-4 lg:w-5 lg:h-5" />
                  </a>
                  <a href="https://www.pinterest.com/grabatoz/" target="_blank" className="text-white hover:text-footer-link-hover">
                    <FontAwesomeIcon icon={faPinterest} className="w-4 h-4 lg:w-5 lg:h-5" />
                  </a>
                  <a href="https://www.tiktok.com/@grabatoz" target="_blank" className="text-white hover:text-footer-link-hover">
                    <FontAwesomeIcon icon={faTiktok} className="w-4 h-4 lg:w-5 lg:h-5" />
                  </a>
                  <a href="https://www.youtube.com/@grabAtoZ" target="_blank" className="text-white hover:text-footer-link-hover">
                    <FontAwesomeIcon icon={faYoutube} className="w-4 h-4 lg:w-5 lg:h-5" />
                  </a>


                </div>

                <div className="flex items-center pt-4 lg:pt-6 xl:pt-7 px-0 lg:px-2">
                  <div className="flex items-center gap-2">
                    <a
                      href={googlePlayLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Download from Google Play"
                      className="inline-flex items-center justify-center bg-white rounded-lg p-1.5 shadow-sm transition-transform hover:scale-[1.02]"
                    >
                      <img
                        src="/google_play.png"
                        alt="Google Play"
                        width="88"
                        height="26"
                        loading="lazy"
                        decoding="async"
                        className="h-5 lg:h-6 xl:h-7 w-auto"
                      />
                    </a>
                    <a
                      href={appStoreLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Download from App Store"
                      className="inline-flex items-center justify-center bg-white rounded-lg p-1.5 shadow-sm transition-transform hover:scale-[1.02]"
                    >
                      <img
                        src="/app_store.png"
                        alt="App Store"
                        width="88"
                        height="26"
                        loading="lazy"
                        decoding="async"
                        className="h-5 lg:h-6 xl:h-7 w-auto"
                      />
                    </a>
                  </div>
                </div>
              </div>

              {/* Column 2 - Top Categories */}
              <div className="col-span-1 flex flex-col ml-8 lg:ml-10 xl:ml-14 2xl:ml-16">
                <h3 className="text-sm lg:text-base xl:text-lg 2xl:text-xl font-semibold mb-2 lg:mb-3 xl:mb-4 text-footer-heading"><TranslatedText>Top Categories</TranslatedText></h3>
                <ul className="space-y-1 lg:space-y-1.5 text-footer-link text-[10px] lg:text-xs xl:text-sm">
                  <li>
                    <Link to={getLocalizedPath("/offers/gaming-zone")} className="hover:text-footer-link-hover">
                      <TranslatedText>Gaming Zone</TranslatedText>
                    </Link>
                  </li>
                  {categories
                    .filter((category) => !category.name.includes('/') || !category.name.toLowerCase().includes('channel'))
                    .slice(0, 9)
                    .map((category) => (
                    <li key={category._id}>
                      <Link to={generateShopURL({ parentCategory: category.slug || category.name })} className="hover:text-footer-link-hover">
                        <TranslatedText text={category.name} sourceDoc={category} fieldName="name" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Column 3 - More Categories */}
              <div className="col-span-1 flex flex-col ml-8 lg:ml-10 xl:ml-14 2xl:ml-16">
                <h3 className="text-sm lg:text-base xl:text-lg 2xl:text-xl font-semibold mb-2 lg:mb-3 xl:mb-4 text-footer-heading"><TranslatedText>More Categories</TranslatedText></h3>
                <ul className="space-y-1 lg:space-y-1.5 text-footer-link text-[10px] lg:text-xs xl:text-sm">
                  {subCategories
                    .filter((subCategory) => {
                      const level = Number(subCategory.level || 1)
                      const hasParentCategory = !!subCategory._footerParentCategoryName
                      const isTopLevelSubcategory = level === 1 || !subCategory.parentSubCategory
                      const isAllowedName =
                        !subCategory.name.includes("/") || !subCategory.name.toLowerCase().includes("channel")
                      return hasParentCategory && isTopLevelSubcategory && isAllowedName
                    })
                    .slice(0, 8)
                    .map((subCategory) => (
                    <li key={`sub-${subCategory._id}`}>
                      <Link to={generateShopURL({
                        parentCategory: subCategory._footerParentCategorySlug || subCategory._footerParentCategoryName,
                        subcategory: subCategory.slug || subCategory.name
                      })} className="hover:text-footer-link-hover">
                        <TranslatedText text={subCategory.name} sourceDoc={subCategory} fieldName="name" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Column 4 - Support */}
              <div className="col-span-1 flex flex-col ml-8 lg:ml-10 xl:ml-14 2xl:ml-16">
                <h3 className="text-sm lg:text-base xl:text-lg 2xl:text-xl font-semibold mb-2 lg:mb-3 xl:mb-4 text-footer-heading"><TranslatedText>Legal</TranslatedText></h3>
                <ul className="space-y-1 lg:space-y-1.5 text-footer-link text-[10px] lg:text-xs xl:text-sm">
                  <li>
                    <Link to={getLocalizedPath("/refund-return")} className="hover:text-footer-link-hover">
                      <TranslatedText>Refund and Return</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/cookies-policy")} className="hover:text-footer-link-hover">
                      <TranslatedText>Cookies Policy</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/terms-conditions")} className="hover:text-footer-link-hover">
                      <TranslatedText>Terms & Conditions</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/privacy-policy")} className="hover:text-footer-link-hover">
                      <TranslatedText>Privacy Policy</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/disclaimer-policy")} className="hover:text-footer-link-hover">
                      <TranslatedText>Disclaimer Policy</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/track-order")} className="hover:text-footer-link-hover">
                      <TranslatedText>Track Order</TranslatedText>
                    </Link>
                  </li>

                  <li>
                    <Link to={getLocalizedPath("/voucher-terms")} className="hover:text-footer-link-hover">
                      <TranslatedText>Voucher Terms</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/delivery-terms")} className="hover:text-footer-link-hover">
                      <TranslatedText>Delivery Terms</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/referral-program-terms")} className="hover:text-footer-link-hover">
                      <TranslatedText>Referral Programme Terms</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/grabian-points-terms")} className="hover:text-footer-link-hover">
                      <TranslatedText>Trend Points Terms</TranslatedText>
                    </Link>
                  </li>
                </ul>
              </div>

              {/* Column 5 - Legal */}
              <div className="col-span-1 flex flex-col ml-8 lg:ml-10 xl:ml-14 2xl:ml-16">
                <h3 className="text-sm lg:text-base xl:text-lg 2xl:text-xl font-semibold mb-2 lg:mb-3 xl:mb-4 text-footer-heading"><TranslatedText>Support</TranslatedText></h3>
                <ul className="space-y-1 lg:space-y-1.5 text-footer-link text-[10px] lg:text-xs xl:text-sm">
                  <li>
                    <Link to={getLocalizedPath("/shop")} className="hover:text-footer-link-hover">
                      <TranslatedText>Shop</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/about")} className="hover:text-footer-link-hover">
                      <TranslatedText>About Us</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/contact")} className="hover:text-footer-link-hover">
                      <TranslatedText>Contact Us</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/blogs")} rel="noopener noreferrer" className="hover:text-footer-link-hover">
                      <TranslatedText>Blog</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/login")} className="hover:text-footer-link-hover">
                      <TranslatedText>Login</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/register")} className="hover:text-footer-link-hover">
                      <TranslatedText>Register</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/wishlist")} className="hover:text-footer-link-hover">
                      <TranslatedText>Wishlist</TranslatedText>
                    </Link>
                  </li>
                  <li>
                    <Link to={getLocalizedPath("/cart")} className="hover:text-footer-link-hover font-semibold">
                      <TranslatedText>Cart</TranslatedText>
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Desktop Bottom Footer */}
      <section className="hidden md:block">
        <div className="max-w-[1440px] mx-auto flex flex-row justify-between items-center gap-3 lg:gap-6 xl:gap-8 px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 py-2 lg:py-3">
          {/* 1st Column: Text */}
          <div className="flex-1 min-w-0">
            <p className="text-[10px] lg:text-xs xl:text-sm font-bold whitespace-nowrap">© {new Date().getFullYear()} Trend Saloon Powered By Trend Cosmetica</p>
          </div>

          {/* 2nd Column: Image */}
          <div className="flex-1 flex justify-center min-w-0">
            <img
              src="/1.svg"
              alt="Payment Methods"
              fetchPriority="high"
              loading="eager"
              className="rounded-lg h-6 lg:h-8 xl:h-10 w-auto object-contain"
            />
          </div>

          {/* 3rd Column: App Store Images */}
          <div className="flex-1 flex justify-end items-center min-w-0">
            <div className="flex items-center">
              <p className="text-[10px] lg:text-xs xl:text-sm font-bold whitespace-nowrap">Developed By <span className="text-lime-500"><a href="https://techsolutionor.com" target="_blank" rel="noopener noreferrer">Tech Solutionor</a></span></p>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile Footer - Only visible on mobile */}
      <footer className="md:hidden bg-footer-mobile text-footer-mobile-text">
        {/* Categories Section */}
        <div className="border-b border-footer-border">
          <button
            onClick={() => toggleSection("categories")}
            className="w-full flex justify-between items-center p-4 text-left"
          >
            <span className="text-lg font-semibold text-footer-mobile-heading"><TranslatedText>Categories</TranslatedText></span>
            {openSections.categories ? <Minus size={20} /> : <Plus size={20} />}
          </button>
          {openSections.categories && (
            <div className="px-4 pb-4">
              <ul className="space-y-3">
                {categories.map((cat) => (
                  <li key={cat._id}>
                    <Link
                      to={getLocalizedPath(`/shop/${encodeURIComponent(cat.slug || cat.name)}`)}
                      className="text-footer-mobile-text hover:text-footer-mobile-link-hover"
                    >
                      <TranslatedText text={cat.name} sourceDoc={cat} fieldName="name" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Legal Section */}
        <div className="border-b border-footer-border">
          <button
            onClick={() => toggleSection("legal")}
            className="w-full flex justify-between items-center p-4 text-left"
          >
            <span className="text-lg font-semibold text-footer-mobile-heading"><TranslatedText>Legal</TranslatedText></span>
            {openSections.legal ? <Minus size={20} /> : <Plus size={20} />}
          </button>
          {openSections.legal && (
            <div className="px-4 pb-4">
              <ul className="space-y-3">
                <li>
                  <Link to={getLocalizedPath("/about")} className="text-footer-mobile-text hover:text-footer-mobile-link-hover">
                    <TranslatedText>About Us</TranslatedText>
                  </Link>
                </li>
                <li>
                  <Link to={getLocalizedPath("/contact")} className="text-footer-mobile-text hover:text-footer-mobile-link-hover">
                    <TranslatedText>Contact Us</TranslatedText>
                  </Link>
                </li>
                <li>
                  <Link to={getLocalizedPath("/blogs")} rel="noopener noreferrer" className="text-footer-mobile-text hover:text-footer-mobile-link-hover">
                    <TranslatedText>Blog</TranslatedText>
                  </Link>
                </li>
                <li>
                  <Link to={getLocalizedPath("/shop")} className="text-footer-mobile-text hover:text-footer-mobile-link-hover">
                    <TranslatedText>Shop</TranslatedText>
                  </Link>
                </li>
                <li>
                  <Link to={getLocalizedPath("/login")} className="text-footer-mobile-text hover:text-footer-mobile-link-hover">
                    <TranslatedText>Login</TranslatedText>
                  </Link>
                </li>
                <li>
                  <Link to={getLocalizedPath("/register")} className="text-footer-mobile-text hover:text-footer-mobile-link-hover">
                    <TranslatedText>Register</TranslatedText>
                  </Link>
                </li>
              </ul>
            </div>
          )}
        </div>

        {/* Support Section */}
        <div className="border-b border-footer-border">
          <button
            onClick={() => toggleSection("support")}
            className="w-full flex justify-between items-center p-4 text-left"
          >
            <span className="text-lg font-semibold text-footer-mobile-heading"><TranslatedText>Support</TranslatedText></span>
            {openSections.support ? <Minus size={20} /> : <Plus size={20} />}
          </button>
          {openSections.support && (
            <div className="px-4 pb-4">
              <ul className="space-y-3">
                <li>
                  <Link to={getLocalizedPath("/refund-return")} className="text-footer-mobile-text hover:text-footer-mobile-link-hover">
                    <TranslatedText>Refund and Return</TranslatedText>
                  </Link>
                </li>
                <li>
                  <Link to={getLocalizedPath("/cookies-policy")} className="text-footer-mobile-text hover:text-footer-mobile-link-hover">
                    <TranslatedText>Cookies Policy</TranslatedText>
                  </Link>
                </li>
                <li>
                  <Link to={getLocalizedPath("/terms-conditions")} className="text-footer-mobile-text hover:text-footer-mobile-link-hover">
                    <TranslatedText>Terms & Conditions</TranslatedText>
                  </Link>
                </li>
                <li>
                  <Link to={getLocalizedPath("/privacy-policy")} className="text-footer-mobile-text hover:text-footer-mobile-link-hover">
                    <TranslatedText>Privacy Policy</TranslatedText>
                  </Link>
                </li>
                <li>
                  <Link to={getLocalizedPath("/disclaimer-policy")} className="text-footer-mobile-text hover:text-footer-mobile-link-hover">
                    <TranslatedText>Disclaimer Policy</TranslatedText>
                  </Link>
                </li>
                <li>
                  <Link to={getLocalizedPath("/track-order")} className="text-footer-mobile-text hover:text-footer-mobile-link-hover">
                    <TranslatedText>Track Order</TranslatedText>
                  </Link>
                </li>
                <li>
                  <Link to={getLocalizedPath("/wishlist")} className="text-footer-mobile-text hover:text-footer-mobile-link-hover">
                    <TranslatedText>Wishlist</TranslatedText>
                  </Link>
                </li>
                <li>
                  <Link to={getLocalizedPath("/cart")} className="text-footer-mobile-text hover:text-footer-mobile-link-hover font-semibold">
                    <TranslatedText>Cart</TranslatedText>
                  </Link>
                </li>
              </ul>
            </div>
          )}
        </div>

        {/* Connect Section */}
        <div className="border-b border-footer-border">
          <button
            onClick={() => toggleSection("connect")}
            className="w-full flex justify-between items-center p-4 text-left"
          >
            <span className="text-lg font-semibold text-footer-mobile-heading"><TranslatedText>Connect</TranslatedText></span>
            {openSections.connect ? <Minus size={20} /> : <Plus size={20} />}
          </button>
          {openSections.connect && (
            <div className="px-4 pb-4">
              <div className="mb-4">
                {/* <h4 className="text-sm font-semibold text-footer-mobile-heading mb-3">Connect With Us</h4> */}
                <div className="flex space-x-4">
                  <a
                    href="https://www.facebook.com/grabatozae/"
                    className="w-10 h-10 rounded-full flex items-center justify-center border border-gray-200 bg-white hover:bg-gray-100"
                    aria-label="Facebook"
                  >
                    <Facebook size={20} className="text-[#1877F2]" />
                  </a>
                  <a
                    href="https://x.com/GrabAtoz"
                    className="w-10 h-10 rounded-full flex items-center justify-center border border-gray-200 bg-white hover:bg-gray-100"
                    aria-label="X (Twitter)"
                  >
                    <svg viewBox="0 0 24 24" className="w-5 h-5 text-black fill-current" role="img">
                      <path d="M18.25 2h3.5l-7.66 8.73L24 22h-6.87l-5.02-6.58L6.3 22H2.8l8.2-9.34L0 2h7.04l4.54 6.02L18.25 2z" />
                    </svg>
                  </a>
                  <a
                    href="https://www.instagram.com/grabatoz/"
                    className="w-10 h-10 rounded-full flex items-center justify-center border border-gray-200 bg-white hover:bg-gray-100"
                    aria-label="Instagram"
                  >
                    <Instagram size={20} className="text-[#E4405F]" />
                  </a>
                  <a
                    href="https://www.linkedin.com/company/grabatozae"
                    className="w-10 h-10 rounded-full flex items-center justify-center border border-gray-200 bg-white hover:bg-gray-100"
                    aria-label="LinkedIn"
                  >
                    <Linkedin size={20} className="text-[#0A66C2]" />
                  </a>
                  <a
                    href="https://www.pinterest.com/grabatoz/"
                    className="w-10 h-10 rounded-full flex items-center justify-center border border-gray-200 bg-white hover:bg-gray-100"
                    aria-label="Pinterest"
                  >
                    <FontAwesomeIcon icon={faPinterest} style={{ width: '20px', height: '20px', color: '#E60023' }} />
                  </a>
                  <a
                    href="https://www.tiktok.com/@grabatoz"
                    className="w-10 h-10 rounded-full flex items-center justify-center border border-gray-200 bg-white hover:bg-gray-100"
                    aria-label="TikTok"
                  >
                    <FontAwesomeIcon icon={faTiktok} style={{ width: '20px', height: '20px', color: '#000' }} />
                  </a>
                  <a
                    href="https://www.youtube.com/@grabAtoZ"
                    className="w-10 h-10 rounded-full flex items-center justify-center border border-gray-200 bg-white hover:bg-gray-100"
                    aria-label="YouTube"
                  >
                    <FontAwesomeIcon icon={faYoutube} style={{ width: '20px', height: '20px', color: '#FF0000' }} />
                  </a>
                </div>



              </div>
            </div>
          )}
        </div>

        {/* Shop On The Go Section - Always Visible */}
        <div className="bg-footer-bottom text-footer-bottom-text p-6">
          <h3 className="text-xl font-bold text-center mb-4"><TranslatedText>Shop On The Go</TranslatedText></h3>
          <div className="flex justify-center space-x-4 mb-6 ">
            <a
              href={googlePlayLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Download from Google Play"
              className="inline-flex items-center justify-center bg-white rounded-lg p-1.5 shadow-sm"
            >
              <img src="/google_play.png" alt="Google Play" width="120" height="32" loading="lazy" decoding="async" className="h-8 w-auto" />
            </a>
            <a
              href={appStoreLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Download from App Store"
              className="inline-flex items-center justify-center bg-white rounded-lg p-1.5 shadow-sm"
            >
              <img src="/app_store.png" alt="App Store" width="120" height="32" loading="lazy" decoding="async" className="h-8 w-auto" />
            </a>
          </div>

          {/* Payment Methods */}
          <div className="flex justify-center mb-4">
            <img src="/1.svg" alt="Payment Methods" fetchPriority="high" loading="eager" width="243" height="32" className="h-8 w-auto" />
          </div>

          {/* Copyright */}
          <div className="text-center text-sm text-gray-300">
            <p>© {new Date().getFullYear()} Trend Saloon powered by Trend Cosmetica.</p>
            <p className="mt-1">Develop By <a href="https://techsolutionor.com" target="_blank" rel="noopener noreferrer">Tech Solutionor</a></p>
          </div>
        </div>
      </footer>
    </>
  )
}

export default Footer
