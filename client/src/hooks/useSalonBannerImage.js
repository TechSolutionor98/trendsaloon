import { useState } from "react"
import { getBannerImageUrl } from "../utils/imageUtils"

export default function useSalonBannerImage(banner, defaults) {
  const configuredImage = getBannerImageUrl(banner.image)
  const configuredMobileImage = getBannerImageUrl(banner.mobileImage)
  const fallbackImage = getBannerImageUrl(defaults.image)
  const fallbackMobileImage = getBannerImageUrl(defaults.mobileImage)
  const imageKey = `${configuredImage}\n${configuredMobileImage}`
  const [failures, setFailures] = useState({})
  const { desktopFailed, mobileFailed } = failures.key === imageKey ? failures : {}
  const image = !configuredImage || desktopFailed ? fallbackImage : configuredImage
  const mobileImage = configuredMobileImage && !mobileFailed
    ? configuredMobileImage
    : image === fallbackImage ? fallbackMobileImage : ""
  const isBundled = image === fallbackImage && (!mobileImage || mobileImage === fallbackMobileImage || mobileImage === image)

  const onError = ({ currentTarget }) => {
    if (mobileImage && mobileImage !== image && currentTarget.currentSrc === new URL(mobileImage, document.baseURI).href) {
      if (mobileImage !== fallbackMobileImage) {
        setFailures({ key: imageKey, desktopFailed, mobileFailed: true })
      }
    } else if (image !== fallbackImage) {
      setFailures({ key: imageKey, desktopFailed: true, mobileFailed })
    }
  }

  return {
    image,
    mobileImage: mobileImage === image ? "" : mobileImage,
    imageKey,
    isBundled,
    onError,
  }
}
