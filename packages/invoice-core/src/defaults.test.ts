import { expect, test } from "bun:test"
import { createBlankInvoice, createLineItem, createNextDraft } from "./defaults"

test("a new line item keeps its description empty until entered", () => {
  expect(createLineItem("item-1").description).toBe("")
})

test("a new invoice keeps seller details and clears the previous signature", () => {
  const invoice = {
    ...createBlankInvoice(),
    businessName: "Example Workshop",
    stampUrl: "data:image/png;base64,example",
  }
  const next = createNextDraft(invoice, new Date("2026-12-12T00:00:00Z"))

  expect(next.businessName).toBe(invoice.businessName)
  expect(next.stampUrl).toBeNull()
})
