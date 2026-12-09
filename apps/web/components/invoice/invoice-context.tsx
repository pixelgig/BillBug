'use client'

import * as React from "react"

import type { InvoiceData, LineItem } from "@billy/invoice-core"
import {
  applyProfessionPreset,
  addDays,
  createBlankInvoice,
  createLineItem,
  firstInvoiceNumber,
  nextInvoiceNumber,
  normalizeInvoiceData,
  professionPresets,
  toDateString,
} from "@billy/invoice-core"

type InvoiceAction =
  | { type: "UPDATE_FIELD"; field: keyof InvoiceData; value: InvoiceData[keyof InvoiceData] }
  | { type: "UPDATE_LINE_ITEM"; id: string; field: keyof LineItem; value: LineItem[keyof LineItem] }
  | { type: "ADD_LINE_ITEM" }
  | { type: "MOVE_LINE_ITEM"; id: string; direction: -1 | 1 }
  | { type: "REMOVE_LINE_ITEM"; id: string }
  | { type: "SET_LOGO"; value: string | null }
  | { type: "SET_STAMP"; value: string | null }
  | { type: "RESET_INVOICE" }
  | { type: "LOAD_STATE"; payload: InvoiceData; history?: "reset" }
  | { type: "UNDO" }
  | { type: "REDO" }

const STORAGE_KEY = "billbug_invoice_data_v1"

function createDraft(today = new Date()): InvoiceData {
  const invoiceDate = toDateString(today)
  return {
    ...createBlankInvoice(),
    invoiceNumber: firstInvoiceNumber(today),
    invoiceDate,
    dueDate: addDays(invoiceDate, 7),
  }
}

const InvoiceStateContext = React.createContext<InvoiceData | null>(null)
const InvoiceDispatchContext = React.createContext<React.Dispatch<InvoiceAction> | null>(
  null
)

function invoiceReducer(state: InvoiceData, action: InvoiceAction): InvoiceData {
  switch (action.type) {
    case "UPDATE_FIELD":
      return {
        ...state,
        [action.field]: action.value,
      }
    case "UPDATE_LINE_ITEM":
      return {
        ...state,
        lineItems: state.lineItems.map((item) =>
          item.id === action.id
            ? {
                ...item,
                [action.field]: action.value,
              }
            : item
        ),
      }
    case "ADD_LINE_ITEM": {
      const nextId = `item-${state.lineItems.length + 1}-${Date.now()}`
      return {
        ...state,
        lineItems: [...state.lineItems, createLineItem(nextId)],
      }
    }
    case "REMOVE_LINE_ITEM":
      return {
        ...state,
        lineItems: state.lineItems.filter((item) => item.id !== action.id),
      }
    case "MOVE_LINE_ITEM": {
      const index = state.lineItems.findIndex((item) => item.id === action.id)
      const destination = index + action.direction
      if (index < 0 || destination < 0 || destination >= state.lineItems.length) return state

      const lineItems = [...state.lineItems]
      const [item] = lineItems.splice(index, 1)
      lineItems.splice(destination, 0, item)
      return { ...state, lineItems }
    }
    case "SET_LOGO":
      return {
        ...state,
        logoUrl: action.value,
      }
    case "SET_STAMP":
      return {
        ...state,
        stampUrl: action.value,
      }
    case "RESET_INVOICE":
      return {
        ...createDraft(),
        invoiceNumber: nextInvoiceNumber(state.invoiceNumber),
        // Preserve business details and logo on reset
        businessName: state.businessName,
        businessTagline: state.businessTagline,
        businessAddress: state.businessAddress,
        businessEmail: state.businessEmail,
        businessPhone: state.businessPhone,
        logoUrl: state.logoUrl,
        stampUrl: state.stampUrl,
        taxRate: state.taxRate,
        currency: state.currency,
        taxLabel: state.taxLabel,
        options: state.options,
        gstin: state.gstin,
        bankName: state.bankName,
        bankAccount: state.bankAccount,
        bankIfsc: state.bankIfsc,
        reverseChargeLabel: state.reverseChargeLabel,
        placeOfSupply: "",
        taxInclusive: state.taxInclusive,
        reverseCharge: false,
      }
    case "LOAD_STATE":
      return action.payload
    default:
      return state
  }
}

/* ── Undo / redo ────────────────────────────────────────────────────────
   Every committed edit is one history step: EditableText commits on blur,
   so a whole field edit is undone at once, not per keystroke. The initial
   load from localStorage resets history rather than becoming an undo step. */

const HISTORY_LIMIT = 100

interface HistoryState {
  past: InvoiceData[]
  present: InvoiceData
  future: InvoiceData[]
}

