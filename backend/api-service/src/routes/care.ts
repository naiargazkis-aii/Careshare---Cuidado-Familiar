import { Hono, type Context } from 'hono'
import { and, asc, desc, eq, gt, gte, isNull, lte, or, inArray, sql } from 'drizzle-orm'
import type { HonoEnv } from '../env'
import { authMiddleware } from '../middleware/auth'
import { createDb, type DB } from '../db/client'
import {
  families,
  familyMembers,
  dependents,
  tasks,
  taskDone,
  dayNotes,
  shifts,
  messages,
  expenses,
} from '../db/schema'
import { Storage } from '../platform/storage'

type Member = typeof familyMembers.$inferSelect
type C = Context<HonoEnv>

const COLORS = ['green', 'lavender', 'coral', 'gold', 'sky']
const ROLES = ['admin', 'cuidador', 'visualizador']
const TASK_CATEGORIES = ['medicacion', 'comida', 'actividad', 'cita', 'higiene']
const SHIFT_KINDS = ['turno', 'medicacion', 'paseo', 'cita', 'comida']
const EXPENSE_CATEGORIES = ['medicamentos', 'alimentacion', 'consultas', 'transporte']

const id = () => crypto.randomUUID()
const str = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const isTime = (v: unknown): v is string => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v)

function inviteCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

async function memberOf(db: DB, userId: string): Promise<Member | null> {
  const rows = await db.select().from(familyMembers).where(eq(familyMembers.user_id, userId)).limit(1)
  return rows[0] ?? null
}

async function requireMember(c: C): Promise<{ db: DB; me: Member } | Response> {
  const db = createDb(c.env.DATABASE_URL)
  const me = await memberOf(db, c.get('userId'))
  if (!me) return c.json({ error: 'no_family' }, 404)
  return { db, me }
}

async function requireEditor(c: C): Promise<{ db: DB; me: Member } | Response> {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  if (r.me.role === 'visualizador') return c.json({ error: 'forbidden', message: 'Tu rol solo permite ver.' }, 403)
  return r
}

async function requireAdmin(c: C): Promise<{ db: DB; me: Member } | Response> {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  if (r.me.role !== 'admin') return c.json({ error: 'forbidden', message: 'Solo un administrador puede hacer esto.' }, 403)
  return r
}

function todayIn(offsetMin: number) {
  const d = new Date(Date.now() - offsetMin * 60000)
  return d.toISOString().slice(0, 10)
}

async function seedFamily(db: DB, familyId: string, memberId: string, depNames: string[], today: string) {
  const first = depNames[0] ?? 'Mamá'
  const second = depNames[1] ?? first
  const routine = [
    { time: '08:00', category: 'medicacion', title: 'Medicación matutina', detail: 'Pastillas de la mañana con agua', for_name: first },
    { time: '08:30', category: 'comida', title: 'Desayuno', detail: 'Avena con fruta', for_name: first },
    { time: '13:00', category: 'medicacion', title: 'Medicación del mediodía', detail: 'Tomar con la comida', for_name: first },
    { time: '13:30', category: 'comida', title: 'Almuerzo', detail: 'Pollo con verduras', for_name: first },
    { time: '17:00', category: 'actividad', title: 'Paseo', detail: 'Caminata en el parque (30 min)', for_name: second },
  ]
  await db.insert(tasks).values(
    routine.map((t) => ({ id: id(), family_id: familyId, date: null, assignee_id: memberId, place: '', ...t })),
  )
  await db.insert(shifts).values({
    id: id(),
    family_id: familyId,
    date: today,
    start: '09:00',
    end: '17:00',
    title: 'Turno de día',
    kind: 'turno',
    note: 'Acompañar, comidas y medicación',
    for_name: depNames.join(' y '),
    caregiver_id: memberId,
    created_by: memberId,
  })
}

// Author of the family's automatic chat notices (late medication).
const SYSTEM_MEMBER = 'sistema'
const LATE_AFTER = 30 * 60000
const LATE_WINDOW = 16 * 3600000

