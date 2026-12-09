import { expect, test } from "bun:test"
import { handlePagesRequest, type Env } from "../src/pages"

test("remote MCP creates and edits revisions and returns downloadable PDF and backup links", async () => {
  const entries = new Map<string, { value: string | ArrayBuffer; metadata?: { mime: string } }>()
  const env: Env = {
    ASSETS: { fetch: async () => new Response("assets") },
    BILLBUG_MCP: {
      async put(key, value, { expirationTtl, metadata }) {
        expect(expirationTtl).toBe(86_400)
        entries.set(key, { value, metadata })
      },
      async get(key) {
        const entry = entries.get(key)
        return entry ? JSON.parse(entry.value as string) : null
      },
      async getWithMetadata(key) {
        const entry = entries.get(key)
        return { value: entry?.value as ArrayBuffer ?? null, metadata: entry?.metadata ?? null }
      },
    },
    BROWSER: {} as Env["BROWSER"],
  }
  const origin = "https://billbug.pages.dev"
  const render = async (_binding: NonNullable<Env["BROWSER"]>, renderOrigin: string, invoice: { invoiceNumber: string }) => {
    expect(renderOrigin).toBe(origin)
    expect(invoice.invoiceNumber).toBe("MCP-001")
    return new TextEncoder().encode("%PDF-1.7")
  }
  const fetch = (request: Request) => handlePagesRequest(request, env, render)
  async function rpc(method: string, params: object = {}, extraHeaders: Record<string, string> = {}) {
    const response = await fetch(new Request(`${origin}/mcp/`, {
      method: "POST",
      headers: { Accept: "application/json, text/event-stream", "Content-Type": "application/json", ...extraHeaders },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }))
    return { status: response.status, result: await response.json() }
  }

  const guide = await fetch(new Request(`${origin}/mcp/`, { headers: { Accept: "text/html" } }))
  expect(await guide.text()).toBe("assets")
  expect(guide.headers.get("vary")).toContain("Accept")
  const eventStream = await fetch(new Request(`${origin}/mcp/`, { headers: { Accept: "text/event-stream" } }))
  expect(eventStream.status).toBe(405)

  const init = await rpc("initialize", { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "integration", version: "1" } })
  expect(init.result.result.serverInfo.name).toBe("billbug")
  const tools = await rpc("tools/list")
  expect(tools.result.result.tools.map(({ name }: { name: string }) => name)).toContain("export_invoice")
  const call = async (name: string, args: object) => (await rpc("tools/call", { name, arguments: args })).result.result
  const created = (await call("create_invoice", {
    invoiceNumber: "MCP-001",
    currency: "USD",
    businessName: "Sample Seller",
    clientName: "Sample Client",
    lineItems: [{ description: "Design", quantity: 3, rate: 100 }],
    taxRate: 5,
  })).structuredContent
  expect(created.totals.total).toBe(315)
  const revised = (await call("update_invoice", { draftId: created.draftId, changes: { taxRate: 10, templateId: "modern-green" } })).structuredContent
  expect(revised.totals.total).toBe(330)
  expect(revised.previousDraftId).toBe(created.draftId)
  const old = (await call("get_invoice", { draftId: created.draftId })).structuredContent
  expect(old.totals.total).toBe(315)

  const backup = await fetch(new Request(revised.backupUrl))
  expect((await backup.json()).invoice.templateId).toBe("modern-green")
  const exported = await call("export_invoice", { draftId: revised.draftId, format: "print", paper: "Letter" })
  const pdf = await fetch(new Request(exported.structuredContent.url))
  expect(pdf.headers.get("content-type")).toBe("application/pdf")
  expect(pdf.headers.get("cache-control")).toBe("no-store")
  expect(await pdf.text()).toBe("%PDF-1.7")

  const forbidden = await rpc("tools/list", {}, { Origin: "https://other.example" })
  expect(forbidden.status).toBe(403)
  expect((await fetch(new Request(`${origin}/editor/`))).status).toBe(200)
})
