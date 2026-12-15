import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { count, eq, sql, type SQL } from 'drizzle-orm'
import { base64url } from 'jose'
import { z } from 'zod'
import type { HonoEnv } from '../env'
import { createDb, type DB } from '../db/client'
import { appInvites, appJoinRequests, appMembers, appPlatformNonces } from '../db/schema'
import { authMiddleware } from '../middleware/auth'
import { NewlyEmailError } from '../platform/email'
import { sha256Hex, verifyPlatformSignature } from './code'
import { sendInviteEmail } from './inviteEmail'

// Members, roles, invites (by link or email) and join requests.
// Invites are bearer tokens: email sign-up is unverified, so access never matches on email.
// An emailed invite's token goes only to that inbox, which is what makes it safe for an admin role.
export const ADMIN_ROLE = 'admin'
const INVITE_PREFIX = 'ninv_'
const PLATFORM_INVITE_HOURS = 168

const role = z.string().regex(/^[a-z0-9_-]{1,32}$/)
const email = z.string().trim().email().max(320)
const roleBody = z.object({ role })
const createInviteBody = z.object({
  role,
  email: email.optional(),
  expiresInHours: z.number().int().min(1).max(168).default(48),
  maxUses: z.number().int().min(1).max(1000).default(1),
})
const platformInviteBody = z.object({ email, role, nonce: z.string().min(16).max(64), exp: z.number().int() })
const requestStatus = z.enum(['pending', 'approved', 'declined'])

const db = (c: Context<HonoEnv>) => createDb(c.env.DATABASE_URL)

async function rows<T>(database: DB, query: SQL): Promise<T[]> {
  return (await database.execute(query)).rows as T[]
}

async function readJson<T extends z.ZodTypeAny>(c: Context<HonoEnv>, schema: T): Promise<z.infer<T> | null> {
  const parsed = schema.safeParse(await c.req.json().catch(() => ({})))
  return parsed.success ? parsed.data : null
}

const invalidRequest = (c: Context<HonoEnv>) => c.json({ error: 'invalid_request' }, 400)
const newInviteToken = () => INVITE_PREFIX + base64url.encode(crypto.getRandomValues(new Uint8Array(32)))

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

// The token goes only into the email: the reply never carries it.
async function emailInvite(c: Context<HonoEnv>, to: string, invite: { token: string; role: string; expiresAt: Date }) {
  try {
    await sendInviteEmail(c.env, to, invite)
  } catch (err) {
    if (err instanceof NewlyEmailError) return c.json({ error: 'email_failed', detail: err.code }, 502)
    throw err
  }
  return c.json({ sent: true, expiresAt: invite.expiresAt.toISOString() })
}

export async function roleOf(database: DB, userId: string): Promise<string | null> {
  const [member] = await database
    .select({ role: appMembers.role })
    .from(appMembers)
    .where(eq(appMembers.user_id, userId))
    .limit(1)
  return member?.role ?? null
}

/** Lets the request through when the signed-in user holds one of `roles`, or is an admin.
 *  Reads the membership on every request, so removing someone takes effect at once.
 *  Runs after authMiddleware. */
export function requireRole(...roles: string[]): MiddlewareHandler<HonoEnv> {
  return async (c, next) => {
    const userId = c.get('userId')
    if (!userId) return c.json({ error: 'unauthorized' }, 401)
    const current = await roleOf(db(c), userId)
    if (!current || (current !== ADMIN_ROLE && !roles.includes(current))) return c.json({ error: 'forbidden' }, 403)
    c.set('role', current)
    await next()
  }
}

const requireAdmin = requireRole(ADMIN_ROLE)

export const accessRoutes = new Hono<HonoEnv>()

// Public: the platform reads it to flag a backend nobody can administer.
accessRoutes.get('/access/status', async (c) => {
  const [row] = await db(c).select({ admins: count() }).from(appMembers).where(eq(appMembers.role, ADMIN_ROLE))
  return c.json({ admins: row?.admins ?? 0 })
})

accessRoutes.get('/access/me', authMiddleware, async (c) => {
  return c.json({ role: await roleOf(db(c), c.get('userId')) })
})

