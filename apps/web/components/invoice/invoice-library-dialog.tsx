"use client"

import { useEffect, useState } from "react"
import { Dialog, Tabs } from "radix-ui"
import { formatCurrency, type InvoiceData } from "@billy/invoice-core"
import { XIcon } from "@/components/icons/rune"
import { useInvoiceDispatch, useInvoiceState } from "@/components/invoice/invoice-context"
import {
  COMPANY_STAMP_KEY, LIBRARY_KEY, readCompanyStamp, readInvoiceLibrary, updateInvoiceLibrary,
  type CatalogItem, type CustomerDetails, type InvoiceLibrary,
} from "@/lib/invoice-library"

function customerFromInvoice(invoice: InvoiceData): CustomerDetails {
  return {
    clientName: invoice.clientName.trim(),
    clientAddress: invoice.clientAddress,
    clientEmail: invoice.clientEmail,
    clientGstin: invoice.clientGstin ?? "",
    shippingAddress: invoice.shippingAddress ?? "",
  }
}

export function InvoiceLibraryDialog({ onClose, onApply }: { onClose: () => void; onApply: () => void }) {
  const invoice = useInvoiceState()
  const dispatch = useInvoiceDispatch()
  const [library, setLibrary] = useState<InvoiceLibrary>({ customers: [], items: [] })
  const [stampSaved, setStampSaved] = useState(false)
  const [query, setQuery] = useState("")
  const [itemId, setItemId] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const item = invoice.lineItems.find(row => row.id === itemId)
  const search = query.trim().toLowerCase()
  const customers = library.customers.filter(({ details }) =>
    [details.clientName, details.clientAddress, details.clientGstin].join(" ").toLowerCase().includes(search),
  )
  const items = library.items.filter(({ details }) =>
    [details.description, details.hsnCode].join(" ").toLowerCase().includes(search),
  )

  useEffect(() => {
    const load = () => {
      try {
        setLibrary(readInvoiceLibrary())
        setStampSaved(!!readCompanyStamp())
      } catch {
        setError("BillBug could not read the local library.")
      }
    }
    load()
    const sync = (event: StorageEvent) => {
      if (event.key === LIBRARY_KEY || event.key === COMPANY_STAMP_KEY || event.key === null) load()
    }
    window.addEventListener("storage", sync)
    return () => window.removeEventListener("storage", sync)
  }, [])

  async function changeLibrary(update: (library: InvoiceLibrary) => void, status: string) {
    setError("")
    setMessage("")
    try {
      setLibrary(await updateInvoiceLibrary(update))
      setMessage(status)
    } catch {
      setError("BillBug could not save the change in this browser.")
    }
  }

  function saveCustomer() {
    const details = customerFromInvoice(invoice)
    if (!details.clientName) return
    void changeLibrary(current => {
      if (current.customers.some(entry => JSON.stringify(entry.details) === JSON.stringify(details))) return
      current.customers.push({ id: crypto.randomUUID(), details })
    }, "Customer saved in this browser.")
  }

  function saveItem() {
    if (!item?.description.trim()) return
    const details: CatalogItem & { currency: string } = {
      description: item.description.trim(),
      hsnCode: item.hsnCode,
      unit: item.unit,
      rate: item.rate,
      gstRate: item.gstRate ?? (invoice.options.showIGST || invoice.options.showCGST || invoice.options.showSGST ? invoice.taxRate : undefined),
      cessRate: item.cessRate,
      currency: invoice.currency,
    }
    void changeLibrary(current => {
      if (current.items.some(entry => JSON.stringify(entry.details) === JSON.stringify(details))) return
      current.items.push({ id: crypto.randomUUID(), details })
    }, "Item saved in this browser.")
  }

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="signature-overlay editor-chrome" />
        <Dialog.Content className="signature-dialog local-library editor-chrome">
          <div className="signature-heading">
            <Dialog.Title>Invoice library</Dialog.Title>
            <Dialog.Close className="signature-close" aria-label="Close invoice library"><XIcon size={20} /></Dialog.Close>
          </div>
          <Dialog.Description>Saved in this browser.</Dialog.Description>
          <Tabs.Root defaultValue="customers" onValueChange={() => { setQuery(""); setMessage(""); setError("") }}>
            <Tabs.List className="signature-tabs" aria-label="Library category">
              <Tabs.Trigger value="customers">Customers</Tabs.Trigger>
              <Tabs.Trigger value="items">Items</Tabs.Trigger>
              <Tabs.Trigger value="stamp">Company stamp</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="customers" className="signature-panel">
              <div className="library-save">
                <button type="button" disabled={!invoice.clientName.trim()} onClick={saveCustomer}>Save current customer</button>
              </div>
              <input aria-label="Search customers" placeholder="Search customers" value={query} onChange={event => setQuery(event.target.value)} />
              {library.customers.length === 0 && <p>Enter a customer on the invoice, then save them here.</p>}
              {library.customers.length > 0 && customers.length === 0 && <p>No matching customers.</p>}
              <ul className="library-list">
                {customers.map(({ id, details }) => (
                  <li key={id}>
                    <button type="button" className="library-entry" onClick={() => {
                      dispatch({ type: "APPLY_CUSTOMER", customer: details })
                      onApply()
                    }}>
                      <strong>{details.clientName}</strong>
                      <small>{details.clientGstin || details.clientAddress}</small>
                    </button>
                    <button type="button" aria-label={`Remove saved customer ${details.clientName}`} onClick={() => {
                      void changeLibrary(current => { current.customers = current.customers.filter(entry => entry.id !== id) }, "Saved customer removed.")
                    }}>Remove</button>
                  </li>
                ))}
              </ul>
            </Tabs.Content>
            <Tabs.Content value="items" className="signature-panel">
              <div className="library-save">
                <select aria-label="Invoice item to save" value={itemId} onChange={event => setItemId(event.target.value)}>
                  <option value="">Choose a line item</option>
                  {invoice.lineItems.map((row, index) => (
                    <option value={row.id} key={row.id}>{index + 1}. {row.description || "Untitled item"}</option>
                  ))}
                </select>
                <button type="button" disabled={!item?.description.trim()} onClick={saveItem}>Save item</button>
              </div>
              <input aria-label="Search items" placeholder="Search items" value={query} onChange={event => setQuery(event.target.value)} />
              {library.items.length === 0 && <p>Choose an invoice line item to save it for reuse.</p>}
              {library.items.length > 0 && items.length === 0 && <p>No matching items.</p>}
              <ul className="library-list">
                {items.map(({ id, details: { currency, ...details } }) => (
                  <li key={id}>
                    <button type="button" className="library-entry" disabled={currency !== invoice.currency} onClick={() => {
                      dispatch({ type: "ADD_LINE_ITEM", item: details })
                      onApply()
                    }}>
                      <strong>{details.description}</strong>
                      <small>{formatCurrency(details.rate, currency)}{details.unit && ` per ${details.unit}`}{details.gstRate !== undefined && ` · GST ${details.gstRate}%`}</small>
                      {currency !== invoice.currency && <small>Switch the invoice currency to {currency} to use this item.</small>}
                    </button>
                    <button type="button" aria-label={`Remove saved item ${details.description}`} onClick={() => {
                      void changeLibrary(current => { current.items = current.items.filter(entry => entry.id !== id) }, "Saved item removed.")
                    }}>Remove</button>
                  </li>
                ))}
              </ul>
            </Tabs.Content>
            <Tabs.Content value="stamp" className="signature-panel">
              <p>To save a company stamp, choose Upload in the signing dialog and select the reuse option.</p>
              {stampSaved && <div className="library-save"><button type="button" onClick={() => {
                setError("")
                try {
                  localStorage.removeItem(COMPANY_STAMP_KEY)
                  setStampSaved(false)
                  setMessage("Saved company stamp removed.")
                } catch {
                  setError("BillBug could not remove the saved stamp.")
                }
              }}>Remove saved company stamp</button></div>}
            </Tabs.Content>
          </Tabs.Root>
          {message && <p className="mt-3" role="status">{message}</p>}
          {error && <p className="signature-error" role="alert">{error}</p>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
