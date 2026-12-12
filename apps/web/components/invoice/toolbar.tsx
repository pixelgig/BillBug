"use client"

import type { ReactNode } from "react"
import { Brand } from "@/components/brand"
import { useModKey } from "@/components/invoice/editor-ui"
import { useInvoiceDispatch, useInvoiceHistory, useInvoiceState } from "@/components/invoice/invoice-context"
import {
  EyeIcon, FileDownIcon, FilePlusIcon, FileTextIcon, LayoutGridIcon, PencilIcon,
  RedoIcon, SearchIcon, SlidersIcon, SpinnerIcon, UndoIcon,
} from "@/components/icons/rune"

export type EditorMode = "edit" | "preview"

export function DownloadHeader({ onExport, exporting }: { onExport: () => void; exporting: boolean }) {
  const Icon = exporting ? SpinnerIcon : FileDownIcon
  return (
    <header className="ed-download-header ed-chrome editor-chrome">
      <button type="button" className="ed-download-button" disabled={exporting} onClick={onExport}>
        <Icon size={17} className={exporting ? "animate-spin" : undefined} aria-hidden />
        {exporting ? "Preparing PDF…" : "Download PDF"}
      </button>
    </header>
  )
}

function DockButton({ label, children, onClick, pressed, disabled, title, id }: {
  label: string
  children: ReactNode
  onClick: () => void
  pressed?: boolean
  disabled?: boolean
  title?: string
  id?: string
}) {
  return (
    <button type="button" id={id} className="ed-dock-button" title={title} aria-pressed={pressed}
      disabled={disabled} onClick={onClick}>
      {children}<span>{label}</span>
    </button>
  )
}

export function Toolbar({
  mode, onModeChange, onOpenDesigns, onOpenSettings, onNew, onPrint, onOpenCommands, onOpenDrafts,
}: {
  mode: EditorMode
  onModeChange: (mode: EditorMode) => void
  onOpenDesigns: () => void
  onOpenSettings: () => void
  onNew: () => void
  onPrint: () => void
  onOpenCommands: () => void
  onOpenDrafts: () => void
}) {
  const state = useInvoiceState()
  const dispatch = useInvoiceDispatch()
  const { canUndo, canRedo } = useInvoiceHistory()
  const mod = useModKey()

  return (
    <nav className="ed-dock ed-chrome editor-chrome" aria-label="Invoice controls">
      <div className="ed-dock-scroll">
        <DockButton label="Designs" id="invoice-designs-button" onClick={onOpenDesigns}><LayoutGridIcon size={21} aria-hidden /></DockButton>
        <DockButton label="Details" onClick={onOpenSettings}><SlidersIcon size={21} aria-hidden /></DockButton>
        <DockButton label="Edit" onClick={() => onModeChange("edit")} pressed={mode === "edit"}><PencilIcon size={21} aria-hidden /></DockButton>
        <DockButton label="Preview" onClick={() => onModeChange("preview")} pressed={mode === "preview"}><EyeIcon size={21} aria-hidden /></DockButton>
        <DockButton label="AI / Drafts" id="invoice-drafts-button" onClick={onOpenDrafts}><FileTextIcon size={21} aria-hidden /></DockButton>
        <DockButton label="New" title="Start a new invoice" onClick={onNew}><FilePlusIcon size={21} aria-hidden /></DockButton>
        <DockButton label="Undo" title={`Undo (${mod} Z)`} disabled={!canUndo} onClick={() => dispatch({ type: "UNDO" })}><UndoIcon size={21} aria-hidden /></DockButton>
        <DockButton label="Redo" title={`Redo (⇧ ${mod} Z)`} disabled={!canRedo} onClick={() => dispatch({ type: "REDO" })}><RedoIcon size={21} aria-hidden /></DockButton>
        <DockButton label="Print" title={`Print invoice (${mod} P)`} onClick={onPrint}><FileDownIcon size={21} aria-hidden /></DockButton>
        <DockButton label="Commands" title={`Search commands (${mod} K)`} onClick={onOpenCommands}><SearchIcon size={21} aria-hidden /></DockButton>
        <div className="ed-dock-identity" title="Local draft. Clearing browser data can remove it.">
          <Brand size="sm" />
          <span>{state.invoiceNumber || "Untitled"}{state.clientName && ` · ${state.clientName}`}</span>
        </div>
      </div>
    </nav>
  )
}
