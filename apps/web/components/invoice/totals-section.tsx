'use client'
import * as React from "react"
import { EditableNumber } from "@/components/invoice/editable-number"
import { useInvoiceDispatch, useInvoiceState } from "@/components/invoice/invoice-context"
import { calculateTotals, formatCurrency, taxMode, localTaxName } from "@billy/invoice-core"
export function TotalsSection(){
 const state=useInvoiceState(),dispatch=useInvoiceDispatch(),t=React.useMemo(()=>calculateTotals(state),[state]),mode=taxMode(state)
 const m=(v:number)=>formatCurrency(v,state.currency)
 const row=(label:string,v:number)=><div className="total-row flex items-center justify-between"><span>{label}</span><span className="font-mono text-[var(--invoice-ink)]">{m(v)}</span></div>
 return <section data-break-block className="totals-section flex flex-col gap-4 border-t border-[var(--invoice-border)] pt-6">
 <div className="totals-box ml-auto w-full max-w-xs space-y-3 text-sm text-[var(--invoice-muted)]">
 {row(state.taxInclusive?"Quoted subtotal (tax included)":"Subtotal",t.subtotal)}
 <div className="total-row grid grid-cols-[1fr_auto_auto] gap-3"><span>Invoice discount</span><span><EditableNumber value={state.discountRate} onCommit={value=>dispatch({type:"UPDATE_FIELD",field:"discountRate",value})} ariaLabel="Invoice discount" min={0} step={0.1} decimals={2}/>%</span><span>{m(t.discountAmount)}</span></div>
 {row("Taxable value",t.taxableAmount)}
 {mode==="standard"&&<><div className="total-row flex justify-between"><span>{state.taxLabel||"Tax"} rate</span><span><EditableNumber value={state.taxRate} onCommit={value=>dispatch({type:"UPDATE_FIELD",field:"taxRate",value})} ariaLabel="Tax rate" min={0} step={0.1} decimals={2}/>%</span></div>{row(state.taxLabel||"Tax",t.taxAmount)}</>}
 {mode==="intra"&&<>{row("CGST",t.cgstAmount)}{row(localTaxName(state),t.sgstAmount)}</>}
 {mode==="inter"&&row("IGST",t.igstAmount)}
 {t.cessAmount>0&&row("Cess",t.cessAmount)}
 {state.reverseCharge&&mode!=="standard"&&<p className="text-xs">Reverse charge: tax payable by recipient, excluded from supplier amount due.</p>}
 <div className="grand-total flex justify-between border-t border-[var(--invoice-border)] pt-3 text-base font-semibold text-[var(--invoice-ink)]"><span>Total payable</span><span className="font-mono">{m(t.total)}</span></div>
 </div></section>
}
