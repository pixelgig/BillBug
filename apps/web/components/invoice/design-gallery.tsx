"use client"

import { useEffect, useRef, useState } from "react"
import { Dialog } from "radix-ui"
import { createDefaultInvoice, getTemplateStyles, gstinCheckChar, TEMPLATES, type InvoiceData, type Template } from "@billy/invoice-core"
import { CheckIcon, SearchIcon, XIcon } from "@/components/icons/rune"
import { InvoiceStateProvider, useInvoiceDispatch, useInvoiceState } from "@/components/invoice/invoice-context"
import { InvoicePage } from "@/components/invoice/invoice-page"
import { RenderModeProvider } from "@/components/invoice/render-mode"

const sampleInvoice = createDefaultInvoice(new Date("2026-12-12T12:00:00Z"))

const sampleSellerGstin = "07ZZZZZ0000Z1Z"
const sampleBuyerGstin = "08ZZZZZ0000Z1Z"
const tradeSample: InvoiceData = {
  ...sampleInvoice,
  invoiceNumber: "DEMO-0042",
  businessName: "Paper Comet Works",
  businessTagline: "Packaging supplies",
  businessAddress: "14 Imaginary Lane\nNew Delhi, Delhi",
  gstin: sampleSellerGstin + gstinCheckChar(sampleSellerGstin),
  clientName: "Orchard Kite Studio",
  clientAddress: "8 Demo Crescent\nJaipur, Rajasthan",
  clientGstin: sampleBuyerGstin + gstinCheckChar(sampleBuyerGstin),
  placeOfSupply: "08",
  poNumber: "DEMO-018",
  lineItems: [
    { id: "sample-box", description: "Fold-flat shipping cartons", hsnCode: "481910", quantity: 120, unit: "pcs", rate: 28, gstRate: 18 },
    { id: "sample-paper", description: "Botanical packing paper", hsnCode: "480431", quantity: 20, unit: "rolls", rate: 180, gstRate: 12 },
    { id: "sample-sleeve", description: "Kraft sample sleeves", hsnCode: "481910", quantity: 80, unit: "pcs", rate: 12, gstRate: 18 },
  ],
  notes: "Quote the invoice number with your payment.",
  paymentTerms: "Due within 7 days by bank transfer.",
  bankName: "Example Demo Bank",
  bankAccount: "000000000001",
  bankIfsc: "DEMO0000000",
  options: {
    ...sampleInvoice.options,
    showCGST: false,
    showSGST: false,
    showIGST: true,
    showPONumber: true,
    showBankDetails: true,
  },
}

function DesignPreview({ template }: { template: Template }) {
  const frame = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const element = frame.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="ed-design-preview" ref={frame} aria-hidden>
      {width > 0 && (
        <div className="ed-design-paper" ref={(element) => {
          if (element) element.style.cssText = getTemplateStyles(template.id)
        }}>
          <InvoiceStateProvider data={{ ...(template.invoiceForm ? tradeSample : sampleInvoice), templateId: template.id }}>
            <RenderModeProvider readOnly>
              <InvoicePage paginatePages={false} style={{ transform: `scale(${width / 794})`, transformOrigin: "top left" }} />
            </RenderModeProvider>
          </InvoiceStateProvider>
        </div>
      )}
    </div>
  )
}

export function DesignGallery({ onClose }: { onClose: () => void }) {
  const selected = useInvoiceState().templateId
  const dispatch = useInvoiceDispatch()
  const [query, setQuery] = useState("")
  const matches = TEMPLATES.filter(({ name, description }) =>
    `${name} ${description}`.toLowerCase().includes(query.trim().toLowerCase())
  )

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="ed-design-overlay editor-chrome" />
        <Dialog.Content className="ed-design-gallery editor-chrome" onCloseAutoFocus={(event) => {
          event.preventDefault()
          document.getElementById("invoice-designs-button")?.focus()
        }}>
          <div className="ed-design-header">
            <Dialog.Title>Browse designs</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="ed-design-close" aria-label="Close designs"><XIcon size={20} aria-hidden /></button>
            </Dialog.Close>
            <Dialog.Description>Previews use sample data. Choosing a design keeps your invoice details.</Dialog.Description>
            <label className="ed-design-search">
              <SearchIcon size={19} aria-hidden />
              <input aria-label="Search designs" placeholder="Search designs…" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
          </div>
          <div className="ed-design-scroll">
            {matches.length === 0 && <p role="status">No designs match “{query.trim()}”.</p>}
            <div className="ed-design-grid">
              {matches.map((template) => (
                <div className="ed-design-card" key={template.id}>
                  <DesignPreview template={template} />
                  <button type="button" className="ed-design-select"
                  aria-pressed={selected === template.id} title={template.description} onClick={() => {
                    if (selected !== template.id) dispatch({ type: "UPDATE_FIELD", field: "templateId", value: template.id })
                    onClose()
                  }}>
                  <span className="ed-design-name">{template.name}{selected === template.id && <CheckIcon size={16} aria-label="Current design" />}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
