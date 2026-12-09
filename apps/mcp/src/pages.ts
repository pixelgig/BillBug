import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js"
import { renderInvoice, type BrowserBinding } from "./browser"
import { createRemoteServer, DRAFT_TTL, ID_PATTERN, MAX_BODY_BYTES, serializeDraft, type DraftRevision } from "./remote"

interface ArtifactStore {
  put(key: string, value: string | ArrayBuffer, options: { expirationTtl: number; metadata?: { mime: string } }): Promise<void>
  get(key: string, type: "json"): Promise<DraftRevision | null>
  getWithMetadata(key: string, type: "arrayBuffer"): Promise<{ value: ArrayBuffer | null; metadata: { mime: string } | null }>
}

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> }
  BILLBUG_MCP?: ArtifactStore
  BROWSER?: BrowserBinding
  BILLBUG_ORIGIN?: string
}

const privateHeaders = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
}
const originPattern = /^https:\/\/(?:[a-z0-9-]+\.)?billbug\.pages\.dev$/
const productionOrigin = "https://billbug.pages.dev"

function createID() {
  return crypto.randomUUID().replaceAll("-", "")
}

async function readMessage(request: Request): Promise<unknown> {
  if (!request.body) throw new Error("Missing request body")
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let size = 0
  let body = ""
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BODY_BYTES) {
        await reader.cancel()
        throw new RangeError("Request too large")
      }
      body += decoder.decode(value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
  return JSON.parse(body + decoder.decode())
}

function protocolError(code: number, message: string, status: number) {
  return Response.json({ jsonrpc: "2.0", error: { code, message }, id: null }, { status, headers: privateHeaders })
}

export async function handlePagesRequest(request: Request, env: Env, render = renderInvoice): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname.replace(/\/$/, "")
  if (path !== "/mcp" && !path.startsWith("/mcp/")) return env.ASSETS.fetch(request)
  const origin = env.BILLBUG_ORIGIN ?? (originPattern.test(url.origin) ? url.origin : productionOrigin)
  const store = env.BILLBUG_MCP

  if (path !== "/mcp") {
    const [, , kind, id, extra] = path.split("/")
    if (!store || extra !== undefined || !ID_PATTERN.test(id ?? "") || !["draft", "download"].includes(kind)) {
      return new Response("Not found", { status: 404, headers: privateHeaders })
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { ...privateHeaders, Allow: "GET, HEAD" } })
    }
    if (kind === "draft") {
      const revision = await store.get(`draft:${id}`, "json")
      if (!revision) return new Response("Draft not found or expired", { status: 404, headers: privateHeaders })
      return new Response(request.method === "HEAD" ? null : serializeDraft(revision.invoice), {
        headers: { ...privateHeaders, "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="invoice.billbug.json"' },
      })
    }
    const { value, metadata } = await store.getWithMetadata(`export:${id}`, "arrayBuffer")
    if (!value || !metadata) return new Response("Download not found or expired", { status: 404, headers: privateHeaders })
    const extension = metadata.mime === "image/png" ? "png" : "pdf"
    return new Response(request.method === "HEAD" ? null : value, {
      headers: { ...privateHeaders, "Content-Type": metadata.mime, "Content-Disposition": `attachment; filename="invoice.${extension}"` },
    })
  }

  if (request.method === "GET" && request.headers.get("accept")?.includes("text/html")) {
    return new Response(
      '<!doctype html><title>BillBug MCP</title><h1>BillBug MCP</h1><p>Add this URL to a client that supports remote MCP over Streamable HTTP.</p><p><a href="https://github.com/pixelgig/BillBug/blob/main/docs/MCP.md">Connection guide</a></p>',
      { headers: { ...privateHeaders, "Content-Type": "text/html; charset=utf-8" } },
    )
  }
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { ...privateHeaders, Allow: "POST" } })
  }
  const requestOrigin = request.headers.get("origin")
  if (requestOrigin && requestOrigin !== url.origin) return protocolError(-32000, "Origin not allowed", 403)
  if (!store) return protocolError(-32000, "BillBug draft storage is unavailable", 503)

  let message: unknown
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return protocolError(-32600, "Use application/json", 415)
  }
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return protocolError(-32600, "Request too large", 413)
  try {
    message = await readMessage(request)
  } catch (error) {
    return error instanceof RangeError
      ? protocolError(-32600, "Request too large", 413)
      : protocolError(-32700, "Invalid JSON", 400)
  }
  if (Array.isArray(message)) return protocolError(-32600, "JSON-RPC batching is unsupported", 400)

  const server = createRemoteServer({
    origin,
    async saveDraft(draft) {
      const id = createID()
      await store.put(`draft:${id}`, JSON.stringify(draft), { expirationTtl: DRAFT_TTL })
      return id
    },
    readDraft: (id) => store.get(`draft:${id}`, "json"),
    async exportInvoice(invoice, format, paper) {
      if (!env.BROWSER) throw new Error("Browser binding unavailable")
      const bytes = await render(env.BROWSER, origin, invoice, format, paper)
      const content = new Uint8Array(bytes)
      const id = createID()
      await store.put(`export:${id}`, content.buffer, {
        expirationTtl: DRAFT_TTL,
        metadata: { mime: format === "preview" ? "image/png" : "application/pdf" },
      })
      return `${origin}/mcp/download/${id}`
    },
  })
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await server.connect(transport)
  try {
    const response = await transport.handleRequest(request, { parsedBody: message })
    const headers = new Headers(response.headers)
    for (const [name, value] of Object.entries(privateHeaders)) headers.set(name, value)
    return new Response(response.body, { status: response.status, headers })
  } finally {
    await server.close()
  }
}

export default { fetch: (request: Request, env: Env) => handlePagesRequest(request, env) }
