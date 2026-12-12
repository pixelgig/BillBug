import { calculateTotals, formatCurrency, localTaxName, taxMode, type LineItem } from "@billy/invoice-core"
import { useInvoiceState } from "@/components/invoice/invoice-context"

export function GstSummary() {
  const invoice = useInvoiceState()
  const mode = taxMode(invoice)
  if (mode === "standard" || !invoice.options.showHSNCode || !invoice.lineItems.length) return null

  const groups = new Map<string, LineItem[]>()
  for (const item of invoice.lineItems) {
    const code = item.hsnCode.trim()
    const group = groups.get(code)
    if (group) group.push(item)
    else groups.set(code, [item])
  }

  const intraState = mode === "intra"
  const money = (amount: number) => formatCurrency(amount, invoice.currency)

  return (
    <div className="invoice-gst-summary" data-intra-state={intraState} role="table" aria-label="GST summary by HSN/SAC">
      <div className="invoice-gst-heading" role="row" data-break-block>
        <span role="columnheader">HSN/SAC</span>
        <span role="columnheader">Taxable value</span>
        {intraState ? (
          <>
            <span role="columnheader">CGST</span>
            <span role="columnheader">{localTaxName(invoice)}</span>
          </>
        ) : <span role="columnheader">IGST</span>}
        <span role="columnheader">Total GST</span>
      </div>
      {Array.from(groups, ([code, lineItems]) => {
        const totals = calculateTotals({ ...invoice, lineItems })
        return (
          <div key={code} role="row" data-break-block>
            <span role="cell">{code || "—"}</span>
            <span role="cell">{money(totals.taxableAmount)}</span>
            {intraState ? (
              <>
                <span role="cell">{money(totals.cgstAmount)}</span>
                <span role="cell">{money(totals.sgstAmount)}</span>
              </>
            ) : <span role="cell">{money(totals.igstAmount)}</span>}
            <span role="cell">{money(totals.taxAmount)}</span>
          </div>
        )
      })}
    </div>
  )
}
