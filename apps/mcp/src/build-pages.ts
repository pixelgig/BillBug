import { join } from "node:path"
import { fileURLToPath } from "node:url"

const out = fileURLToPath(new URL("../../web/out/", import.meta.url))
const result = await Bun.build({
  entrypoints: [fileURLToPath(new URL("./pages.ts", import.meta.url))],
  target: "browser",
  outdir: out,
  naming: "_worker.js",
  minify: true,
  external: ["node:*", "cloudflare:*"],
})
if (!result.success) throw new Error("Pages MCP bundle failed to build")
await Bun.write(join(out, "_routes.json"), JSON.stringify({
  version: 1,
  include: ["/mcp", "/mcp/*"],
  exclude: [],
}))
