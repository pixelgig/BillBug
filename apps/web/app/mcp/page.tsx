import type { Metadata } from "next"
import Link from "next/link"
import { Brand } from "@/components/brand"
import { ArrowRightIcon, FileDownIcon, FilePlusIcon, FileTextIcon, PencilIcon } from "@/components/icons/rune"
import { GITHUB_URL } from "@/lib/links"
import { SITE_URL } from "@/lib/seo"
import { ConnectionCheck, CopyButton } from "./actions"
import "./mcp.css"

const endpoint = `${SITE_URL}/mcp/`
const chatGptHelp = "https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt-beta"
const geminiCommand = `gemini mcp add --transport http billbug ${endpoint}`
const examplePrompt = "Use BillBug to create invoice INV-104 from Example Studio to Example Client in USD. Add three hours of design at $100 per hour and 5% tax. Then export a selectable-text PDF."
const starterDraft = JSON.stringify({
  format: "billbug-draft",
  version: 1,
  invoice: {
    invoiceNumber: "INV-104", invoiceDate: "2026-12-09", dueDate: "2026-12-16",
    businessName: "Example Studio", clientName: "Example Client", currency: "USD",
    taxRate: 5, lineItems: [{ description: "Design", quantity: 3, rate: 100, unit: "hours" }],
  },
}, null, 2)
const localConfig = JSON.stringify({
  mcpServers: {
    billbug: { command: "/absolute/path/to/bun", args: ["/absolute/path/to/BillBug/apps/mcp/src/index.ts"] },
  },
}, null, 2)

export const metadata: Metadata = {
  title: "Connect your AI client | BillBug MCP",
  description: "Connect BillBug to ChatGPT, Gemini CLI, or another MCP client to create invoices and export PDFs.",
  alternates: { canonical: endpoint },
}

const capabilities = [
  { Icon: FilePlusIcon, title: "Create and reuse", description: "Start an invoice, or carry your business details into the next numbered draft." },
  { Icon: PencilIcon, title: "Edit and calculate", description: "Change line items, discounts, currency, templates, and GST settings. Return to a previous revision by draft ID." },
  { Icon: FileDownIcon, title: "Export and preview", description: "Download a selectable-text PDF in A4 or Letter, a raster PDF, or a PNG preview." },
  { Icon: FileTextIcon, title: "Back up and restore", description: "Download editable JSON and reopen it in another chat or in the BillBug editor." },
]

const toolList = [
  ["list_invoice_options", "Show templates, currencies, profession presets, and GST places of supply."],
  ["create_invoice", "Create an editable invoice and calculate its totals."],
  ["get_invoice", "Read a draft or a previous revision by ID."],
  ["update_invoice", "Edit invoice details, branding, line items, and tax settings."],
  ["start_next_invoice", "Carry business and tax settings into a fresh numbered draft."],
  ["import_invoice", "Restore a BillBug JSON backup."],
  ["check_gstin", "Check GSTIN format and checksum locally."],
  ["export_invoice", "Generate a selectable-text PDF, raster PDF, or PNG preview."],
]

