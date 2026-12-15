import { useState } from 'react';
import { Presets } from 'react-native-pulsar';

import { useRemindersStore } from '@/features/care/store/reminders-store';
import { askReminderPermission } from '@/features/care/utils/reminders';

export function useRemindersToggle() {
  const enabled = useRemindersStore((s) => s.enabled);
  const setEnabled = useRemindersStore((s) => s.setEnabled);
  const [busy, setBusy] = useState(false);

  const setOn = async (on: boolean) => {
    if (!on) {
      setEnabled(false);
      return;
    }
    setBusy(true);
    const granted = await askReminderPermission().catch(() => false);
    setBusy(false);
    if (!granted) return;
    setEnabled(true);
    Presets.System.notificationSuccess();
  };

  return { enabled, busy, setOn };
}
