import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { zustandStorage } from '@/lib/storage';

interface RemindersState {
  /** Medication reminders on this phone. */
  enabled: boolean;
  /** The Tareas invite card was closed. */
  dismissed: boolean;
  setEnabled: (on: boolean) => void;
  dismiss: () => void;
}

export const useRemindersStore = create<RemindersState>()(
  persist(
    (set) => ({
      enabled: false,
      dismissed: false,
      setEnabled: (on) => set({ enabled: on }),
      dismiss: () => set({ dismissed: true }),
    }),
    { name: 'med-reminders', storage: createJSONStorage(() => zustandStorage) },
  ),
);
