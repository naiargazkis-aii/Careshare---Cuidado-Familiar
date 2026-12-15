import { router } from 'expo-router';
import { View } from 'react-native';

import { SoftCard } from '@/components/care/soft-card';

import { DependentAvatar } from '@/components/care/dependent-avatar';
import { Pressable } from '@/components/pressable';
import { RowChevron } from '@/components/list-row';
import { T } from '@/components/t';
import { StatusPill } from '@/features/care/components/status-pill';
import { useCareStore } from '@/features/care/store/care-store';
import { clockOf, dayKeyOf, todayKey } from '@/features/care/utils/dates';
import { STATUS_LOOK } from '@/features/care/utils/look';

/** "Estado de la familia": each person cared for, where they are and how they are. */
export function FamilyStatus() {
  const dependents = useCareStore((s) => s.dependents);
  return (
    <SoftCard className="gap-2">
      <T w="heavy" className="text-lg">
        Estado de la familia
      </T>
      {dependents.map((d, i) => {
        const when = d.status_at && dayKeyOf(d.status_at) === todayKey() ? ` · ${clockOf(d.status_at)}` : '';
        return (
          <View key={d.id}>
            {i > 0 ? <View className="h-px bg-border" /> : null}
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/dependiente/[id]',
                  params: { id: d.id },
                })
              }
            >
              <View className="flex-row items-center gap-3 py-2.5">
                <DependentAvatar dependent={d} size="md" dot />
                <View className="flex-1 gap-0.5">
                  <T w="strong" className="text-base">
                    {d.name}
                  </T>
                  <T className="text-xs text-muted" numberOfLines={1}>
                    {(d.location || 'En casa') + ' · ' + STATUS_LOOK[d.status].line + when}
                  </T>
                </View>
                <StatusPill status={d.status} />
                <RowChevron />
              </View>
            </Pressable>
          </View>
        );
      })}
    </SoftCard>
  );
}
