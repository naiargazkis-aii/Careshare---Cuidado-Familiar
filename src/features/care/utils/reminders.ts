import * as Notifications from 'expo-notifications';
import { Alert, Linking, Platform } from 'react-native';

import type { Shift, Task } from '@/features/care/types/care';
import { fromKey, hhmm } from '@/features/care/utils/dates';

const CHANNEL = 'medicacion';
const KIND = 'med-reminder';

export interface DayTask {
  task: Task;
  date: string;
}

/** Asks for permission to notify. Explains how to turn it on when it was refused before. */
export async function askReminderPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) {
    Alert.alert(
      'Avisos desactivados',
      'Activa las notificaciones de Cuidado Familiar en los Ajustes del móvil para recibir los recordatorios.',
      [
        { text: 'Ahora no', style: 'cancel' },
        { text: 'Abrir Ajustes', onPress: () => Linking.openSettings() },
      ],
    );
    return false;
  }
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/**
 * Who has to give this medication: the task's own responsible person, otherwise
 * whoever holds a care shift ("turno") that covers its time that day.
 */
export function responsibleFor(task: Task, date: string, shifts: Shift[]): string | null {
  if (task.assignee_id) return task.assignee_id;
  const shift = shifts.find((s) => s.kind === 'turno' && s.date === date && s.start <= task.time && task.time < s.end);
  return shift?.caregiver_id ?? null;
}

function whenOf(date: string, time: string): Date {
  const d = fromKey(date);
  const [h, m] = time.split(':').map(Number);
  d.setHours(h ?? 0, m ?? 0, 0, 0);
  return d;
}

export async function cancelReminders(): Promise<void> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all.filter((n) => n.content.data?.kind === KIND).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

/** Replaces this phone's medication reminders with the pending ones that are mine. */
export async function syncReminders(items: DayTask[], shifts: Shift[], meID: string): Promise<number> {
  if (Platform.OS === 'web') return 0;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return 0;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Recordatorios de medicación',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  await cancelReminders();
  const now = Date.now();
  const mine = items.filter(
    ({ task, date }) =>
      task.category === 'medicacion' &&
      !task.done_by &&
      whenOf(date, task.time).getTime() > now &&
      responsibleFor(task, date, shifts) === meID,
  );
  await Promise.all(
    mine.map(({ task, date }) =>
      Notifications.scheduleNotificationAsync({
        identifier: `med-${task.id}-${date}`,
        content: {
          title: `Hora de la medicación: ${task.title}`,
          body: [hhmm(task.time), task.for_name, task.detail].filter(Boolean).join(' · '),
          sound: true,
          data: { kind: KIND, taskID: task.id, date },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: whenOf(date, task.time), channelId: CHANNEL },
      }),
    ),
  );
  return mine.length;
}