// Newly asks for an admin invite when the owner names someone. Signed with NEWLY_ACCESS_KEY over the
// raw body, short-lived, and single-use by nonce.
accessRoutes.post('/access/platform/invites', async (c) => {
  const key = c.env.NEWLY_ACCESS_KEY
  if (!key) return c.json({ error: 'access_unavailable' }, 503)
  const raw = await c.req.text()
  if (!(await verifyPlatformSignature(key, raw, c.req.header('x-newly-signature') ?? ''))) {
    return c.json({ error: 'invalid_signature' }, 401)
  }
  const parsed = platformInviteBody.safeParse(parseJson(raw))
  if (!parsed.success) return invalidRequest(c)
  const input = parsed.data
  if (input.exp <= Math.floor(Date.now() / 1000)) return c.json({ error: 'request_expired' }, 401)
  if (!c.env.NEWLY_SITE_HOST) return c.json({ error: 'invite_email_unavailable' }, 503)

  const token = newInviteToken()
  const expiresAt = new Date(Date.now() + PLATFORM_INVITE_HOURS * 3_600_000)
  // One statement: only the request that records the nonce creates an invite.
  const [created] = await rows(
    db(c),
    sql`WITH nonce AS (
          INSERT INTO ${appPlatformNonces} (nonce) VALUES (${input.nonce})
          ON CONFLICT (nonce) DO NOTHING
          RETURNING nonce
        )
        INSERT INTO ${appInvites} (id, token_hash, role, email, expires_at, max_uses)
        SELECT ${crypto.randomUUID()}, ${await sha256Hex(token)}, ${input.role}, ${input.email}, ${expiresAt.toISOString()}::timestamptz, 1
        FROM nonce
        RETURNING id`,
  )
  if (!created) return c.json({ error: 'replayed' }, 409)
  return emailInvite(c, input.email, { token, role: input.role, expiresAt })
})

// With an email, the invite is sent there and the token is not returned. Without, the token is
// returned once to share as a link.
accessRoutes.post('/access/invites', authMiddleware, requireAdmin, async (c) => {
  const input = await readJson(c, createInviteBody)
  if (!input) return invalidRequest(c)
  if (input.email && !c.env.NEWLY_SITE_HOST) return c.json({ error: 'invite_email_unavailable' }, 503)
  const token = newInviteToken()
  const expiresAt = new Date(Date.now() + input.expiresInHours * 3_600_000)
  await db(c)
    .insert(appInvites)
    .values({
      id: crypto.randomUUID(),
      token_hash: await sha256Hex(token),
      role: input.role,
      created_by: c.get('userId'),
      email: input.email ?? null,
      expires_at: expiresAt,
      max_uses: input.maxUses,
    })
  if (input.email) return emailInvite(c, input.email, { token, role: input.role, expiresAt })
  return c.json({ token, expiresAt: expiresAt.toISOString() })
})

accessRoutes.post('/access/invites/redeem', authMiddleware, async (c) => {
  const input = await readJson(c, z.object({ token: z.string().min(1).max(256) }))
  if (!input) return invalidRequest(c)
  const tokenHash = await sha256Hex(input.token.trim())
  const database = db(c)

  // One statement: the use is counted only if the membership is written, and never past max_uses.
  // A member opening an invite neither uses it up nor changes role: roles change on the team screen.
  const [redeemed] = await rows<{ role: string }>(
    database,
    sql`WITH invite AS (
          UPDATE ${appInvites} SET uses = uses + 1
          WHERE token_hash = ${tokenHash} AND uses < max_uses AND expires_at > now()
            AND NOT EXISTS (SELECT 1 FROM ${appMembers} WHERE user_id = ${c.get('userId')})
          RETURNING role, created_by
        )
        INSERT INTO ${appMembers} AS m (user_id, role, added_by)
        SELECT ${c.get('userId')}, role, created_by FROM invite
        ON CONFLICT (user_id) DO NOTHING
        RETURNING m.role`,
  )
  if (redeemed) return c.json({ role: redeemed.role })

  const [invite] = await database
    .select({ expiresAt: appInvites.expires_at })
    .from(appInvites)
    .where(eq(appInvites.token_hash, tokenHash))
    .limit(1)
  if (!invite) return c.json({ error: 'invite_not_found' }, 404)
  const current = await roleOf(database, c.get('userId'))
  if (current) return c.json({ error: 'already_member', role: current }, 409)
  return c.json({ error: invite.expiresAt <= new Date() ? 'invite_expired' : 'invite_used' }, 410)
})

// Name and email come from the sign-in service's user table, for display only.
accessRoutes.get('/access/members', authMiddleware, requireAdmin, async (c) => {
  const members = await rows(
    db(c),
    sql`SELECT m.user_id AS "userId", m.role, m.added_by AS "addedBy", m.created_at AS "createdAt", u.name, u.email
        FROM ${appMembers} m LEFT JOIN "auth"."user" u ON u.id = m.user_id
        ORDER BY m.created_at`,
  )
  return c.json({ members })
})

// Both writes lock the admin rows first, so two admins demoting each other at once can't leave zero.
accessRoutes.patch('/access/members/:userId', authMiddleware, requireAdmin, async (c) => {
  const input = await readJson(c, roleBody)
  if (!input) return invalidRequest(c)
  const userId = c.req.param('userId')
  const database = db(c)
  const keepsAnAdmin =
    input.role === ADMIN_ROLE ? sql`` : sql`AND (role <> ${ADMIN_ROLE} OR (SELECT count(*) FROM admins) > 1)`
  const [updated] = await rows<{ role: string }>(
    database,
    sql`WITH admins AS (SELECT user_id FROM ${appMembers} WHERE role = ${ADMIN_ROLE} FOR UPDATE)
        UPDATE ${appMembers} SET role = ${input.role}
        WHERE user_id = ${userId} ${keepsAnAdmin}
        RETURNING role`,
  )
  if (updated) return c.json({ userId, role: updated.role })
  return (await roleOf(database, userId)) === null
    ? c.json({ error: 'member_not_found' }, 404)
    : c.json({ error: 'last_admin' }, 409)
})

