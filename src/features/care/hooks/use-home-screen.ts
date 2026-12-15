import { useCareStore } from '@/features/care/store/care-store';
import { usePoll } from '@/features/care/hooks/use-poll';
import { addDays, hhmm, todayKey } from '@/features/care/utils/dates';
import { SYSTEM_MEMBER } from '@/features/care/types/care';

export function useHomeScreen() {
  const today = todayKey();
  const day = useCareStore((s) => s.days[today]);
  const shifts = useCareStore((s) => s.shifts);
  const messages = useCareStore((s) => s.messages);
  const members = useCareStore((s) => s.members);
  const unread = useCareStore((s) => s.unread);
  const dependents = useCareStore((s) => s.dependents);

  usePoll(
    () =>
      Promise.all([
        useCareStore.getState().loadFamily(),
        useCareStore.getState().loadTasks(today),
        useCareStore.getState().loadShifts(addDays(today, -7), addDays(today, 7)),
        useCareStore.getState().loadMessages(),
      ]),
    15000,
    today,
  );

  const tasks = day?.tasks ?? [];
  const done = tasks.filter((t) => t.done_by).length;
  const todayShifts = shifts.filter((s) => s.date === today);

  const dayAgo = Date.now() - 24 * 3600 * 1000;
  const urgent = [...messages].reverse().find((m) => m.urgent && new Date(m.created_at).getTime() > dayAgo);
  const cita = tasks.find((t) => t.category === 'cita' && !t.done_by);

  let alert: { title: string; text: string; to: '/chat' | '/tareas' } | null = null;
  if (urgent) {
    const who = members.find((m) => m.id === urgent.member_id)?.name;
    const text = urgent.member_id === SYSTEM_MEMBER ? urgent.text : `${who ?? 'Alguien'}: ${urgent.text}`;
    alert = { title: 'Alerta importante', text, to: '/chat' };
  } else if (cita) {
    const whom = cita.for_name ? ` de ${cita.for_name.toLowerCase()}` : '';
    const at = cita.place ? ` en ${cita.place}` : '';
    alert = {
      title: 'Alerta importante',
      text: `La cita${whom} es hoy a las ${hhmm(cita.time)}${at}.${cita.detail ? ' ' + cita.detail : ''}`,
      to: '/tareas',
    };
  }

  const firstName = dependents[0]?.name ?? 'Tu familiar';
  return { today, tasks, done, todayShifts, unread, alert, loaded: !!day, firstName };
}
