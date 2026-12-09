"use client"

import { useState } from "react"

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [message, setMessage] = useState("")
  const copied = message === "Copied"

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setMessage("Copied")
    } catch {
      setMessage("Select and copy the text manually.")
    }
  }

  return (
    <span className="mcp-copy">
      <button type="button" className="mcp-button mcp-button-primary" onClick={() => void copy()}>
        {copied ? "Copied" : label}
      </button>
      <span role="status" className={copied ? "sr-only" : "mcp-copy-message"}>{message}</span>
    </span>
  )
}

async function rpc(method: string, params: object, signal: AbortSignal, version?: string) {
  const headers: Record<string, string> = {
    Accept: "application/json, text/event-stream",
    "Content-Type": "application/json",
  }
  if (version) headers["MCP-Protocol-Version"] = version
  const response = await fetch("/mcp/", {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: method, method, params }),
    cache: "no-store",
    signal,
  })
  if (!response.ok) throw new Error("Connection failed")
  const payload = await response.json()
  if (payload.error || !payload.result) throw new Error("Invalid MCP response")
  return payload.result
}

export function ConnectionCheck() {
  const [state, setState] = useState<"idle" | "checking" | "success" | "error">("idle")
  const [toolCount, setToolCount] = useState(0)

  async function check() {
    setState("checking")
    try {
      const signal = AbortSignal.timeout(12_000)
      const handshake = await rpc("initialize", {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "billbug-connection-check", version: "1.0.0" },
      }, signal)
      if (handshake.serverInfo?.name !== "billbug" || typeof handshake.protocolVersion !== "string") {
        throw new Error("Invalid BillBug handshake")
      }
      const result = await rpc("tools/list", {}, signal, handshake.protocolVersion)
      if (!Array.isArray(result.tools) || !result.tools.some((tool: { name?: string }) => tool.name === "create_invoice")) {
        throw new Error("Invoice tools were not found")
      }
      setToolCount(result.tools.length)
      setState("success")
    } catch {
      setState("error")
    }
  }

  return (
    <div className="mcp-diagnostic">
      <button
        type="button"
        className="mcp-button mcp-button-secondary"
        disabled={state === "checking"}
        onClick={() => void check()}
      >
        {state === "checking" ? "Checking connection…" : "Test connection"}
      </button>
      <span role="status" className={state === "error" ? "mcp-error" : "mcp-diagnostic-message"}>
        {state === "success" && `BillBug responded with ${toolCount} tools.`}
        {state === "error" && "The endpoint didn’t respond. Try again shortly."}
      </span>
    </div>
  )
}
