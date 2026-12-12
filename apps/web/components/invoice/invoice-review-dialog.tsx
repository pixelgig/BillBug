"use client"

import { useRef } from "react"
import { Dialog } from "radix-ui"
import { XIcon } from "@/components/icons/rune"
import type { InvoiceIssue } from "@/lib/invoice-review"

export type OutputKind = "pdf" | "print"

export function InvoiceReviewDialog({ kind, issues, onClose, onJump, onContinue }: {
  kind: OutputKind
  issues: InvoiceIssue[]
  onClose: () => void
  onJump: (issue: InvoiceIssue) => void
  onContinue: () => void
}) {
  const jump = useRef<InvoiceIssue | null>(null)
  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="signature-overlay editor-chrome" />
        <Dialog.Content className="signature-dialog editor-chrome" onCloseAutoFocus={event => {
          if (jump.current) {
            event.preventDefault()
            onJump(jump.current)
          }
        }}>
          <div className="signature-heading">
            <Dialog.Title>Review before {kind === "pdf" ? "download" : "printing"}</Dialog.Title>
            <Dialog.Close className="signature-close" aria-label="Close invoice review"><XIcon size={20} /></Dialog.Close>
          </div>
          <Dialog.Description>Choose a finding to jump to its field.</Dialog.Description>
          <ul className="invoice-review-list">
            {issues.map((issue, index) => (
              <li key={index}>
                <button type="button" onClick={() => { jump.current = issue; onClose() }}>{issue.message}</button>
              </li>
            ))}
          </ul>
          <div className="signature-actions mt-4">
            <Dialog.Close>Back to invoice</Dialog.Close>
            <button type="button" className="signature-primary" onClick={onContinue}>{kind === "pdf" ? "Download anyway" : "Print anyway"}</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
