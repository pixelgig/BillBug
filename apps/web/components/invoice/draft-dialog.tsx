"use client"

import * as React from "react"
import { Dialog } from "radix-ui"
import { parseDraftDocument, type InvoiceData } from "@billy/invoice-core"
import { Button } from "@/components/ui/button"

interface DraftDialogProps {
  onClose: () => void
  onImport: (invoice: InvoiceData) => void
  onBackup: () => void
}

export function DraftDialog({ onClose, onImport, onBackup }: DraftDialogProps) {
  const [json, setJson] = React.useState("")
  const [error, setError] = React.useState("")
  const [reading, setReading] = React.useState(false)

  async function readFile(file: File) {
    setReading(true)
    setError("")
    setJson("")
    try {
      const contents = await file.text()
      parseDraftDocument(contents)
      setJson(contents)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read the draft file.")
    } finally {
      setReading(false)
    }
  }

  function importDraft(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      onImport(parseDraftDocument(json))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not import the draft.")
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            document.getElementById("invoice-drafts-button")?.focus()
          }}
          className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl sm:p-6">
          <Dialog.Title className="text-lg font-semibold">AI / Drafts</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-zinc-600">
            Open a draft from the BillBug MCP server or restore a backup.
            Import replaces the current draft. Undo restores it during this session.
          </Dialog.Description>
          <a
            href="https://github.com/pixelgig/BillBug/blob/main/docs/MCP.md"
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-block text-sm text-[#0067B8] underline"
          >
            Connect an AI client
          </a>
          <form onSubmit={importDraft} className="mt-4 grid gap-3">
            <label className="grid gap-1 text-sm font-medium">
              Choose a draft file
              <input
                type="file"
                accept=".json,application/json"
                disabled={reading}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0]
                  event.currentTarget.value = ""
                  if (file) void readFile(file)
                }}
                className="text-sm file:mr-2 file:rounded-md file:border-0 file:bg-zinc-100 file:px-2 file:py-1"
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Or paste draft JSON
              <textarea
                rows={5}
                value={json}
                disabled={reading}
                onChange={(event) => {
                  setJson(event.target.value)
                  setError("")
                }}
                className="w-full rounded-md border border-zinc-300 p-2 font-mono text-xs"
              />
            </label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="outline" onClick={onBackup}>Download backup</Button>
              <div className="flex gap-2">
                <Dialog.Close asChild><Button type="button" variant="ghost">Close</Button></Dialog.Close>
                <Button type="submit" disabled={reading || !json.trim()}>Import draft</Button>
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