export default function McpPage() {
  return (
    <div className="mcp-guide">
      <header className="mcp-topbar">
        <div className="mcp-shell mcp-topbar-inner">
          <Brand size="sm" />
          <nav aria-label="Page navigation">
            <a href="#setup">Setup</a>
            <a href="#tools">Tools</a>
            <a href="#troubleshooting">Troubleshooting</a>
          </nav>
          <Link href="/editor/" className="mcp-button mcp-button-secondary">
            Open editor <ArrowRightIcon size={16} aria-hidden />
          </Link>
        </div>
      </header>

      <main>
        <section className="mcp-hero" aria-labelledby="mcp-title">
          <div className="mcp-shell mcp-hero-grid">
            <div className="mcp-hero-copy">
              <p className="mcp-topic">BillBug MCP</p>
              <h1 id="mcp-title">Create invoices <em>from your AI client.</em></h1>
              <p className="mcp-lead">Connect BillBug once to draft invoices, revise the details, and download PDFs without leaving your chat.</p>
              <a href="#setup" className="mcp-text-link">Find your setup guide <ArrowRightIcon size={16} aria-hidden /></a>
            </div>
            <section className="mcp-connection" aria-labelledby="connection-title">
              <h2 id="connection-title">Connection details</h2>
              <p>Enter this URL in your client’s MCP settings.</p>
              <div className="mcp-endpoint">
                <code>{endpoint}</code>
                <CopyButton value={endpoint} label="Copy URL" />
              </div>
              <dl className="mcp-settings">
                <div><dt>Transport</dt><dd>Streamable HTTP</dd></div>
                <div><dt>Authentication</dt><dd>None</dd></div>
              </dl>
              <ConnectionCheck />
            </section>
          </div>
        </section>

        <section className="mcp-shell mcp-section" id="setup" aria-labelledby="setup-title">
          <div className="mcp-section-header">
            <h2 id="setup-title">Set up your client</h2>
            <nav className="mcp-jump-links" aria-label="Client setup">
              <a href="#chatgpt">ChatGPT</a>
              <a href="#gemini">Gemini CLI</a>
              <a href="#other-clients">Other clients</a>
            </nav>
          </div>
          <div className="mcp-setup-list">
            <article id="chatgpt" className="mcp-setup-item">
              <h3>ChatGPT</h3>
              <div>
                <ol>
                  <li>On ChatGPT web, switch to an eligible Business or Enterprise/Edu workspace. You’ll need permission to add custom MCP servers.</li>
                  <li>Go to <strong>Plugins → + → Add custom MCP server</strong>. Name it BillBug, paste the URL above, and set authentication to <strong>None</strong>.</li>
                  <li>Review the connection warning, choose <strong>Create as a plugin</strong>, then select BillBug in a chat. An admin may need to publish the connection for your workspace.</li>
                </ol>
                <p className="mcp-note">Personal Plus workspaces can’t add this remote endpoint directly. You can still use the JSON import below. <a href={chatGptHelp}>ChatGPT requirements</a></p>
              </div>
            </article>
            <article id="gemini" className="mcp-setup-item">
              <h3>Gemini CLI</h3>
              <div>
                <p>Run this command in your terminal. Start a new Gemini CLI session or use <code>/mcp</code> to check that BillBug is available.</p>
                <div className="mcp-code"><code>{geminiCommand}</code><CopyButton value={geminiCommand} label="Copy command" /></div>
              </div>
            </article>
            <article id="other-clients" className="mcp-setup-item">
              <h3>Other MCP clients</h3>
              <div>
                <p>Add a remote server in the client’s MCP settings. Use the URL above, choose Streamable HTTP, and leave authentication off. Save the connection and approve BillBug’s tools if prompted.</p>
                <details>
                  <summary>Run BillBug locally over stdio</summary>
                  <p>Clone <a href={GITHUB_URL}>the BillBug repository</a> and run <code>bun install --frozen-lockfile</code>. Use your local Bun executable and the absolute path to <code>apps/mcp/src/index.ts</code> in your client configuration.</p>
                  <pre>{localConfig}</pre>
                  <p>The local tool saves editable drafts in <code>~/.billbug/drafts</code> by default. Open them in the editor for previews and PDF exports.</p>
                </details>
                <details>
                  <summary>Import JSON without MCP</summary>
                  <p>Give your AI client this example and ask it to fill in the invoice details. In the BillBug editor, open <strong>AI / Drafts</strong>, paste the JSON, and choose <strong>Import draft</strong>.</p>
                  <pre>{starterDraft}</pre>
                  <CopyButton value={starterDraft} label="Copy example JSON" />
                </details>
              </div>
            </article>
          </div>
        </section>

        <section className="mcp-shell mcp-section" id="tools" aria-labelledby="tools-title">
          <div className="mcp-prompt">
            <div>
              <h2>Try your first invoice</h2>
              <p>Paste this prompt into your connected client.</p>
            </div>
            <blockquote>{examplePrompt}</blockquote>
            <CopyButton value={examplePrompt} label="Copy prompt" />
          </div>

          <h2 id="tools-title">What BillBug can do</h2>
          <ul className="mcp-capabilities">
            {capabilities.map(({ Icon, title, description }) => (
              <li key={title}>
                <span className="mcp-tool-icon"><Icon size={20} aria-hidden /></span>
                <h3>{title}</h3><p>{description}</p>
              </li>
            ))}
          </ul>
          <details className="mcp-tool-reference">
            <summary>See all eight MCP tools</summary>
            <dl>
              {toolList.map(([name, description]) => (
                <div key={name}><dt><code>{name}</code></dt><dd>{description}</dd></div>
              ))}
            </dl>
          </details>
        </section>

        <section className="mcp-shell mcp-section mcp-help" id="troubleshooting" aria-labelledby="help-title">
          <div>
            <h2 id="help-title">Troubleshooting</h2>
            <details>
              <summary>My client won’t connect</summary>
              <p>Use the exact endpoint above with no tracking parameters. Choose Streamable HTTP and no authentication. The connection test checks whether BillBug responds. Your client may also require an eligible plan or workspace permission.</p>
            </details>
            <details>
              <summary>My PDF export is temporarily unavailable</summary>
              <p>Hosted exports share Cloudflare’s free rendering quota. Wait about 20 seconds before retrying, or import your draft into the editor and download it there.</p>
            </details>
            <details>
              <summary>My download link expired</summary>
              <p>Hosted drafts and downloads expire after 24 hours. Save a PDF or an editable JSON backup if you’ll need the invoice later.</p>
            </details>
          </div>
          <aside className="mcp-data">
            <h3>Where your data goes</h3>
            <p>The hosted MCP service processes invoice data on Cloudflare. Anyone with a draft ID or download link can open it until it expires. The browser editor can edit and export invoices on your device.</p>
            <Link className="mcp-text-link" href="/editor/">Open the BillBug editor <ArrowRightIcon size={16} aria-hidden /></Link>
          </aside>
        </section>
      </main>

      <footer className="mcp-shell mcp-footer">
        <Brand size="sm" />
        <a href={`${GITHUB_URL}/blob/main/docs/MCP.md`}>Technical documentation</a>
      </footer>
    </div>
  )
}
