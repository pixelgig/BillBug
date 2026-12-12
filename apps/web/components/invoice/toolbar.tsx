"use client"

import type { ReactNode } from "react"
import { DropdownMenu } from "radix-ui"
import { Brand } from "@/components/brand"
import { useModKey } from "@/components/invoice/editor-ui"
import { useInvoiceDispatch, useInvoiceHistory } from "@/components/invoice/invoice-context"
import {
  ChevronDownIcon, EyeIcon, FileDownIcon, FilePlusIcon, FileTextIcon, LayoutGridIcon, PencilIcon,
  RedoIcon, SearchIcon, SlidersIcon, SpinnerIcon, UndoIcon,
} from "@/components/icons/rune"

export type EditorMode = "edit" | "preview"

export function EditorHeader({ mode, onModeChange, onNew, onExport, onExportBlank, onPrint, exporting }: {
  mode: EditorMode
  onModeChange: (mode: EditorMode) => void
  onNew: () => void
  onExport: () => void
  onExportBlank: () => void
  onPrint: () => void
  exporting: boolean
}) {
  const Icon = exporting ? SpinnerIcon : FileDownIcon
  return (
    <header className="ed-action-header ed-chrome editor-chrome">
      <Brand size="sm" href="/" />
      <div className="ed-header-actions">
        <button type="button" className="ed-btn ed-btn--secondary" onClick={onNew} aria-label="New invoice">
          <FilePlusIcon size={16} aria-hidden />
          <span>New<span className="ed-new-invoice-label"> invoice</span></span>
        </button>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button type="button" className="ed-download-button" aria-label="Invoice output">
              <Icon size={17} className={exporting ? "animate-spin" : undefined} aria-hidden />
              {exporting ? "Preparing…" : "Export"}
              <ChevronDownIcon size={14} aria-hidden />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={8} className="ed-output-menu editor-chrome" aria-label="Invoice output">
              <DropdownMenu.Item className="ed-output-item" disabled={exporting} onSelect={onExport}>
                <FileDownIcon size={17} aria-hidden /> Download PDF
              </DropdownMenu.Item>
              <DropdownMenu.Item className="ed-output-item" disabled={exporting} onSelect={onExportBlank}>
                <FileDownIcon size={17} aria-hidden /> Download blank template
              </DropdownMenu.Item>
              <DropdownMenu.Item className="ed-output-item" onSelect={onPrint}>
                <FileTextIcon size={17} aria-hidden /> Print
              </DropdownMenu.Item>
              <DropdownMenu.Item className="ed-output-item" onSelect={() => onModeChange(mode === "preview" ? "edit" : "preview")}>
                <EyeIcon size={17} aria-hidden /> {mode === "preview" ? "Exit preview" : "Preview"}
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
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
  mode, onModeChange, onOpenDesigns, onOpenSettings, onOpenCommands, onOpenDrafts,
}: {
  mode: EditorMode
  onModeChange: (mode: EditorMode) => void
  onOpenDesigns: () => void
  onOpenSettings: () => void
  onOpenCommands: () => void
  onOpenDrafts: () => void
}) {
  const dispatch = useInvoiceDispatch()
  const { canUndo, canRedo } = useInvoiceHistory()
  const mod = useModKey()

  return (
    <nav className="ed-dock ed-chrome editor-chrome" aria-label="Invoice controls">
      <div className="ed-dock-scroll">
        <DockButton label="Designs" id="invoice-designs-button" onClick={onOpenDesigns}><LayoutGridIcon size={21} aria-hidden /></DockButton>
        <DockButton label="Details" onClick={onOpenSettings}><SlidersIcon size={21} aria-hidden /></DockButton>
        <DockButton label="Edit" onClick={() => onModeChange("edit")} pressed={mode === "edit"}><PencilIcon size={21} aria-hidden /></DockButton>
        <DockButton label="Commands" title={`Search commands (${mod} K)`} onClick={onOpenCommands}><SearchIcon size={21} aria-hidden /></DockButton>
        <DockButton label="AI / Drafts" id="invoice-drafts-button" onClick={onOpenDrafts}><FileTextIcon size={21} aria-hidden /></DockButton>
        <DockButton label="Undo" title={`Undo (${mod} Z)`} disabled={!canUndo} onClick={() => dispatch({ type: "UNDO" })}><UndoIcon size={21} aria-hidden /></DockButton>
        <DockButton label="Redo" title={`Redo (⇧ ${mod} Z)`} disabled={!canRedo} onClick={() => dispatch({ type: "REDO" })}><RedoIcon size={21} aria-hidden /></DockButton>
      </div>
    </nav>
  )
}
