'use client'

import * as React from "react"
import { Brand } from "@/components/brand"

import { Kbd, useModKey } from "@/components/invoice/editor-ui"
import { Tabs, TabsList, TabsTrigger } from "@/components/motion/tabs"
import { useInvoiceDispatch, useInvoiceHistory, useInvoiceState } from "@/components/invoice/invoice-context"
import { EyeIcon, FileDownIcon, FilePlusIcon, PencilIcon, RedoIcon, SearchIcon, SlidersIcon, SpinnerIcon, UndoIcon } from "@/components/icons/rune"

export type EditorMode = "edit" | "preview"

interface ToolbarProps {
  mode: EditorMode
  onModeChange: (mode: EditorMode) => void
  onOpenSettings: () => void
  onNew: () => void
  onExport: () => void
  onPrint: () => void
  onOpenCommands: () => void
  onOpenDrafts: () => void
  exporting: boolean
}

export function Toolbar({
  mode,
  onModeChange,
  onOpenSettings,
  onNew,
  onExport,
  onPrint,
  onOpenCommands,
  onOpenDrafts,
  exporting,
}: ToolbarProps) {
  const state = useInvoiceState()
  const dispatch = useInvoiceDispatch()
  const { canUndo, canRedo } = useInvoiceHistory()
  const mod = useModKey()

  return (
    <header className="ed-topbar ed-chrome toolbar editor-chrome">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Brand size="sm" />
        <span className="hidden h-5 w-px bg-[#E5E7EB] lg:block" aria-hidden />
        <div className="hidden min-w-0 items-center gap-2 lg:flex">
          <span className="truncate text-sm font-semibold leading-5">
            {state.invoiceNumber || "Untitled"}
          </span>
          {state.clientName && (
            <span className="hidden truncate text-sm leading-5 xl:inline">· {state.clientName}</span>
          )}
        </div>
        <span
          className="hidden shrink-0 whitespace-nowrap text-xs leading-4 xl:inline"
          title="Clearing browser data can remove this draft."
        >
          Local draft
        </span>
      </div>

      <Tabs
        value={mode}
        onValueChange={(value) => onModeChange(value as EditorMode)}
        variant="segment"
      >
        <TabsList aria-label="Editor mode">
          <TabsTrigger value="edit" aria-label="Edit" title={`Edit (${mod} E)`} className="gap-1.5 px-3 py-[5px]">
            <PencilIcon size={14} aria-hidden />
            <span className="hidden sm:inline">Edit</span>
          </TabsTrigger>
          <TabsTrigger value="preview" aria-label="Preview" title={`Preview (${mod} E)`} className="gap-1.5 px-3 py-[5px]">
            <EyeIcon size={14} aria-hidden />
            <span className="hidden sm:inline">Preview</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex flex-1 items-center justify-end gap-2">
        <button
          type="button"
          onClick={onOpenCommands}
          className="ed-btn ed-btn--secondary ed-btn--commands"
          title={`Search commands (${mod} K)`}
          aria-label="Search commands"
          aria-keyshortcuts="Meta+K Control+K"
        >
          <SearchIcon size={15} aria-hidden />
          <span className="ed-btn-label">Commands</span>
          <Kbd>{mod}K</Kbd>
        </button>
        <button
          type="button"
          id="invoice-drafts-button"
          onClick={onOpenDrafts}
          className="ed-btn ed-btn--secondary"
          title="AI / Drafts"
          aria-label="AI / Drafts"
        >
          AI<span className="hidden xl:inline"> / Drafts</span>
        </button>
        <div className="ed-history" role="group" aria-label="History">
          <button
            type="button"
            onClick={() => dispatch({ type: "UNDO" })}
            disabled={!canUndo}
            className="ed-btn ed-btn--ghost ed-btn--icon"
            title={`Undo (${mod} Z)`}
            aria-label="Undo"
            aria-keyshortcuts="Meta+Z Control+Z"
          >
            <UndoIcon size={16} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: "REDO" })}
            disabled={!canRedo}
            className="ed-btn ed-btn--ghost ed-btn--icon"
            title={`Redo (⇧ ${mod} Z)`}
            aria-label="Redo"
            aria-keyshortcuts="Shift+Meta+Z Control+Y"
          >
            <RedoIcon size={16} aria-hidden />
          </button>
        </div>
        <span className="ed-divider" aria-hidden />
        <button
          type="button"
          onClick={onOpenSettings}
          className="ed-btn ed-btn--secondary ed-btn--icon lg:hidden"
          aria-label="Invoice settings"
        >
          <SlidersIcon size={16} aria-hidden />
        </button>
        <button
          type="button"
          onClick={onNew}
          className="ed-btn ed-btn--ghost ed-btn--collapse"
          title="Start a new invoice"
          aria-label="New invoice"
        >
          <FilePlusIcon size={16} aria-hidden />
          <span className="ed-btn-label">New</span>
        </button>
        <button type="button" onClick={onPrint} className="ed-btn ed-btn--secondary ed-print-button" title={`Print invoice (${mod} P)`}>
          Print
        </button>
        <button
          type="button"
          onClick={onExport}
          disabled={exporting}
          className="ed-btn ed-btn--primary ed-btn--collapse"
          title="Download PDF"
          aria-label="Download PDF"
        >
          {exporting ? (
            <SpinnerIcon size={16} className="animate-spin" aria-hidden />
          ) : (
            <FileDownIcon size={16} aria-hidden />
          )}
          <span className="ed-btn-label">{exporting ? "Preparing…" : "Download PDF"}</span>
          <span className="hidden xl:inline-flex" aria-hidden>
            <Kbd>{mod}P</Kbd>
          </span>
        </button>
      </div>
    </header>
  )
}
