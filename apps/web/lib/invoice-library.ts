import { normalizeInvoiceImage, type InvoiceData, type LineItem } from "@billy/invoice-core"

export const LIBRARY_KEY = "billbug_invoice_library_v1"
export const COMPANY_STAMP_KEY = "billbug_company_stamp_v1"

export type CustomerDetails = Required<Pick<InvoiceData, "clientName" | "clientAddress" | "clientEmail" | "clientGstin" | "shippingAddress">>
export type CatalogItem = Omit<LineItem, "id" | "quantity" | "discountRate">

interface SavedEntry<T> {
  id: string
  details: T
}

export interface InvoiceLibrary {
  customers: SavedEntry<CustomerDetails>[]
  items: SavedEntry<CatalogItem & { currency: string }>[]
}

export function readInvoiceLibrary(): InvoiceLibrary {
  const raw = localStorage.getItem(LIBRARY_KEY)
  const parsed: Partial<InvoiceLibrary> | null = raw ? JSON.parse(raw) : null
  return {
    customers: Array.isArray(parsed?.customers)
      ? parsed.customers
        .filter(entry => typeof entry?.id === "string" && typeof entry.details?.clientName === "string")
        .map(({ id, details }) => ({
          id,
          details: {
            clientName: details.clientName,
            clientAddress: typeof details.clientAddress === "string" ? details.clientAddress : "",
            clientEmail: typeof details.clientEmail === "string" ? details.clientEmail : "",
            clientGstin: typeof details.clientGstin === "string" ? details.clientGstin : "",
            shippingAddress: typeof details.shippingAddress === "string" ? details.shippingAddress : "",
          },
        }))
      : [],
    items: Array.isArray(parsed?.items)
      ? parsed.items.filter(entry => typeof entry?.id === "string" && typeof entry.details?.description === "string")
      : [],
  }
}

export async function updateInvoiceLibrary(update: (library: InvoiceLibrary) => void) {
  const write = () => {
    const library = readInvoiceLibrary()
    update(library)
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(library))
    return library
  }
  return navigator.locks ? navigator.locks.request(LIBRARY_KEY, write) : write()
}

export function readCompanyStamp() {
  return normalizeInvoiceImage(localStorage.getItem(COMPANY_STAMP_KEY))
}

export function rememberCompanyStamp(stamp: string) {
  localStorage.setItem(COMPANY_STAMP_KEY, stamp)
}
