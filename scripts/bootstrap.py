#!/usr/bin/env python3
"""Reproducible first import. Upstream commits are pinned; only selected MIT sources are reused."""
import json, re, shutil, subprocess, tempfile
from pathlib import Path

ROOT = Path.cwd()
if (ROOT / "apps/web/package.json").exists():
    print("BillBug source already imported; bootstrap is intentionally non-destructive.")
    raise SystemExit(0)
SOURCES = {
    "billy": ("vedantlavale/billy", "2ea6f2780219aae71f30521e9ecf6ae1356ebb8d"),
    "free-invoice-generator": ("RHShoumik/free-invoice-generator", "6f4969dd3985d9309a68de8cbe6323df2cf881d7"),
    "epifive": ("epifive/gst-invoice", "df8fffb5481f51b1a78150b6f710e42e6cba616d"),
    "twintechies": ("twinntechies/gst-invoice", "970efb5df48788f97548fca8baf3619849973a4e"),
    "gst-billing": ("IamRamgarhia/Free-GST-Billing-Software", "4be1952e25e3aef33e25195ee759851472d823c7"),
}
def write(path, content):
    p = ROOT / path
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(content, encoding="utf-8")
def patch(path, fn):
    p=ROOT/path
    write(path,fn(p.read_text(encoding="utf-8")))
def copy(src, dst):
    target=ROOT/dst
    target.parent.mkdir(parents=True,exist_ok=True)
    if src.is_dir(): shutil.copytree(src,target,dirs_exist_ok=True)
    else: shutil.copy2(src,target)
