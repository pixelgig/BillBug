# Invox
Browser-first invoice studio, built on Billy. No server or mandatory signup.

## Build
Install Bun 1.3.14. Run `bun install --frozen-lockfile`, then `bun run dev` or `bun run build`. The static build writes to `apps/web/out`.
The repository already contains the Billy foundation. The historical bootstrap script is for reference.

## Cloudflare Pages Free
Git repository: pixelgig/Invox. Production branch main. Framework preset None. Root directory repository root. Build command: bun install && bun run build. Output: apps/web/out. No Functions, Workers, R2 or D1 needed.

## Scope
Billy editor, original templates, adapted colour presets, PDF export (raster-based), local JSON import/export, IndexedDB document library and EpiFive checksum/number validation. Imported template source references are not yet fully ported; no official GST or IRN certification. Advanced GST per-line rates, thermal output, full original layout ports, text-based PDF, profiles, PWA and bulk exports remain open.
See docs/UPSTREAM.md for attribution. Never upload real invoice samples to the public repo.
