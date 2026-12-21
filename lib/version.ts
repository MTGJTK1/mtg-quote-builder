/** The running release, inlined at build time by next.config.ts. */
export const APP_VERSION = process.env.APP_VERSION ?? '0.0.0'
export const APP_BUILD = process.env.APP_BUILD ?? 'local'
export const APP_COMMIT = process.env.APP_COMMIT ?? 'dev'

/** "v1.2.0 · build 14 · 22fbf29" */
export function versionLabel(): string {
  return `v${APP_VERSION} · build ${APP_BUILD} · ${APP_COMMIT}`
}
