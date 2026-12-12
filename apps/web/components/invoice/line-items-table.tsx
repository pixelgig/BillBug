'use client'

import * as React from "react"

import { EditableNumber } from "@/components/invoice/editable-number"
import { EditableText } from "@/components/invoice/editable-text"
import { useInvoiceDispatch, useInvoiceState } from "@/components/invoice/invoice-context"
import { useBlankForm, useReadOnly } from "@/components/invoice/render-mode"
import { calculateLineItemAmount, formatCurrency, taxMode } from "@billy/invoice-core"
import { Button } from "@/components/ui/button"
import { ChevronDownIcon, ChevronUpIcon, PlusIcon, TrashIcon } from "@/components/icons/rune"

function columnClasses(showHSN: boolean, readOnly: boolean) {
  if (readOnly) {
    return showHSN ? "grid-cols-[2fr_0.8fr_0.6fr_0.8fr_0.8fr]" : "grid-cols-[2fr_0.6fr_0.8fr_0.8fr]"
  }
  return showHSN ? "grid-cols-[2fr_0.8fr_0.6fr_0.8fr_0.8fr_4.5rem]" : "grid-cols-[2fr_0.6fr_0.8fr_0.8fr_4.5rem]"
}

export function LineItemsHeading({ numbered = false, continuation = false }: { numbered?: boolean; continuation?: boolean }) {
  const showHSN = useInvoiceState().options.showHSNCode
  const readOnly = useReadOnly()
  const heading = (
    <div className={`line-items-header grid gap-3 border-b border-[var(--invoice-border)] px-2 pb-3 text-xs font-semibold uppercase text-[var(--invoice-subtle)] ${columnClasses(showHSN, readOnly)}`}>
      {numbered && <span className="line-item-number">No.</span>}
      <span>Description</span>
      {showHSN && <span>HSN/SAC</span>}
      <span className="text-right">Qty</span>
      {numbered && <span className="whitespace-nowrap">Unit</span>}
      <span className="text-right">Rate</span>
      <span className="text-right">Amount</span>
    </div>
  )
  return continuation
    ? <div className="line-items-section" data-hsn={showHSN} data-editable={!readOnly}>{heading}</div>
    : heading
}

