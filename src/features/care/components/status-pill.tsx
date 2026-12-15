import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';
import { withUniwind } from 'uniwind';

import { T } from '@/components/t';
import { cn } from '@/lib/cn';
import type { DependentStatus } from '@/features/care/types/care';
import { STATUS_LOOK, TONE } from '@/features/care/utils/look';

const Icon = withUniwind(MaterialCommunityIcons);

export function StatusPill({ status }: { status: DependentStatus }) {
  const look = STATUS_LOOK[status];
  const tone = TONE[look.tone];
  return (
    <View className={cn('flex-row items-center gap-1.5 rounded-full px-3 py-1.5', tone.soft)}>
      <Icon name={look.icon} size={15} colorClassName={tone.accent} />
      <T w="strong" className={cn('text-xs', tone.text)}>
        {look.label}
      </T>
    </View>
  );
}