function historyReducer(history: HistoryState, action: InvoiceAction): HistoryState {
  const { past, present, future } = history
  switch (action.type) {
    case "UNDO": {
      if (past.length === 0) return history
      return { past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future] }
    }
    case "REDO": {
      if (future.length === 0) return history
      return { past: [...past, present], present: future[0], future: future.slice(1) }
    }
    default: {
      const next = invoiceReducer(present, action)
      if (next === present) return history
      if (action.type === "LOAD_STATE" && action.history === "reset") {
        return { past: [], present: next, future: [] }
      }
      return { past: [...past, present].slice(-HISTORY_LIMIT), present: next, future: [] }
    }
  }
}

interface InvoiceHistory {
  canUndo: boolean
  canRedo: boolean
}

const DraftSaveErrorContext = React.createContext(false)

export function useDraftSaveError() {
  return React.useContext(DraftSaveErrorContext)
}

const InvoiceHistoryContext = React.createContext<InvoiceHistory>({ canUndo: false, canRedo: false })

/** Whether undo/redo are available. Dispatch `{ type: "UNDO" | "REDO" }` to use them. */
export function useInvoiceHistory() {
  return React.useContext(InvoiceHistoryContext)
}

export function InvoiceProvider({ children }: { children: React.ReactNode }) {
  const [history, dispatch] = React.useReducer(historyReducer, undefined, () => ({
    past: [],
    present: createBlankInvoice(),
    future: [],
  }))
  const state = history.present
  const historyValue = React.useMemo(
    () => ({ canUndo: history.past.length > 0, canRedo: history.future.length > 0 }),
    [history.past.length, history.future.length],
  )

  const loadedRef = React.useRef(false)
  const [loaded, setLoaded] = React.useState(false)
  const [saveError, setSaveError] = React.useState(false)

  React.useEffect(() => {
    if (loadedRef.current) return
    loadedRef.current = true

    const blank = createDraft()
    let draft = blank
    try {
      const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem("invox_invoice_data_v1")
      const saved = raw ? normalizeInvoiceData(JSON.parse(raw), blank) : null
      if (saved) {
        draft = saved
      } else {
        const presetId = localStorage.getItem("billy_profession_preset")
        if (presetId && Object.prototype.hasOwnProperty.call(professionPresets, presetId)) {
          draft = applyProfessionPreset(blank, presetId as keyof typeof professionPresets)
          localStorage.removeItem("billy_profession_preset")
        }
      }
    } catch (error) {
      console.error("Failed to load the local draft:", error)
    }

    dispatch({ type: "LOAD_STATE", payload: draft, history: "reset" })
    setLoaded(true)
  }, [])

  React.useEffect(() => {
    if (!loaded) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      queueMicrotask(() => setSaveError(false))
    } catch (error) {
      queueMicrotask(() => setSaveError(true))
      console.error("Failed to save the local draft:", error)
    }
  }, [loaded, state])

  return (
    <InvoiceStateContext.Provider value={state}>
      <InvoiceDispatchContext.Provider value={dispatch}>
        <InvoiceHistoryContext.Provider value={historyValue}>
          <DraftSaveErrorContext.Provider value={saveError}>{children}</DraftSaveErrorContext.Provider>
        </InvoiceHistoryContext.Provider>
      </InvoiceDispatchContext.Provider>
    </InvoiceStateContext.Provider>
  )
}

/**
 * A read-only, controlled provider that supplies a fixed `InvoiceData` (and a
 * no-op dispatch) to the invoice component tree. Used by the client-side PDF
 * exporter to render an off-screen copy of the SAME `InvoicePage` used on
 * screen — guaranteeing the exported PDF is what-you-see-is-what-you-get.
 */
export function InvoiceStateProvider({
  data,
  children,
}: {
  data: InvoiceData
  children: React.ReactNode
}) {
  const noop = React.useCallback<React.Dispatch<InvoiceAction>>(() => {}, [])
  return (
    <InvoiceStateContext.Provider value={data}>
      <InvoiceDispatchContext.Provider value={noop}>
        {children}
      </InvoiceDispatchContext.Provider>
    </InvoiceStateContext.Provider>
  )
}

export function useInvoiceState() {
  const context = React.useContext(InvoiceStateContext)
  if (!context) {
    throw new Error("useInvoiceState must be used within InvoiceProvider")
  }
  return context
}

export function useInvoiceDispatch() {
  const context = React.useContext(InvoiceDispatchContext)
  if (!context) {
    throw new Error("useInvoiceDispatch must be used within InvoiceProvider")
  }
  return context
}