export function LineItemsTable({ numbered = false }: { numbered?: boolean }) {
  const state = useInvoiceState()
  const dispatch = useInvoiceDispatch()
  const readOnly = useReadOnly()
  const blankForm = useBlankForm()
  const showHSN = state.options.showHSNCode
  const columns = columnClasses(showHSN, readOnly)

  return (
    <section
      className="line-items-section space-y-4"
      data-numbered={numbered ? "" : undefined}
      data-hsn={showHSN}
      data-editable={!readOnly}
    >
      <div className="invoice-items-flow space-y-4">
        <div className="invoice-items-head" data-break-block data-items-heading>
          <LineItemsHeading numbered={numbered} />
        </div>
        <div className="line-items-body space-y-3">
          {blankForm && Array.from({ length: 4 }, (_, row) => (
            <div key={row} className={`line-item-row invoice-blank-row grid ${columns}`} data-break-block aria-hidden>
              {Array.from({ length: 4 + Number(showHSN) + (numbered ? 2 : 0) }, (_, cell) => <span key={cell} />)}
            </div>
          ))}
          {state.lineItems.map((item, index) => {
            const amount = calculateLineItemAmount(item)
            const unit = (
              <EditableText
                displayAs="div"
                value={item.unit ?? ""}
                onCommit={(value) => dispatch({ type: "UPDATE_LINE_ITEM", id: item.id, field: "unit", value })}
                ariaLabel="Unit"
                placeholder="Unit"
                className="block break-words text-xs text-[var(--invoice-muted)]"
              />
            )

            return (
              <div key={item.id} className="invoice-items-row" data-break-block data-invoice-item>
                <div
                  className={`line-item-row grid items-center gap-3 rounded-md border border-transparent px-2 py-3 ${columns} ${
                    readOnly ? "" : "transition hover:border-[var(--invoice-border)] hover:bg-[rgba(0,112,215,0.04)] focus-within:border-[var(--invoice-border)] focus-within:bg-white"
                  }`}
                >
                  {numbered && <span className="line-item-number">{index + 1}</span>}
                  <div className="min-w-0"><EditableText
                    value={item.description}
                    onCommit={(value) =>
                      dispatch({
                        type: "UPDATE_LINE_ITEM",
                        id: item.id,
                        field: "description",
                        value,
                      })
                    }
                    placeholder="Service or item description"
                    ariaLabel="Line item description"
                    className="text-sm text-[var(--invoice-ink)]"
                  />
                  {taxMode(state)!=="standard" && <span className="flex flex-wrap items-center gap-1 text-[10px] text-[var(--invoice-muted)]">GST <EditableNumber value={item.gstRate??state.taxRate} onCommit={value=>dispatch({type:"UPDATE_LINE_ITEM",id:item.id,field:"gstRate",value})} ariaLabel="Item GST rate" min={0} step={0.1} decimals={2}/> % {item.cessRate?` · Cess ${item.cessRate}%`:""}</span>}
                  </div>
                  {showHSN && (
                    <EditableText
                      value={item.hsnCode}
                      onCommit={(value) =>
                        dispatch({
                          type: "UPDATE_LINE_ITEM",
                          id: item.id,
                          field: "hsnCode",
                          value,
                        })
                      }
                      placeholder="HSN/SAC"
                      ariaLabel="HSN/SAC"
                      className="text-sm text-[var(--invoice-muted)]"
                    />
                  )}
                  <div className="min-w-0 text-right">
                    <EditableNumber
                      value={item.quantity}
                      onCommit={(value) => dispatch({ type: "UPDATE_LINE_ITEM", id: item.id, field: "quantity", value })}
                      ariaLabel="Quantity"
                      min={0}
                      step={1}
                      decimals={3}
                      className="justify-end text-sm"
                    />
                    {!numbered && unit}
                  </div>
                  {numbered && <div>{unit}</div>}
                  <EditableNumber
                    value={item.rate}
                    onCommit={(value) =>
                      dispatch({
                        type: "UPDATE_LINE_ITEM",
                        id: item.id,
                        field: "rate",
                        value,
                      })
                    }
                    ariaLabel="Rate"
                    min={0}
                    step={0.01}
                    currency={state.currency}
                    className="justify-end text-sm"
                  />
                  <span className="text-right font-mono text-sm text-[var(--invoice-muted)]">
                    {formatCurrency(amount, state.currency)}
                  </span>
                  {!readOnly && (
                    <div role="group" aria-label={`Actions for line item ${index + 1}`} className="flex items-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        disabled={index === 0}
                        onClick={() => dispatch({ type: "MOVE_LINE_ITEM", id: item.id, direction: -1 })}
                        aria-label="Move line item up"
                        title="Move line item up"
                      >
                        <ChevronUpIcon size={16} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        disabled={index === state.lineItems.length - 1}
                        onClick={() => dispatch({ type: "MOVE_LINE_ITEM", id: item.id, direction: 1 })}
                        aria-label="Move line item down"
                        title="Move line item down"
                      >
                        <ChevronDownIcon size={16} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => dispatch({ type: "REMOVE_LINE_ITEM", id: item.id })}
                        className="text-[var(--invoice-subtle)] hover:text-[#D92D20]"
                        aria-label="Remove line item"
                        title="Remove line item"
                      >
                        <TrashIcon size={16} />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      {!readOnly && (
        <button
          type="button"
          id="invoice-add-line-item"
          onClick={() => dispatch({ type: "ADD_LINE_ITEM" })}
          data-break-block
          className="flex w-full items-center justify-center gap-2 rounded-[7px] border border-dashed border-[#D1D5DB] py-2.5 text-sm font-medium text-[#37352f] transition-colors hover:border-[#0070D7] hover:bg-[#0070D7]/[0.04] hover:text-[#0070D7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0070D7]"
          style={{ fontFamily: "var(--font-inter), Inter, sans-serif" }}
        >
          <PlusIcon size={16} />
          Add line item
        </button>
      )}
    </section>
  )
}