const lateID = (taskId: string, date: string) => `late_${taskId}_${date}`

/**
 * Posts one urgent chat notice for each medication still unmarked 30 minutes after its time.
 * Runs whenever someone in the family has the app open; `offsetMin` is their phone's
 * getTimezoneOffset(), so task times are read in the family's local time.
 */
async function flagLateMeds(db: DB, fid: string, offsetMin: number) {
  const now = Date.now()
  const local = new Date(now - offsetMin * 60000)
  const today = local.toISOString().slice(0, 10)
  const yesterday = new Date(local.getTime() - 86400000).toISOString().slice(0, 10)
  const meds = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.family_id, fid), eq(tasks.category, 'medicacion'), or(isNull(tasks.date), inArray(tasks.date, [today, yesterday]))))
  const late: { task: typeof tasks.$inferSelect; date: string }[] = []
  for (const date of [yesterday, today]) {
    const [y, m, d] = date.split('-').map(Number)
    for (const task of meds) {
      if (task.date !== null && task.date !== date) continue
      const [h, mi] = task.time.split(':').map(Number)
      const due = Date.UTC(y!, m! - 1, d!, h!, mi!) + offsetMin * 60000
      if (now < due + LATE_AFTER || now - due > LATE_WINDOW) continue
      // Added when it was already late: nobody forgot it.
      if (task.created_at.getTime() > due + LATE_AFTER) continue
      late.push({ task, date })
    }
  }
  if (late.length === 0) return
  const doneRows = await db
    .select({ id: taskDone.id })
    .from(taskDone)
    .where(and(eq(taskDone.family_id, fid), inArray(taskDone.date, [today, yesterday])))
  const done = new Set(doneRows.map((r) => r.id))
  const pending = late.filter(({ task, date }) => !done.has(`${task.id}_${date}`))
  if (pending.length === 0) return
  const posted = await db
    .select({ id: messages.id })
    .from(messages)
    .where(inArray(messages.id, pending.map(({ task, date }) => lateID(task.id, date))))
  const already = new Set(posted.map((r) => r.id))
  const fresh = pending.filter(({ task, date }) => !already.has(lateID(task.id, date)))
  if (fresh.length === 0) return
  const members = await db.select().from(familyMembers).where(eq(familyMembers.family_id, fid))
  const turns = await db
    .select()
    .from(shifts)
    .where(and(eq(shifts.family_id, fid), eq(shifts.kind, 'turno'), inArray(shifts.date, [today, yesterday])))
  const rows = fresh.map(({ task, date }) => {
    const shift = turns.find((s) => s.date === date && s.start <= task.time && task.time < s.end)
    const whoID = task.assignee_id ?? shift?.caregiver_id ?? null
    const who = members.find((m) => m.id === whoID)?.name
    const forWhom = task.for_name ? ` de ${task.for_name}` : ''
    const day = date === today ? '' : ' de ayer'
    const text =
      `«${task.title}»${forWhom}${day} de las ${task.time} sigue sin marcarse como hecha 30 minutos después.` +
      (who ? ` Le tocaba a ${who}.` : '') +
      ' ¿Alguien puede comprobarlo?'
    return { id: lateID(task.id, date), family_id: fid, member_id: SYSTEM_MEMBER, text, urgent: 1, reactions: {} }
  })
  await db.insert(messages).values(rows).onConflictDoNothing()
}

function tzOf(c: C): number | null {
  const raw = c.req.query('tz')
  if (raw === undefined) return null
  const n = Number(raw)
  return Number.isFinite(n) && Math.abs(n) <= 840 ? n : null
}

async function checkLate(c: C, db: DB, fid: string) {
  const tz = tzOf(c)
  if (tz === null) return
  await flagLateMeds(db, fid, tz).catch((e) => console.error('flagLateMeds', e))
}

export const careRoutes = new Hono<HonoEnv>()
careRoutes.use('/care/*', authMiddleware)