with tempfile.TemporaryDirectory() as tmp:
    upstream={}
    for name,(repo,sha) in SOURCES.items():
        p=Path(tmp)/name
        p.mkdir()
        subprocess.run(["git","init","-q",str(p)],check=True)
        subprocess.run(["git","-C",str(p),"fetch","--depth=1","https://github.com/"+repo+".git",sha],check=True)
        subprocess.run(["git","-C",str(p),"checkout","-q","--detach","FETCH_HEAD"],check=True)
        assert subprocess.check_output(["git","-C",str(p),"rev-parse","HEAD"],text=True).strip()==sha
        license_text=(p/"LICENSE").read_text()
        if "MIT License" not in license_text or "Permission is hereby granted" not in license_text: raise ValueError("Unexpected license: "+name)
        copy(p/"LICENSE","licenses/"+name+".txt")
        upstream[name]=p
    b=upstream["billy"]
    for f in ["apps/web","packages/invoice-core","packages/design","packages/typescript-config","package.json","turbo.json","LICENSE","THIRD_PARTY_NOTICES.md",".gitignore"]:
        copy(b/f,f)
    # Exclude unrelated upstream landing, sponsorship, connect and founder routes.
    app=ROOT/"apps/web/app"
    for p in app.iterdir():
        if p.name not in ["editor","globals.css","landing.css","layout.tsx","page.tsx"]:
            if p.is_dir(): shutil.rmtree(p)
            else: p.unlink()
    for f in ["public/llms.txt"]:
        p=ROOT/"apps/web"/f
        if p.is_dir(): shutil.rmtree(p)
        elif p.exists(): p.unlink()
    # Source references are deliberately outside the runtime: no wholesale merge of incompatible apps.
    for name, paths in {
        "free-invoice-generator":["src/templates/registry.ts","src/templates"],
        "epifive":["src/components/templates/specs.ts","src/lib/gst.ts"],
        "twintechies":["src/pdf/templates"],
        "gst-billing":["src/utils/printSettings.js"],
    }.items():
        for path in paths: copy(upstream[name]/path,"upstream-reference/"+name+"/"+path)
    copy(upstream["epifive"]/"src/lib/gst.ts","packages/invoice-core/src/gst.ts")
    # EpiFive helper is standalone and used by the editor for local checks.
    patch("packages/invoice-core/src/index.ts",lambda s:s+'\nexport * from "./gst"\n')
    # Preserve the names and colours of 105 upstream presets, re-expressed in the Billy renderer.
    registry=(upstream["free-invoice-generator"]/"src/templates/registry.ts").read_text()
    groups=re.findall(r"buildPresets\(\s*'([^']+)'\s*,\s*'([^']+)'\s*,.*?\[\s*((?:\{[^}]*\}\s*,?\s*)+)\]\s*,?\s*\)",registry,re.S)
    palettes=[]
    layout_map={"classic":"mono-classic","modern-minimal":"clean","bold-gradient":"studio","corporate-blue":"corporate-blue","creative-agency":"studio","dark-mode":"studio","elegant-serif":"mono-elegant","startup-tech":"minimal-teal","minimal-mono":"mono-classic","consultant-clean":"clean","ledger":"ledger","boarding-pass":"receipt","editorial":"mono-elegant","watermark":"clean","sidebar-accent":"corporate-blue","postcard":"letterhead","timeline":"ledger","two-tone-split":"modern-green","stamp-seal":"letterhead","blueprint":"mono-classic","freeform":"clean"}
    for layout,name,body in groups:
        for suffix,label,color in re.findall(r"suffix:\s*'([^']+)'\s*,\s*name:\s*'([^']+)'\s*,\s*accentColor:\s*'(#[0-9a-fA-F]{6})'",body):
            palettes.append({"id":"fig-"+layout+("-"+suffix if suffix!="signature" else ""),"name":name+" — "+label,"base":layout_map.get(layout,"clean"),"accent":color,"source":"Free Invoice Generator"})
    if len(palettes)!=105: raise ValueError("Expected 105 pinned template presets, found "+str(len(palettes)))
    # Three EpiFive layouts, expressed as compatible Billy-based variants.
    for name,base in [("Classic GST","mono-classic"),("Modern GST","modern-green"),("Minimal GST","clean")]:
        for color in ["#1d4ed8","#0f766e","#15803d","#9f1239","#334155","#b45309"]:
            palettes.append({"id":"epi-"+name.lower().replace(" ","-")+"-"+color[1:],"name":name+" / "+color,"base":base,"accent":color,"source":"EpiFive"})
    write("packages/invoice-core/src/billbug-presets.ts","// Adapted palette inventory; upstream layouts remain in upstream-reference.\nexport const BILLBUG_PRESETS = "+json.dumps(palettes,indent=2)+" as const;\n")
    def extend_templates(s):
        s=s.replace("pro: true","pro: false").replace("foundersOnly: true","foundersOnly: false")
        s='import { BILLBUG_PRESETS } from "./billbug-presets"\n'+s
        s=s.replace("  foundersOnly?: boolean","  foundersOnly?: boolean\n  layoutId?: string")
        mark="export const SELECTABLE_TEMPLATES"
        i=s.index(mark)
        s=s[:i]+"""// Apply the upstream palettes to Billy's shared document layouts.
for (const preset of BILLBUG_PRESETS) {
  const base = TEMPLATES.find(t => t.id === preset.base) ?? TEMPLATES[0]
  TEMPLATES.push({ ...base, id: preset.id, name: preset.name,
    description: preset.source + " palette adapted to " + base.name,
    layoutId: base.id, pro: false, foundersOnly: false,
    colors: {...base.colors, accent: preset.accent, primary: preset.accent} })
}
"""+s[i:]
        return s
    patch("packages/invoice-core/src/templates.ts",extend_templates)
    patch("apps/web/components/invoice/invoice-page.tsx",lambda s:s.replace('import * as React from "react"','import * as React from "react"\nimport { getTemplate } from "@billy/invoice-core"').replace("data-template={state.templateId}","data-template={getTemplate(state.templateId).layoutId ?? state.templateId}"))
    # No external analytics or font CDNs. Keep bundled fonts shipped by upstream.
    for p in (ROOT/"apps/web").rglob("*.tsx"):
        s=p.read_text()
        s=s.replace('import posthog from "posthog-js"','import posthog from "@/lib/no-analytics"')
        p.write_text(s)
    write("apps/web/lib/no-analytics.ts","export default { capture: (...args: unknown[]) => { void args } };\n")
    write("apps/web/instrumentation-client.ts",'import { installInvoiceLinkInbox } from "@/lib/invoice-link-inbox";\ninstallInvoiceLinkInbox();\n')
    def pkg(s):
        d=json.loads(s);d["dependencies"].pop("posthog-js",None);return json.dumps(d,indent=2)+"\n"
    patch("apps/web/package.json",pkg)
    def rootpkg(s):
        d=json.loads(s);d["name"]="billbug";d["description"]="BillBug, local-first invoice studio based on Billy";d["scripts"]["build"]="turbo build --filter=@billy/web";d["scripts"]["test"]="bun test packages/invoice-core";d["devDependencies"].pop("wrangler",None);return json.dumps(d,indent=2)+"\n"
    patch("package.json",rootpkg)
    patch("apps/web/next.config.ts",lambda s:s.replace("skipTrailingSlashRedirect: true,","skipTrailingSlashRedirect: true,\n  trailingSlash: true,"))
    patch("apps/web/components/brand.tsx",lambda s:s.replace("Billy home","BillBug home").replace('>billy</span>','>billbug</span>'))
    patch("apps/web/app/editor/page.tsx",lambda s:s.replace("| Billy","| BillBug"))
    patch("apps/web/lib/links.ts",lambda s:s.replace("vedantlavale/billy","pixelgig/Invox"))
    # The remaining SEO helper is not used by the active app. Remove upstream contact/domain.
    patch("apps/web/lib/seo.ts",lambda s:s.replace("https://www.trybilly.tech","https://billbug.pages.dev").replace("hello@trybilly.tech","").replace('SITE_NAME = "billy"','SITE_NAME = "BillBug"'))
    write("apps/web/app/page.tsx",'import InvoiceEditor from "@/components/invoice/invoice-editor";\nexport default function Home(){return <InvoiceEditor/>}\n')
    write("apps/web/app/layout.tsx",'''import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
export const metadata: Metadata = {title:"BillBug — Private Invoice Studio",description:"Free browser-first invoice editor. No signup, no watermark."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" className="h-full antialiased"><body className="min-h-full flex flex-col"><ToastProvider>{children}</ToastProvider></body></html>}
''')
    css="""
@font-face{font-family:BillBugSans;src:url('/fonts/SourceSans3-400.ttf') format('truetype');font-weight:400;font-display:swap}
@font-face{font-family:BillBugSans;src:url('/fonts/SourceSans3-700.ttf') format('truetype');font-weight:700;font-display:swap}
@font-face{font-family:BillBugInter;src:url('/fonts/Inter-400.ttf') format('truetype');font-weight:400;font-display:swap}
@font-face{font-family:BillBugInter;src:url('/fonts/Inter-700.ttf') format('truetype');font-weight:700;font-display:swap}
@font-face{font-family:BillBugSerif;src:url('/fonts/InstrumentSerif-400.ttf') format('truetype');font-weight:400;font-display:swap}
@font-face{font-family:BillBugOutfit;src:url('/fonts/Outfit-400.ttf') format('truetype');font-weight:400;font-display:swap}
@font-face{font-family:BillBugMontserrat;src:url('/fonts/Montserrat-400.ttf') format('truetype');font-weight:400;font-display:swap}
:root{--font-sans:BillBugSans,Arial,sans-serif;--font-geist:BillBugInter,Arial,sans-serif;--font-inter:BillBugInter,Arial,sans-serif;--font-serif:BillBugSerif,Georgia,serif;--font-montserrat:BillBugMontserrat,Arial,sans-serif;--font-outfit:BillBugOutfit,Arial,sans-serif;--font-dm-sans:BillBugInter,Arial,sans-serif;--font-mono:ui-monospace,monospace}
"""
    patch("apps/web/app/globals.css",lambda s:s+"\n"+css)
    write("apps/web/app/icon.svg",'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#175cd3"/><path d="M19 11h26v42l-5-4-8 4-8-4-5 4z" fill="white"/><path d="M25 24h14M25 31h14M25 38h9" stroke="#175cd3" stroke-width="3" stroke-linecap="round"/></svg>')
    # Prevent untrusted imported image URLs from requesting external servers.
    patch("packages/invoice-core/src/normalize.ts",lambda s:s.replace('typeof raw.logoUrl === "string"','typeof raw.logoUrl === "string" && /^data:image\\/(png|jpeg|webp);base64,/.test(raw.logoUrl)').replace('typeof raw.stampUrl === "string"','typeof raw.stampUrl === "string" && /^data:image\\/(png|jpeg|webp);base64,/.test(raw.stampUrl)'))
    patch("apps/web/components/invoice/invoice-context.tsx",lambda s:s.replace("  nextInvoiceNumber,","  nextInvoiceNumber,\n  normalizeInvoiceData,").replace("saved = JSON.parse(raw) as InvoiceData","saved = normalizeInvoiceData(JSON.parse(raw), createDefaultInvoice())").replace('"billy_invoice_data"','"billbug_invoice_data_v1"'))
    def localpdf(s):
        start=s.index("  if (!url || url.startsWith")
        end=s.index("\n}",start)
        return s[:start]+'  return url && /^data:image\\/(png|jpeg|webp);base64,/.test(url) ? url : null'+s[end:]
    patch("apps/web/lib/pdf/client-export.tsx",localpdf)
    patch("packages/invoice-core/src/defaults.ts",lambda s:s.replace("123 Market Street\\nSan Francisco, CA 94103","Sample Road\\nNew Delhi, India").replace("hello@yourcompany.com","billing@example.invalid").replace("+1 (555) 555-5555","").replace("456 Mission Avenue\\nSan Francisco, CA 94105","Sample Address\\nNew Delhi, India").replace("finance@acme.com","customer@example.invalid").replace("taxRate: 8.25","taxRate: 18"))
    # Local document library / GST validation controls.
    write("apps/web/components/invoice/document-tools.tsx",''' "use client"
import * as React from "react"
import { createBlankInvoice, normalizeInvoiceData, validateGstin, checkGstInvoiceNumber, type InvoiceData } from "@billy/invoice-core"
import { useInvoiceState, useInvoiceDispatch } from "./invoice-context"
import { useToast } from "@/components/ui/toast"
type Saved = { id: string; savedAt: string; data: InvoiceData }
async function db(){return await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open("billbug-documents",1);r.onupgradeneeded=()=>r.result.createObjectStore("documents",{keyPath:"id"});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function access<T>(mode:IDBTransactionMode,op:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const d=await db();try{return await new Promise<T>((resolve,reject)=>{const tx=d.transaction("documents",mode);const request=op(tx.objectStore("documents"));tx.oncomplete=()=>resolve(request.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{d.close()}}
export function DocumentTools(){
  const state=useInvoiceState(),dispatch=useInvoiceDispatch(),{toast}=useToast()
  const [open,setOpen]=React.useState(false),[saved,setSaved]=React.useState<Saved[]>([]),[query,setQuery]=React.useState("")
  const refresh=async()=>{try{setSaved((await access("readonly",s=>s.getAll()) as Saved[]).sort((a,b)=>b.savedAt.localeCompare(a.savedAt)))}catch{toast("Local storage is unavailable","error")}}
  function download(){const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,invoice:state},null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="billbug-invoice.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  const gst=validateGstin(state.gstin),numberError=checkGstInvoiceNumber(state.invoiceNumber)
  return <><button type="button" className="ed-btn ed-btn--secondary" onClick={()=>{setOpen(true);void refresh()}}>Documents</button>{open&&<div role="dialog" aria-modal="true" aria-label="Local documents" className="fixed inset-0 z-[100] grid place-items-center bg-black/35 p-4"><div className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-xl bg-white p-5 text-slate-900 shadow-xl">
    <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Your invoice library</h2><button className="ed-btn ed-btn--secondary" onClick={()=>setOpen(false)}>Close</button></div>
    <p className="my-3 text-sm text-slate-600">Saved only on this device. Export a backup before clearing browser data.</p>
    <div className="flex flex-wrap gap-2"><button className="ed-btn ed-btn--primary" onClick={async()=>{try{const data={...state};const id=data.id||crypto.randomUUID();await access("readwrite",s=>s.put({id,savedAt:new Date().toISOString(),data:{...data,id}}));dispatch({type:"SET_ID",id});await refresh();toast("Saved locally")}catch{toast("Unable to save document","error")}}}>Save invoice</button><button className="ed-btn ed-btn--secondary" onClick={download}>Export JSON</button><label className="ed-btn ed-btn--secondary cursor-pointer">Import JSON<input type="file" accept=".json,application/json" className="sr-only" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;try{if(f.size>15*1024*1024)throw Error("File too large");const obj=JSON.parse(await f.text());const data=normalizeInvoiceData(obj.invoice??obj,createBlankInvoice());if(!data)throw Error("Invalid file");if(!window.confirm("Replace the current draft?"))return;dispatch({type:"LOAD_STATE",payload:data});setOpen(false);toast("Invoice imported")}catch{toast("Invalid invoice JSON","error")}finally{e.target.value=""}}}/></label></div>
    <div className="my-4 rounded-lg border p-3 text-sm"><strong>Local GST checks</strong><p>{gst.ok?"GSTIN checksum valid (not government verification)":gst.error}</p><p>{numberError??"Invoice number format valid"}</p><p className="text-xs text-slate-500">Review tax treatment, place of supply and mandatory fields with your accountant before issuing.</p></div>
    <input className="mb-3 w-full rounded border p-2" placeholder="Search invoice number or customer" aria-label="Search documents" value={query} onChange={e=>setQuery(e.target.value)}/>
    {saved.filter(x=>(x.data.invoiceNumber+" "+x.data.clientName).toLowerCase().includes(query.toLowerCase())).map(x=><div className="flex items-center justify-between gap-2 border-t py-3" key={x.id}><div><strong>{x.data.invoiceNumber||"Untitled"}</strong><p className="text-xs">{x.data.clientName}</p></div><div className="flex gap-2"><button className="ed-btn ed-btn--secondary" onClick={()=>{if(window.confirm("Replace current draft?")){dispatch({type:"LOAD_STATE",payload:x.data});setOpen(false)}}}>Open</button><button className="ed-btn ed-btn--secondary" onClick={async()=>{if(window.confirm("Delete this saved copy?")){try{await access("readwrite",s=>s.delete(x.id));await refresh()}catch{toast("Unable to delete","error")}}}}>Delete</button></div></div>)}
  </div></div>}</>
}
''')
    patch("apps/web/components/invoice/toolbar.tsx",lambda s:s.replace('import { Brand }','import { DocumentTools } from "./document-tools"\nimport { Brand }').replace('<span className="ed-divider" aria-hidden />','<DocumentTools />\n        <span className="ed-divider" aria-hidden />'))
    # Search the large preset catalog rather than scrolling through all entries.
    patch("apps/web/components/invoice/inspector-panel.tsx",lambda s:s.replace('const [unlockOpen, setUnlockOpen] = React.useState(false)','const [unlockOpen, setUnlockOpen] = React.useState(false)\n  const [query, setQuery] = React.useState("")').replace('<div className="grid grid-cols-2 gap-2">\n      {TEMPLATES.map((template) => {','<div className="grid grid-cols-2 gap-2">\n      <input className="col-span-2 min-w-0 rounded border p-2 text-xs" placeholder="Search templates" aria-label="Search templates" value={query} onChange={e=>setQuery(e.target.value)} />\n      {TEMPLATES.filter(t => (t.name+" "+t.description).toLowerCase().includes(query.toLowerCase())).map((template) => {'))
    write("README.md","""# BillBug
Browser-first invoice studio, built on Billy. No server or mandatory signup.

## Build
Install Bun 1.3.14. Run bun install, bun run dev, bun run build. Static output: apps/web/out.
For the initial empty repository, run python3 scripts/bootstrap.py once first.

## Cloudflare Pages Free
Git repository: pixelgig/Invox. Production branch main. Framework preset None. Root directory repository root. Build command: bun install && bun run build. Output: apps/web/out. No Functions, Workers, R2 or D1 needed.

## Scope
Billy editor, original templates, adapted colour presets, PDF export (raster-based), local JSON import/export, IndexedDB document library and EpiFive checksum/number validation. Imported template source references are not yet fully ported; no official GST or IRN certification. Advanced GST per-line rates, thermal output, full original layout ports, text-based PDF, profiles, PWA and bulk exports remain open.
See docs/UPSTREAM.md for attribution. Never upload real invoice samples to the public repo.
""")
    write("docs/UPSTREAM.md","# Source registry\n\n"+"\n".join(f"- {n}: https://github.com/{r}, pinned {sha}, MIT notice in licenses/{n}.txt" for n,(r,sha) in SOURCES.items())+"\n\nBilly is the runtime foundation. EpiFive GST helper is active. Free Invoice Generator presets and EpiFive palette combinations are adapted to Billy layouts, not faithful ports of all original layouts. Other imported template sources are reference-only; TwinTechies Node PDF rendering and GST Billing desktop logic are not active. EasyInvoicePDF (AGPL) and InvoKit (unverified license) not copied. User references not supplied.\n")
    print("Bootstrap created",len(palettes),"adapted presets plus Billy originals.")
