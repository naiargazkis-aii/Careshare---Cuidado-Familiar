import { router } from 'expo-router';
import { View } from 'react-native';

import { IconBubble } from '@/components/care/icon-bubble';
import { MemberAvatar } from '@/components/care/member-avatar';
import { Pressable } from '@/components/pressable';
import { T } from '@/components/t';
import { cn } from '@/lib/cn';
import { useCareStore } from '@/features/care/store/care-store';
import type { Shift } from '@/features/care/types/care';
import { hhmm } from '@/features/care/utils/dates';
import { SHIFT_LOOK, TONE } from '@/features/care/utils/look';

/** One scheduled shift or event, tinted by its kind, with who covers it on the right. */
export function ShiftCard({ shift }: { shift: Shift }) {
  const look = SHIFT_LOOK[shift.kind];
  const caregiver = useCareStore((s) => s.members.find((m) => m.id === shift.caregiver_id));
  const time = shift.end ? `${hhmm(shift.start)}–${hhmm(shift.end)}` : hhmm(shift.start);
  return (
    <Pressable onPress={() => router.push({ pathname: '/nuevo-turno', params: { id: shift.id } })}>
      <View className={cn('flex-row items-center gap-3 rounded-3xl px-4 py-3', TONE[look.tone].soft)}>
        <IconBubble icon={look.icon} tone={look.tone} size="lg" />
        <View className="flex-1 gap-0.5">
          <T w="strong" className="text-base" numberOfLines={1}>
            {shift.title || look.label}
          </T>
          <T className="text-xs text-muted">{shift.for_name ? `${time} · ${shift.for_name}` : time}</T>
          {shift.note ? (
            <T className="text-xs text-muted" numberOfLines={2}>
              {shift.note}
            </T>
          ) : null}
        </View>
        <View className="items-center gap-1">
          {caregiver ? (
            <MemberAvatar member={caregiver} size="md" />
          ) : (
            <View className="size-10 items-center justify-center rounded-full border border-dashed border-coral bg-surface">
              <T w="heavy" className="text-base text-coral">
                ?
              </T>
            </View>
          )}
          <T className="text-xs text-muted" numberOfLines={1}>
            {caregiver?.name.split(' ')[0] ?? 'Sin asignar'}
          </T>
        </View>
      </View>
    </Pressable>
  );
}
