import { BILLBUG_PRESETS } from "./billbug-presets"
import { THEME_TOKENS, ThemeColors } from "./theme"

export interface Template {
  id: string
  name: string
  description: string
  pro: boolean
  fontFamily: string
  cssFontFamily: string
  colors: ThemeColors
  layoutId?: string
  invoiceForm?: "ledger" | "letterhead" | "dispatch" | "boxed" | "merchant" | "transport" | "consignment"
}

export const TEMPLATES: Template[] = [
  {
    id: "clean",
    name: "Clean",
    description: "Minimal, professional with a warm off-white desk",
    pro: false,
    fontFamily: "'Source Sans 3', Arial, Helvetica, sans-serif",
    cssFontFamily: THEME_TOKENS.clean.cssFontFamily,
    colors: THEME_TOKENS.clean.colors,
  },
  {
    id: "modern-green",
    name: "Modern Green",
    description: "Fresh olive green header with bordered sections",
    pro: false,
    fontFamily: "'Montserrat', Arial, sans-serif",
    cssFontFamily: THEME_TOKENS["modern-green"].cssFontFamily,
    colors: THEME_TOKENS["modern-green"].colors,
  },
  {
    id: "minimal-teal",
    name: "Minimal Teal",
    description: "Premium elegant layout with refined teal accents and delicate typography",
    pro: false,
    fontFamily: "'Outfit', Arial, sans-serif",
    cssFontFamily: THEME_TOKENS["minimal-teal"].cssFontFamily,
    colors: THEME_TOKENS["minimal-teal"].colors,
  },
  {
    id: "corporate-blue",
    name: "Corporate Blue",
    description: "Professional medical/corporate style with blue headers",
    pro: false,
    fontFamily: "'Inter', Arial, sans-serif",
    cssFontFamily: THEME_TOKENS["corporate-blue"].cssFontFamily,
    colors: THEME_TOKENS["corporate-blue"].colors,
  },
  {
    id: "mono-classic",
    name: "Mono Classic",
    description: "Simple, black and white professional structure.",
    pro: false,
    fontFamily: "'Inter', Arial, sans-serif",
    cssFontFamily: THEME_TOKENS["mono-classic"].cssFontFamily,
    colors: THEME_TOKENS["mono-classic"].colors,
  },
  {
    id: "mono-elegant",
    name: "Mono Elegant",
    description: "Elegant black and white design with serif typography.",
    pro: false,
    fontFamily: "'Instrument Serif', serif",
    cssFontFamily: THEME_TOKENS["mono-elegant"].cssFontFamily,
    colors: THEME_TOKENS["mono-elegant"].colors,
  },
  {
    id: "studio",
    name: "Studio",
    description: "Bold dark header, oversized name, amber accents.",
    pro: false,
    fontFamily: "'DM Sans', Arial, sans-serif",
    cssFontFamily: THEME_TOKENS.studio.cssFontFamily,
    colors: THEME_TOKENS.studio.colors,
  },
  {
    id: "ledger",
    name: "Ledger",
    description: "Warm paper, ruled rows and a numbered gutter, like a bound ledger.",
    pro: false,
    fontFamily: "'Source Sans 3', Arial, sans-serif",
    cssFontFamily: THEME_TOKENS.ledger.cssFontFamily,
    colors: THEME_TOKENS.ledger.colors,
  },
  {
    id: "receipt",
    name: "Receipt",
    description: "Compact and centred with dotted rules, for short invoices.",
    pro: false,
    fontFamily: "'Inter', Arial, sans-serif",
    cssFontFamily: THEME_TOKENS.receipt.cssFontFamily,
    colors: THEME_TOKENS.receipt.colors,
  },
  {
    id: "letterhead",
    name: "Letterhead",
    description: "Formal navy masthead with a gold rule, serif company name.",
    pro: false,
    fontFamily: "'Inter', Arial, sans-serif",
    cssFontFamily: THEME_TOKENS.letterhead.cssFontFamily,
    colors: THEME_TOKENS.letterhead.colors,
  },
  {
    id: "founders",
    name: "Blue Signature",
    description: "Bright blue masthead with a hand-drawn underline",
    pro: false,
    fontFamily: "'Geist', Arial, sans-serif",
    cssFontFamily: THEME_TOKENS.founders.cssFontFamily,
    colors: THEME_TOKENS.founders.colors,
  }
]

