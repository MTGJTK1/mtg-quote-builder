import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // A self-contained server in .next/standalone, for the Docker image: only
  // the files the app needs, no full node_modules. `next start` still works
  // for the systemd setup in docs/DEPLOYMENT.md.
  output: 'standalone',
}

export default nextConfig
