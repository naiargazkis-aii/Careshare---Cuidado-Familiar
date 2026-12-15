import { neonConfig } from '@neondatabase/serverless'
import { eq } from 'drizzle-orm'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createAuth } from '../../../src/auth'
import { createDb } from '../../../src/db/client'
import { user } from '../../../src/db/schema'

const EMAIL = 'private-value@example.com'
const TOKEN = 'private-session-token'

/** What a console prints from a value: its enumerable fields, plus an error's own text and causes. */
function printable(value: unknown, seen = new Set<unknown>()): string {
  if (typeof value !== 'object' || value === null) return String(value)
  if (seen.has(value)) return ''
  seen.add(value)
  const keys = value instanceof Error ? ['name', 'message', 'stack', 'cause', ...Object.keys(value)] : Object.keys(value)
  return keys
    .map((key) => printable((value as Record<string, unknown>)[key], seen))
    .join('\n')
}

// Better Auth, drizzle and the Neon driver are all real; only Postgres' answer is canned.
// Both messages matter: Better Auth logs one mentioning "relation" through another path.
describe.each(['connection limit reached', 'relation "auth.user" does not exist'])('database fails with: %s', (message) => {
  afterEach(() => {
    neonConfig.fetchFunction = undefined
    vi.restoreAllMocks()
  })

  it('logs the failure without emails or tokens', async () => {
    const sent: string[] = []
    neonConfig.fetchFunction = async (_url: string, init: { body: string }) => {
      sent.push(init.body)
      return Response.json({ message, code: 'XX000' }, { status: 400 })
    }
    const lines: string[] = []
    for (const level of ['error', 'warn', 'log', 'info', 'debug'] as const) {
      vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void lines.push(args.map((a) => printable(a)).join(' ')))
    }
    const base = 'http://localhost:8787'
    const auth = createAuth({
      DATABASE_URL: 'postgresql://user:pass@db.example.com/app',
      BETTER_AUTH_SECRET: 'x9F!2kLm#7Qp$4Rt&8Wv*1Zy@5Bn^3Cd',
      BETTER_AUTH_URL: base,
    })
    const post = (path: string, body: unknown) =>
      auth.handler(
        new Request(`${base}/api/auth${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: 'http://localhost:8081' },
          body: JSON.stringify(body),
        }),
      ).catch(() => undefined)
    await post('/sign-up/email', { email: EMAIL, password: 'correct-horse-battery', name: 'Private' })
    await post('/sign-in/email', { email: EMAIL, password: 'correct-horse-battery' })
    const { internalAdapter, logger } = await auth.$context
    await internalAdapter.findSession(TOKEN).catch((err: unknown) => logger.error('session lookup failed', err))

    // Without these, the checks below would pass on a test that never reached the database.
    expect(sent.join()).toContain(EMAIL)
    expect(sent.join()).toContain(TOKEN)
    expect(lines.join('\n')).toContain(message)
    expect(lines.join('\n')).not.toContain(EMAIL)
    expect(lines.join('\n')).not.toContain(TOKEN)
  })
})

describe('sign-up fails while saving the password', () => {
  afterEach(() => {
    neonConfig.fetchFunction = undefined
    vi.restoreAllMocks()
  })

  it('logs the failure without the password hash Postgres repeats in its detail', async () => {
    let hash = ''
    const text = (name: string, dataTypeID = 25) => ({ name, dataTypeID })
    neonConfig.fetchFunction = async (_url: string, init: { body: string }) => {
      const { query, params } = JSON.parse(init.body) as { query: string; params: string[] }
      if (query.startsWith('insert into "auth"."account"')) {
        hash = params.find((value) => /^[0-9a-f]{32}:[0-9a-f]+$/.test(value)) ?? ''
        return Response.json(
          { message: 'null value in column "plan" violates not-null constraint', code: '23502', detail: `Failing row contains (${params.join(', ')}).` },
          { status: 400 },
        )
      }
      if (query.startsWith('insert into "auth"."user"')) {
        const [id, name, email, , createdAt, updatedAt] = params
        return Response.json({
          command: 'INSERT',
          rowCount: 1,
          fields: [text('id'), text('name'), text('email'), text('emailVerified', 16), text('image'), text('createdAt'), text('updatedAt')],
          rows: [[id, name, email, 'f', null, createdAt, updatedAt]],
        })
      }
      return Response.json({ command: 'SELECT', rowCount: 0, fields: [], rows: [] })
    }
    const lines: string[] = []
    for (const level of ['error', 'warn', 'log', 'info', 'debug'] as const) {
      vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void lines.push(args.map((a) => printable(a)).join(' ')))
    }
    const base = 'http://localhost:8787'
    const auth = createAuth({
      DATABASE_URL: 'postgresql://user:pass@db.example.com/app',
      BETTER_AUTH_SECRET: 'x9F!2kLm#7Qp$4Rt&8Wv*1Zy@5Bn^3Cd',
      BETTER_AUTH_URL: base,
    })
    await auth
      .handler(
        new Request(`${base}/api/auth/sign-up/email`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: 'http://localhost:8081' },
          body: JSON.stringify({ email: EMAIL, password: 'correct-horse-battery', name: 'Private' }),
        }),
      )
      .catch(() => undefined)

    // Proves the request got as far as saving a real hash, and that the failure was logged.
    expect(hash).not.toBe('')
    expect(lines.join('\n')).toContain('violates not-null constraint')
    expect(lines.join('\n')).not.toContain(hash)
  })
})

describe('a failed batch', () => {
  afterEach(() => {
    neonConfig.fetchFunction = undefined
  })

  it('hides the row values in the Postgres detail', async () => {
    neonConfig.fetchFunction = async () =>
      Response.json({ message: 'update or delete violates a constraint', code: '23503', detail: `Key (email)=(${EMAIL}) is still referenced.` }, { status: 400 })
    const db = createDb('postgresql://user:pass@db.example.com/app')
    const err = await db.batch([db.delete(user).where(eq(user.email, EMAIL))]).then(
      () => undefined,
      (e: unknown) => e,
    )
    expect((err as { code?: string }).code).toBe('23503')
    expect((err as { detail?: string }).detail).toContain(EMAIL)
    expect(printable(err)).not.toContain(EMAIL)
  })
})
