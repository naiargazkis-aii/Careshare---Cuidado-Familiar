import { Hono } from 'hono'
import type { SQL } from 'drizzle-orm'
import { PgDialect } from 'drizzle-orm/pg-core'
import { base64url } from 'jose'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Access routes with the auth middleware, the database and the mailer faked. What only Postgres can
 * prove (one invite per platform nonce, one winner per invite, the last-admin lock) is not covered here:
 * these tests pin the HTTP contract around those statements.
 */

let nextUserId: string | null = 'user_1'
let memberRole: string | null = null
let statementRows: unknown[] = []
const execute = vi.fn(async () => ({ rows: statementRows }))
const roleReads = vi.fn()
let inserted: Record<string, unknown>[] = []

vi.mock('../../../src/middleware/auth', () => ({
  authMiddleware: async (
    c: { json: (body: unknown, status?: number) => Response; set: (key: 'userId', value: string) => void },
    next: () => Promise<void>,
  ) => {
    if (!nextUserId) return c.json({ error: 'unauthorized' }, 401)
    c.set('userId', nextUserId)
    await next()
  },
}))

vi.mock('../../../src/db/client', () => ({
  createDb: () => ({
    execute,
    insert: () => ({ values: async (row: Record<string, unknown>) => void inserted.push(row) }),
    select: () => ({
      from: () => ({
        // Awaited directly: the admin count. With .limit(): the caller's membership.
        where: () =>
          Object.assign(Promise.resolve([{ admins: 0 }]), {
            limit: async () => {
              roleReads()
              return memberRole ? [{ role: memberRole }] : []
            },
          }),
      }),
    }),
  }),
}))

import { accessRoutes, requireRole } from '../../../src/access'
import type { HonoEnv } from '../../../src/env'

import { sha256Hex } from '../../../src/access/code'

const KEY = 'ab'.repeat(32)
const BINDINGS = {
  NEWLY_ENV: 'dev',
  NEWLY_PROJECT_ID: 'proj_test',
  NEWLY_ACCESS_KEY: KEY,
  NEWLY_SITE_HOST: 'proj_test.appandrunning.com',
  NEWLY_APP_NAME: 'Cafe <App>',
  NEWLY_APP_SCHEME: 'cafeapp, com.example.cafe',
  NEWLY_EMAIL_URL: 'https://mail.test',
  NEWLY_EMAIL_TOKEN: 'nem_test',
  LOG_LEVEL: 'silent',
} as unknown as HonoEnv['Bindings']

// The contract's fixed vector (control-plane/packages/shared/src/newlyBackendAccess.ts signs it).
const VECTOR_BODY = '{"email":"owner@example.com","role":"admin","nonce":"AQEBAQEBAQEBAQEBAQEBAQ","exp":1800000300}'
const VECTOR_SIGNATURE = '4LdQ_TP6QjDycGQQ6Tl58LiBf1UlyKqX7HtT6tC-wys'
const VECTOR_NOW_MS = 1_800_000_000_000

