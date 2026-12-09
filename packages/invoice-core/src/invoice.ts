import { isIntraState, stateName, stateTaxLabel, validateGstin } from "./gst"
import type { InvoiceData, InvoiceTotals, LineItem } from "./types"
import { getCurrency, getCurrencyLocale, getCurrencySymbol } from "./currencies"

const DEFAULT_DECIMALS = 2

export function formatNumber(value: number, decimals = DEFAULT_DECIMALS) {
  if (!Number.isFinite(value)) {
    return "0"
  }

  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

export function formatCurrency(
  value: number,
  currency: string,
  decimals = DEFAULT_DECIMALS
) {
  if (!Number.isFinite(value)) {
    return `${getCurrencySymbol(currency)}0`
  }

  try {
    const locale = getCurrencyLocale(currency)
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value)
  } catch {
    const sign = value < 0 ? "-" : ""
    const formatted = formatNumber(Math.abs(value), decimals)
    return `${sign}${getCurrencySymbol(currency)}${formatted}`
  }
}

export function formatPercent(value: number, decimals = DEFAULT_DECIMALS) {
  if (!Number.isFinite(value)) {
    return "0%"
  }

  return `${formatNumber(value, decimals)}%`
}

// Money is computed in integer minor units, with percentages in basis points.
const rounded = (n: bigint, d: bigint) => (n + d/2n)/d
const scaled = (n: number, places: number, max: number) => {
  const value = Number.isFinite(n) ? Math.max(0,Math.min(n,max)) : 0
  return BigInt(Math.round(value * 10**places))
}
const percent = (n: number) => scaled(n,2,100)
const money = (n: bigint) => Number(n)/100
export function taxMode(data: InvoiceData): "standard"|"intra"|"inter" {
  if (!(data.options.showIGST || data.options.showCGST || data.options.showSGST)) return "standard"
  const supplier = validateGstin(data.gstin)
  const supply = data.placeOfSupply
  if (supplier.ok && stateName(supplier.stateCode) && supply && stateName(supply)) {
    return isIntraState(supplier.stateCode, supply) ? "intra" : "inter"
  }
  return data.options.showIGST ? "inter" : "intra"
}

export function localTaxName(data: InvoiceData) {
  const supplier = validateGstin(data.gstin)
  return supplier.ok ? stateTaxLabel(supplier.stateCode) : "SGST"
}
export function calculateLineItemAmount(item: LineItem) {
  return money(rounded(scaled(item.quantity,3,1e7)*scaled(item.rate,2,1e10),1000n))
}
export function calculateTotals(data: InvoiceData): InvoiceTotals {
  let gross=0n,discount=0n,taxable=0n,cgst=0n,sgst=0n,igst=0n,other=0n,cess=0n
  const mode=taxMode(data)
  for(const item of data.lineItems){
    const line=rounded(scaled(item.quantity,3,1e7)*scaled(item.rate,2,1e10),1000n)
    const afterItem=rounded(line*(10000n-percent(item.discountRate??0)),10000n)
    const net=rounded(afterItem*(10000n-percent(data.discountRate)),10000n)
    const rate = percent(mode === "standard" ? data.taxRate : item.gstRate ?? data.taxRate)
    const cessRate = mode === "standard" ? 0n : percent(item.cessRate ?? 0)
    const base=data.taxInclusive?rounded(net*10000n,10000n+rate+cessRate):net
    let tax=rounded(base*rate,10000n), lineCess=rounded(base*cessRate,10000n)
    if(data.taxInclusive){
      const remaining=net-base
      if(cessRate===0n) tax=remaining
      else {tax=tax>remaining?remaining:tax;lineCess=remaining-tax}
    }
    gross+=line;discount+=line-net;taxable+=base;cess+=lineCess
    if(mode==="intra"){const half=rounded(tax,2n);cgst+=half;sgst+=tax-half}
    else if(mode==="inter")igst+=tax
    else other+=tax
  }
  const tax=cgst+sgst+igst+other
  return {subtotal:money(gross),discountAmount:money(discount),taxableAmount:money(taxable),
    taxAmount:money(tax),cgstAmount:money(cgst),sgstAmount:money(sgst),igstAmount:money(igst),cessAmount:money(cess),
    total:money(taxable+(data.reverseCharge&&mode!=="standard"?0n:tax+cess))}
}