// ── Family ───────────────────────────────────────────────────────────────────
careRoutes.get('/care/family', async (c) => {
  const db = createDb(c.env.DATABASE_URL)
  const me = await memberOf(db, c.get('userId'))
  if (!me) return c.json({ family: null })
  await checkLate(c, db, me.family_id)
  const [fam] = await db.select().from(families).where(eq(families.id, me.family_id))
  const members = await db
    .select()
    .from(familyMembers)
    .where(eq(familyMembers.family_id, me.family_id))
    .orderBy(asc(familyMembers.created_at))
  const deps = await db
    .select()
    .from(dependents)
    .where(eq(dependents.family_id, me.family_id))
    .orderBy(asc(dependents.created_at))
  const unreadRows = await db
    .select({ id: messages.id, member_id: messages.member_id })
    .from(messages)
    .where(and(eq(messages.family_id, me.family_id), gt(messages.created_at, me.last_read_at)))
  const unread = unreadRows.filter((m) => m.member_id !== me.id).length
  return c.json({ family: fam, me, members, dependents: deps, unread })
})

careRoutes.post('/care/family', async (c) => {
  const db = createDb(c.env.DATABASE_URL)
  const userId = c.get('userId')
  if (await memberOf(db, userId)) return c.json({ error: 'already_member', message: 'Ya perteneces a una familia.' }, 409)
  const body = await c.req.json().catch(() => ({}))
  const myName = str(body.myName, 60)
  const relation = str(body.relation, 40)
  const depNames: string[] = (Array.isArray(body.dependents) ? body.dependents : [])
    .map((d: unknown) => str(d, 60))
    .filter(Boolean)
    .slice(0, 3)
  if (!myName || depNames.length === 0) return c.json({ error: 'invalid', message: 'Falta tu nombre o el de la persona que cuidáis.' }, 400)
  const offset = Number(body.tzOffset) || 0
  const familyId = id()
  const memberId = id()
  await db.insert(families).values({
    id: familyId,
    name: str(body.familyName, 60) || `Familia de ${depNames[0]}`,
    invite_code: inviteCode(),
    created_by: userId,
  })
  await db.insert(familyMembers).values({
    id: memberId,
    family_id: familyId,
    user_id: userId,
    name: myName,
    relation,
    role: 'admin',
    color: 'green',
  })
  await db.insert(dependents).values(
    depNames.map((name, i) => ({
      id: id(),
      family_id: familyId,
      name,
      photo: i === 0 ? 'mama' : 'papa',
      status: 'bien',
      location: 'En casa',
    })),
  )
  await seedFamily(db, familyId, memberId, depNames, todayIn(offset))
  return c.json({ ok: true })
})

careRoutes.post('/care/family/join', async (c) => {
  const db = createDb(c.env.DATABASE_URL)
  const userId = c.get('userId')
  if (await memberOf(db, userId)) return c.json({ error: 'already_member', message: 'Ya perteneces a una familia.' }, 409)
  const body = await c.req.json().catch(() => ({}))
  const code = str(body.code, 12).toUpperCase()
  const myName = str(body.myName, 60)
  if (!myName) return c.json({ error: 'invalid', message: 'Escribe tu nombre.' }, 400)
  const [fam] = await db.select().from(families).where(eq(families.invite_code, code))
  if (!fam) return c.json({ error: 'not_found', message: 'Ese código no existe. Revísalo con quien te invitó.' }, 404)
  const existing = await db.select({ id: familyMembers.id }).from(familyMembers).where(eq(familyMembers.family_id, fam.id))
  await db.insert(familyMembers).values({
    id: id(),
    family_id: fam.id,
    user_id: userId,
    name: myName,
    relation: str(body.relation, 40),
    role: 'cuidador',
    color: COLORS[existing.length % COLORS.length] ?? 'green',
  })
  return c.json({ ok: true })
})

careRoutes.post('/care/family/code', async (c) => {
  const r = await requireAdmin(c)
  if (r instanceof Response) return r
  const code = inviteCode()
  await r.db.update(families).set({ invite_code: code }).where(eq(families.id, r.me.family_id))
  return c.json({ code })
})

