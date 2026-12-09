import { randomUUID } from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join, resolve } from "node:path"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { calculateTotals, createDraftDocument } from "@billy/invoice-core"
import { createMcpInvoice, hasInvalidDates, invoiceInput } from "./invoice-input"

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
  async (input) => {
    const invoice = createMcpInvoice(input)
    if (hasInvalidDates(invoice)) {
      return { isError: true, content: [{ type: "text", text: "Due date must be on or after the invoice date." }] }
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
