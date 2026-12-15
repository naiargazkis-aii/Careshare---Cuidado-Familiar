import { usePoll } from '@/features/care/hooks/use-poll';
import { useCareStore } from '@/features/care/store/care-store';
import type { Task, TaskCategory } from '@/features/care/types/care';
import { longDay, todayKey } from '@/features/care/utils/dates';

const ORDER: TaskCategory[] = ['medicacion', 'comida', 'cita', 'actividad', 'higiene'];

export function useTasksScreen() {
  const today = todayKey();
  const day = useCareStore((s) => s.days[today]);
  const status = useCareStore((s) => s.dependents[0]?.status ?? 'bien');
  usePoll(() => useCareStore.getState().loadTasks(today), 15000, today);

  const tasks = day?.tasks ?? [];
  const done = tasks.filter((t) => t.done_by).length;
  const groups = ORDER.map((cat) => ({ cat, tasks: tasks.filter((t) => t.category === cat) })).filter(
    (g): g is { cat: TaskCategory; tasks: Task[] } => g.tasks.length > 0,
  );

  let headline = 'Empecemos el día';
  if (tasks.length > 0 && done === tasks.length) headline = '¡Todo hecho por hoy!';
  else if (done > 0 && done >= tasks.length / 2) headline = 'Buen progreso hoy';
  else if (done > 0) headline = 'Vamos avanzando';

  return { today, title: longDay(today), tasks, done, groups, headline, status, loaded: !!day };
}
