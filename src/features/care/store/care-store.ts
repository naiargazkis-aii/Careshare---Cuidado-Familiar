import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { DayNote, Dependent, Expense, Family, FamilyPayload, Member, Message, Shift, Task } from '@/features/care/types/care';
import { addDays, todayKey } from '@/features/care/utils/dates';
import { zustandStorage } from '@/lib/storage';
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '@/utils/api';

interface DayTasks {
  tasks: Task[];
  note: DayNote | null;
}

export interface NewTask {
  title: string;
  time: string;
  category: Task['category'];
  detail: string;
  for_name: string;
  place: string;
  assignee_id: string | null;
  daily: boolean;
  date?: string;
}

export interface ShiftInput {
  date: string;
  start: string;
  end: string;
  title: string;
  kind: Shift['kind'];
  note: string;
  for_name: string;
  caregiver_id: string | null;
}

export interface ExpenseInput {
  amount_cents: number;
  category: Expense['category'];
  concept: string;
  place: string;
  date: string;
  receiptBase64?: string;
  member_id?: string;
}

interface CareState {
  /** undefined = not loaded yet; null = signed in but in no family. */
  family: Family | null | undefined;
  me: Member | null;
  members: Member[];
  dependents: Dependent[];
  unread: number;
  days: Record<string, DayTasks>;
  shifts: Shift[];
  messages: Message[];
  expenses: Expense[];

  reset: () => void;
  loadFamily: () => Promise<void>;
  loadTasks: (date: string) => Promise<void>;
  toggleTask: (taskID: string, date: string, done: boolean) => Promise<void>;
  addTask: (t: NewTask) => Promise<void>;
  deleteTask: (taskID: string, date: string) => Promise<void>;
  saveNote: (date: string, text: string) => Promise<void>;
  loadShifts: (from: string, to: string) => Promise<void>;
  createShift: (s: ShiftInput) => Promise<void>;
  updateShift: (id: string, s: Partial<ShiftInput>) => Promise<void>;
  deleteShift: (id: string) => Promise<void>;
  loadMessages: () => Promise<void>;
  sendMessage: (text: string, urgent: boolean) => Promise<void>;
  react: (id: string, emoji: string) => Promise<void>;
  deleteMessage: (id: string) => Promise<void>;
  markRead: () => Promise<void>;
  loadExpenses: () => Promise<void>;
  addExpense: (e: ExpenseInput) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
}

const empty = {
  family: undefined,
  me: null,
  members: [],
  dependents: [],
  unread: 0,
  days: {},
  shifts: [],
  messages: [],
  expenses: [],
};

/** Expenses are loaded for the last six months: enough for the month picker. */
export const expensesFrom = () => {
  const d = new Date();
  d.setMonth(d.getMonth() - 5, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};

export const useCareStore = create<CareState>()(
  persist(
    (set, get) => ({
      ...empty,

      reset: () => set({ ...empty, family: undefined }),

      loadFamily: async () => {
        const r = await apiGet<FamilyPayload>(`/care/family?tz=${new Date().getTimezoneOffset()}`);
        if (!r.family) {
          set({ ...empty, family: null });
          return;
        }
        set({
          family: r.family,
          me: r.me ?? null,
          members: r.members ?? [],
          dependents: r.dependents ?? [],
          unread: r.unread ?? 0,
        });
      },

      loadTasks: async (date) => {
        const r = await apiGet<DayTasks>(`/care/tasks?date=${date}`);
        set({ days: { ...get().days, [date]: r } });
      },

      toggleTask: async (taskID, date, done) => {
        const me = get().me;
        const day = get().days[date];
        if (day) {
          const tasks = day.tasks.map((t) =>
            t.id === taskID ? { ...t, done_by: done ? (me?.id ?? null) : null, done_at: done ? new Date().toISOString() : null } : t,
          );
          set({ days: { ...get().days, [date]: { ...day, tasks } } });
        }
        try {
          await apiPost(`/care/tasks/${taskID}/toggle`, { date, done });
        } finally {
          await get()
            .loadTasks(date)
            .catch(() => undefined);
        }
      },

      addTask: async (t) => {
        await apiPost('/care/tasks', t);
        await get().loadTasks(t.date ?? todayKey());
      },

      deleteTask: async (taskID, date) => {
        await apiDelete(`/care/tasks/${taskID}`);
        await get().loadTasks(date);
      },

      saveNote: async (date, text) => {
        await apiPut('/care/notes', { date, text });
        await get().loadTasks(date);
      },

      loadShifts: async (from, to) => {
        const r = await apiGet<{ shifts: Shift[] }>(`/care/shifts?from=${from}&to=${to}`);
        const outside = get().shifts.filter((s) => s.date < from || s.date > to);
        set({ shifts: [...outside, ...r.shifts] });
      },

      createShift: async (s) => {
        await apiPost('/care/shifts', s);
        await get().loadShifts(addDays(s.date, -45), addDays(s.date, 45));
      },

      updateShift: async (id, s) => {
        await apiPatch(`/care/shifts/${id}`, s);
        const date = s.date ?? get().shifts.find((x) => x.id === id)?.date ?? todayKey();
        await get().loadShifts(addDays(date, -45), addDays(date, 45));
      },

      deleteShift: async (id) => {
        await apiDelete(`/care/shifts/${id}`);
        set({ shifts: get().shifts.filter((s) => s.id !== id) });
      },

      loadMessages: async () => {
        const r = await apiGet<{ messages: Message[] }>(`/care/messages?tz=${new Date().getTimezoneOffset()}`);
        set({ messages: r.messages });
      },

      sendMessage: async (text, urgent) => {
        await apiPost('/care/messages', { text, urgent });
        set({ unread: 0 });
        await get().loadMessages();
      },

      react: async (id, emoji) => {
        const me = get().me;
        if (me) {
          set({
            messages: get().messages.map((m) => {
              if (m.id !== id) return m;
              const who = m.reactions[emoji] ?? [];
              const next = who.includes(me.id) ? who.filter((x) => x !== me.id) : [...who, me.id];
              return { ...m, reactions: { ...m.reactions, [emoji]: next } };
            }),
          });
        }
        await apiPost(`/care/messages/${id}/react`, { emoji });
      },

      deleteMessage: async (id) => {
        await apiDelete(`/care/messages/${id}`);
        set({ messages: get().messages.filter((m) => m.id !== id) });
      },

      markRead: async () => {
        set({ unread: 0 });
        await apiPost('/care/me/read', {});
      },

      loadExpenses: async () => {
        const r = await apiGet<{ expenses: Expense[] }>(`/care/expenses?from=${expensesFrom()}`);
        set({ expenses: r.expenses });
      },

      addExpense: async (e) => {
        await apiPost('/care/expenses', e);
        await get().loadExpenses();
      },

      deleteExpense: async (id) => {
        await apiDelete(`/care/expenses/${id}`);
        set({ expenses: get().expenses.filter((x) => x.id !== id) });
      },
    }),
    {
      name: 'care-cache',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (s) => ({
        family: s.family,
        me: s.me,
        members: s.members,
        dependents: s.dependents,
        unread: s.unread,
        days: s.days,
        shifts: s.shifts,
        messages: s.messages,
        expenses: s.expenses,
      }),
    },
  ),
);

export function useCanEdit(): boolean {
  return useCareStore((s) => s.me?.role !== 'visualizador');
}

export function useIsAdmin(): boolean {
  return useCareStore((s) => s.me?.role === 'admin');
}
