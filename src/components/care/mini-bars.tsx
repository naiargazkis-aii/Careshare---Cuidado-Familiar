import { View } from 'react-native';

import { cn } from '@/lib/cn';

/** Six slim columns: the last six months of spending, the chosen month darkest. */
export function MiniBars({ values, active }: { values: number[]; active?: number }) {
  const max = Math.max(1, ...values);
  return (
    <View className="h-12 flex-row items-end gap-2">
      {values.map((v, i) => {
        const h = Math.max(0.25, v / max);
        return (
          <View
            key={i}
            style={{ height: `${h * 100}%` }}
            className={cn('w-3 rounded-full', (active === undefined ? v === max && v > 0 : i === active) ? 'bg-sage' : 'bg-sage/25')}
          />
        );
      })}
    </View>
  );
}