async function sign(body: string): Promise<string> {
  const hmac = await crypto.subtle.importKey('raw', new TextEncoder().encode(KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return base64url.encode(new Uint8Array(await crypto.subtle.sign('HMAC', hmac, new TextEncoder().encode(body))))
}

let mailerAnswer: () => Response
const mailer = vi.fn(async (_url: string, _init: RequestInit) => mailerAnswer())
const sentEmails = () => mailer.mock.calls.map(([, init]) => JSON.parse(init.body as string))

function app() {
  const hono = new Hono<HonoEnv>()
  hono.route('/', accessRoutes)
  hono.get('/staff', async (c, next) => {
    if (nextUserId) c.set('userId', nextUserId)
    await next()
  }, requireRole('staff'), (c) => c.json({ role: c.get('role') }))
  return hono
}

function post(path: string, body: unknown, bindings = BINDINGS) {
  return app().request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, bindings)
}

function platformPost(body: string, signature: string, bindings = BINDINGS) {
  return app().request(
    '/access/platform/invites',
    { method: 'POST', headers: { 'content-type': 'application/json', 'x-newly-signature': signature }, body },
    bindings,
  )
}

beforeEach(() => {
  nextUserId = 'user_1'
  memberRole = null
  statementRows = []
  inserted = []
  execute.mockClear()
  roleReads.mockClear()
  mailer.mockClear()
  mailerAnswer = () => new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 })
  vi.stubGlobal('fetch', mailer)
  vi.spyOn(Date, 'now').mockReturnValue(VECTOR_NOW_MS)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('POST /access/platform/invites', () => {
  it('creates a single-use admin invite for the fixed vector and emails its link', async () => {
    statementRows = [{ id: 'inv_1' }]
    const res = await platformPost(VECTOR_BODY, VECTOR_SIGNATURE)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ sent: true, expiresAt: new Date(VECTOR_NOW_MS + 7 * 86_400_000).toISOString() })
    expect(execute).toHaveBeenCalledTimes(1)

    const [email] = sentEmails()
    expect(email.to).toBe('owner@example.com')
    expect(email.subject).toBe("You're invited to join Cafe <App> as admin")
    expect(email.html).toContain('join Cafe &lt;App&gt; as')
    const link = new URL(email.text.match(/https:\S+/)[0])
    expect(link.origin + link.pathname).toBe('https://proj_test.appandrunning.com/__newly/invite')
    expect(link.searchParams.get('app')).toBe('cafeapp')
    const token = link.searchParams.get('token')!
    expect(token).toMatch(/^ninv_/)
    // The statement stores only the token's hash, with the nonce, role and email from the body.
    const params = JSON.stringify(new PgDialect().sqlToQuery((execute.mock.calls[0] as unknown as [SQL])[0]).params)
    expect(params).toContain(await sha256Hex(token))
    expect(params).not.toContain(token)
    for (const value of ['AQEBAQEBAQEBAQEBAQEBAQ', 'owner@example.com', 'admin']) expect(params).toContain(value)
  })

  it('answers 409 replayed when the nonce was already used, sending nothing', async () => {
    statementRows = []
    const res = await platformPost(VECTOR_BODY, VECTOR_SIGNATURE)
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: 'replayed' })
    expect(mailer).not.toHaveBeenCalled()
  })

  it('rejects a tampered body, a missing signature, an expired request and a missing key before the database', async () => {
    const tampered = await platformPost(VECTOR_BODY.replace('owner@', 'attacker@'), VECTOR_SIGNATURE)
    expect(tampered.status).toBe(401)
    expect(await tampered.json()).toEqual({ error: 'invalid_signature' })
    expect((await platformPost(VECTOR_BODY, '')).status).toBe(401)

    vi.spyOn(Date, 'now').mockReturnValue(1_800_000_300_000)
    const expired = await platformPost(VECTOR_BODY, VECTOR_SIGNATURE)
    expect(expired.status).toBe(401)
    expect(await expired.json()).toEqual({ error: 'request_expired' })
    vi.spyOn(Date, 'now').mockReturnValue(VECTOR_NOW_MS)

    const keyless = await platformPost(VECTOR_BODY, VECTOR_SIGNATURE, { ...BINDINGS, NEWLY_ACCESS_KEY: undefined })
    expect(keyless.status).toBe(503)
    expect(await keyless.json()).toEqual({ error: 'access_unavailable' })
    expect(execute).not.toHaveBeenCalled()
    expect(mailer).not.toHaveBeenCalled()
  })

  it('refuses a signed body that is not a valid request', async () => {
    const body = JSON.stringify({ email: 'not-an-email', role: 'admin', nonce: 'AQEBAQEBAQEBAQEBAQEBAQ', exp: 1800000300 })
    expect((await platformPost(body, await sign(body))).status).toBe(400)
    expect(execute).not.toHaveBeenCalled()
  })

  it('answers 503 invite_email_unavailable without a site host to link to', async () => {
    const res = await platformPost(VECTOR_BODY, VECTOR_SIGNATURE, { ...BINDINGS, NEWLY_SITE_HOST: undefined })
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ error: 'invite_email_unavailable' })
    expect(execute).not.toHaveBeenCalled()
  })

  it("answers 502 with the mailer's error code when the email fails", async () => {
    statementRows = [{ id: 'inv_1' }]
    mailerAnswer = () => new Response(JSON.stringify({ error: 'sending_paused', message: 'x' }), { status: 403 })
    const res = await platformPost(VECTOR_BODY, VECTOR_SIGNATURE)
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ error: 'email_failed', detail: 'sending_paused' })
  })
})

