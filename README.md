# Invox
Browser-first invoice studio, built on Billy. No server or mandatory signup.

## Build
Install Bun 1.3.14. Run `bun install --frozen-lockfile`, then `bun run dev` or `bun run build`. The static build writes to `apps/web/out`.
The repository already contains the Billy foundation. The historical bootstrap script is for reference.

## Cloudflare Pages Free
Git repository: pixelgig/Invox. Production branch main. Framework preset None. Root directory repository root. Build command: bun install && bun run build. Output: apps/web/out. No Functions, Workers, R2 or D1 needed.

## Scope
The Billy editor offers original layouts, adapted colour presets, local raster PDF export, and local GST checks. The editor keeps one active draft in browser storage. Clearing browser data can remove it.
Imported template source references are not yet fully ported. Local GST checks do not verify registration or certify an invoice.
See docs/UPSTREAM.md for attribution. Never upload real invoice samples to the public repo.
