"use client"

import { useInvoiceDispatch, useInvoiceState } from "@/components/invoice/invoice-context"
import { InspectorSection, SwitchRow } from "@/components/invoice/editor-ui"
import { RadioGroup, RadioGroupItem } from "@/components/motion/radio"
import { GST_STATES, localTaxName, taxMode as appliedTaxMode } from "@billy/invoice-core"
import type { InvoiceData } from "@billy/invoice-core"

type Options = InvoiceData["options"]
type TaxMode = "standard" | "intra" | "inter"

const TAX_MODES: { id: TaxMode; label: string; description: string }[] = [
  { id: "standard", label: "Single tax", description: "One tax line, e.g. VAT or sales tax" },
  { id: "intra", label: "CGST + SGST", description: "GST, supplier and client in the same state" },
  { id: "inter", label: "IGST", description: "GST, client in another state" },
]

function taxModeOf(options: Options): TaxMode {
  if (options.showIGST) return "inter"
  if (options.showCGST || options.showSGST) return "intra"
  return "standard"
}

/**
 * Optional invoice fields and Indian GST settings. CGST/SGST and IGST are
 * mutually exclusive on a real invoice (totals already treat IGST as
 * overriding), so they're presented as one choice instead of three toggles.
 */
export function OptionsPanel() {
  const state = useInvoiceState()
  const dispatch = useInvoiceDispatch()

  const setOptions = (patch: Partial<Options>) => {
    dispatch({
      type: "UPDATE_FIELD",
      field: "options",
      value: { ...state.options, ...patch },
    })
  }

  const setTaxMode = (mode: TaxMode) => {
    setOptions({
      showCGST: mode === "intra",
      showSGST: mode === "intra",
      showIGST: mode === "inter",
    })
  }

  const taxMode = taxModeOf(state.options)
  const appliedMode = appliedTaxMode(state)

  return (
    <>
      <InspectorSection title="Fields" hint="Show or hide optional parts of the invoice.">
        <div className="space-y-0.5">
          <SwitchRow
            label="PO number"
            checked={state.options.showPONumber}
            onChange={(value) => setOptions({ showPONumber: value })}
          />
          <SwitchRow
            label="Bank details"
            description="Account and IFSC in the footer"
            checked={state.options.showBankDetails}
            onChange={(value) => setOptions({ showBankDetails: value })}
          />
          <SwitchRow
            label="Digital stamp"
            description="Upload a signature or seal"
            checked={state.options.showDigitalStamp}
            onChange={(value) => setOptions({ showDigitalStamp: value })}
          />
        </div>
      </InspectorSection>

      <InspectorSection title="Tax" hint="Default rate; individual GST rates may be edited on each invoice item.">
        <label className="block text-xs mb-2">Default tax rate (%)<input type="number" min="0" max="100" step="0.01" className="w-full rounded border p-1" value={state.taxRate} onChange={e=>dispatch({type:"UPDATE_FIELD",field:"taxRate",value:Math.max(0,Math.min(100,Number(e.target.value)||0))})}/></label>
        <RadioGroup
          value={taxMode}
          onValueChange={(value) => setTaxMode(value as TaxMode)}
          aria-label="Tax type"
          className="gap-3"
        >
          {TAX_MODES.map((mode) => (
            <RadioGroupItem
              key={mode.id}
              value={mode.id}
              label={mode.label}
              description={mode.description}
            />
          ))}
        </RadioGroup>

        <div className="mt-3 space-y-2">
          <SwitchRow label="Tax-inclusive prices" checked={!!state.taxInclusive} onChange={value=>dispatch({type:"UPDATE_FIELD",field:"taxInclusive",value})}/>
          {taxMode!=="standard"&&<>
            <label className="block text-xs">Place of supply<select id="invoice-place-of-supply" className="w-full rounded border p-1" value={state.placeOfSupply??""} onChange={e=>dispatch({type:"UPDATE_FIELD",field:"placeOfSupply",value:e.target.value})}><option value="">Select state</option>{GST_STATES.map(s=><option value={s.code} key={s.code}>{s.name} ({s.code})</option>)}</select></label>
            <p className="text-xs text-slate-600">
              Applied: {appliedMode === "inter" ? "IGST" : `CGST + ${localTaxName(state)}`}.
              A supplier GSTIN that passes local validation and a known place of supply determine the split.
              Otherwise the selected tax type applies.
            </p>
            <SwitchRow label="Reverse charge (recipient pays)" checked={!!state.reverseCharge} onChange={value=>dispatch({type:"UPDATE_FIELD",field:"reverseCharge",value})}/>
          </>}
          <SwitchRow
            id="invoice-show-gstin"
            label="GSTIN"
            description="Your GST number under the address"
            checked={state.options.showGSTIN}
            onChange={(value) => setOptions({ showGSTIN: value })}
          />
          <SwitchRow
            label="HSN / SAC column"
            checked={state.options.showHSNCode}
            onChange={(value) => setOptions({ showHSNCode: value })}
          />
          <SwitchRow
            label="Reverse charge note"
            checked={state.options.showReverseCharge}
            onChange={(value) => setOptions({ showReverseCharge: value })}
          />
        </div>
      </InspectorSection>
    </>
  )
}