careRoutes.patch('/care/me', async (c) => {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  const body = await c.req.json().catch(() => ({}))
  const patch: Partial<Member> = {}
  if (typeof body.name === 'string' && str(body.name, 60)) patch.name = str(body.name, 60)
  if (typeof body.relation === 'string') patch.relation = str(body.relation, 40)
  if (typeof body.phone === 'string') patch.phone = str(body.phone, 30)
  if (typeof body.color === 'string' && COLORS.includes(body.color)) patch.color = body.color
  if (Object.keys(patch).length) await r.db.update(familyMembers).set(patch).where(eq(familyMembers.id, r.me.id))
  return c.json({ ok: true })
})

careRoutes.post('/care/me/read', async (c) => {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  await r.db.update(familyMembers).set({ last_read_at: new Date() }).where(eq(familyMembers.id, r.me.id))
  return c.json({ ok: true })
})

// Leaves the family (used before deleting the account). The last member takes the family's data with them.
careRoutes.delete('/care/me', async (c) => {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  const { db, me } = r
  await db.delete(familyMembers).where(eq(familyMembers.id, me.id))
  const rest = await db.select().from(familyMembers).where(eq(familyMembers.family_id, me.family_id)).orderBy(asc(familyMembers.created_at))
  if (rest.length === 0) {
    const fid = me.family_id
    const storage = new Storage(c.env)
    const withReceipts = await db.select({ k: expenses.receipt_key }).from(expenses).where(eq(expenses.family_id, fid))
    for (const row of withReceipts) if (row.k) await storage.delete('storage', row.k)
    await db.delete(expenses).where(eq(expenses.family_id, fid))
    await db.delete(messages).where(eq(messages.family_id, fid))
    await db.delete(shifts).where(eq(shifts.family_id, fid))
    await db.delete(taskDone).where(eq(taskDone.family_id, fid))
    await db.delete(tasks).where(eq(tasks.family_id, fid))
    await db.delete(dayNotes).where(eq(dayNotes.family_id, fid))
    await db.delete(dependents).where(eq(dependents.family_id, fid))
    await db.delete(families).where(eq(families.id, fid))
    return c.json({ ok: true })
  }
  if (!rest.some((m) => m.role === 'admin')) {
    await db.update(familyMembers).set({ role: 'admin' }).where(eq(familyMembers.id, rest[0]!.id))
  }
  return c.json({ ok: true })
})

careRoutes.patch('/care/members/:id', async (c) => {
  const r = await requireAdmin(c)
  if (r instanceof Response) return r
  const body = await c.req.json().catch(() => ({}))
  if (!ROLES.includes(body.role)) return c.json({ error: 'invalid' }, 400)
  const target = c.req.param('id')
  if (target === r.me.id && body.role !== 'admin') {
    const admins = await r.db
      .select({ id: familyMembers.id })
      .from(familyMembers)
      .where(and(eq(familyMembers.family_id, r.me.family_id), eq(familyMembers.role, 'admin')))
    if (admins.length <= 1) return c.json({ error: 'last_admin', message: 'La familia necesita al menos un administrador.' }, 400)
  }
  await r.db
    .update(familyMembers)
    .set({ role: body.role })
    .where(and(eq(familyMembers.id, target), eq(familyMembers.family_id, r.me.family_id)))
  return c.json({ ok: true })
})

careRoutes.delete('/care/members/:id', async (c) => {
  const r = await requireAdmin(c)
  if (r instanceof Response) return r
  const target = c.req.param('id')
  if (target === r.me.id) return c.json({ error: 'invalid', message: 'No puedes quitarte a ti mismo.' }, 400)
  await r.db.delete(familyMembers).where(and(eq(familyMembers.id, target), eq(familyMembers.family_id, r.me.family_id)))
  return c.json({ ok: true })
})

