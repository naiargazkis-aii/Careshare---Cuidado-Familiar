import { View } from 'react-native';

import { IconBubble } from '@/components/care/icon-bubble';
import { PillButton } from '@/components/care/pill-button';
import { SoftCard } from '@/components/care/soft-card';
import { T } from '@/components/t';
import { useRemindersToggle } from '@/features/care/hooks/use-reminders-toggle';
import { useRemindersStore } from '@/features/care/store/reminders-store';

/** Invites this phone to remind its owner of the medications they have to give. */
export function RemindersCard() {
  const { enabled, busy, setOn } = useRemindersToggle();
  const dismissed = useRemindersStore((s) => s.dismissed);
  const dismiss = useRemindersStore((s) => s.dismiss);
  if (enabled || dismissed) return null;

  return (
    <SoftCard className="gap-3 bg-sage-soft">
      <View className="flex-row items-center gap-3">
        <IconBubble icon="bell-ring-outline" tone="sage" size="md" />
        <View className="flex-1 gap-0.5">
          <T w="heavy" className="text-base">
            Recordatorios de medicación
          </T>
          <T className="text-xs text-muted">
            Te avisamos en el móvil a la hora de cada medicación que te toque, por tarea o por turno. Puedes cambiarlo en Mi familia.
          </T>
        </View>
      </View>
      <View className="flex-row gap-2">
        <PillButton variant="solid" label="Activar recordatorios" loading={busy} onPress={() => setOn(true).finally(dismiss)} />
      </View>
    </SoftCard>
  );
}
