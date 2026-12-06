import type { NextConfig } from "next";
import { join } from "node:path";

// The Turborepo root (…/billy). Next runs this config from apps/web, so two
// levels up is the workspace root — this stops Next inferring the root from a
// stray lockfile higher up the filesystem.
const monorepoRoot = join(process.cwd(), "..", "..");

const nextConfig: NextConfig = {
  turbopack: { root: monorepoRoot },

  // Cloudflare Pages serves the static output in out/.
  output: "export",

  // Compile the internal TS workspace package on the fly.
  transpilePackages: ["@billy/invoice-core"],

  // No next/image is used, but this keeps `output: export` happy if one is added.
  images: { unoptimized: true },

  skipTrailingSlashRedirect: true,
  trailingSlash: true,

  // Cloudflare Pages applies the headers from public/_headers.
};

export default nextConfig;
