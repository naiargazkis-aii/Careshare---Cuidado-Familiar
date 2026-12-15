import { ScrollView, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { T } from '@/components/t';
import { cn } from '@/lib/cn';

interface ChipOption<V extends string> {
  value: V;
  label: string;
}

interface ChipSelectProps<V extends string> {
  label?: string;
  options: ChipOption<V>[];
  value: V | null;
  onChange: (v: V) => void;
  scroll?: boolean;
}

/** A row of choice chips; the chosen one turns coral. */
export function ChipSelect<V extends string>({ label, options, value, onChange, scroll }: ChipSelectProps<V>) {
  const chips = options.map((o) => {
    const on = o.value === value;
    return (
      <Pressable key={o.value} onPress={() => onChange(o.value)}>
        <View className={cn('rounded-full border px-4 py-2', on ? 'border-coral bg-coral' : 'border-border bg-surface')}>
          <T w="strong" className={cn('text-xs', on ? 'text-white' : 'text-foreground')}>
            {o.label}
          </T>
        </View>
      </Pressable>
    );
  });
  return (
    <View className="gap-1.5">
      {label ? (
        <T w="strong" className="text-xs text-muted">
          {label}
        </T>
      ) : null}
      {scroll ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {chips}
        </ScrollView>
      ) : (
        <View className="flex-row flex-wrap gap-2">{chips}</View>
      )}
    </View>
  );
}
