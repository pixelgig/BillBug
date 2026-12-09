"use client"

import { useEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { getTemplateStyles, type InvoiceData } from "@billy/invoice-core"
import { InvoiceStateProvider } from "@/components/invoice/invoice-context"
import { InvoicePage } from "@/components/invoice/invoice-page"
import { RenderModeProvider } from "@/components/invoice/render-mode"

type RenderFormat = "pdf" | "print" | "preview"

declare global {
  interface Window {
    billbugRender?: (invoice: InvoiceData, format: RenderFormat) => Promise<string | null>
  }
}

export default function McpRenderPage() {
  const container = useRef<HTMLDivElement>(null)
  const [document, setDocument] = useState<{ invoice: InvoiceData; format: RenderFormat }>()

  useEffect(() => {
    window.billbugRender = async (invoice, format) => {
      if (format === "pdf") {
        const { renderInvoiceToPdf } = await import("@/lib/pdf/client-export")
        const pdf = await renderInvoiceToPdf(invoice)
        return pdf.output("datauristring").split(",")[1]
      }

      flushSync(() => setDocument({ invoice, format }))
      await Promise.all(
        Array.from(container.current?.querySelectorAll("img") ?? [], (img) => img.decode().catch(() => {})),
      )
      await window.document.fonts.ready
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      return null
    }
    return () => { delete window.billbugRender }
  }, [])

  if (!document) return null
  const { invoice, format } = document
  return (
    <div className="ed-root">
      <div
        ref={(element) => {
          container.current = element
          if (element) element.style.cssText = getTemplateStyles(invoice.templateId)
        }}
        className={format === "print" ? "ed-print-invoice" : undefined}
      >
        <InvoiceStateProvider data={invoice}>
          <RenderModeProvider readOnly>
            <InvoicePage paginatePages={format !== "print"} />
          </RenderModeProvider>
        </InvoiceStateProvider>
      </div>
    </div>
  )
}
