'use client'

// The same local image renders in the editor, preview, and PDFs.
/* eslint-disable @next/next/no-img-element */

import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from "react"
import { Dialog, Tabs } from "radix-ui"
import { INVOICE_IMAGE_TYPES } from "@billy/invoice-core"
import { XIcon } from "@/components/icons/rune"
import { useReadOnly } from "@/components/invoice/render-mode"
import { uploadInvoiceAsset } from "@/lib/storage"
import { rememberCompanyStamp } from "@/lib/invoice-library"

const WIDTH = 840
const HEIGHT = 280
const INK = "#17243b"
const STYLES = [
  { label: "Caveat", family: "BillBug Caveat" },
  { label: "Dancing Script", family: "BillBug Dancing Script" },
  { label: "Pacifico", family: "BillBug Pacifico" },
]

function signaturePng(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d")
  if (!context) throw new Error("The signature could not be rendered.")
  const { width, height } = canvas
  const { data } = context.getImageData(0, 0, width, height)
  let left = width, top = height, right = -1, bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] === 0) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  if (right < left) throw new Error("Add a signature first.")

  const padding = 12
  const cropped = document.createElement("canvas")
  cropped.width = right - left + 1 + padding * 2
  cropped.height = bottom - top + 1 + padding * 2
  const crop = cropped.getContext("2d")
  if (!crop) throw new Error("The signature could not be rendered.")
  crop.drawImage(canvas, padding - left, padding - top)
  return cropped.toDataURL("image/png")
}

