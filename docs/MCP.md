# Create BillBug invoices with AI

The local BillBug MCP server gives compatible AI clients a `create_invoice` tool. It uses the same calculator as the editor and saves an editable draft. The editor handles preview, printing, and PDF download.

## Connect the server

1. Clone this repository and run `bun install --frozen-lockfile` with Bun 1.3.14.
2. Add BillBug to the client's MCP settings using the **stdio** transport. The command is the absolute path to your Bun executable. Its single argument is the absolute path to `apps/mcp/src/index.ts` in your checkout. In clients with an `mcpServers` JSON configuration, the entry looks like this.

   ```json
   {
     "mcpServers": {
       "billbug": {
         "command": "/absolute/path/to/bun",
         "args": ["/absolute/path/to/BillBug/apps/mcp/src/index.ts"]
       }
     }
   }
   ```

3. Reload the client and ask it to create a draft. For example, “Use BillBug to create invoice ACME-001 in USD from Example Studio to Example Client for 3 hours of design at $100 per hour, with 5% tax.”
4. In the [BillBug editor](https://billbug.pages.dev/editor/), select **AI / Drafts**. Open the returned `.billbug.json` file or paste the full draft JSON. Select **Import draft**, review the details, and download the PDF.

Drafts are written to `~/.billbug/drafts` unless you set `BILLBUG_DRAFT_DIR` in the client's server environment. Each tool call writes a new file. The tool returns the path, the draft JSON, and calculated totals. It uses the invoice number you supply. Your AI client's handling of prompt data is governed by that client's settings and provider.

## Use an AI client without local MCP

Ask the client to fill in the following JSON structure and paste the result into **AI / Drafts**. The editor recalculates the totals from the numeric fields.

```json
{
  "format": "billbug-draft",
  "version": 1,
  "invoice": {
    "invoiceNumber": "ACME-001",
    "invoiceDate": "2026-12-09",
    "dueDate": "2026-12-16",
    "businessName": "Example Studio",
    "clientName": "Example Client",
    "currency": "USD",
    "taxRate": 5,
    "lineItems": [
      { "description": "Design", "quantity": 3, "rate": 100, "unit": "hours" }
    ]
  }
}
```

Select **Download backup** in the same panel to save the current draft before importing another one. Import replaces the active draft. Undo restores the prior draft during the current editing session.
