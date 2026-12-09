'use client'

import * as React from "react"
import { flushSync } from "react-dom"

import { InvoiceCanvas } from "@/components/invoice/invoice-canvas"
import {
  InvoiceProvider,
  useDraftSaveError,
  useInvoiceDispatch,
  useInvoiceState,
} from "@/components/invoice/invoice-context"
import { DraftDialog } from "@/components/invoice/draft-dialog"
import { CommandPalette } from "@/components/invoice/command-palette"
import { useModKey, usePersistedFlag } from "@/components/invoice/editor-ui"
import { InspectorDrawer, SetupRail, TemplateRail } from "@/components/invoice/inspector-panel"
import { InvoicePage } from "@/components/invoice/invoice-page"
import { RenderModeProvider } from "@/components/invoice/render-mode"
import { useEditorCommands } from "@/components/invoice/use-editor-commands"
import { Toolbar, type EditorMode } from "@/components/invoice/toolbar"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { useToast } from "@/components/ui/toast"
import { exportInvoicePdf } from "@/lib/pdf/client-export"
import { createDraftDocument, getTemplate, type InvoiceData } from "@billy/invoice-core"

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
}

function EditorWorkspace() {
  const state = useInvoiceState()
  const saveError = useDraftSaveError()
  const dispatch = useInvoiceDispatch()
  const { toast } = useToast()
  const template = React.useMemo(() => getTemplate(state.templateId), [state.templateId])

  const [mode, setMode] = React.useState<EditorMode>("edit")
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [draftsOpen, setDraftsOpen] = React.useState(false)
  // Two rails, each remembered per browser. Templates starts closed: you pick
  // one once, while setup is worked on throughout.
  const [templatesOpen, setTemplatesOpen] = usePersistedFlag("billy_editor_rail_templates", false)
  const [setupOpen, setSetupOpen] = usePersistedFlag("billy_editor_rail_setup", true)
  const [confirmNew, setConfirmNew] = React.useState(false)
  const [exporting, setExporting] = React.useState(false)
  const [printing, setPrinting] = React.useState(false)

  // Read through a ref so the keyboard handler below never goes stale.
  const stateRef = React.useRef(state)
  React.useLayoutEffect(() => {
    stateRef.current = state
  }, [state])
  const exportingRef = React.useRef(false)

  React.useEffect(() => {
    // The browser takes a synchronous snapshot after beforeprint.
    // https://react.dev/reference/react-dom/flushSync#flushing-updates-for-third-party-integrations
    const beforePrint = () => flushSync(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      setPrinting(true)
    })
    const afterPrint = () => setPrinting(false)
    window.addEventListener("beforeprint", beforePrint)
    window.addEventListener("afterprint", afterPrint)
    return () => {
      window.removeEventListener("beforeprint", beforePrint)
      window.removeEventListener("afterprint", afterPrint)
    }
  }, [])

  const handlePrint = React.useCallback(() => window.print(), [])

  const handleExport = React.useCallback(async () => {
    if (exportingRef.current) return
    if (document.activeElement instanceof HTMLElement) {
      // Commit any field that's mid-edit before we snapshot the state.
      document.activeElement.blur()
    }
    exportingRef.current = true
    setExporting(true)
    await new Promise((resolve) => requestAnimationFrame(resolve))

    const data = stateRef.current
    try {
      await exportInvoicePdf(data)
      toast("PDF downloaded")
    } catch (error) {
      console.error("PDF export failed:", error)
      toast("Couldn't generate the PDF. Please try again.", "error")
    } finally {
      exportingRef.current = false
      setExporting(false)
    }
  }, [toast])

  const handleNew = React.useCallback(() => {
    dispatch({ type: "RESET_INVOICE" })
    setMode("edit")
    toast("Started a new invoice. Your business details were kept.", "info")
  }, [dispatch, toast])

  const openDrafts = React.useCallback(() => setDraftsOpen(true), [])

  function importDraft(invoice: InvoiceData) {
    dispatch({ type: "LOAD_STATE", payload: invoice })
    setMode("edit")
    setDraftsOpen(false)
    toast("Draft imported")
  }

  function downloadBackup() {
    const draft = createDraftDocument(stateRef.current)
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "invoice.billbug.json"
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const closeConfirm = React.useCallback(() => setConfirmNew(false), [])
  const closeSettings = React.useCallback(() => setSettingsOpen(false), [])

  const mod = useModKey()
  const [paletteOpen, setPaletteOpen] = React.useState(false)
  const closePalette = React.useCallback(() => setPaletteOpen(false), [])
  const openNewConfirm = React.useCallback(() => setConfirmNew(true), [])
  const commands = useEditorCommands({
    mod,
    mode,
    setMode,
    onExport: () => void handleExport(),
    onPrint: handlePrint,
    onNew: openNewConfirm,
    onOpenDrafts: openDrafts,
    templatesOpen,
    onToggleTemplates: () => setTemplatesOpen(!templatesOpen),
    setupOpen,
    onToggleSetup: () => setSetupOpen(!setupOpen),
  })

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (draftsOpen || !(event.metaKey || event.ctrlKey) || event.altKey) return
      const key = event.key.toLowerCase()

      // ⌘K works everywhere, even mid-edit, so it's always one chord away.
      if (key === "k" && !event.shiftKey) {
        event.preventDefault()
        setPaletteOpen((open) => !open)
        return
      }

      // Undo/redo step through invoice history, but stand aside while a
      // text field is focused so the browser's own text undo keeps working.
      const redo = (key === "z" && event.shiftKey) || (key === "y" && !event.shiftKey)
      if ((key === "z" || redo) && !isEditableTarget(event.target)) {
        event.preventDefault()
        dispatch({ type: redo ? "REDO" : "UNDO" })
        return
      }

      if (event.shiftKey) return
      if (key === "e") {
        event.preventDefault()
        setMode((current) => (current === "edit" ? "preview" : "edit"))
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [dispatch, draftsOpen])

  return (
    <div
      className="invoice-editor ed-root flex h-dvh flex-col"
      style={{
        color: template.colors.ink,
        "--invoice-ink": template.colors.ink,
        "--invoice-muted": template.colors.muted,
        "--invoice-subtle": template.colors.subtle,
        "--invoice-paper": template.colors.paper,
        "--invoice-border": template.colors.border,
        "--invoice-accent": template.colors.accent,
        "--invoice-desk": "#F3F4F6",
        "--invoice-panel": "#FFFFFF",
        "--invoice-panel-border": "#E5E7EB",
        "--invoice-panel-soft": "#F3F4F6",
        "--invoice-toolbar": "#FFFFFF",
        "--invoice-primary": template.colors.primary,
        "--invoice-secondary": template.colors.secondary,
        "--invoice-font": template.cssFontFamily,
      } as React.CSSProperties}
    >
      <Toolbar
        mode={mode}
        onModeChange={setMode}
        onOpenSettings={() => setSettingsOpen(true)}
        onNew={() => setConfirmNew(true)}
        onExport={() => void handleExport()}
        onPrint={handlePrint}
        onOpenCommands={() => setPaletteOpen(true)}
        onOpenDrafts={openDrafts}
        exporting={exporting}
      />

      {saveError && (
        <div role="alert" className="ed-chrome flex items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-950">
          <span>Browser autosave failed. Download a backup before leaving.</span>
          <button type="button" className="shrink-0 font-semibold underline" onClick={downloadBackup}>
            Download backup
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <TemplateRail collapsed={!templatesOpen} onToggle={(next) => setTemplatesOpen(!next)} />
        <InvoiceCanvas mode={mode} />
        <SetupRail collapsed={!setupOpen} onToggle={(next) => setSetupOpen(!next)} />
      </div>

      {settingsOpen && <InspectorDrawer onClose={closeSettings} />}

      {draftsOpen && (
        <DraftDialog onClose={() => setDraftsOpen(false)} onImport={importDraft} onBackup={downloadBackup} />
      )}

      <CommandPalette open={paletteOpen} onClose={closePalette} commands={commands} />

      <ConfirmDialog
        isOpen={confirmNew}
        onClose={closeConfirm}
        onConfirm={handleNew}
        title="Start a new invoice?"
        description="This clears the client and line items and sets new dates. Your business details, logo, tax rate and currency stay."
        confirmText="Start new"
        type="danger"
      />
      {printing && (
        <div className="ed-print-invoice">
          <RenderModeProvider readOnly>
            <InvoicePage paginatePages={false} />
          </RenderModeProvider>
        </div>
      )}
    </div>
  )
}

export default function InvoiceEditor() {
  return (
    <InvoiceProvider>
      <EditorWorkspace />
    </InvoiceProvider>
  )
}
