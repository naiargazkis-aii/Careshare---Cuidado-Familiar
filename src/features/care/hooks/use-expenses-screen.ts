import { useState } from 'react';

import { usePoll } from '@/features/care/hooks/use-poll';
import { useCareStore } from '@/features/care/store/care-store';
import type { ExpenseCategory } from '@/features/care/types/care';
import { monthTitle } from '@/features/care/utils/dates';

const CATS: ExpenseCategory[] = ['medicamentos', 'alimentacion', 'consultas', 'transporte'];
const monthKey = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, '0')}`;

export function useExpensesScreen() {
  const expenses = useCareStore((s) => s.expenses);
  const members = useCareStore((s) => s.members);
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  usePoll(() => useCareStore.getState().loadExpenses(), 15000);

  const key = monthKey(cursor.y, cursor.m);
  const month = expenses
    .filter((e) => e.date.startsWith(key))
    .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
  const total = month.reduce((n, e) => n + e.amount_cents, 0);

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const totals = months.map(({ y, m }) =>
    expenses.filter((e) => e.date.startsWith(monthKey(y, m))).reduce((n, e) => n + e.amount_cents, 0),
  );
  const max = Math.max(1, ...totals);
  const bars = totals.map((t) => t / max);
  const activeBar = months.findIndex((x) => x.y === cursor.y && x.m === cursor.m);

  const byPerson = members
    .map((m) => ({ member: m, cents: month.filter((e) => e.member_id === m.id).reduce((n, e) => n + e.amount_cents, 0) }))
    .filter((p) => p.cents > 0)
    .sort((a, b) => b.cents - a.cents);

  const byCategory = CATS.map((c) => ({ cat: c, cents: month.filter((e) => e.category === c).reduce((n, e) => n + e.amount_cents, 0) }));
  const pct = (c: number) => (total ? Math.round((c / total) * 100) : 0);

  return {
    title: monthTitle(cursor.y, cursor.m),
    months: months.map((x) => ({ ...x, label: monthTitle(x.y, x.m) })),
    setCursor,
    month,
    total,
    bars,
    activeBar,
    byPerson,
    byCategory,
    pct,
  };
}
