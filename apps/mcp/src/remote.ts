import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import {
  calculateTotals, createDraftDocument, createNextDraft, CURRENCIES, GST_STATES, parseDraftDocument,
  professionPresets, taxMode, TEMPLATES, validateGstin, type InvoiceData,
} from "@billy/invoice-core"
import { z } from "zod"
import { applyInvoiceChanges, createMcpInvoice, hasInvalidDates, invoiceChanges, invoiceInput } from "./invoice-input"

export const DRAFT_TTL = 24 * 60 * 60
export const ID_PATTERN = /^[a-f0-9]{32}$/
export const MAX_BODY_BYTES = 8 * 1024 * 1024

export interface DraftRevision {
  invoice: InvoiceData
  previous?: string
}

interface RemoteServices {
  origin: string
  saveDraft: (draft: DraftRevision) => Promise<string>
  readDraft: (id: string) => Promise<DraftRevision | null>
  exportInvoice: (invoice: InvoiceData, format: "pdf" | "print" | "preview", paper: "A4" | "Letter") => Promise<string>
}

const draftId = z.string().regex(ID_PATTERN).describe("Draft ID returned by a BillBug tool")
const readOnly = { readOnlyHint: true, openWorldHint: false }
const create = { destructiveHint: false, idempotentHint: false, openWorldHint: false }

function error(text: string) {
  return { isError: true, content: [{ type: "text" as const, text }] }
}

export function createRemoteServer(services: RemoteServices) {
  const server = new McpServer({ name: "billbug", version: "0.2.0" }, {
    instructions: "Create an invoice, retain its draft ID, then use the latest draft ID for updates and PDF export. Keep download URLs private. Review invoice numbers and tax details with the user.",
  })

  function describeDraft(id: string, draft: DraftRevision) {
    const { logoUrl, stampUrl, ...invoice } = draft.invoice
    const backupUrl = `${services.origin}/mcp/draft/${id}`
    const data = {
      draftId: id, previousDraftId: draft.previous, backupUrl, invoice,
      hasLogo: Boolean(logoUrl), hasStamp: Boolean(stampUrl),
      taxMode: taxMode(draft.invoice),
      totals: calculateTotals(draft.invoice),
      expiresInHours: 24,
    }
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }], structuredContent: data }
  }

  async function save(invoice: InvoiceData, previous?: string) {
    if (hasInvalidDates(invoice)) return error("Due date must be on or after the invoice date.")
    const revision = { invoice, previous }
    return describeDraft(await services.saveDraft(revision), revision)
  }

  server.registerTool("list_invoice_options", {
    description: "List all BillBug layouts, profession presets, currencies and Indian place-of-supply options.",
    inputSchema: z.object({}),
    annotations: readOnly,
  }, async () => {
    const data = {
      templates: TEMPLATES.map(({ id, name, description }) => ({ id, name, description })),
      professions: Object.keys(professionPresets),
      currencies: CURRENCIES.map(({ code, name }) => ({ code, name })),
      placesOfSupply: GST_STATES,
    }
    return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data }
  })

  server.registerTool("create_invoice", {
    description: "Create a BillBug invoice. Ask for the invoice number, seller, customer, currency and line items if missing. Returns an editable draft ID, totals and a backup link.",
    inputSchema: invoiceInput,
    annotations: create,
  }, async (input) => save(createMcpInvoice(input)))

  server.registerTool("get_invoice", {
    description: "Read an invoice draft and calculated totals. Pass a previous draft ID to go back to an earlier revision.",
    inputSchema: z.object({ draftId }),
    annotations: readOnly,
  }, async ({ draftId }) => {
    const draft = await services.readDraft(draftId)
    return draft ? describeDraft(draftId, draft) : error("Draft not found or expired.")
  })

  server.registerTool("update_invoice", {
    description: "Edit invoice fields, GST, appearance, branding, or line items. To add, edit, remove, or reorder line items, supply the full list in order. Returns a new draft ID and the original ID for undo.",
    inputSchema: z.object({ draftId, changes: invoiceChanges }),
    annotations: create,
  }, async ({ draftId, changes }) => {
    const draft = await services.readDraft(draftId)
    return draft
      ? save(applyInvoiceChanges(draft.invoice, changes), draftId)
      : error("Draft not found or expired.")
  })

  server.registerTool("import_invoice", {
    description: "Restore an editable BillBug JSON backup or bring a browser-created invoice into this chat.",
    inputSchema: z.object({ json: z.string().max(MAX_BODY_BYTES) }),
    annotations: create,
  }, async ({ json }) => {
    let imported: InvoiceData
    try {
      imported = parseDraftDocument(json)
      const { id: _id, ...fields } = imported
      invoiceChanges.parse(fields)
    } catch {
      return error("Invalid or unsupported BillBug draft. Use an unmodified BillBug JSON backup.")
    }
    return save(imported)
  })

  server.registerTool("start_next_invoice", {
    description: "Start a fresh invoice with the seller details from an existing draft and increment its invoice number, like New in the BillBug editor.",
    inputSchema: z.object({ draftId }),
    annotations: create,
  }, async ({ draftId }) => {
    const draft = await services.readDraft(draftId)
    return draft ? save(createNextDraft(draft.invoice), draftId) : error("Draft not found or expired.")
  })

  server.registerTool("check_gstin", {
    description: "Check the local GSTIN format and checksum. This does not verify registration.",
    inputSchema: z.object({ gstin: z.string().max(40) }),
    annotations: readOnly,
  }, async ({ gstin }) => {
    const result = validateGstin(gstin)
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: { ...result } }
  })

  server.registerTool("export_invoice", {
    description: "Render the current invoice using BillBug's website layout. Returns a downloadable PDF or PNG preview link. Choose print for selectable text, pdf for the editor's raster PDF, or preview for PNG.",
    inputSchema: z.object({
      draftId,
      format: z.enum(["pdf", "print", "preview"]).default("print"),
      paper: z.enum(["A4", "Letter"]).default("A4").describe("Paper size for print PDFs"),
    }),
    annotations: create,
  }, async ({ draftId, format, paper }) => {
    const draft = await services.readDraft(draftId)
    if (!draft) return error("Draft not found or expired.")
    try {
      const url = await services.exportInvoice(draft.invoice, format, paper)
      const name = format === "preview" ? "Invoice preview" : "Invoice PDF"
      return {
        content: [
          { type: "text", text: `[${name}](${url}) · Expires in 24 hours` },
          { type: "resource_link", uri: url, name, mimeType: format === "preview" ? "image/png" : "application/pdf" },
        ],
        structuredContent: { url, format, expiresInHours: 24 },
      }
    } catch {
      return error("The invoice renderer is unavailable or at capacity. Try again shortly.")
    }
  })

  return server
}

export function serializeDraft(invoice: InvoiceData) {
  return JSON.stringify(createDraftDocument(invoice))
}