describe('POST /access/invites', () => {
  beforeEach(() => {
    memberRole = 'admin'
  })

  it('emails an invite and never returns its token', async () => {
    const res = await post('/access/invites', { role: 'staff', email: 'barista@example.com' })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body).toEqual({ sent: true, expiresAt: new Date(VECTOR_NOW_MS + 48 * 3_600_000).toISOString() })
    expect(JSON.stringify(body)).not.toContain('ninv_')

    const [email] = sentEmails()
    expect(email.to).toBe('barista@example.com')
    const token = new URL(email.text.match(/https:\S+/)[0]).searchParams.get('token')!
    expect(inserted).toEqual([expect.objectContaining({ role: 'staff', email: 'barista@example.com', token_hash: await sha256Hex(token) })])
  })

  it('returns the token to share when no email is given', async () => {
    const body = (await (await post('/access/invites', { role: 'staff' })).json()) as { token: string }
    expect(body.token).toMatch(/^ninv_/)
    expect(inserted).toEqual([expect.objectContaining({ email: null, token_hash: await sha256Hex(body.token) })])
    expect(mailer).not.toHaveBeenCalled()
  })

  it('answers 503 invite_email_unavailable for an emailed invite without a site host, creating nothing', async () => {
    const res = await post('/access/invites', { role: 'staff', email: 'barista@example.com' }, { ...BINDINGS, NEWLY_SITE_HOST: undefined })
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ error: 'invite_email_unavailable' })
    expect(inserted).toEqual([])
  })
})

describe('requireRole', () => {
  it('refuses a signed-in user who is not a member', async () => {
    expect((await app().request('/staff', {}, BINDINGS)).status).toBe(403)
  })

  it('refuses a member holding another role', async () => {
    memberRole = 'teacher'
    expect((await app().request('/staff', {}, BINDINGS)).status).toBe(403)
  })

  it('lets the named role and admin through, reading membership on every request', async () => {
    memberRole = 'staff'
    expect(await (await app().request('/staff', {}, BINDINGS)).json()).toEqual({ role: 'staff' })
    memberRole = 'admin'
    expect(await (await app().request('/staff', {}, BINDINGS)).json()).toEqual({ role: 'admin' })
    memberRole = null
    expect((await app().request('/staff', {}, BINDINGS)).status).toBe(403)
    expect(roleReads).toHaveBeenCalledTimes(3)
  })

  it('guards the admin routes', async () => {
    memberRole = 'staff'
    expect((await post('/access/invites', { role: 'staff' })).status).toBe(403)
    expect((await app().request('/access/members', {}, BINDINGS)).status).toBe(403)
  })
})

describe('admin input validation', () => {
  beforeEach(() => {
    memberRole = 'admin'
  })

  it('refuses roles outside lowercase letters, digits, - and _', async () => {
    expect((await post('/access/invites', { role: 'Staff' })).status).toBe(400)
    expect((await post('/access/invites', { role: '' })).status).toBe(400)
  })

  it('caps invite lifetime at 168 hours', async () => {
    expect((await post('/access/invites', { role: 'staff', expiresInHours: 169 })).status).toBe(400)
  })
})

describe('GET /access/status', () => {
  it('answers without a signed-in user', async () => {
    nextUserId = null
    const res = await app().request('/access/status', {}, BINDINGS)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ admins: 0 })
  })
})
