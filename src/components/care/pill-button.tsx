import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from 'heroui-native';
import { ActivityIndicator, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { RowChevron } from '@/components/list-row';
import { T } from '@/components/t';
import { cn } from '@/lib/cn';

interface PillButtonProps {
  label: string;
  onPress: () => void;
  /** soft: peach pill with coral text. solid: the coral call to action. */
  variant?: 'soft' | 'solid' | 'ghost';
  chevron?: boolean;
  plus?: boolean;
  loading?: boolean;
  disabled?: boolean;
  wide?: boolean;
}

export function PillButton({ label, onPress, variant = 'soft', chevron, plus, loading, disabled, wide }: PillButtonProps) {
  const solid = variant === 'solid';
  const accent = useThemeColor('accent');
  return (
    <Pressable onPress={onPress} isDisabled={disabled || loading} className={wide ? 'w-full' : undefined}>
      <View
        className={cn(
          'flex-row items-center justify-center gap-2 rounded-full',
          wide ? 'py-4' : 'px-4 py-2',
          solid ? 'bg-coral shadow-sm' : variant === 'soft' ? 'bg-peach' : 'bg-surface-secondary',
          disabled ? 'opacity-50' : null,
        )}
      >
        {plus ? (
          <View className="size-6 items-center justify-center rounded-full bg-white">
            <Ionicons name="add" size={18} color={accent} />
          </View>
        ) : null}
        {loading ? <ActivityIndicator color={solid ? 'white' : undefined} /> : null}
        <T
          w="strong"
          className={cn(wide ? 'text-base' : 'text-xs', solid ? 'text-white' : variant === 'soft' ? 'text-coral' : 'text-foreground')}
        >
          {label}
        </T>
        {chevron ? <RowChevron tone="accent" /> : null}
      </View>
    </Pressable>
  );
}
