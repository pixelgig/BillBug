import assert from "node:assert/strict"
import { test } from "node:test"
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js"

test("a stdio MCP client creates an importable draft and receives calculated totals", { timeout: 10_000 }, async () => {
  const directory = await mkdtemp(join(tmpdir(), "billbug-mcp-test-"))
  const client = new Client({ name: "billbug-test", version: "0.1.0" })
  try {
    await client.connect(new StdioClientTransport({
      command: "bun",
      args: [fileURLToPath(new URL("./index.ts", import.meta.url))],
      env: { BILLBUG_DRAFT_DIR: directory },
    }))
    assert.deepEqual((await client.listTools()).tools.map(({ name }) => name), ["create_invoice"])
    const invoice = {
      invoiceNumber: "MCP-101",
      businessName: "Design Studio",
      clientName: "Sample Client",
      currency: "USD",
      invoiceDate: "2026-12-09",
      taxRate: 5,
      lineItems: [{ description: "Design work", quantity: 2, rate: 100 }],
    }
    const invalid = await client.callTool({
      name: "create_invoice",
      arguments: { ...invoice, dueDate: "2026-12-08" },
    })
    assert.equal(invalid.isError, true)
    assert.deepEqual(await readdir(directory), [])

    const result = await client.callTool({ name: "create_invoice", arguments: invoice })
    assert.ok(!result.isError)
    const [file] = await readdir(directory)
    const saved = JSON.parse(await readFile(join(directory, file), "utf8"))
    assert.equal(saved.format, "billbug-draft")
    assert.equal(saved.invoice.invoiceNumber, "MCP-101")
    assert.equal(saved.invoice.dueDate, "2026-12-16")
    assert.deepEqual(saved, result.structuredContent.draft)
    assert.equal(result.structuredContent.path, join(directory, file))
    assert.equal(result.structuredContent.totals.taxAmount, 10)
    assert.equal(result.structuredContent.totals.total, 210)
  } finally {
    await client.close()
    await rm(directory, { recursive: true, force: true })
  }
})
