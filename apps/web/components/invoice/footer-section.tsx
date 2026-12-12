'use client'

import * as React from "react"

import { EditableText } from "@/components/invoice/editable-text"
import { StampUpload } from "@/components/invoice/stamp-upload"
import { useInvoiceDispatch, useInvoiceState } from "@/components/invoice/invoice-context"
import { useBlankForm, useReadOnly } from "@/components/invoice/render-mode"

export function FooterSection({ signatureLine = false }: { signatureLine?: boolean }) {
  const state = useInvoiceState()
  const dispatch = useInvoiceDispatch()
  const blankForm = useBlankForm()
  const readOnly = useReadOnly()
  const seller = state.businessName.trim()
  const showSignatureArea = signatureLine || state.options.showDigitalStamp
  const signatory = <p className="text-right text-xs text-[var(--invoice-muted)]">Authorised Signatory</p>

  return (
    <section data-break-block className="footer-section space-y-4 border-t border-[var(--invoice-border)] pt-5">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="footer-info space-y-3">
          <div className="footer-item footer-notes space-y-2">
            <p className="footer-label text-xs font-semibold uppercase tracking-[0.25em] text-[var(--invoice-subtle)]">
              Notes
            </p>
            <EditableText
              value={state.notes}
              onCommit={(value) =>
                dispatch({ type: "UPDATE_FIELD", field: "notes", value })
              }
              placeholder="Add a note or thank you message"
              ariaLabel="Notes"
              multiline
              rows={3}
              className="footer-value text-sm text-[var(--invoice-muted)]"
            />
          </div>
          <div className="footer-item footer-terms space-y-2">
            <p className="footer-label text-xs font-semibold uppercase tracking-[0.25em] text-[var(--invoice-subtle)]">
              Payment Terms
            </p>
            <EditableText
              value={state.paymentTerms}
              onCommit={(value) =>
                dispatch({ type: "UPDATE_FIELD", field: "paymentTerms", value })
              }
              placeholder="Payment terms"
              className="footer-value text-sm text-[var(--invoice-muted)]"
            />
          </div>
          {state.options.showBankDetails && (
            <div className="footer-item footer-payment space-y-2">
              <p className="footer-label text-xs font-semibold uppercase tracking-[0.25em] text-[var(--invoice-subtle)]">
                Bank Details
              </p>
              <div className="footer-bank flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-[var(--invoice-muted)]">
                <EditableText
                  value={state.bankName}
                  onCommit={(value) =>
                    dispatch({ type: "UPDATE_FIELD", field: "bankName", value })
                  }
                  placeholder="Bank name"
                  className="text-sm"
                />
                <EditableText
                  value={state.bankAccount}
                  onCommit={(value) =>
                    dispatch({ type: "UPDATE_FIELD", field: "bankAccount", value })
                  }
                  placeholder="Account number"
                  className="text-sm"
                />
                <EditableText
                  value={state.bankIfsc}
                  onCommit={(value) =>
                    dispatch({ type: "UPDATE_FIELD", field: "bankIfsc", value })
                  }
                  placeholder="IFSC code"
                  className="text-sm"
                />
              </div>
            </div>
          )}
        </div>
        <div className="footer-stamp flex flex-col items-end justify-end gap-3">
          {showSignatureArea && (
            <>
              {(seller || !readOnly) && (
                <p className="footer-seller text-right text-sm font-semibold text-[var(--invoice-ink)]">For {seller || "Your Company"}</p>
              )}
              {signatureLine && blankForm && <div className="invoice-form-signature" aria-hidden />}
              {state.options.showDigitalStamp ? (
                <StampUpload
                  stampUrl={state.stampUrl}
                  onChange={value => dispatch({ type: "SET_STAMP", value })}
                  caption={signatory}
                />
              ) : signatory}
            </>
          )}
          {state.options.showReverseCharge && (
            <p className="text-xs font-medium text-[var(--invoice-subtle)]">
              {state.reverseChargeLabel}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
