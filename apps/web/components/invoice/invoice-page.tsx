'use client'

import * as React from "react"
import { getTemplate, taxMode } from "@billy/invoice-core"

import { ClientSection, ShipToSection } from "@/components/invoice/client-section"
import { FooterSection } from "@/components/invoice/footer-section"
import { HeaderSection } from "@/components/invoice/header-section"
import { GstSummary } from "@/components/invoice/gst-summary"
import { LineItemsHeading, LineItemsTable } from "@/components/invoice/line-items-table"
import { MetaSection } from "@/components/invoice/meta-section"
import { TotalsSection } from "@/components/invoice/totals-section"
import { useInvoiceState } from "@/components/invoice/invoice-context"
import { useBlankForm } from "@/components/invoice/render-mode"

// A4 at 96dpi, in CSS pixels. Matches the dimensions used by the canvas/preview
// scalers and the React-PDF page size.
const PAGE_W = 794
const PAGE_H = 1123
// Visual gap shown between stacked page sheets on screen.
const PAGE_GAP = 24
// Breathing room kept at the top of pages 2+ and reserved at the bottom of
// every page before we force a break. Independent of per-template padding —
// it's simply where we choose to break the flow.
const PAGE_PAD_T = 48
const PAGE_PAD_B = 48

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect

/** Distance from `el`'s top to `ancestor`'s top, walking the offsetParent chain. */
function offsetWithin(el: HTMLElement, ancestor: HTMLElement, axis: "offsetTop" | "offsetLeft" = "offsetTop"): number {
  let offset = 0
  let node: HTMLElement | null = el
  while (node && node !== ancestor) {
    offset += node[axis]
    node = node.offsetParent as HTMLElement | null
  }
  return offset
}

interface ContinuationHeadings {
  pages: number[]
  left: number
  width: number
}

/**
 * The A4 invoice page. This is the SINGLE source of truth for the on-screen
 * invoice — rendered editable on the left canvas and read-only (via
 * RenderModeProvider) in the right preview, so the two are guaranteed
 * identical. Per-template styling is applied by global CSS keyed on
 * `.invoice-canvas[data-template="…"]` plus the section class names below.
 *
 * When the content overflows one A4 sheet it is paginated: each breakable
 * block (`[data-break-block]` — the sections plus every line-item row) that
 * would straddle a page boundary is pushed down to the top of the next page,
 * and real stacked sheets with gaps are drawn behind them. Sections laid out
 * side by side use a single break block so their columns stay together.
 */
export const InvoicePage = React.forwardRef<
  HTMLElement,
  { id?: string; style?: React.CSSProperties; paginatePages?: boolean }
