import { expect, test } from "bun:test"
import { createBlankInvoice, createLineItem } from "./defaults"
import { normalizeInvoiceData } from "./normalize"

test("reopening a saved draft preserves rows beyond 300 and their order", () => {
  const base = createBlankInvoice()
  const lineItems = Array.from({ length: 301 }, (_, index) => createLineItem(`row-${index}`))
  const reopened = normalizeInvoiceData({ ...base, lineItems }, base)

  expect(reopened?.lineItems.map((item) => item.id)).toEqual(lineItems.map((item) => item.id))
})