// ── Dependents ───────────────────────────────────────────────────────────────
function depPatch(body: Record<string, unknown>) {
  const patch: Partial<typeof dependents.$inferInsert> = {}
  if (typeof body.name === 'string' && str(body.name, 60)) patch.name = str(body.name, 60)
  if (body.age === null || (typeof body.age === 'number' && body.age >= 0 && body.age < 130)) patch.age = body.age as number | null
  if (typeof body.allergies === 'string') patch.allergies = str(body.allergies, 1000)
  if (typeof body.medications === 'string') patch.medications = str(body.medications, 2000)
  if (typeof body.medical_notes === 'string') patch.medical_notes = str(body.medical_notes, 3000)
  if (typeof body.location === 'string') patch.location = str(body.location, 60)
  if (typeof body.status === 'string' && ['bien', 'en_camino', 'atencion', 'descansando'].includes(body.status)) {
    patch.status = body.status
    patch.status_at = new Date()
  }
  if (Array.isArray(body.contacts)) {
    patch.contacts = body.contacts.slice(0, 8).map((x: unknown) => {
      const o = (x ?? {}) as Record<string, unknown>
      return { name: str(o.name, 60), phone: str(o.phone, 30), relation: str(o.relation, 40) }
    })
  }
  return patch
}

careRoutes.post('/care/dependents', async (c) => {
  const r = await requireEditor(c)
  if (r instanceof Response) return r
  const body = await c.req.json().catch(() => ({}))
  const patch = depPatch(body)
  if (!patch.name) return c.json({ error: 'invalid', message: 'Escribe un nombre.' }, 400)
  await r.db.insert(dependents).values({ id: id(), family_id: r.me.family_id, name: patch.name, ...patch, photo: null })
  return c.json({ ok: true })
})

careRoutes.patch('/care/dependents/:id', async (c) => {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  const body = await c.req.json().catch(() => ({}))
  let patch = depPatch(body)
  // Viewers may still say how the person is doing, nothing else.
  if (r.me.role === 'visualizador') patch = { status: patch.status, status_at: patch.status_at, location: patch.location }
  if (typeof body.photoBase64 === 'string' && r.me.role !== 'visualizador') {
    const key = `photos/${r.me.family_id}/${id()}.jpg`
    const bytes = Uint8Array.from(atob(body.photoBase64), (ch) => ch.charCodeAt(0))
    if (bytes.byteLength > 3_000_000) return c.json({ error: 'too_large', message: 'La foto es demasiado grande.' }, 400)
    await new Storage(c.env).put('storage', key, bytes, { httpMetadata: { contentType: 'image/jpeg' } })
    patch.photo = `file:${key}`
  }
  if (Object.keys(patch).length === 0) return c.json({ ok: true })
  await r.db
    .update(dependents)
    .set(patch)
    .where(and(eq(dependents.id, c.req.param('id')), eq(dependents.family_id, r.me.family_id)))
  return c.json({ ok: true })
})

careRoutes.delete('/care/dependents/:id', async (c) => {
  const r = await requireAdmin(c)
  if (r instanceof Response) return r
  const all = await r.db.select({ id: dependents.id }).from(dependents).where(eq(dependents.family_id, r.me.family_id))
  if (all.length <= 1) return c.json({ error: 'invalid', message: 'Debe quedar al menos una persona a cuidar.' }, 400)
  await r.db.delete(dependents).where(and(eq(dependents.id, c.req.param('id')), eq(dependents.family_id, r.me.family_id)))
  return c.json({ ok: true })
})