accessRoutes.delete('/access/members/:userId', authMiddleware, requireAdmin, async (c) => {
  const userId = c.req.param('userId')
  const database = db(c)
  const [removed] = await rows(
    database,
    sql`WITH admins AS (SELECT user_id FROM ${appMembers} WHERE role = ${ADMIN_ROLE} FOR UPDATE)
        DELETE FROM ${appMembers}
        WHERE user_id = ${userId} AND (role <> ${ADMIN_ROLE} OR (SELECT count(*) FROM admins) > 1)
        RETURNING user_id`,
  )
  if (removed) return c.json({ ok: true })
  return (await roleOf(database, userId)) === null
    ? c.json({ error: 'member_not_found' }, 404)
    : c.json({ error: 'last_admin' }, 409)
})

// One request per user. Asking again updates the note; a declined request stays declined
// (an admin can still send an invite), and a removed member's old approval reopens.
accessRoutes.post('/access/requests', authMiddleware, async (c) => {
  const input = await readJson(c, z.object({ note: z.string().max(500).optional() }))
  if (!input) return invalidRequest(c)
  const userId = c.get('userId')
  const database = db(c)
  if ((await roleOf(database, userId)) !== null) return c.json({ error: 'already_member' }, 409)

  const [request] = await rows<{ id: string; status: string }>(
    database,
    sql`INSERT INTO ${appJoinRequests} AS r (id, user_id, note) VALUES (${crypto.randomUUID()}, ${userId}, ${input.note ?? null})
        ON CONFLICT (user_id) DO UPDATE
          SET note = EXCLUDED.note, status = 'pending', role = NULL, decided_by = NULL, decided_at = NULL
          WHERE r.status <> 'declined'
        RETURNING r.id, r.status`,
  )
  if (request) return c.json(request)
  const [declined] = await database
    .select({ id: appJoinRequests.id, status: appJoinRequests.status })
    .from(appJoinRequests)
    .where(eq(appJoinRequests.user_id, userId))
    .limit(1)
  return c.json(declined)
})

accessRoutes.get('/access/requests', authMiddleware, requireAdmin, async (c) => {
  const status = requestStatus.safeParse(c.req.query('status') ?? 'pending')
  if (!status.success) return invalidRequest(c)
  const requests = await rows(
    db(c),
    sql`SELECT r.id, r.user_id AS "userId", r.note, r.status, r.role, r.decided_by AS "decidedBy",
               r.created_at AS "createdAt", r.decided_at AS "decidedAt", u.name, u.email
        FROM ${appJoinRequests} r LEFT JOIN "auth"."user" u ON u.id = r.user_id
        WHERE r.status = ${status.data}
        ORDER BY r.created_at`,
  )
  return c.json({ requests })
})

async function requestNotDecided(c: Context<HonoEnv>, database: DB, id: string) {
  const [request] = await database.select({ id: appJoinRequests.id }).from(appJoinRequests).where(eq(appJoinRequests.id, id)).limit(1)
  return request ? c.json({ error: 'request_not_pending' }, 409) : c.json({ error: 'request_not_found' }, 404)
}

accessRoutes.post('/access/requests/:id/approve', authMiddleware, requireAdmin, async (c) => {
  const input = await readJson(c, roleBody)
  if (!input) return invalidRequest(c)
  const id = c.req.param('id')
  const adminId = c.get('userId')
  const database = db(c)
  const [approved] = await rows<{ user_id: string; role: string }>(
    database,
    sql`WITH request AS (
          UPDATE ${appJoinRequests}
          SET status = 'approved', role = ${input.role}, decided_by = ${adminId}, decided_at = now()
          WHERE id = ${id} AND status = 'pending'
          RETURNING user_id
        )
        INSERT INTO ${appMembers} AS m (user_id, role, added_by)
        SELECT user_id, ${input.role}, ${adminId} FROM request
        ON CONFLICT (user_id) DO UPDATE
          SET role = CASE WHEN m.role = ${ADMIN_ROLE} THEN m.role ELSE EXCLUDED.role END
        RETURNING m.user_id, m.role`,
  )
  if (approved) return c.json({ userId: approved.user_id, role: approved.role })
  return requestNotDecided(c, database, id)
})

accessRoutes.post('/access/requests/:id/decline', authMiddleware, requireAdmin, async (c) => {
  const id = c.req.param('id')
  const database = db(c)
  const [declined] = await rows(
    database,
    sql`UPDATE ${appJoinRequests}
        SET status = 'declined', decided_by = ${c.get('userId')}, decided_at = now()
        WHERE id = ${id} AND status = 'pending'
        RETURNING id`,
  )
  if (declined) return c.json({ ok: true })
  return requestNotDecided(c, database, id)
})
