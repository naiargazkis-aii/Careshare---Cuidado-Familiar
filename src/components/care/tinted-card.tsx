import type { ReactNode } from 'react';
import { Children } from 'react';
import { View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { RowChevron } from '@/components/list-row';
import { T } from '@/components/t';
import { IconBubble } from '@/components/care/icon-bubble';
import { cn } from '@/lib/cn';
import { TONE, type IconName, type Tone } from '@/features/care/utils/look';

interface TintedCardProps {
  icon?: IconName;
  tone: Tone;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  children?: ReactNode;
}

/**
 * A white card whose header sits on a soft tint of its category (Tareas de hoy, Medicación,
 * Chat familiar). Children are rows, divided by hairlines.
 */
export function TintedCard({ icon, tone, title, subtitle, right, onPress, children }: TintedCardProps) {
  const rows = Children.toArray(children).filter(Boolean);
  const head = (
    <View className={cn('flex-row items-center gap-3 px-4 py-3', TONE[tone].soft)}>
      {icon ? <IconBubble icon={icon} tone={tone} size="md" /> : null}
      <View className="flex-1">
        <T w="heavy" className="text-lg">
          {title}
        </T>
        {subtitle ? <T className="text-xs text-muted">{subtitle}</T> : null}
      </View>
      {right ?? (onPress ? <RowChevron /> : null)}
    </View>
  );
  return (
    <View className="overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
      {onPress ? <Pressable onPress={onPress}>{head}</Pressable> : head}
      {rows.length > 0 ? (
        <View className="px-4">
          {rows.map((r, i) => (
            <View key={i}>
              {i > 0 ? <View className="h-px bg-border" /> : null}
              {r}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
