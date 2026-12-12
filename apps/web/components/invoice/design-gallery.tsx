"use client"

import { useEffect, useRef, useState } from "react"
import { Dialog } from "radix-ui"
import { createBlankTemplateInvoice, getTemplateStyles, TEMPLATES, type Template } from "@billy/invoice-core"
import { CheckIcon, SearchIcon, XIcon } from "@/components/icons/rune"
import { InvoiceStateProvider, useInvoiceDispatch, useInvoiceState } from "@/components/invoice/invoice-context"
import { InvoicePage } from "@/components/invoice/invoice-page"
import { RenderModeProvider } from "@/components/invoice/render-mode"

const galleryTemplates = [
  ...TEMPLATES.filter(template => template.invoiceForm),
  ...TEMPLATES.filter(template => !template.invoiceForm),
]

function DesignPreview({ template }: { template: Template }) {
  const frame = useRef<HTMLDivElement>(null)
  const [canvas, setCanvas] = useState<HTMLElement | null>(null)
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(1123)

  useEffect(() => {
    const element = frame.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!canvas) return
    const observer = new ResizeObserver(() => setHeight(canvas.offsetHeight))
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [canvas])

  const scale = Math.min(width / 794, (width * 1123) / (794 * height))

  return (
    <div className="ed-design-preview" ref={frame} aria-hidden>
      {width > 0 && (
        <div className="ed-design-paper" ref={(element) => {
          if (element) element.style.cssText = getTemplateStyles(template.id)
        }}>
          <InvoiceStateProvider data={createBlankTemplateInvoice(template.id)}>
            <RenderModeProvider readOnly blankForm>
              <InvoicePage
                ref={setCanvas}
                paginatePages={false}
                style={{
                  left: (width - 794 * scale) / 2,
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                }}
              />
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
  const matches = galleryTemplates.filter(({ name, description }) =>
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
            <Dialog.Description>Previews show blank forms. Choosing a design keeps your invoice details.</Dialog.Description>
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
