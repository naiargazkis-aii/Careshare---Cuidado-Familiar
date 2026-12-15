import { useState } from 'react';

import { usePoll } from '@/features/care/hooks/use-poll';
import { useCareStore } from '@/features/care/store/care-store';
import type { MemberColor } from '@/features/care/types/care';
import { addDays, fromKey, longDayNoComma, MONTHS, todayKey, toKey, weekOf } from '@/features/care/utils/dates';

export type CalendarView = 'mes' | 'semana';

export function useCalendarScreen() {
  const today = todayKey();
  const [view, setView] = useState<CalendarView>('mes');
  const [selected, setSelected] = useState(today);
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const shifts = useCareStore((s) => s.shifts);
  const members = useCareStore((s) => s.members);

  const from = toKey(new Date(cursor.y, cursor.m - 1, 20));
  const to = toKey(new Date(cursor.y, cursor.m + 1, 12));
  usePoll(() => useCareStore.getState().loadShifts(from, to), 15000, from);

  const colorOf = (id: string | null): MemberColor => members.find((m) => m.id === id)?.color ?? 'coral';
  const dots: Record<string, MemberColor[]> = {};
  for (const s of shifts) {
    const list = dots[s.date] ?? [];
    const c = colorOf(s.caregiver_id);
    if (!list.includes(c)) list.push(c);
    dots[s.date] = list;
  }

  const moveMonth = (n: number) => {
    const d = new Date(cursor.y, cursor.m + n, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };
  const week = weekOf(selected);
  const moveWeek = (n: number) => {
    const next = addDays(selected, n * 7);
    setSelected(next);
    const d = fromKey(next);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };
  const select = (key: string) => {
    setSelected(key);
    const d = fromKey(key);
    if (d.getMonth() !== cursor.m) setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };
  const goToday = () => select(today);

  const first = fromKey(week[0] ?? today);
  const last = fromKey(week[6] ?? today);
  const weekTitle =
    first.getMonth() === last.getMonth()
      ? `${first.getDate()}–${last.getDate()} ${MONTHS[last.getMonth()]?.slice(0, 3)}`
      : `${first.getDate()} ${MONTHS[first.getMonth()]?.slice(0, 3)} – ${last.getDate()} ${MONTHS[last.getMonth()]?.slice(0, 3)}`;

  const dayShifts = shifts.filter((s) => s.date === selected).sort((a, b) => a.start.localeCompare(b.start));
  return {
    view,
    setView,
    selected,
    select,
    goToday,
    isToday: selected === today,
    cursor,
    dots,
    week,
    weekTitle,
    moveMonth,
    moveWeek,
    dayShifts,
    dayTitle: longDayNoComma(selected),
  };
}
