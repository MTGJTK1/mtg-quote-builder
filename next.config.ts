import type { NextConfig } from 'next'

import pkg from './package.json' with { type: 'json' }

/**
 * The release shown in the footer and /api/health (Marius, 2026-12-21: "a
 * version number on the footer … so we know which update is being
 * deployed"). The version is package.json's, raised with each release and
 * described in CHANGELOG.md; build number and commit come from the GitHub
 * build (APP_BUILD, APP_COMMIT build args) and read "local" / "dev" elsewhere.
 * `env` inlines them at build time, so the running image always reports what
 * it was built from.
 */
const nextConfig: NextConfig = {
  // A self-contained server in .next/standalone, for the Docker image: only
  // the files the app needs, no full node_modules. `next start` still works
  // for the systemd setup in docs/DEPLOYMENT.md.
  output: 'standalone',
  env: {
    APP_VERSION: pkg.version,
    APP_BUILD: process.env.APP_BUILD || 'local',
    APP_COMMIT: (process.env.APP_COMMIT || 'dev').slice(0, 7),
  },
}

export default nextConfig
