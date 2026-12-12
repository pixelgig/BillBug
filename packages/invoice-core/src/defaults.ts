import type { InvoiceData, LineItem } from "./types"
import { firstInvoiceNumber, nextInvoiceNumber } from "./numbering"

const DEFAULT_TEMPLATE_ID = "gst-ledger"

/** A calendar date as the editor stores it: `YYYY-MM-DD`. */
export function toDateString(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** `date` moved by whole days, as a `YYYY-MM-DD` string. */
export function addDays(date: string, days: number): string {
  const next = new Date(`${date}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + days)
  return toDateString(next)
}

/** The sample invoice a brand-new editor opens with. */
export function createDefaultInvoice(today: Date = new Date()): InvoiceData {
  const issued = toDateString(today)

  return {
    businessName: "Your Company",
    businessTagline: "Design & Product Studio",
    logoUrl: null,
    businessAddress: "Sample Road\nNew Delhi, India",
    businessEmail: "billing@example.invalid",
    businessPhone: "",
    gstin: "",
    clientName: "Acme Corp",
    clientAddress: "Sample Address\nNew Delhi, India",
    clientEmail: "customer@example.invalid",
    clientGstin: "",
    placeOfSupply: "07",
    poNumber: "",
    invoiceNumber: firstInvoiceNumber(today),
    invoiceDate: issued,
    dueDate: addDays(issued, 7),
    lineItems: [
      {
        id: "item-1",
        description: "Website redesign",
        hsnCode: "",
        quantity: 1,
        rate: 1200,
      },
      {
        id: "item-2",
        description: "Brand guidelines",
        hsnCode: "",
        quantity: 1,
        rate: 650,
      },
    ],
    taxRate: 18,
    taxLabel: "GST",
    discountRate: 0,
    currency: "INR",
    templateId: DEFAULT_TEMPLATE_ID,
    stampUrl: null,
    notes: "Thank you for your business. Please reach out if you have any questions.",
    paymentTerms: "Payment due within 7 days via bank transfer or card.",
    bankName: "",
    bankAccount: "",
    bankIfsc: "",
    reverseChargeLabel: "Reverse charge applicable",
    options: {
      showGSTIN: true,
      showHSNCode: true,
      showCGST: true,
      showSGST: true,
      showIGST: false,
      showReverseCharge: false,
      showPONumber: false,
      showBankDetails: false,
      showDigitalStamp: false,
    },
  }
}

/** An invoice before the user enters any details. */
export function createBlankInvoice(): InvoiceData {
  return {
    businessName: "",
    businessTagline: "",
    logoUrl: null,
    businessAddress: "",
    businessEmail: "",
    businessPhone: "",
    gstin: "",
    clientName: "",
    clientAddress: "",
    clientEmail: "",
    poNumber: "",
    invoiceNumber: "",
    invoiceDate: "",
    dueDate: "",
    lineItems: [],
    taxRate: 0,
    taxLabel: "Tax",
    discountRate: 0,
    currency: "INR",
    templateId: DEFAULT_TEMPLATE_ID,
    stampUrl: null,
    notes: "",
    paymentTerms: "",
    bankName: "",
    bankAccount: "",
    bankIfsc: "",
    reverseChargeLabel: "Reverse charge applicable",
    options: {
      showGSTIN: false,
      showHSNCode: false,
      showCGST: false,
      showSGST: false,
      showIGST: false,
      showReverseCharge: false,
      showPONumber: false,
      showBankDetails: false,
      showDigitalStamp: false,
    },
  }
}

/** Empty invoice values with common field labels enabled for a blank design. */
export function createBlankTemplateInvoice(templateId: string): InvoiceData {
  const invoice = createBlankInvoice()
  return {
    ...invoice,
    templateId,
    options: {
      ...invoice.options,
      showGSTIN: true,
      showHSNCode: true,
      showCGST: true,
      showSGST: true,
      showPONumber: true,
      showBankDetails: true,
    },
  }
}

export function createLineItem(id: string): LineItem {
  return {
    id,
    description: "New line item",
    hsnCode: "",
    quantity: 1,
    rate: 0,
  }
}

export function createDraft(today = new Date()): InvoiceData {
  const invoiceDate = toDateString(today)
  return {
    ...createBlankInvoice(),
    invoiceNumber: firstInvoiceNumber(today),
    invoiceDate,
    dueDate: addDays(invoiceDate, 7),
  }
}

export function createNextDraft(state: InvoiceData, today = new Date()): InvoiceData {
  return {
    ...createDraft(today),
    invoiceNumber: nextInvoiceNumber(state.invoiceNumber, today),
    // Preserve business details and logo on reset
    businessName: state.businessName,
    businessTagline: state.businessTagline,
    businessAddress: state.businessAddress,
    businessEmail: state.businessEmail,
    businessPhone: state.businessPhone,
    logoUrl: state.logoUrl,
    stampUrl: state.stampUrl,
    taxRate: state.taxRate,
    currency: state.currency,
    taxLabel: state.taxLabel,
    options: { ...state.options, showReverseCharge: false },
    gstin: state.gstin,
    bankName: state.bankName,
    bankAccount: state.bankAccount,
    bankIfsc: state.bankIfsc,
    reverseChargeLabel: state.reverseChargeLabel,
    placeOfSupply: "",
    taxInclusive: state.taxInclusive,
    reverseCharge: false,
  }
}