>(function InvoicePage({ id, style, paginatePages = true }, ref) {
  const state = useInvoiceState()
  const template = getTemplate(state.templateId)
  const layout = template.layoutId ?? template.id
  const form = template.invoiceForm
  const tealParties = layout === "minimal-teal"
  const blankForm = useBlankForm()
  const stackedParties = form === "ledger" || form === "consignment"
  const boxedParties = form === "dispatch" || form === "merchant" || form === "transport"
  const showGstSummary = form && form !== "dispatch" && form !== "boxed"
  const title = form && (
    <h1 className="invoice-form-title" data-break-block>
      {taxMode(state) === "standard" ? "Invoice" : "Tax invoice"}
    </h1>
  )
  const sectionRef = React.useRef<HTMLElement | null>(null)
  const lastSig = React.useRef<string>("")
  const [pageCount, setPageCount] = React.useState(1)
  const [continuation, setContinuation] = React.useState<ContinuationHeadings | null>(null)

  const setSectionRef = React.useCallback(
    (node: HTMLElement | null) => {
      sectionRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )

  const paginate = React.useCallback(() => {
    const section = sectionRef.current
    if (!section || !paginatePages) return

    const blocks = Array.from(
      section.querySelectorAll<HTMLElement>("[data-break-block]"),
    )
    if (blocks.length === 0) return

    // Block heights are independent of the push margins we inject, so they make
    // a stable signature: if nothing intrinsic changed, skip the work entirely.
    // This is what keeps the ResizeObserver from looping when we mutate margins.
    const sig = layout + ":" + section.clientWidth + ":" + blocks.map((b) => b.offsetHeight).join(",")
    if (sig === lastSig.current) return
    lastSig.current = sig

    // Reset to natural flow, then measure.
    blocks.forEach((b) => (b.style.marginTop = ""))
    const naturalTop = blocks.map((b) => offsetWithin(b, section))
    const naturalMargin = blocks.map(
      (b) => parseFloat(getComputedStyle(b).marginTop) || 0,
    )
    const heights = blocks.map((b) => b.offsetHeight)
    const headingIndex = blocks.findIndex(block => block.hasAttribute("data-items-heading"))
    const totalsIndex = blocks.findIndex(block => block.classList.contains("totals-section"))
    const footerIndex = blocks.findIndex(block => block.classList.contains("footer-section"))
    const headings: number[] = []

    const usableHeight = PAGE_H - PAGE_PAD_T - PAGE_PAD_B
    const extra = new Array(blocks.length).fill(0)
    let currentPage = 0
    let offset = 0

    for (let i = 0; i < blocks.length; i++) {
      const top = naturalTop[i] + offset
      const h = heights[i]
      const usableBottom =
        currentPage * (PAGE_H + PAGE_GAP) + PAGE_H - PAGE_PAD_B
      let keepHeight = h
      if (i === headingIndex && blocks[i + 1]?.hasAttribute("data-invoice-item")) {
        keepHeight = naturalTop[i + 1] + heights[i + 1] - naturalTop[i]
      } else if (i === totalsIndex && footerIndex > i) {
        keepHeight = naturalTop[footerIndex] + heights[footerIndex] - naturalTop[i]
      }
      if (keepHeight > usableHeight) keepHeight = h

      // Push a block that overflows the current page onto the next one — unless
      // it's the first block, or it's taller than a whole page (can't help it).
      if (i > 0 && h <= usableHeight && top + keepHeight > usableBottom + 1) {
        currentPage += 1
        const target = currentPage * (PAGE_H + PAGE_GAP) + PAGE_PAD_T
        const repeatHeight = headingIndex >= 0 ? heights[headingIndex] + 4 : 0
        const repeatsHeading = repeatHeight > 0 && blocks[i].hasAttribute("data-invoice-item")
          && h + repeatHeight <= usableHeight
        if (repeatsHeading) headings.push(currentPage)
        const delta = target - top + (repeatsHeading ? repeatHeight : 0)
        extra[i] = delta
        offset += delta
      }
    }

    blocks.forEach((b, i) => {
      b.style.marginTop = extra[i] > 0 ? `${naturalMargin[i] + extra[i]}px` : ""
    })

    const heading = blocks[headingIndex]
    setContinuation(heading && headings.length
      ? { pages: headings, left: offsetWithin(heading, section, "offsetLeft"), width: heading.offsetWidth }
      : null)
    const totalPages = currentPage + 1
    setPageCount((prev) => (prev === totalPages ? prev : totalPages))
  }, [layout, paginatePages])

  // Recompute after every render (cheap — guarded by the signature) so edits,
  // added/removed rows and toggled fields all re-paginate.
  useIsomorphicLayoutEffect(() => {
    paginate()
  })

  // Catch async layout shifts the render pass can't (web-font swaps, logo/stamp
  // images finishing load).
  React.useEffect(() => {
    const section = sectionRef.current
    if (!section || !paginatePages) return
    const observer = new ResizeObserver(() => paginate())
    observer.observe(section)
    const inner = section.querySelector<HTMLElement>(".invoice-canvas-inner")
    if (inner) observer.observe(inner)
    return () => observer.disconnect()
  }, [paginate, paginatePages])

  const multiPage = pageCount > 1
  const stackHeight = multiPage
    ? pageCount * PAGE_H + (pageCount - 1) * PAGE_GAP
    : undefined

  return (
    <div
      className="invoice-paper-stack"
      data-template={layout}
      style={{ position: "relative", width: PAGE_W, height: stackHeight, ...style }}
    >
      {multiPage &&
        Array.from({ length: pageCount }, (_, p) => (
          <div
            key={p}
            aria-hidden
            className="invoice-sheet-bg"
            style={{
              position: "absolute",
              left: 0,
              top: p * (PAGE_H + PAGE_GAP),
              width: PAGE_W,
              height: PAGE_H,
            }}
          />
        ))}

      <section
        id={id}
        ref={setSectionRef}
        className="invoice-canvas shrink-0 px-10 py-12"
        data-template={layout}
        data-invoice-form={form}
        data-blank-form={blankForm ? "" : undefined}
        data-multipage={multiPage ? "true" : undefined}
        style={{
          position: "relative",
          fontFamily: "var(--invoice-font)",
          width: PAGE_W,
          minHeight: multiPage ? stackHeight : PAGE_H,
        }}
      >
        <div className={form || tealParties ? "invoice-canvas-inner" : "invoice-canvas-inner space-y-4"}>
          {form !== "transport" && title}
          {stackedParties ? (
            <div className="invoice-form-parties" data-break-block>
              <div>
                <HeaderSection breakable={false} />
                <ShipToSection breakable={false} showField={form === "consignment"} />
                <ClientSection breakable={false} includeShipping={false} />
              </div>
              <MetaSection breakable={false} />
            </div>
          ) : (
            <>
              <HeaderSection />
              {form === "transport" && title}
              {boxedParties ? (
                <div className="invoice-form-parties" data-break-block>
                  <ClientSection breakable={false} includeShipping={form !== "transport"} />
                  {form === "transport" && <ShipToSection breakable={false} showField />}
                  <MetaSection breakable={false} />
                </div>
              ) : form ? (
                <>
                  <MetaSection />
                  {form === "letterhead" ? (
                    <div className="invoice-form-parties" data-break-block>
                      <ClientSection breakable={false} includeShipping={false} />
                      <ShipToSection breakable={false} showField />
                    </div>
                  ) : <ClientSection />}
                </>
              ) : tealParties ? (
                <div className="invoice-teal-parties" data-break-block>
                  <ClientSection breakable={false} />
                  <MetaSection breakable={false} />
                </div>
              ) : (
                <>
                  <ClientSection />
                  <MetaSection />
                </>
              )}
            </>
          )}
          <LineItemsTable numbered={!!form} />
          <TotalsSection />
          {showGstSummary && <GstSummary />}
          <FooterSection signatureLine={!!form} />
        </div>
        {multiPage && continuation?.pages.map(page => (
          <div key={page} className="invoice-continuation-heading" aria-hidden style={{
            top: page * (PAGE_H + PAGE_GAP) + PAGE_PAD_T,
            left: continuation.left,
            width: continuation.width,
          }}>
            <LineItemsHeading numbered={!!form} continuation />
          </div>
        ))}
        {multiPage && Array.from({ length: pageCount }, (_, page) => (
          <div key={page} className="invoice-page-number" style={{ top: page * (PAGE_H + PAGE_GAP) + PAGE_H - 32 }}>
            Page {page + 1} of {pageCount}
          </div>
        ))}
      </section>
    </div>
  )
})
