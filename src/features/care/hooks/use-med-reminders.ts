import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useCareStore } from '@/features/care/store/care-store';
import { useRemindersStore } from '@/features/care/store/reminders-store';
import { addDays, todayKey } from '@/features/care/utils/dates';
import { cancelReminders, syncReminders } from '@/features/care/utils/reminders';

/** Keeps today's and tomorrow's medication reminders on this phone in step with the family's tasks and shifts. */
export function useMedReminders(): void {
  const enabled = useRemindersStore((s) => s.enabled);
  const meID = useCareStore((s) => s.me?.id);
  const days = useCareStore((s) => s.days);
  const shifts = useCareStore((s) => s.shifts);
  const today = todayKey();
  const tomorrow = addDays(today, 1);

  useEffect(() => {
    if (!enabled || !meID) return;
    const refresh = () => {
      const { loadTasks, loadShifts } = useCareStore.getState();
      const t = todayKey();
      Promise.all([loadTasks(t), loadTasks(addDays(t, 1)), loadShifts(t, addDays(t, 1))]).catch(() => undefined);
    };
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [enabled, meID]);

  const todayTasks = days[today]?.tasks;
  const tomorrowTasks = days[tomorrow]?.tasks;

  useEffect(() => {
    if (!enabled) {
      cancelReminders().catch(() => undefined);
      return;
    }
    if (!meID) return;
    const items = [
      ...(todayTasks ?? []).map((task) => ({ task, date: today })),
      ...(tomorrowTasks ?? []).map((task) => ({ task, date: tomorrow })),
    ];
    syncReminders(items, shifts, meID).catch(() => undefined);
  }, [enabled, meID, todayTasks, tomorrowTasks, shifts, today, tomorrow]);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const data = r.notification.request.content.data as { taskID?: string; date?: string } | undefined;
      if (data?.taskID && data.date) router.push({ pathname: '/tarea/[id]', params: { id: data.taskID, date: data.date } });
    });
    return () => sub.remove();
  }, []);
}
