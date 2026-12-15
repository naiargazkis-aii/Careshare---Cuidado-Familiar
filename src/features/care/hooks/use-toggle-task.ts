import { Alert } from 'react-native';
import { Presets } from 'react-native-pulsar';

import { useCareStore } from '@/features/care/store/care-store';
import { errorText } from '@/features/care/utils/errors';

/** Toggles a task; finishing the day's last one plays the celebration haptic. */
export function useToggleTask() {
  const toggleTask = useCareStore((s) => s.toggleTask);
  return (taskID: string, date: string, done: boolean) => {
    const day = useCareStore.getState().days[date];
    const left = day ? day.tasks.filter((t) => !t.done_by && t.id !== taskID).length : 1;
    if (done && left === 0) setTimeout(() => Presets.fanfare(), 250);
    toggleTask(taskID, date, done).catch((e) => Alert.alert('No se pudo guardar', errorText(e)));
  };
}
