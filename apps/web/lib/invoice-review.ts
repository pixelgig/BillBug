import { checkGstInvoiceNumber, stateName, taxMode, validateGstin, type InvoiceData } from "@billy/invoice-core"

export interface InvoiceIssue {
  message: string
  target: string
  lineIndex?: number
  settings?: boolean
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(value)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function reviewInvoice(invoice: InvoiceData): InvoiceIssue[] {
  const issues: InvoiceIssue[] = []
  const add = (message: string, target: string, settings = false) => issues.push({ message, target, settings })
  const mode = taxMode(invoice)
  const gst = mode !== "standard"
  const number = invoice.invoiceNumber.trim()

  if (!invoice.businessName.trim()) add("Enter the seller name.", '[aria-label="Seller name"]')
  if (!invoice.businessAddress.trim()) add("Enter the seller address.", '[aria-label="Seller address"]')
  if (!invoice.clientName.trim()) add("Enter the customer name.", '[aria-label="Customer name"]')
  if (!invoice.clientAddress.trim()) add("Enter the customer address.", '[aria-label="Customer address"]')
  const numberError = gst ? checkGstInvoiceNumber(number) : number ? null : "Invoice number is required."
  if (numberError) add(numberError, '[aria-label="Invoice number"]')
  if (!validDate(invoice.invoiceDate)) add("Enter a valid issue date.", '[aria-label="Issue date"]')
  if (invoice.dueDate && (!validDate(invoice.dueDate) || (validDate(invoice.invoiceDate) && invoice.dueDate < invoice.invoiceDate))) {
    add("Enter a due date on or after the issue date.", '[aria-label="Due date"]')
  }

  const sellerGstin = validateGstin(invoice.gstin)
  if ((gst || (invoice.options.showGSTIN && invoice.gstin.trim())) && !sellerGstin.ok) {
    const message = invoice.gstin.trim() ? `Check the seller GSTIN. ${sellerGstin.error}` : "Enter a seller GSTIN for this GST invoice."
    if (invoice.options.showGSTIN) add(message, '[aria-label="Seller GSTIN"]')
    else add(message, '#invoice-show-gstin', true)
  }

  if (gst) {
    const customerGstin = invoice.clientGstin?.trim()
    if (customerGstin) {
      const validation = validateGstin(customerGstin)
      if (!validation.ok) add(`Check the customer GSTIN. ${validation.error}`, '[aria-label="Customer GSTIN"]')
    }
    if (!invoice.placeOfSupply || !stateName(invoice.placeOfSupply)) {
      add("Select the place of supply.", '#invoice-place-of-supply', true)
    } else if (sellerGstin.ok && (invoice.options.showIGST !== (mode === "inter"))) {
      add(`The place of supply makes the applied tax ${mode === "inter" ? "IGST" : "CGST plus local GST"}. Review the selected tax type.`, '[aria-label="Tax type"] [role="radio"][aria-checked="true"]', true)
    }
  }
  if (!invoice.lineItems.length) add("Add at least one line item.", '#invoice-add-line-item')
  invoice.lineItems.forEach((item, lineIndex) => {
    const row = lineIndex + 1
    const description = item.description.trim()
    const untouchedLegacyRow = description === "New line item" && item.rate === 0 && !item.hsnCode && !item.unit
    if (!description || untouchedLegacyRow) issues.push({ message: `Enter a description for line ${row}.`, target: '[aria-label="Line item description"]', lineIndex })
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) issues.push({ message: `Enter a positive quantity for line ${row}.`, target: '[aria-label="Quantity"]', lineIndex })
    if (!Number.isFinite(item.rate) || item.rate < 0) issues.push({ message: `Check the rate for line ${row}.`, target: '[aria-label="Rate"]', lineIndex })
  })
  return issues
}
