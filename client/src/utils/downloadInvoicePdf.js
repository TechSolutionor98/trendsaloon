// The customer invoice as a real PDF download.
//
// The numbers come from the same helpers as the on-screen invoice
// (InvoiceComponent), so the PDF can never disagree with it: prices are
// VAT-inclusive, the VAT line states the tax already inside the total, and
// the per-line splits add back up to the totals.
//
// Branding is Trend Saloon throughout: the header is the website's own black
// header with its white emblem (white-logo.png), the gold is the site's gold,
// and nothing from the old GrabA2Z / Crown Excel artwork appears. (The old
// print invoice showed a "Crown Excel" logo and a GrabA2Z admin logo; this
// PDF replaces both with the Trend Saloon emblem.)
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import { getInvoiceBreakdown } from "./invoiceBreakdown"
import {
  resolveOrderItemBasePrice,
  computeBaseSubtotal,
  deriveBaseDiscount,
} from "./orderPricing"
import { splitItemsVat, formatVatRateLabel, splitVatInclusive } from "./vat"
import {
  getPaymentMethodDisplay,
  getOrderCountryName,
  formatOrderPrice,
} from "./paymentUtils"
import { orderPickupStore } from "./orderCustomer"

const STORE = {
  name: "TREND SALOON",
  tagline: "G E N T S   S A L O O N",
  email: "support@trendcosmetica.com",
  website: "trendcosmetica.com",
  phone: "+971 559 740 849",
  trn: "100349772200003",
}

const BLACK = [14, 14, 16]
const GOLD = [223, 167, 66]
const GOLD_DARK = [179, 135, 67]
const DARK_TEXT = [30, 30, 30]
const MUTED_TEXT = [110, 110, 110]
const LINE = [225, 225, 225]
const LIGHT_FILL = [247, 247, 247]

// The website's emblem is white line art on transparency (it lives on the
// black header), so it is composited onto black here first: a transparent PNG
// dropped straight into a PDF can come out with a white box behind it.
const loadLogoDataUrl = () =>
  new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas")
        canvas.width = img.naturalWidth || 200
        canvas.height = img.naturalHeight || 200
        const ctx = canvas.getContext("2d")
        ctx.fillStyle = "#0e0e10"
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0)
        resolve(canvas.toDataURL("image/png"))
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = "/white-logo.png"
  })

