import { z } from "zod"
import {
  addDays, applyProfessionPreset, createBlankInvoice, CURRENCIES, GST_STATES,
  isInvoiceImageType, professionPresets, TEMPLATES, toDateString, type InvoiceData,
} from "@billy/invoice-core"

const percent = z.number().min(0).max(100)
const text = z.string().trim().max(4000)
const image = z.string().max(2_796_240).refine((value) => {
  const mime = /^data:([^;]+);base64,[A-Za-z0-9+/]*={0,2}$/.exec(value)?.[1]
  return Boolean(mime && isInvoiceImageType(mime))
}, "Use a PNG, JPEG or WebP data URL up to 2 MB").nullable()
const lineItem = z.object({
  id: text.optional(),
  description: text,
  quantity: z.number().min(0).max(1e7),
  rate: z.number().min(0).max(1e10).describe("Unit price in the selected currency"),
  unit: text.optional(),
  hsnCode: text.optional(),
  gstRate: percent.nullable().optional().describe("Item GST override. Use null for the invoice rate."),
  cessRate: percent.optional(),
  discountRate: percent.optional(),
}).strict()
const fieldOptions = z.object({
  showGSTIN: z.boolean().optional(),
  showHSNCode: z.boolean().optional(),
  showCGST: z.boolean().optional(),
  showSGST: z.boolean().optional(),
  showIGST: z.boolean().optional(),
  showPONumber: z.boolean().optional(),
  showBankDetails: z.boolean().optional(),
  showDigitalStamp: z.boolean().optional(),
  showReverseCharge: z.boolean().optional(),
}).strict()

export const invoiceChanges = z.object({
  invoiceNumber: text.max(100),
  currency: z.enum(CURRENCIES.map(({ code }) => code)),
  businessName: text,
  businessTagline: text.optional(),
  businessAddress: text.optional(),
  businessEmail: text.optional(),
  businessPhone: text.optional(),
  gstin: text.optional(),
  clientName: text,
  clientAddress: text.optional(),
  shippingAddress: text.optional(),
  clientEmail: text.optional(),
  clientGstin: text.optional(),
  invoiceDate: z.union([z.iso.date(), z.literal("")]).optional(),
  dueDate: z.union([z.iso.date(), z.literal("")]).optional(),
  lineItems: z.array(lineItem).max(500).describe("Complete line item list in the desired order"),
  taxRate: percent.optional(),
  taxLabel: text.optional(),
  gstTreatment: z.enum(["standard", "intra", "inter"]).optional()
    .describe("Fallback GST treatment when supplier GSTIN or place of supply is unavailable"),
  placeOfSupply: z.enum(["", ...GST_STATES.map(({ code }) => code)]).optional(),
  taxInclusive: z.boolean().optional(),
  reverseCharge: z.boolean().optional(),
  reverseChargeLabel: text.optional(),
  discountRate: percent.optional(),
  poNumber: text.optional(),
  notes: text.optional(),
  paymentTerms: text.optional(),
  templateId: z.enum(TEMPLATES.map(({ id }) => id)).optional(),
  profession: z.enum(Object.keys(professionPresets) as (keyof typeof professionPresets)[]).optional(),
  logoUrl: image.optional(),
  stampUrl: image.optional(),
  bankName: text.optional(),
  bankAccount: text.optional(),
  bankIfsc: text.optional(),
  options: fieldOptions.optional(),
}).strict().partial()

export const invoiceInput = invoiceChanges.extend({
  invoiceNumber: text.min(1).max(100),
  currency: z.enum(CURRENCIES.map(({ code }) => code)),
  businessName: text.min(1),
  clientName: text.min(1),
  lineItems: z.array(lineItem).min(1).max(500),
})

export function applyInvoiceChanges(current: InvoiceData, changes: z.infer<typeof invoiceChanges>): InvoiceData {
  const { profession, gstTreatment, lineItems, options, ...fields } = changes
  const base = profession ? applyProfessionPreset(current, profession) : current
  const flags = { ...base.options }
  if (fields.gstin !== undefined) flags.showGSTIN = Boolean(fields.gstin)
  if (fields.poNumber !== undefined) flags.showPONumber = Boolean(fields.poNumber)
  if (fields.stampUrl !== undefined) flags.showDigitalStamp = Boolean(fields.stampUrl)
  if (lineItems) flags.showHSNCode = lineItems.some((item) => Boolean(item.hsnCode))
  if (fields.bankName || fields.bankAccount || fields.bankIfsc) flags.showBankDetails = true
  if (gstTreatment) {
    flags.showCGST = gstTreatment === "intra"
    flags.showSGST = gstTreatment === "intra"
    flags.showIGST = gstTreatment === "inter"
  }

  return {
    ...base,
    ...fields,
    gstin: fields.gstin?.toUpperCase() ?? base.gstin,
    clientGstin: fields.clientGstin?.toUpperCase() ?? base.clientGstin,
    lineItems: lineItems ? lineItems.map((item, index) => ({
      ...item,
      gstRate: item.gstRate ?? undefined,
      id: `item-${index + 1}`,
      hsnCode: item.hsnCode ?? "",
    })) : base.lineItems,
    options: { ...flags, ...options },
  }
}

export function createMcpInvoice(input: z.infer<typeof invoiceInput>) {
  const invoiceDate = input.invoiceDate || toDateString(new Date())
  const dueDate = input.dueDate ?? addDays(invoiceDate, 7)
  return applyInvoiceChanges(createBlankInvoice(), { ...input, invoiceDate, dueDate })
}

export function hasInvalidDates(invoice: InvoiceData) {
  return Boolean(invoice.invoiceDate && invoice.dueDate && invoice.dueDate < invoice.invoiceDate)
}
