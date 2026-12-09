import { launch } from "@cloudflare/puppeteer"
import type { InvoiceData } from "@billy/invoice-core"

export type BrowserBinding = Parameters<typeof launch>[0]
export type RenderFormat = "pdf" | "print" | "preview"
export type Paper = "A4" | "Letter"

export async function renderInvoice(browserBinding: BrowserBinding, origin: string, invoice: InvoiceData, format: RenderFormat, paper: Paper) {
  const browser = await launch(browserBinding)
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(15_000)
    await page.setViewport({ width: 900, height: 1200 })
    await page.setRequestInterception(true)
    page.on("request", (request) => {
      const url = new URL(request.url())
      return url.origin === origin || url.protocol === "data:" || url.protocol === "blob:"
        ? request.continue()
        : request.abort()
    })
    const response = await page.goto(`${origin}/mcp-render/`, { waitUntil: "load" })
    if (!response?.ok()) throw new Error("Could not load the BillBug renderer")
    await page.waitForFunction("typeof window.billbugRender === 'function'")
    const raster = await page.evaluate(async (data, mode) => {
      const windowWithRenderer = window as unknown as {
        billbugRender: (invoice: InvoiceData, format: RenderFormat) => Promise<string | null>
      }
      return windowWithRenderer.billbugRender(data, mode)
    }, invoice, format)
    if (format === "print") {
      return await page.pdf({ format: paper, printBackground: true, preferCSSPageSize: false })
    }
    if (format === "preview") {
      const preview = await page.$(".invoice-paper-stack")
      if (!preview) throw new Error("Invoice preview failed to render")
      return await preview.screenshot({ type: "png" })
    }
    if (!raster) throw new Error("Invoice PDF failed to render")
    return Uint8Array.from(atob(raster), (character) => character.charCodeAt(0))
  } finally {
    await browser.close()
  }
}