// ── Files (photos, receipts), private to the family ─────────────────────────
careRoutes.get('/care/files/*', async (c) => {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  const key = c.req.path.replace(/^\/care\/files\//, '')
  const parts = key.split('/')
  if (parts[1] !== r.me.family_id) return c.json({ error: 'not_found' }, 404)
  const obj = await new Storage(c.env).get('storage', key)
  if (!obj) return c.json({ error: 'not_found' }, 404)
  return new Response(obj.body as unknown as ReadableStream, {
    headers: { 'Content-Type': obj.httpMetadata?.contentType ?? 'image/jpeg', 'Cache-Control': 'private, max-age=86400' },
  })
})

// ── Tasks ────────────────────────────────────────────────────────────────────
careRoutes.get('/care/tasks', async (c) => {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  const date = c.req.query('date')
  if (!isDate(date)) return c.json({ error: 'invalid' }, 400)
  const fid = r.me.family_id
  const list = await r.db
    .select()
    .from(tasks)
    .where(and(eq(tasks.family_id, fid), or(isNull(tasks.date), eq(tasks.date, date))))
    .orderBy(asc(tasks.time))
  const done = await r.db.select().from(taskDone).where(and(eq(taskDone.family_id, fid), eq(taskDone.date, date)))
  const [note] = await r.db.select().from(dayNotes).where(eq(dayNotes.id, `${fid}_${date}`))
  return c.json({
    tasks: list.map((t) => {
      const d = done.find((x) => x.task_id === t.id)
      return { ...t, done_by: d?.member_id ?? null, done_at: d?.done_at ?? null }
    }),
    note: note ?? null,
  })
})

careRoutes.post('/care/tasks', async (c) => {
  const r = await requireEditor(c)
  if (r instanceof Response) return r
  const body = await c.req.json().catch(() => ({}))
  const title = str(body.title, 80)
  if (!title || !isTime(body.time) || !TASK_CATEGORIES.includes(body.category)) {
    return c.json({ error: 'invalid', message: 'Completa el nombre, la hora y el tipo.' }, 400)
  }
  await r.db.insert(tasks).values({
    id: id(),
    family_id: r.me.family_id,
    date: body.daily ? null : isDate(body.date) ? body.date : null,
    time: body.time,
    category: body.category,
    title,
    detail: str(body.detail, 200),
    for_name: str(body.for_name, 60),
    place: str(body.place, 80),
    assignee_id: typeof body.assignee_id === 'string' ? body.assignee_id : null,
  })
  return c.json({ ok: true })
})

careRoutes.delete('/care/tasks/:id', async (c) => {
  const r = await requireEditor(c)
  if (r instanceof Response) return r
  const tid = c.req.param('id')
  await r.db.delete(tasks).where(and(eq(tasks.id, tid), eq(tasks.family_id, r.me.family_id)))
  await r.db.delete(taskDone).where(and(eq(taskDone.task_id, tid), eq(taskDone.family_id, r.me.family_id)))
  return c.json({ ok: true })
})

careRoutes.post('/care/tasks/:id/toggle', async (c) => {
  const r = await requireEditor(c)
  if (r instanceof Response) return r
  const body = await c.req.json().catch(() => ({}))
  if (!isDate(body.date)) return c.json({ error: 'invalid' }, 400)
  const tid = c.req.param('id')
  const [task] = await r.db.select().from(tasks).where(and(eq(tasks.id, tid), eq(tasks.family_id, r.me.family_id)))
  if (!task) return c.json({ error: 'not_found' }, 404)
  const key = `${tid}_${body.date}`
  if (body.done) {
    await r.db
      .insert(taskDone)
      .values({ id: key, task_id: tid, family_id: r.me.family_id, date: body.date, member_id: r.me.id })
      .onConflictDoNothing()
    // Settles the late-medication notice, if one went out.
    await r.db
      .update(messages)
      .set({ urgent: 0, text: sql`${messages.text} || ${`\n✅ Ya está: la marcó ${r.me.name}.`}` })
      .where(and(eq(messages.id, lateID(tid, body.date)), eq(messages.urgent, 1)))
  } else {
    await r.db.delete(taskDone).where(eq(taskDone.id, key))
  }
  return c.json({ ok: true })
})

careRoutes.put('/care/notes', async (c) => {
  const r = await requireEditor(c)
  if (r instanceof Response) return r
  const body = await c.req.json().catch(() => ({}))
  if (!isDate(body.date)) return c.json({ error: 'invalid' }, 400)
  const key = `${r.me.family_id}_${body.date}`
  const text = str(body.text, 3000)
  await r.db
    .insert(dayNotes)
    .values({ id: key, family_id: r.me.family_id, date: body.date, text, member_id: r.me.id })
    .onConflictDoUpdate({ target: dayNotes.id, set: { text, member_id: r.me.id, updated_at: new Date() } })
  return c.json({ ok: true })
})

// ── Shifts ───────────────────────────────────────────────────────────────────
careRoutes.get('/care/shifts', async (c) => {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  const from = c.req.query('from')
  const to = c.req.query('to')
  if (!isDate(from) || !isDate(to)) return c.json({ error: 'invalid' }, 400)
  const list = await r.db
    .select()
    .from(shifts)
    .where(and(eq(shifts.family_id, r.me.family_id), gte(shifts.date, from), lte(shifts.date, to)))
    .orderBy(asc(shifts.date), asc(shifts.start))
  return c.json({ shifts: list })
})

function shiftFields(body: Record<string, unknown>) {
  return {
    date: body.date,
    start: body.start,
    end: body.end,
    title: str(body.title, 80),
    kind: body.kind,
    note: str(body.note, 200),
    for_name: str(body.for_name, 60),
    caregiver_id: typeof body.caregiver_id === 'string' ? body.caregiver_id : null,
  }
}

careRoutes.post('/care/shifts', async (c) => {
  const r = await requireEditor(c)
  if (r instanceof Response) return r
  const f = shiftFields(await c.req.json().catch(() => ({})))
  if (!isDate(f.date) || !isTime(f.start) || !isTime(f.end) || !f.title || !SHIFT_KINDS.includes(f.kind as string)) {
    return c.json({ error: 'invalid', message: 'Completa el día, las horas y el nombre del turno.' }, 400)
  }
  await r.db.insert(shifts).values({
    id: id(),
    family_id: r.me.family_id,
    created_by: r.me.id,
    ...f,
    date: f.date,
    start: f.start,
    end: f.end,
    kind: f.kind as string,
  })
  return c.json({ ok: true })
})

careRoutes.patch('/care/shifts/:id', async (c) => {
  const r = await requireEditor(c)
  if (r instanceof Response) return r
  const body = await c.req.json().catch(() => ({}))
  const patch: Partial<typeof shifts.$inferInsert> = {}
  if (isDate(body.date)) patch.date = body.date
  if (isTime(body.start)) patch.start = body.start
  if (isTime(body.end)) patch.end = body.end
  if (typeof body.caregiver_id === 'string') patch.caregiver_id = body.caregiver_id
  if (typeof body.title === 'string' && str(body.title, 80)) patch.title = str(body.title, 80)
  if (typeof body.note === 'string') patch.note = str(body.note, 200)
  await r.db.update(shifts).set(patch).where(and(eq(shifts.id, c.req.param('id')), eq(shifts.family_id, r.me.family_id)))
  return c.json({ ok: true })
})

careRoutes.delete('/care/shifts/:id', async (c) => {
  const r = await requireEditor(c)
  if (r instanceof Response) return r
  await r.db.delete(shifts).where(and(eq(shifts.id, c.req.param('id')), eq(shifts.family_id, r.me.family_id)))
  return c.json({ ok: true })
})

// ── Messages ─────────────────────────────────────────────────────────────────
careRoutes.get('/care/messages', async (c) => {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  await checkLate(c, r.db, r.me.family_id)
  const list = await r.db
    .select()
    .from(messages)
    .where(eq(messages.family_id, r.me.family_id))
    .orderBy(desc(messages.created_at))
    .limit(150)
  return c.json({ messages: list.reverse() })
})

careRoutes.post('/care/messages', async (c) => {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  const body = await c.req.json().catch(() => ({}))
  const text = str(body.text, 2000)
  if (!text) return c.json({ error: 'invalid', message: 'Escribe un mensaje.' }, 400)
  const row = {
    id: id(),
    family_id: r.me.family_id,
    member_id: r.me.id,
    text,
    urgent: body.urgent ? 1 : 0,
    reactions: {},
  }
  await r.db.insert(messages).values(row)
  await r.db.update(familyMembers).set({ last_read_at: new Date() }).where(eq(familyMembers.id, r.me.id))
  return c.json({ ok: true })
})

careRoutes.post('/care/messages/:id/react', async (c) => {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  const body = await c.req.json().catch(() => ({}))
  const emoji = str(body.emoji, 8)
  if (!['❤️', '👍', '🙏', '😊'].includes(emoji)) return c.json({ error: 'invalid' }, 400)
  const [msg] = await r.db
    .select()
    .from(messages)
    .where(and(eq(messages.id, c.req.param('id')), eq(messages.family_id, r.me.family_id)))
  if (!msg) return c.json({ error: 'not_found' }, 404)
  const reactions = { ...((msg.reactions ?? {}) as Record<string, string[]>) }
  const who = new Set(reactions[emoji] ?? [])
  if (who.has(r.me.id)) who.delete(r.me.id)
  else who.add(r.me.id)
  reactions[emoji] = [...who]
  if (reactions[emoji].length === 0) delete reactions[emoji]
  await r.db.update(messages).set({ reactions }).where(eq(messages.id, msg.id))
  return c.json({ ok: true })
})

careRoutes.delete('/care/messages/:id', async (c) => {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  await r.db
    .delete(messages)
    .where(and(eq(messages.id, c.req.param('id')), eq(messages.family_id, r.me.family_id), eq(messages.member_id, r.me.id)))
  return c.json({ ok: true })
})

// ── Expenses ─────────────────────────────────────────────────────────────────
careRoutes.get('/care/expenses', async (c) => {
  const r = await requireMember(c)
  if (r instanceof Response) return r
  const from = c.req.query('from')
  if (!isDate(from)) return c.json({ error: 'invalid' }, 400)
  const list = await r.db
    .select()
    .from(expenses)
    .where(and(eq(expenses.family_id, r.me.family_id), gte(expenses.date, from)))
    .orderBy(desc(expenses.date), desc(expenses.created_at))
  return c.json({ expenses: list })
})

careRoutes.post('/care/expenses', async (c) => {
  const r = await requireEditor(c)
  if (r instanceof Response) return r
  const body = await c.req.json().catch(() => ({}))
  const amount = Math.round(Number(body.amount_cents))
  const concept = str(body.concept, 80)
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) return c.json({ error: 'invalid', message: 'Escribe un importe válido.' }, 400)
  if (!concept || !EXPENSE_CATEGORIES.includes(body.category) || !isDate(body.date)) {
    return c.json({ error: 'invalid', message: 'Completa el concepto, la categoría y la fecha.' }, 400)
  }
  let receiptKey: string | null = null
  if (typeof body.receiptBase64 === 'string' && body.receiptBase64.length > 0) {
    const bytes = Uint8Array.from(atob(body.receiptBase64), (ch) => ch.charCodeAt(0))
    if (bytes.byteLength > 4_000_000) return c.json({ error: 'too_large', message: 'La foto del recibo es demasiado grande.' }, 400)
    receiptKey = `receipts/${r.me.family_id}/${id()}.jpg`
    await new Storage(c.env).put('storage', receiptKey, bytes, { httpMetadata: { contentType: 'image/jpeg' } })
  }
  const memberIds = await r.db.select({ id: familyMembers.id }).from(familyMembers).where(eq(familyMembers.family_id, r.me.family_id))
  const payer = typeof body.member_id === 'string' && memberIds.some((m) => m.id === body.member_id) ? body.member_id : r.me.id
  await r.db.insert(expenses).values({
    id: id(),
    family_id: r.me.family_id,
    member_id: payer,
    amount_cents: amount,
    category: body.category,
    concept,
    place: str(body.place, 80),
    date: body.date,
    receipt_key: receiptKey,
  })
  return c.json({ ok: true })
})

careRoutes.delete('/care/expenses/:id', async (c) => {
  const r = await requireEditor(c)
  if (r instanceof Response) return r
  const [row] = await r.db
    .select()
    .from(expenses)
    .where(and(eq(expenses.id, c.req.param('id')), eq(expenses.family_id, r.me.family_id)))
  if (!row) return c.json({ ok: true })
  if (row.receipt_key) await new Storage(c.env).delete('storage', row.receipt_key)
  await r.db.delete(expenses).where(inArray(expenses.id, [row.id]))
  return c.json({ ok: true })
})
