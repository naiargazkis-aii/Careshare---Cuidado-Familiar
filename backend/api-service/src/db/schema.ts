import { pgSchema, text, integer, timestamp, jsonb, index } from 'drizzle-orm/pg-core';

// api-service tables live in their own Postgres schema so the auth-service
// (which shares the tenant Neon DB) can migrate without touching api
// tables / sequences, and vice versa. The Worker connects
// with the default search_path; queries against these tables use the
// schema-qualified names emitted by drizzle.
export const apiSchema = pgSchema('api');

export const newlyMeta = apiSchema.table(
  '_newly_meta',
  {
    id: integer('id').primaryKey().generatedByDefaultAsIdentity(),
    project_id: text('project_id').notNull(),
    env: text('env').notNull(),
    template_version: text('template_version').notNull(),
  },
  (table) => ({
    projectIdIdx: index('_newly_meta_project_id_idx').on(table.project_id),
  }),
);

export type NewlyMetaRow = typeof newlyMeta.$inferSelect;
export type NewlyMetaInsert = typeof newlyMeta.$inferInsert;

export const kvEntries = apiSchema.table(
  'kv_entries',
  {
    key: text('key').primaryKey(),
    value: jsonb('value'),
    expires_at: timestamp('expires_at', { withTimezone: true }),
  },
  (table) => ({
    expiresAtIdx: index('kv_entries_expires_at_idx').on(table.expires_at),
  }),
);

export type KvEntriesRow = typeof kvEntries.$inferSelect;
export type KvEntriesInsert = typeof kvEntries.$inferInsert;

// App access (src/access): who may see the app's private areas. Roles are free-form
// strings the app picks; 'admin' is the one that manages access.
export const appMembers = apiSchema.table('app_members', {
  user_id: text('user_id').primaryKey(),
  role: text('role').notNull(),
  added_by: text('added_by'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const appInvites = apiSchema.table('app_invites', {
  id: text('id').primaryKey(),
  token_hash: text('token_hash').notNull().unique(),
  role: text('role').notNull(),
  // Null when Newly sent it (an admin invite the owner asked for).
  created_by: text('created_by'),
  // Who it was emailed to, for display only: access never matches on email.
  email: text('email'),
  expires_at: timestamp('expires_at', { withTimezone: true }).notNull(),
  max_uses: integer('max_uses').notNull().default(1),
  uses: integer('uses').notNull().default(0),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const appJoinRequests = apiSchema.table('app_join_requests', {
  id: text('id').primaryKey(),
  user_id: text('user_id').notNull().unique(),
  note: text('note'),
  status: text('status', { enum: ['pending', 'approved', 'declined'] }).notNull().default('pending'),
  role: text('role'),
  decided_by: text('decided_by'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  decided_at: timestamp('decided_at', { withTimezone: true }),
});

// Nonces of the platform's signed requests: the primary key makes each request single-use.
export const appPlatformNonces = apiSchema.table('app_platform_nonces', {
  nonce: text('nonce').primaryKey(),
  used_at: timestamp('used_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── Cuidado Familiar ─────────────────────────────────────────────────────────
export const families = apiSchema.table('families', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  invite_code: text('invite_code').notNull().unique(),
  created_by: text('created_by').notNull(),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const familyMembers = apiSchema.table(
  'family_members',
  {
    id: text('id').primaryKey(),
    family_id: text('family_id').notNull(),
    user_id: text('user_id').notNull().unique(),
    name: text('name').notNull(),
    relation: text('relation').notNull().default(''),
    role: text('role').notNull(),
    color: text('color').notNull(),
    phone: text('phone'),
    last_read_at: timestamp('last_read_at', { withTimezone: true }).notNull().defaultNow(),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ familyIdx: index('family_members_family_idx').on(t.family_id) }),
);

export const dependents = apiSchema.table(
  'dependents',
  {
    id: text('id').primaryKey(),
    family_id: text('family_id').notNull(),
    name: text('name').notNull(),
    age: integer('age'),
    photo: text('photo'),
    status: text('status').notNull().default('bien'),
    location: text('location').notNull().default('En casa'),
    status_at: timestamp('status_at', { withTimezone: true }).notNull().defaultNow(),
    allergies: text('allergies').notNull().default(''),
    medications: text('medications').notNull().default(''),
    medical_notes: text('medical_notes').notNull().default(''),
    contacts: jsonb('contacts').notNull().default([]),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ familyIdx: index('dependents_family_idx').on(t.family_id) }),
);

export const tasks = apiSchema.table(
  'tasks',
  {
    id: text('id').primaryKey(),
    family_id: text('family_id').notNull(),
    // null = repeats every day
    date: text('date'),
    time: text('time').notNull(),
    category: text('category').notNull(),
    title: text('title').notNull(),
    detail: text('detail').notNull().default(''),
    for_name: text('for_name').notNull().default(''),
    place: text('place').notNull().default(''),
    assignee_id: text('assignee_id'),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ familyIdx: index('tasks_family_idx').on(t.family_id) }),
);

export const taskDone = apiSchema.table('task_done', {
  id: text('id').primaryKey(), // `${task_id}_${date}`
  task_id: text('task_id').notNull(),
  family_id: text('family_id').notNull(),
  date: text('date').notNull(),
  member_id: text('member_id').notNull(),
  done_at: timestamp('done_at', { withTimezone: true }).notNull().defaultNow(),
});

export const dayNotes = apiSchema.table('day_notes', {
  id: text('id').primaryKey(), // `${family_id}_${date}`
  family_id: text('family_id').notNull(),
  date: text('date').notNull(),
  text: text('text').notNull().default(''),
  member_id: text('member_id'),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const shifts = apiSchema.table(
  'shifts',
  {
    id: text('id').primaryKey(),
    family_id: text('family_id').notNull(),
    date: text('date').notNull(),
    start: text('start').notNull(),
    end: text('end').notNull(),
    title: text('title').notNull(),
    kind: text('kind').notNull(),
    note: text('note').notNull().default(''),
    for_name: text('for_name').notNull().default(''),
    caregiver_id: text('caregiver_id'),
    created_by: text('created_by').notNull(),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ familyDateIdx: index('shifts_family_date_idx').on(t.family_id, t.date) }),
);

export const messages = apiSchema.table(
  'messages',
  {
    id: text('id').primaryKey(),
    family_id: text('family_id').notNull(),
    member_id: text('member_id').notNull(),
    text: text('text').notNull(),
    urgent: integer('urgent').notNull().default(0),
    reactions: jsonb('reactions').notNull().default({}),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ familyCreatedIdx: index('messages_family_created_idx').on(t.family_id, t.created_at) }),
);

export const expenses = apiSchema.table(
  'expenses',
  {
    id: text('id').primaryKey(),
    family_id: text('family_id').notNull(),
    member_id: text('member_id').notNull(),
    amount_cents: integer('amount_cents').notNull(),
    category: text('category').notNull(),
    concept: text('concept').notNull(),
    place: text('place').notNull().default(''),
    date: text('date').notNull(),
    receipt_key: text('receipt_key'),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ familyDateIdx: index('expenses_family_date_idx').on(t.family_id, t.date) }),
);
