import { neonConfig } from '@neondatabase/serverless'
import { eq, sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createDb } from '../../../src/db/client'
import { kvEntries } from '../../../src/db/schema'
import type { HonoEnv } from '../../../src/env'
import { errorHandler } from '../../../src/middleware/error'

const SECRET = 'private-value@example.com'
const db = createDb('postgresql://user:pass@db.example.com/app')

// The real Neon driver and drizzle run here; only Postgres' answer is canned.
describe('failed queries', () => {
  beforeEach(() => {
    neonConfig.fetchFunction = async () =>
      Response.json(
        {
          message: 'duplicate key value violates unique constraint "kv_pkey"',
          code: '23505',
          detail: `Key (key)=(${SECRET}) already exists.`,
          where: `unnamed portal parameter $1 = '${SECRET}'`,
        },
        { status: 400 },
      )
  })
  afterEach(() => {
    neonConfig.fetchFunction = undefined
    vi.restoreAllMocks()
  })

  const queries: [string, () => PromiseLike<unknown>][] = [
    ['execute', () => db.execute(sql`select ${SECRET}::text`)],
    ['select', () => db.select().from(kvEntries).where(eq(kvEntries.key, SECRET))],
    ['insert', () => db.insert(kvEntries).values({ key: SECRET, value: SECRET })],
    ['batch', () => db.batch([db.insert(kvEntries).values({ key: SECRET, value: SECRET })])],
  ]

  it.each(queries)('%s throws the Postgres error with its code and no query values', async (_name, run) => {
    const err = (await Promise.resolve(run()).then(
      () => undefined,
      (e: unknown) => e,
    )) as Error & { code?: string; detail?: string; where?: string; params?: unknown }
    expect(err.code).toBe('23505')
    expect(err.message).toContain('duplicate key')
    expect(`${err.message}${err.stack}${JSON.stringify({ err })}${JSON.stringify(err.params ?? null)}`).not.toContain(SECRET)
    // Hidden from logs and JSON, still there for code that reads them.
    expect(Object.keys(err)).not.toEqual(expect.arrayContaining(['detail']))
    expect(Object.keys(err)).not.toEqual(expect.arrayContaining(['where']))
    expect(err.detail).toContain(SECRET)
    expect(err.where).toContain(SECRET)
  })

  it('logs no query values when a route does not catch the error', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const app = new Hono<HonoEnv>()
    app.get('/', async (c) => c.json(await db.select().from(kvEntries).where(eq(kvEntries.key, SECRET))))
    app.onError(errorHandler)
    const res = await app.fetch(new Request('http://localhost/'), { LOG_LEVEL: 'info' } as HonoEnv['Bindings'])
    expect(res.status).toBe(500)
    expect(logged).toHaveBeenCalledTimes(1)
    expect(String(logged.mock.calls[0]?.[0])).toContain('duplicate key')
    expect(String(logged.mock.calls[0]?.[0])).not.toContain(SECRET)
  })
})
