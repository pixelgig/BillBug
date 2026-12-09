import { createBlankInvoice } from "./defaults"
import { normalizeInvoiceData } from "./normalize"
import type { InvoiceData } from "./types"

const DRAFT_FORMAT = "billbug-draft"
const DRAFT_VERSION = 1

export function createDraftDocument(invoice: InvoiceData) {
  return { format: DRAFT_FORMAT, version: DRAFT_VERSION, invoice }
}

export function parseDraftDocument(text: string): InvoiceData {
  let document
  try {
    document = JSON.parse(text)
  } catch {
    throw new Error("Enter valid JSON or choose a BillBug draft file.")
  }

  if (document?.format !== DRAFT_FORMAT || document.version !== DRAFT_VERSION) {
    throw new Error("Choose a BillBug draft in the supported format.")
  }

  const raw = document.invoice
  if (typeof raw?.invoiceNumber !== "string" || !Array.isArray(raw.lineItems)
    || raw.lineItems.some((item: unknown) => !item || typeof item !== "object"
      || !("description" in item) || typeof item.description !== "string"
      || !("quantity" in item) || !Number.isFinite(item.quantity)
      || !("rate" in item) || !Number.isFinite(item.rate))) {
    throw new Error("The draft is missing an invoice number or has invalid line items.")
  }

  const invoice = normalizeInvoiceData(raw, createBlankInvoice())
  if (!invoice) throw new Error("The draft does not contain an invoice.")
  return {
    ...invoice,
    lineItems: invoice.lineItems.map((item, index) => ({ ...item, id: `item-${index + 1}` })),
  }
}
