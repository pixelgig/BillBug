export const INVOICE_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const

export function isInvoiceImageType(type: string) {
  return INVOICE_IMAGE_TYPES.some((supported) => type === supported)
}

export function normalizeInvoiceImage(value: unknown): string | null {
  if (typeof value !== "string") return null
  return INVOICE_IMAGE_TYPES.some((type) => value.startsWith(`data:${type};base64,`))
    ? value
    : null
}