export async function downloadInvoicePdf(order = {}) {
  const doc = new jsPDF({ unit: "pt", format: "a4" })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 40
  const contentWidth = pageWidth - margin * 2
  const right = pageWidth - margin

  const formatPrice = (price) => formatOrderPrice(price, order)

  // The same figures as the on-screen invoice, worked out the same way.
  const resolvedItems = Array.isArray(order?.orderItems) ? order.orderItems : []
  const protectionItems = resolvedItems.filter(
    (item) => item.isProtection || item.protectionData || item.protectionFor,
  )
  const regularItems = resolvedItems.filter(
    (item) => !item.isProtection && !item.protectionData && !item.protectionFor,
  )
  const baseSubtotal = computeBaseSubtotal(regularItems)
  const {
    subtotal,
    shipping,
    tax,
    vatRate,
    couponCode,
    couponDiscount,
    referralDiscount,
    loyaltyDiscount,
    displayTotal,
    codFee,
    codShippingFee,
    isCOD,
    paymentCharges,
    hasPaymentCharges,
    paymentChargesTotal,
  } = getInvoiceBreakdown(order)
  const derivedDiscount = deriveBaseDiscount(baseSubtotal, subtotal)
  const exVat = (amount) => splitVatInclusive(Number(amount) || 0, vatRate).net
  const feesTotal = hasPaymentCharges
    ? paymentChargesTotal
    : isCOD
      ? Number(codFee || 0) + Number(codShippingFee || 0)
      : 0
  const itemsNetShown = exVat(subtotal + (couponDiscount || 0))
  const discountsNetShown =
    exVat(couponDiscount || order.discountAmount || 0) +
    exVat(referralDiscount) +
    exVat(loyaltyDiscount)
  const vatShown = Math.max(
    0,
    displayTotal - (itemsNetShown - discountsNetShown) - shipping - feesTotal,
  )
  const vatLabel = formatVatRateLabel(vatRate)
  const regularVat = splitItemsVat(regularItems, vatRate)
  const protectionVat = splitItemsVat(protectionItems, vatRate)
  const vatByKey = new Map(
    [...regularVat.lines, ...protectionVat.lines].map((line) => [line.item, line]),
  )
  const lineVat = (item) => vatByKey.get(item) || { net: 0, vat: 0, gross: 0 }

  const orderNo = String(order?._id || "Order").slice(-6)
  const orderDate = order?.createdAt
    ? new Date(order.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : ""

  let y = margin

  const ensureSpace = (needed) => {
    if (y > pageHeight - 48 - needed) {
      doc.addPage()
      y = margin
    }
  }

  // ---- Header: the website's black header, with its white emblem ----
  const logoDataUrl = await loadLogoDataUrl()
  const headerH = 78
  doc.setFillColor(...BLACK)
  doc.rect(0, 0, pageWidth, headerH, "F")
  let nameX = margin
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "PNG", margin, 13, 52, 52)
    nameX = margin + 52 + 12
  }
  doc.setTextColor(255, 255, 255)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(20)
  doc.text(STORE.name, nameX, 36)
  doc.setTextColor(...GOLD)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  doc.text(STORE.tagline, nameX, 52)
  doc.setTextColor(255, 255, 255)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(15)
  doc.text("VAT INVOICE", right, 32, { align: "right" })
  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  doc.text(`Order #${orderNo}`, right, 48, { align: "right" })
  doc.text(orderDate, right, 62, { align: "right" })

  // ---- Contact + TRN ----
  y = headerH + 22
  doc.setTextColor(...MUTED_TEXT)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  doc.text(
    `Email: ${STORE.email}   •   Website: ${STORE.website}   •   Phone: ${STORE.phone}`,
    margin,
    y,
  )
  doc.text(`TRN: ${STORE.trn}`, right, y, { align: "right" })
  y += 18
  doc.setTextColor(...DARK_TEXT)
  doc.setFont("helvetica", "bold")
  doc.text(`Status: ${order.status || "New"}`, margin, y)

  // ---- Address boxes ----
  const drawLabelValue = (x, lineY, maxW, label, value) => {
    const labelText = `${label}: `
    doc.setFont("helvetica", "bold")
    const labelW = doc.getTextWidth(labelText)
    doc.text(labelText, x, lineY)
    doc.setFont("helvetica", "normal")
    const valueLines = doc.splitTextToSize(String(value ?? "N/A"), maxW - labelW)
    doc.text(valueLines, x + labelW, lineY)
    return valueLines.length
  }

  const drawAddressBox = (x, boxY, w, title, rows) => {
    const pad = 10
    const lineH = 13
    doc.setFontSize(9)
    const wrapped = rows.map(([label, value]) => {
      const labelW = doc.getTextWidth(`${label}: `)
      return {
        label,
        lines: doc.splitTextToSize(String(value ?? "N/A"), w - pad * 2 - labelW),
      }
    })
    const height =
      24 + wrapped.reduce((sum, row) => sum + row.lines.length * lineH, 0) + 8
    doc.setDrawColor(...LINE)
    doc.setLineWidth(0.75)
    doc.roundedRect(x, boxY, w, height, 3, 3)
    doc.setTextColor(...GOLD_DARK)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(10)
    doc.text(title.toUpperCase(), x + pad, boxY + 16)
    doc.setDrawColor(...GOLD)
    doc.setLineWidth(1.5)
    doc.line(x + pad, boxY + 21, x + pad + 28, boxY + 21)
    let lineY = boxY + 21 + lineH + 4
    doc.setTextColor(...DARK_TEXT)
    doc.setFontSize(9)
    wrapped.forEach((row) => {
      const count = drawLabelValue(x + pad, lineY, w - pad * 2, row.label, row.lines.join("\n"))
      lineY += count * lineH
    })
    return height
  }

  y += 16
  ensureSpace(120)
  const boxY = y
  const boxW = (contentWidth - 12) / 2
  if (order.deliveryType === "pickup") {
    const store = orderPickupStore(order)
    const boxH = drawAddressBox(margin, boxY, contentWidth, "Collect From Store", [
      ["Branch", store.name || "N/A"],
      ["Address", store.address || "N/A"],
      ["Branch phone", store.phone || "N/A"],
      [
        "Collected by",
        order.pickupDetails?.name || order.shippingAddress?.name || order.user?.name || "N/A",
      ],
      ["Contact", order.pickupDetails?.phone || order.shippingAddress?.phone || "N/A"],
      [
        "Email",
        order.pickupDetails?.email || order.shippingAddress?.email || order.user?.email || "N/A",
      ],
    ])
    y = boxY + boxH
  } else {
    const addressRows = (source) => [
      ["Name", source?.name || "N/A"],
      ["Email", source?.email || "N/A"],
      ["Phone", source?.phone || "N/A"],
      ["Address", source?.address || "N/A"],
      ["City", source?.city || "N/A"],
      ["State", source?.state || "N/A"],
      ["Zip Code", source?.zipCode || "N/A"],
      ["Country", getOrderCountryName(order)],
    ]
    const leftH = drawAddressBox(
      margin,
      boxY,
      boxW,
      "Shipping Address",
      addressRows(order.shippingAddress),
    )
    const rightH = drawAddressBox(
      margin + boxW + 12,
      boxY,
      boxW,
      "Billing Address",
      addressRows(order.billingAddress || order.shippingAddress),
    )
    y = boxY + Math.max(leftH, rightH)
  }

  // ---- Items table ----
  const itemRows = (items) =>
    items.map((item) => {
      const basePrice = resolveOrderItemBasePrice(item)
      const itemPrice = Number(item.price) || basePrice
      const showDiscount = basePrice > itemPrice
      const lineTotal = itemPrice * (item.quantity || 0)
      const baseTotal = basePrice * (item.quantity || 0)
      const nameLines = [item.name || "Product"]
      if (item.selectedColorData?.color) nameLines.push(`Color: ${item.selectedColorData.color}`)
      if (item.selectedDosData?.dosType) nameLines.push(`OS: ${item.selectedDosData.dosType}`)
      if (showDiscount) nameLines.push(`Base: ${formatPrice(baseTotal)}`)
      return [
        nameLines.join("\n"),
        String(item.quantity || 0),
        formatPrice(lineVat(item).net),
        formatPrice(lineVat(item).vat),
        formatPrice(lineTotal),
      ]
    })

  const tableStyle = {
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 5,
      textColor: DARK_TEXT,
      lineColor: LINE,
      lineWidth: 0.5,
    },
    headStyles: { fillColor: GOLD, textColor: [0, 0, 0], fontStyle: "bold", fontSize: 9 },
    columnStyles: {
      0: { cellWidth: "auto" },
      1: { halign: "center", cellWidth: 36 },
      2: { halign: "right", cellWidth: 78 },
      3: { halign: "right", cellWidth: 78 },
      4: { halign: "right", cellWidth: 82 },
    },
  }

  y += 18
  ensureSpace(80)
  doc.setTextColor(...DARK_TEXT)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(11)
  doc.text("ORDER ITEMS", margin, y)
  y += 8
  autoTable(doc, {
    ...tableStyle,
    startY: y,
    head: [["Product", "Qty", "Subtotal", vatLabel, "Total"]],
    body: itemRows(regularItems),
  })
  y = doc.lastAutoTable.finalY + 16

  if (protectionItems.length > 0) {
    ensureSpace(80)
    doc.setTextColor(...DARK_TEXT)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(11)
    doc.text("PROTECTION PLANS", margin, y)
    y += 8
    autoTable(doc, {
      ...tableStyle,
      startY: y,
      head: [["Protection", "Qty", "Subtotal", vatLabel, "Total"]],
      body: itemRows(protectionItems),
    })
    y = doc.lastAutoTable.finalY + 16
  }

  // ---- Totals ----
  const totalRows = []
  if (derivedDiscount > 0) {
    totalRows.push({ label: "Base Price:", value: formatPrice(exVat(baseSubtotal)), strike: true })
  }
  totalRows.push({
    label: "Subtotal (without VAT):",
    value: formatPrice(exVat(subtotal + (couponDiscount || 0))),
  })
  if (derivedDiscount > 0) {
    totalRows.push({ label: "Discount:", value: `-${formatPrice(exVat(derivedDiscount))}` })
  }
  if (couponDiscount > 0 || (order.couponCode && order.discountAmount > 0)) {
    totalRows.push({
      label: couponCode || order.couponCode ? `Coupon (${couponCode || order.couponCode}):` : "Coupon Discount:",
      value: `-${formatPrice(exVat(couponDiscount || order.discountAmount || 0))}`,
    })
  }
  if (referralDiscount > 0) {
    totalRows.push({
      label:
        order.referralRewardRole === "referee"
          ? "Referral welcome discount:"
          : "Referral reward:",
      value: `-${formatPrice(exVat(referralDiscount))}`,
    })
  }
  if (loyaltyDiscount > 0) {
    totalRows.push({
      label: `Trend Points applied${
        Number(order.loyaltyPointsRedeemed) > 0
          ? ` (${Number(order.loyaltyPointsRedeemed).toLocaleString()} points)`
          : ""
      }:`,
      value: `-${formatPrice(exVat(loyaltyDiscount))}`,
    })
  }
  const showShippingRow = !(
    shipping === 0 &&
    ((paymentCharges?.length > 0 &&
      paymentCharges.some((c) => c.name?.toLowerCase().includes("shipping"))) ||
      (!paymentCharges?.length && isCOD && codShippingFee > 0))
  )
  if (showShippingRow) {
    totalRows.push({
      label: "Shipping Charges (excl. VAT):",
      value: shipping === 0 ? "Free" : formatPrice(shipping),
    })
  }
  if (hasPaymentCharges) {
    paymentCharges.forEach((charge) => {
      totalRows.push({ label: `${charge.name} (excl. VAT):`, value: formatPrice(charge.amount) })
    })
  } else {
    if (isCOD && codFee > 0) {
      totalRows.push({
        label: "COD Handling Fee (non-refundable, excl. VAT):",
        value: formatPrice(codFee),
      })
    }
    if (isCOD && codShippingFee > 0) {
      totalRows.push({
        label: "COD Shipping Fee (non-refundable, excl. VAT):",
        value: formatPrice(codShippingFee),
      })
    }
  }
  totalRows.push({
    label: vatRate > 0 ? `${vatLabel} (items + fees):` : "VAT (Excluded):",
    value: formatPrice(vatRate > 0 ? vatShown : tax),
  })

  const totalsH = totalRows.length * 16 + 30
  ensureSpace(totalsH + 60)
  totalRows.forEach((row) => {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    doc.setTextColor(...DARK_TEXT)
    doc.text(row.label, right - 120, y, { align: "right" })
    doc.text(row.value, right, y, { align: "right" })
    if (row.strike) {
      const valueW = doc.getTextWidth(row.value)
      doc.setDrawColor(...DARK_TEXT)
      doc.setLineWidth(0.5)
      doc.line(right - valueW, y - 3, right, y - 3)
    }
    y += 16
  })
  y += 4
  doc.setFillColor(...GOLD)
  doc.rect(right - 320, y, 320, 26, "F")
  doc.setTextColor(0, 0, 0)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(12)
  doc.text("Total Amount:", right - 310, y + 17)
  doc.text(formatPrice(displayTotal), right - 10, y + 17, { align: "right" })
  y += 26 + 16

  // ---- Payment strip ----
  ensureSpace(60)
  const stripRows = [
    [
      `Payment Status: ${order.isPaid ? "Paid" : "Unpaid"}`,
      `Payment Method: ${getPaymentMethodDisplay(order)}`,
    ],
  ]
  if (order.paidAt) {
    stripRows.push([`Paid At: ${new Date(order.paidAt).toLocaleString()}`, ""])
  }
  if (order.trackingId) {
    stripRows.push([`Tracking ID: ${order.trackingId}`, ""])
  }
  const stripH = 12 + stripRows.length * 15 + 10
  doc.setFillColor(...LIGHT_FILL)
  doc.setDrawColor(...LINE)
  doc.setLineWidth(0.5)
  doc.roundedRect(margin, y, contentWidth, stripH, 3, 3, "FD")
  let stripY = y + 16
  doc.setFontSize(9)
  stripRows.forEach(([left, rightText]) => {
    doc.setTextColor(...DARK_TEXT)
    doc.setFont("helvetica", "bold")
    doc.text(left, margin + 10, stripY)
    if (rightText) {
      doc.text(rightText, right - 10, stripY, { align: "right" })
    }
    stripY += 15
  })
  y += stripH + 16

  // ---- Notes ----
  if (order.customerNotes || order.notes) {
    const noteText = doc.splitTextToSize(
      String(order.customerNotes || order.notes),
      contentWidth - 20,
    )
    ensureSpace(30 + noteText.length * 13)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(10)
    doc.setTextColor(...DARK_TEXT)
    doc.text("Special Notes:", margin, y)
    y += 14
    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    doc.text(noteText, margin, y)
    y += noteText.length * 13 + 8
  }

  doc.setTextColor(...MUTED_TEXT)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.text(`Downloaded: ${new Date().toLocaleDateString()}`, margin, y)

  // ---- Footer on every page ----
  const pageCount = doc.internal.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8)
    doc.setTextColor(...MUTED_TEXT)
    doc.text(
      "Thank you for shopping with Trend Saloon  •  trendcosmetica.com",
      margin,
      pageHeight - 24,
    )
    doc.text(`Page ${i} of ${pageCount}`, right, pageHeight - 24, { align: "right" })
  }

  doc.save(`Invoice_${orderNo}.pdf`)
}

export default downloadInvoicePdf