const formPalette = THEME_TOKENS["mono-classic"]

for (const { id, name, description, invoiceForm, accent, border, secondary } of [
  {
    id: "gst-ledger",
    name: "GST Ledger",
    description: "Ruled trade invoice with stacked parties, a document reference grid and an HSN tax summary",
    invoiceForm: "ledger",
    accent: "#243340",
    border: "#a4afb9",
    secondary: "#edf1f4",
  },
  {
    id: "trade-letterhead",
    name: "Trade Letterhead",
    description: "Centered seller masthead, compact goods table and a full-width bank details strip",
    invoiceForm: "letterhead",
    accent: "#183f62",
    border: "#a1b6c9",
    secondary: "#e9f1f8",
  },
  {
    id: "dispatch-register",
    name: "Dispatch Register",
    description: "Industrial invoice with a burgundy masthead, paired recipient and order panels, and a sign-off line",
    invoiceForm: "dispatch",
    accent: "#712c3c",
    border: "#96737a",
    secondary: "#f5ecee",
  },
  {
    id: "boxed-tax-invoice",
    name: "Boxed Tax Invoice",
    description: "Blue trade form with a horizontal invoice number strip, boxed billing details and item columns",
    invoiceForm: "boxed",
    accent: "#214e77",
    border: "#839fb8",
    secondary: "#e9f1f9",
  },
  {
    id: "merchant-tax-form",
    name: "Merchant Tax Form",
    description: "Centered seller masthead, paired buyer and invoice details, and a ruled GST summary",
    invoiceForm: "merchant",
    accent: "#24533d",
    border: "#93a79a",
    secondary: "#edf3ee",
  },
  {
    id: "transport-tax-form",
    name: "Transport Tax Form",
    description: "Seller masthead over separate bill-to, ship-to and invoice reference columns",
    invoiceForm: "transport",
    accent: "#783038",
    border: "#a59496",
    secondary: "#f5eeee",
  },
  {
    id: "consignment-ledger",
    name: "Consignment Ledger",
    description: "Consignee and buyer stacked under the seller, with a parallel invoice grid and GST summary",
    invoiceForm: "consignment",
    accent: "#303944",
    border: "#98a1ab",
    secondary: "#eef1f4",
  },
] as const) {
  TEMPLATES.push({
    id,
    name: `BillBug ${name}`,
    description,
    invoiceForm,
    pro: false,
    fontFamily: "'Inter', Arial, sans-serif",
    cssFontFamily: formPalette.cssFontFamily,
    colors: {
      ...formPalette.colors,
      ink: "#1c2731",
      muted: "#3d4b57",
      subtle: "#495866",
      accent,
      border,
      primary: accent,
      secondary,
    },
  })
}

// Apply the upstream palettes to Billy's shared document layouts.
for (const preset of BILLBUG_PRESETS) {
  const base = TEMPLATES.find(t => t.id === preset.base) ?? TEMPLATES[0]
  TEMPLATES.push({ ...base, id: preset.id, name: preset.name,
    description: preset.source + " palette adapted to " + base.name,
    layoutId: base.id, pro: false,
    colors: {...base.colors, accent: preset.accent, primary: preset.accent} })
}

export function getTemplate(id: string): Template {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0]
}

export function getTemplateStyles(id: string): string {
  const t = getTemplate(id)

  return `
    --invoice-ink: ${t.colors.ink};
    --invoice-muted: ${t.colors.muted};
    --invoice-subtle: ${t.colors.subtle};
    --invoice-paper: ${t.colors.paper};
    --invoice-border: ${t.colors.border};
    --invoice-accent: ${t.colors.accent};
    --invoice-desk: ${t.colors.desk};
    --invoice-panel: ${t.colors.panel};
    --invoice-panel-border: ${t.colors.panelBorder};
    --invoice-toolbar: ${t.colors.toolbar};
    --invoice-primary: ${t.colors.primary};
    --invoice-secondary: ${t.colors.secondary};
    --invoice-font: ${t.cssFontFamily};
  `
}
