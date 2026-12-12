'use client'

import { useMemo } from "react"
import { calculateTotals, formatCurrency, localTaxName, taxMode } from "@billy/invoice-core"
import { EditableNumber } from "@/components/invoice/editable-number"
import { useInvoiceDispatch, useInvoiceState } from "@/components/invoice/invoice-context"
import { useBlankForm } from "@/components/invoice/render-mode"

export function TotalsSection() {
  const invoice = useInvoiceState()
  const dispatch = useInvoiceDispatch()
  const blankForm = useBlankForm()
  const totals = useMemo(() => calculateTotals(invoice), [invoice])
  const mode = taxMode(invoice)
  const taxLabel = invoice.taxLabel || "Tax"

  const money = (value: number) => blankForm ? "" : formatCurrency(value, invoice.currency)
  const row = (label: string, value: number) => (
    <div className="total-row flex items-center justify-between">
      <span>{label}</span>
      <span className="font-mono text-[var(--invoice-ink)]">{money(value)}</span>
    </div>
  )

  return (
    <section data-break-block className="totals-section flex flex-col gap-4 border-t border-[var(--invoice-border)] pt-6">
      <div className="totals-box ml-auto w-full max-w-xs space-y-3 text-sm text-[var(--invoice-muted)]">
        {row(invoice.taxInclusive ? "Quoted subtotal (tax included)" : "Subtotal", totals.subtotal)}
        <div className="total-row grid grid-cols-[1fr_auto_auto] gap-3">
          <span>Invoice discount</span>
          {!blankForm && (
            <span>
              <EditableNumber value={invoice.discountRate} onCommit={value => dispatch({ type: "UPDATE_FIELD", field: "discountRate", value })} ariaLabel="Invoice discount" min={0} step={0.1} decimals={2} />%
            </span>
          )}
          <span>{money(totals.discountAmount)}</span>
        </div>
        {row("Taxable value", totals.taxableAmount)}
        {mode === "standard" && (
          <>
            <div className="total-row flex justify-between">
              <span>{taxLabel} rate</span>
              {!blankForm && (
                <span>
                  <EditableNumber value={invoice.taxRate} onCommit={value => dispatch({ type: "UPDATE_FIELD", field: "taxRate", value })} ariaLabel="Tax rate" min={0} step={0.1} decimals={2} />%
                </span>
              )}
            </div>
            {row(taxLabel, totals.taxAmount)}
          </>
        )}
        {mode === "intra" && <>{row("CGST", totals.cgstAmount)}{row(localTaxName(invoice), totals.sgstAmount)}</>}
        {mode === "inter" && row("IGST", totals.igstAmount)}
        {totals.cessAmount > 0 && row("Cess", totals.cessAmount)}
        {invoice.reverseCharge && mode !== "standard" && (
          <p className="text-xs">Reverse charge: tax payable by recipient, excluded from supplier amount due.</p>
        )}
        <div className="grand-total flex justify-between border-t border-[var(--invoice-border)] pt-3 text-base font-semibold text-[var(--invoice-ink)]">
          <span>Total payable</span>
          <span className="font-mono">{money(totals.total)}</span>
        </div>
      </div>
    </section>
  )
}
