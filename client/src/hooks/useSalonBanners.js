import { useEffect, useState } from "react"
import { fetchSalonBanners, getCachedSalonBanners, SALON_BANNER_STORAGE_KEY } from "../services/salonService"

export default function useSalonBanners() {
  const [banners, setBanners] = useState(getCachedSalonBanners)

  useEffect(() => {
    let active = true
    const refresh = async () => {
      const current = await fetchSalonBanners()
      if (active) setBanners(current)
    }
    const syncFromStorage = (event) => {
      if (event.key === SALON_BANNER_STORAGE_KEY) setBanners(getCachedSalonBanners())
    }
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refresh()
    }

    refresh()
    window.addEventListener("focus", refreshWhenVisible)
    document.addEventListener("visibilitychange", refreshWhenVisible)
    window.addEventListener("storage", syncFromStorage)
    return () => {
      active = false
      window.removeEventListener("focus", refreshWhenVisible)
      document.removeEventListener("visibilitychange", refreshWhenVisible)
      window.removeEventListener("storage", syncFromStorage)
    }
  }, [])

  return banners
}
