import { randomUUID } from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join, resolve } from "node:path"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import {
  addDays,
  calculateTotals,
  createBlankInvoice,
  createDraftDocument,
  CURRENCIES,
  GST_STATES,
  TEMPLATES,
  toDateString,
  type InvoiceData,
} from "@billy/invoice-core"
import { z } from "zod"

const percent = z.number().min(0).max(100)
const text = z.string().trim().max(4000)
const name = text.min(1)
const lineItem = z.object({
  description: name,
  quantity: z.number().positive().max(1e7),
  rate: z.number().min(0).max(1e10).describe("Unit price in the invoice currency"),
  unit: text.optional(),
  hsnCode: text.optional(),
  gstRate: percent.optional().describe("Item rate override in GST modes only"),
  cessRate: percent.optional(),
  discountRate: percent.optional(),
}).strict()

const invoiceInput = z.object({
  invoiceNumber: name.max(100).describe("Use the invoice number supplied by the user"),
  currency: z.enum(CURRENCIES.map(({ code }) => code)),
  businessName: name,
  businessAddress: text.optional(),
  businessEmail: text.optional(),
  businessPhone: text.optional(),
  gstin: text.optional(),
  clientName: name,
  clientAddress: text.optional(),
  clientEmail: text.optional(),
  clientGstin: text.optional(),
  invoiceDate: z.iso.date().optional().describe("Defaults to today's date"),
  dueDate: z.iso.date().optional().describe("Defaults to seven days after the invoice date"),
  lineItems: z.array(lineItem).min(1).max(300),
  taxRate: percent.optional().describe("Standard tax rate or default GST rate as a percentage"),
  taxLabel: text.optional(),
  gstTreatment: z.enum(["intra", "inter"]).optional()
    .describe("Fallback GST treatment when supplier GSTIN or place of supply is unavailable"),
  placeOfSupply: z.enum(GST_STATES.map(({ code }) => code)).optional(),
  taxInclusive: z.boolean().optional(),
  reverseCharge: z.boolean().optional(),
  discountRate: percent.optional(),
  poNumber: text.optional(),
  notes: text.optional(),
  paymentTerms: text.optional(),
  templateId: z.enum(TEMPLATES.map(({ id }) => id)).optional(),
}).strict()

const server = new McpServer({ name: "billbug", version: "0.1.0" })
const outputDirectory = resolve(process.env.BILLBUG_DRAFT_DIR || join(homedir(), ".billbug", "drafts"))

server.registerTool(
  "create_invoice",
  {
    title: "Create a BillBug invoice draft",
    description: "Create and save an editable BillBug invoice draft. Ask for missing required invoice details. Import the JSON into BillBug with AI / Drafts to review, print or download a PDF.",
    inputSchema: invoiceInput,
    annotations: { destructiveHint: false, openWorldHint: false, idempotentHint: false },
  },
  async ({ gstTreatment, lineItems, invoiceDate = toDateString(new Date()), dueDate = addDays(invoiceDate, 7), ...input }) => {
    if (dueDate < invoiceDate) {
      return { isError: true, content: [{ type: "text", text: "Due date must be on or after the invoice date." }] }
    }

    const blank = createBlankInvoice()
    const invoice: InvoiceData = {
      ...blank,
      ...input,
      invoiceDate,
      dueDate,
      gstin: input.gstin?.toUpperCase() ?? "",
      clientGstin: input.clientGstin?.toUpperCase(),
      lineItems: lineItems.map((item, index) => ({
        ...item,
        id: `item-${index + 1}`,
        hsnCode: item.hsnCode ?? "",
      })),
      options: {
        ...blank.options,
        showGSTIN: Boolean(input.gstin),
        showHSNCode: lineItems.some(({ hsnCode }) => Boolean(hsnCode)),
        showPONumber: Boolean(input.poNumber),
        showCGST: gstTreatment === "intra",
        showSGST: gstTreatment === "intra",
        showIGST: gstTreatment === "inter",
      },
    }
    const draft = createDraftDocument(invoice)
    const json = JSON.stringify(draft, null, 2)
    const path = join(outputDirectory, `billbug-${randomUUID()}.billbug.json`)
    await mkdir(outputDirectory, { recursive: true, mode: 0o700 })
    await writeFile(path, `${json}\n`, { flag: "wx", mode: 0o600 })

    return {
      content: [
        { type: "text", text: `Draft saved at ${path}. In the BillBug editor, open AI / Drafts and choose the file or paste the JSON.` },
        { type: "text", text: json },
      ],
      structuredContent: { path, draft, totals: calculateTotals(invoice) },
    }
  },
)

await server.connect(new StdioServerTransport())
