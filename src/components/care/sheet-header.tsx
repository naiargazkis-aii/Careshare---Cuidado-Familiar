import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useThemeColor } from 'heroui-native';
import { View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { T } from '@/components/t';

interface SheetHeaderProps {
  title: string;
  subtitle?: string;
  /** "back" draws a chevron (pushed screen); "close" an x (modal sheet). */
  kind?: 'back' | 'close';
}

export function SheetHeader({ title, subtitle, kind = 'close' }: SheetHeaderProps) {
  const fg = useThemeColor('foreground');
  const icon = kind === 'back' ? 'chevron-back' : 'close';
  return (
    <View className="gap-3">
      <View className={kind === 'back' ? 'flex-row' : 'flex-row justify-end'}>
        <Pressable onPress={() => router.back()} accessibilityLabel={kind === 'back' ? 'Volver' : 'Cerrar'} hitSlop={10}>
          <View className="size-9 items-center justify-center rounded-full bg-surface-secondary">
            <Ionicons name={icon} size={20} color={fg} />
          </View>
        </Pressable>
      </View>
      <View className="gap-1">
        <T w="heavy" className="text-2xl">
          {title}
        </T>
        {subtitle ? <T className="text-sm text-muted">{subtitle}</T> : null}
      </View>
    </View>
  );
}
