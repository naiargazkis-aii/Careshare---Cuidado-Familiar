import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from 'heroui-native';
import { View } from 'react-native';

import { SoftCard } from '@/components/care/soft-card';

import { Pressable } from '@/components/pressable';
import { T } from '@/components/t';
import { cn } from '@/lib/cn';
import { WEEK_SHORT, fromKey, monthGrid, monthTitle, todayKey } from '@/features/care/utils/dates';
import { TONE, MEMBER_TONE } from '@/features/care/utils/look';
import type { MemberColor } from '@/features/care/types/care';

interface MonthGridProps {
  year: number;
  month: number;
  /** Days to draw: a month, or a single week. */
  days?: string[];
  selected: string;
  dots: Record<string, MemberColor[]>;
  onSelect: (key: string) => void;
  onPrev: () => void;
  onNext: () => void;
  title?: string;
}

export function MonthGrid({ year, month, days, selected, dots, onSelect, onPrev, onNext, title }: MonthGridProps) {
  const fg = useThemeColor('foreground');
  const cells = days ?? monthGrid(year, month);
  const today = todayKey();
  const rows = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  return (
    <SoftCard className="px-3">
      <View className="flex-row items-center justify-between px-1">
        <Pressable onPress={onPrev} hitSlop={10} accessibilityLabel="Anterior">
          <Ionicons name="caret-back" size={22} color={fg} />
        </Pressable>
        <T w="heavy" className="text-lg">
          {title ?? monthTitle(year, month)}
        </T>
        <Pressable onPress={onNext} hitSlop={10} accessibilityLabel="Siguiente">
          <Ionicons name="caret-forward" size={22} color={fg} />
        </Pressable>
      </View>
      <View className="flex-row">
        {WEEK_SHORT.map((d) => (
          <T key={d} className="flex-1 text-center text-xs text-muted">
            {d}
          </T>
        ))}
      </View>
      {rows.map((row) => (
        <View key={row[0]} className="flex-row">
          {row.map((key) => {
            const d = fromKey(key);
            const inMonth = days ? true : d.getMonth() === month;
            const on = key === selected;
            const isToday = key === today;
            const colors = (dots[key] ?? []).slice(0, 3);
            return (
              <Pressable key={key} onPress={() => onSelect(key)} className="flex-1 items-center">
                <View
                  className={cn('size-11 items-center justify-center gap-0.5 rounded-full', on ? 'bg-coral' : isToday ? 'bg-peach' : null)}
                >
                  <T
                    w={on || isToday ? 'heavy' : 'body'}
                    className={cn('text-base', on ? 'text-white' : inMonth ? 'text-foreground' : 'text-muted opacity-50')}
                  >
                    {d.getDate()}
                  </T>
                  <View className="h-1.5 flex-row gap-0.5">
                    {colors.map((c, i) => (
                      <View
                        key={i}
                        className={cn('size-1.5 rounded-full', TONE[MEMBER_TONE[c]].solid, on ? 'border border-white' : null)}
                      />
                    ))}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </SoftCard>
  );
}
