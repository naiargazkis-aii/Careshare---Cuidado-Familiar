import { neon } from '@neondatabase/serverless'
import { DrizzleQueryError } from 'drizzle-orm'
import { drizzle, NeonHttpSession } from 'drizzle-orm/neon-http'
import { PgPreparedQuery } from 'drizzle-orm/pg-core'
import * as schema from './schema'

type Run = (this: unknown, ...args: unknown[]) => Promise<unknown>

// drizzle's error message holds every query value, so throw the Postgres error it wraps. Postgres
// repeats row values (emails, password hashes) in `detail` and `where`: code can still read them,
// but logs and JSON skip them.
function safeError(err: unknown): unknown {
  const cause = err instanceof DrizzleQueryError && err.cause ? err.cause : err
  if (cause instanceof Error) {
    for (const key of ['detail', 'where']) {
      if (key in cause) Object.defineProperty(cause, key, { enumerable: false })
    }
  }
  return cause
}

// drizzle has no option for this, so these patch internal methods. `batch` skips the first one.
// tests/unit/db/query-errors.test.ts fails if an upgrade moves either.
function withSafeErrors(prototype: object, method: string) {
  const methods = prototype as Record<string, Run>
  const run = methods[method]!
  methods[method] = async function (...args) {
    try {
      return await run.apply(this, args)
    } catch (err) {
      throw safeError(err)
    }
  }
}
withSafeErrors(PgPreparedQuery.prototype, 'queryWithCache')
withSafeErrors(NeonHttpSession.prototype, 'batch')

export type Env = { DATABASE_URL: string }
export type DB = ReturnType<typeof createDb>

export function createDb(databaseUrl: string) {
  const sql = neon(databaseUrl)
  return drizzle(sql, { schema, logger: false })
}

export { schema }
