# BillBug
Browser-first invoice studio, built on Billy. No server or mandatory signup.

## Build
Install Bun 1.3.14. Run `bun install --frozen-lockfile`, then `bun run dev` or `bun run build`. The static build writes to `apps/web/out`.
The repository already contains the Billy foundation. The historical bootstrap script is for reference.

## Cloudflare Pages Free
Production editor: [billbug.pages.dev](https://billbug.pages.dev/).

Git repository: pixelgig/BillBug. Production branch main. Framework preset None. Root directory repository root. Build command: `bun install --frozen-lockfile && bun run build:pages`. Output: `apps/web/out`. The editor runs locally in your browser. The hosted MCP endpoint uses a Pages Function with Workers KV and Browser Run.

## AI invoice creation
Connect `https://billbug.pages.dev/mcp/` to an AI client that supports remote MCP. Ask it to create or edit an invoice, show a preview, or export a PDF. Use **AI / Drafts** in the editor to open an editable backup. See the [MCP setup guide](docs/MCP.md).

## Scope
The BillBug editor offers original layouts, adapted colour presets, and local GST checks. The editor keeps one active draft in browser storage. Use **AI / Drafts → Download backup** to save a copy you can reopen.

Use **Download PDF** to save a raster copy of the preview. Use **Print** or the **Print invoice** command to open the browser’s print dialog and choose paper size or save a PDF with selectable text.
Imported template source references are not yet fully ported. Local GST checks do not verify registration or certify an invoice.
See docs/UPSTREAM.md for attribution. Never upload real invoice samples to the public repo.