function SignaturePicker({ onSign }: { onSign: (dataUrl: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stroke = useRef<{ id: number; x: number; y: number } | null>(null)
  const operation = useRef<AbortController | null>(null)
  const [hasInk, setHasInk] = useState(false)
  const [name, setName] = useState("")
  const [style, setStyle] = useState(STYLES[0].family)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [reuseStamp, setReuseStamp] = useState(false)
  const nameId = useId()
  const fileId = useId()

  useEffect(() => () => operation.current?.abort(), [])

  function draw(event: PointerEvent<HTMLCanvasElement>, starting: boolean) {
    const surface = event.currentTarget
    const previous = stroke.current
    if (starting ? previous || event.button !== 0 : previous?.id !== event.pointerId) return
    const context = surface.getContext("2d")
    if (!context) return
    const bounds = surface.getBoundingClientRect()
    const x = (event.clientX - bounds.left) * WIDTH / bounds.width
    const y = (event.clientY - bounds.top) * HEIGHT / bounds.height

    context.fillStyle = context.strokeStyle = INK
    context.lineWidth = 4.8
    context.lineCap = context.lineJoin = "round"
    context.beginPath()
    if (starting) {
      surface.setPointerCapture(event.pointerId)
      context.arc(x, y, context.lineWidth / 2, 0, 2 * Math.PI)
      context.fill()
      setHasInk(true)
    } else if (previous) {
      context.moveTo(previous.x, previous.y)
      context.lineTo(x, y)
      context.stroke()
    }
    stroke.current = { id: event.pointerId, x, y }
  }

  function stopDrawing(event: PointerEvent<HTMLCanvasElement>) {
    if (stroke.current?.id === event.pointerId) stroke.current = null
  }

  async function save(makeSignature: () => string | Promise<string>, reuse = false) {
    if (operation.current) return
    const pending = new AbortController()
    operation.current = pending
    setBusy(true)
    setError("")
    try {
      const url = await makeSignature()
      if (!pending.signal.aborted) {
        if (reuse) rememberCompanyStamp(url)
        onSign(url)
      }
    } catch (cause) {
      if (!pending.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "The signature could not be saved.")
      }
    } finally {
      operation.current = null
      if (!pending.signal.aborted) setBusy(false)
    }
  }

  async function typeSignature() {
    const text = name.trim()
    const font = `120px "${style}"`
    await document.fonts.load(font, text)
    const surface = document.createElement("canvas")
    surface.width = WIDTH
    surface.height = HEIGHT
    const context = surface.getContext("2d")
    if (!context) throw new Error("The signature could not be rendered.")
    context.font = font
    const size = Math.min(120, 120 * (WIDTH - 80) / Math.max(1, context.measureText(text).width))
    context.font = `${size}px "${style}"`
    context.textAlign = "center"
    context.textBaseline = "middle"
    context.fillStyle = INK
    context.fillText(text, WIDTH / 2, HEIGHT / 2)
    return signaturePng(surface)
  }

  return (
    <Tabs.Root defaultValue="draw" onValueChange={() => setError("")}>
      <Tabs.List className="signature-tabs" aria-label="Signature method">
        <Tabs.Trigger value="draw">Draw</Tabs.Trigger>
        <Tabs.Trigger value="type">Type</Tabs.Trigger>
        <Tabs.Trigger value="upload">Upload</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="draw" forceMount className="signature-panel">
        <p>Sign with your finger, stylus, or mouse.</p>
        <canvas
          ref={canvas}
          width={WIDTH}
          height={HEIGHT}
          className="signature-pad"
          aria-label="Signature drawing area"
          onPointerDown={event => draw(event, true)}
          onPointerMove={event => draw(event, false)}
          onPointerUp={stopDrawing}
          onPointerCancel={stopDrawing}
          onLostPointerCapture={stopDrawing}
        />
        <div className="signature-actions">
          <button type="button" disabled={!hasInk || busy} onClick={() => {
            canvas.current?.getContext("2d")?.clearRect(0, 0, WIDTH, HEIGHT)
            setHasInk(false)
            setError("")
          }}>Clear</button>
          <button type="button" disabled={!hasInk || busy} className="signature-primary" onClick={() => {
            const surface = canvas.current
            if (surface) void save(() => signaturePng(surface))
          }}>Use signature</button>
        </div>
      </Tabs.Content>
      <Tabs.Content value="type" className="signature-panel">
        <label htmlFor={nameId}>Name</label>
        <input id={nameId} value={name} maxLength={120} autoComplete="name" placeholder="Type your name" onChange={event => setName(event.target.value)} />
        {name.trim() && (
          <div className="signature-styles" role="group" aria-label="Handwriting style">
            {STYLES.map(({ label, family }) => (
              <button key={family} type="button" aria-pressed={style === family} onClick={() => setStyle(family)}>
                <span style={{ fontFamily: `"${family}", cursive` }}>{name.trim()}</span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}
        <div className="signature-actions">
          <button type="button" disabled={!name.trim() || busy} className="signature-primary" onClick={() => void save(typeSignature)}>Use signature</button>
        </div>
      </Tabs.Content>
      <Tabs.Content value="upload" className="signature-panel">
        <p>Choose a PNG, JPEG, or WebP of your signature or stamp, up to 2 MB.</p>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={reuseStamp} disabled={busy} onChange={event => setReuseStamp(event.target.checked)} />
          Save as reusable company stamp
        </label>
        <label className="signature-file-label" htmlFor={fileId}>Signature or stamp image</label>
        <input id={fileId} type="file" accept={INVOICE_IMAGE_TYPES.join(",")} disabled={busy} onChange={event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ""
          if (file) void save(() => uploadInvoiceAsset(file), reuseStamp)
        }} />
      </Tabs.Content>
      {error && <p className="signature-error" role="alert">{error}</p>}
    </Tabs.Root>
  )
}

export function StampUpload({ stampUrl, onChange, caption }: {
  stampUrl: string | null
  onChange: (url: string | null) => void
  caption: ReactNode
}) {
  const readOnly = useReadOnly()
  const [open, setOpen] = useState(false)
  const signature = stampUrl && <img src={stampUrl} alt="Invoice signature or stamp" className="invoice-signature-image" />

  if (readOnly) return <>{signature}{caption}</>

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      {signature}
      {stampUrl && caption}
      <div className="invoice-signature-controls">
        <Dialog.Trigger className="invoice-signature-trigger">{stampUrl ? "Change signature" : "Sign or Upload"}</Dialog.Trigger>
        {stampUrl && <button type="button" className="invoice-signature-remove" onClick={() => onChange(null)}>Remove signature</button>}
      </div>
      {!stampUrl && caption}
      <Dialog.Portal>
        <Dialog.Overlay className="signature-overlay editor-chrome" />
        <Dialog.Content className="signature-dialog editor-chrome">
          <div className="signature-heading">
            <Dialog.Title>Sign or upload</Dialog.Title>
            <Dialog.Close type="button" aria-label="Close signing" className="signature-close"><XIcon size={20} /></Dialog.Close>
          </div>
          <Dialog.Description>Choose how to add your signature or stamp.</Dialog.Description>
          <SignaturePicker onSign={url => {
            onChange(url)
            setOpen(false)
          }} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
