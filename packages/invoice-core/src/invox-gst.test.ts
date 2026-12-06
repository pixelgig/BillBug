import { test, expect } from "bun:test"
import { calculateTotals, taxMode, localTaxName } from "./invoice"
import { createBlankInvoice } from "./defaults"
const base=createBlankInvoice()
const d={...base,gstin:"07AAAAA0000A1Z0",placeOfSupply:"07",taxRate:18,options:{...base.options,showCGST:true,showSGST:true},lineItems:[{id:"a",description:"A",hsnCode:"1234",quantity:1,rate:100,gstRate:5},{id:"b",description:"B",hsnCode:"1234",quantity:1,rate:200,gstRate:18}]}
test("mixed GST rates reconcile",()=>{const t=calculateTotals(d);expect(t.taxableAmount).toBe(300);expect(t.taxAmount).toBe(41);expect(t.total).toBe(341);expect(t.cgstAmount+t.sgstAmount).toBe(41)})
test("interstate determination",()=>{const x={...d,placeOfSupply:"09"};expect(taxMode(x)).toBe("inter");expect(calculateTotals(x).igstAmount).toBe(41)})
test("inclusive prices reconcile",()=>{const x={...d,taxInclusive:true,lineItems:[{...d.lineItems[1],rate:118}]};expect(calculateTotals(x).taxableAmount).toBe(100);expect(calculateTotals(x).total).toBe(118)})
test("reverse charge excludes recipient tax from supplier payable",()=>{expect(calculateTotals({...d,reverseCharge:true}).total).toBe(300)})
test("union territory label",()=>{expect(localTaxName({...d,gstin:"04AAAAA0000A1Z0"})).toBe("UTGST")})
test("odd paise split reconciles",()=>{const x={...d,lineItems:[{...d.lineItems[0],rate:0.2,gstRate:5}]};const t=calculateTotals(x);expect(t.cgstAmount+t.sgstAmount).toBe(0.01);expect(t.total).toBe(0.21)})
