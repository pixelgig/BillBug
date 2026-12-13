# Connect BillBug to an AI client

Use this remote MCP URL in an AI client that supports Streamable HTTP.

```text
https://billbug.pages.dev/mcp/
```

The hosted server requires no BillBug account or local installation. Eligibility to add a server depends on the AI client and the active workspace.

## Native setup in ChatGPT

ChatGPT's full custom MCP support, including invoice creation, updates, and export, is available on the web in Business and Enterprise/Edu workspaces. A personal Plus workspace cannot add BillBug directly as a custom MCP server. The same account can use an eligible workspace if it has access to one. [OpenAI Help Center](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt-beta)

1. Open ChatGPT on the web and switch to the eligible workspace.
2. In Business, a workspace owner or admin creates the custom MCP connection. In Enterprise/Edu, an owner, admin, or authorized member can create the connection according to workspace policy.
3. Open **Plugins → + → Add custom MCP server**. Enter `https://billbug.pages.dev/mcp/` and choose **None** for authentication. Use the URL without tracking parameters.
4. Review the connection warning, select **Create as a plugin**, and check that the tool list includes `create_invoice` and `export_invoice`. Your workspace may require an admin to publish the connection before other members can use it. [OpenAI's setup instructions](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt-beta)

If the option to add a custom server is missing, check your active workspace, plan, and role. If the form is available but rejects the URL, verify the exact endpoint with an MCP client using `initialize` and `tools/list` over Streamable HTTP.

## Other AI clients

- **Gemini CLI**. Run `gemini mcp add --transport http billbug https://billbug.pages.dev/mcp/`. Gemini products that do not expose remote MCP configuration cannot connect directly.
- **Other clients**. Use the URL and select Streamable HTTP, sometimes listed as HTTP. Some clients require you to approve tool calls.

Ask the client to “Use BillBug to create invoice INV-104 for Example Studio and Example Client, with three hours of design at $100 per hour and 5% tax. Then send me the selectable-text PDF.”

## Tools

| Tool | What it does |
| --- | --- |
| `list_invoice_options` | Lists layouts, profession presets, currencies, and GST places of supply. |
| `create_invoice` | Creates an editable draft and calculates totals. |
| `get_invoice` | Reads a draft or a previous revision. |
| `update_invoice` | Changes seller and client details, dates, line items, discounts, tax, GST, bank details, logo, stamp, and layout or visibility options. Supply the full line item list when changing its order or contents. |
| `start_next_invoice` | Starts a fresh numbered invoice and carries over the seller and tax settings. |
| `import_invoice` | Restores a BillBug JSON backup. |
| `check_gstin` | Checks the GSTIN's format and checksum locally. |
| `export_invoice` | Returns a selectable-text print PDF on A4 or Letter, the editor's raster PDF, or a PNG preview. |

Use the newest draft ID for subsequent changes. Each edit returns the previous draft ID so you can go back or return to a newer version. Open a draft's backup link to save editable JSON, then import it from **AI / Drafts** in the website if you want to continue there. Hosted tools work with drafts created or imported through MCP. The browser's active draft stays in that browser until you export and import it.

The hosted MCP server processes invoice data on Cloudflare. Drafts, PDFs, and previews expire after 24 hours. Anyone with a draft ID or download link can access that item until it expires. Share the links only with intended recipients. Logo and stamp inputs take PNG, JPEG, or WebP data URLs up to 2 MB each. Your AI client may impose a smaller request or attachment limit. The normal browser editor can still edit and export entirely on your device.

## Local MCP and JSON

For a local stdio client, clone BillBug, run `bun install --frozen-lockfile`, and configure the client to run Bun with the absolute path to `apps/mcp/src/index.ts`. Its local tool creates editable draft JSON. Use `BILLBUG_DRAFT_DIR` to change the default output location of `~/.billbug/drafts`.

Clients without MCP can still generate a BillBug JSON draft for manual import.

```json
{
  "format": "billbug-draft",
  "version": 1,
  "invoice": {
    "invoiceNumber": "INV-104",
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

## Pages deployment

Run `bun install --frozen-lockfile` and `bun run build:pages`. The `apps/web/out` directory includes the static editor, the advanced-mode Pages worker, and `_routes.json`. The worker runs on `/mcp` and `/mcp/*`. The regular editor and the invoice renderer load as static assets.

The Pages project needs the `BILLBUG_MCP` Workers KV namespace for expiring drafts and files and the `BROWSER` Browser Run binding for PDF and PNG rendering. Configure the two bindings and enable the `nodejs_compat` flag on the environment being deployed. Cloudflare Browser Run quotas apply to hosted exports.
