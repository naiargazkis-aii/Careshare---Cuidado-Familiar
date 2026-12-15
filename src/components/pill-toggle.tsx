import { View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { T } from '@/components/t';

interface PillToggleProps<V extends string> {
  values: readonly V[];
  labels: readonly string[];
  value: V;
  onChange: (v: V) => void;
}

/** The coral pill switch from the design (Mes / Semana). */
export function PillToggle<V extends string>({ values, labels, value, onChange }: PillToggleProps<V>) {
  return (
    <View className="flex-row rounded-full bg-surface p-1 shadow-sm">
      {values.map((v, i) => {
        const on = v === value;
        return (
          <Pressable key={v} onPress={() => onChange(v)} className="flex-1">
            <View className={on ? 'items-center rounded-full bg-coral py-2' : 'items-center rounded-full py-2'}>
              <T w="strong" className={on ? 'text-sm text-white' : 'text-sm text-muted'}>
                {labels[i]}
              </T>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
