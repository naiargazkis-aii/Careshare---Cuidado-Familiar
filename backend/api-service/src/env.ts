import type { R2Bucket } from '@cloudflare/workers-types'

export interface Bindings {
  NEWLY_AI_URL?: string
  NEWLY_AI_TOKEN?: string
  NEWLY_EMAIL_URL?: string
  NEWLY_EMAIL_TOKEN?: string
  NEWLY_ENV: string
  NEWLY_PROJECT_ID: string
  // Verifies the Newly platform's signed requests, such as the owner's admin invites (src/access).
  // Set by the platform at deploy; absent on backends deployed before it existed.
  NEWLY_ACCESS_KEY?: string
  // The app's site host (<projectId>.appandrunning.com), where invite links open, and its
  // deep-link scheme(s) from app.json. Set by the platform at deploy.
  NEWLY_SITE_HOST?: string
  NEWLY_APP_SCHEME?: string
  // The project's display name, for emails. Set by the platform at deploy.
  NEWLY_APP_NAME?: string
  LOG_LEVEL: string
  DATABASE_URL: string
  JWKS_URL: string
  JWT_ISSUER: string
  R2_BLOBS: R2Bucket
  R2_STORAGE: R2Bucket
  R2_PUBLIC: R2Bucket
  // Uptrace OTLP exporter — see infra/uptrace/ and the per-tenant observability
  // spec. UPTRACE_OTLP_URL is a [vars] entry (per-env constant); UPTRACE_DSN
  // is a Worker Secret PUT'd by deploy.sh after wrangler deploy.
  UPTRACE_OTLP_URL: string
  UPTRACE_DSN: string
}

export interface Variables {
  userId: string
  email?: string
  requestId: string
  // Set by requireRole: the caller's app role.
  role?: string
}

export type HonoEnv = { Bindings: Bindings; Variables: Variables }
