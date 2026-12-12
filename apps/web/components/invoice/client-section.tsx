'use client'

import * as React from "react"

import { stateLabel, taxMode } from "@billy/invoice-core"
import { EditableText } from "@/components/invoice/editable-text"
import { useInvoiceDispatch, useInvoiceState } from "@/components/invoice/invoice-context"
import { useBlankForm } from "@/components/invoice/render-mode"

export function ClientSection({ breakable = true, includeShipping = true }: { breakable?: boolean; includeShipping?: boolean }) {
  const state = useInvoiceState()
  const dispatch = useInvoiceDispatch()
  const blankForm = useBlankForm()

  return (
    <section data-break-block={breakable ? "" : undefined} className="client-section grid gap-4 border-b border-[var(--invoice-border)] pb-4 md:grid-cols-[140px_1fr]">
      <div className="client-label text-xs font-semibold uppercase tracking-[0.25em] text-[var(--invoice-subtle)]">
        Bill To
      </div>
      <div className="client-details flex flex-col space-y-3 text-sm text-[var(--invoice-muted)]">
        <div>
          <EditableText
            value={state.clientName}
            onCommit={(value) =>
              dispatch({ type: "UPDATE_FIELD", field: "clientName", value })
            }
            placeholder="Client name"
            ariaLabel="Customer name"
            className="client-name text-base font-semibold text-[var(--invoice-ink)]"
          />
        </div>
        <div>
          <EditableText
            value={state.clientAddress}
            onCommit={(value) =>
              dispatch({ type: "UPDATE_FIELD", field: "clientAddress", value })
            }
            placeholder="Client address"
            ariaLabel="Customer address"
            multiline
            rows={3}
            className="text-sm text-[var(--invoice-muted)]"
          />
        </div>
        <div>
          <EditableText
            value={state.clientEmail}
            onCommit={(value) =>
              dispatch({ type: "UPDATE_FIELD", field: "clientEmail", value })
            }
            placeholder="Client email"
            inputType="email"
            className="text-sm text-[var(--invoice-muted)]"
          />
        </div>
        {taxMode(state)!=="standard" && <>
          <div><span className="text-xs">Recipient GSTIN: </span><EditableText value={state.clientGstin??""} onCommit={value=>dispatch({type:"UPDATE_FIELD",field:"clientGstin",value})} placeholder="GSTIN (if registered)" ariaLabel="Customer GSTIN" className="text-sm"/></div>
          <div className="text-sm">Place of supply: {stateLabel(state.placeOfSupply ?? "") || (blankForm ? "" : "Not selected")}</div>
        </>}
        {includeShipping && <ShipToSection breakable={false} />}
      </div>
    </section>
  )
}

export function ShipToSection({ breakable = true, showField = false }: { breakable?: boolean; showField?: boolean }) {
  const { shippingAddress = "" } = useInvoiceState()
  const dispatch = useInvoiceDispatch()
  if (!showField && !shippingAddress.trim()) return null

  return (
    <section data-break-block={breakable ? "" : undefined} className="ship-to-section">
      <p className="client-label text-xs font-semibold uppercase tracking-[0.25em] text-[var(--invoice-subtle)]">Ship to</p>
      <EditableText
        value={shippingAddress}
        onCommit={(value) => dispatch({ type: "UPDATE_FIELD", field: "shippingAddress", value })}
        placeholder="Consignee name and shipping address"
        ariaLabel="Shipping address"
        multiline
        rows={3}
        className="text-sm text-[var(--invoice-muted)]"
      />
    </section>
  )
}
