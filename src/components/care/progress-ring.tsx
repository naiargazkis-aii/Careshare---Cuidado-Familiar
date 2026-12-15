import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

import { T } from '@/components/t';
import { timing } from '@/lib/motion';

interface ProgressRingProps {
  done: number;
  total: number;
  size?: number;
}

export function ProgressRing({ done, total, size = 64 }: ProgressRingProps) {
  const sage = useCSSVariable('--color-sage') as string;
  const track = useCSSVariable('--color-track') as string;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const path = Skia.Path.Make();
  path.addCircle(size / 2, size / 2, r);
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(total === 0 ? 0 : done / total, timing.draw));
  }, [done, total, p]);
  const end = useDerivedValue(() => p.get());
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Canvas
        style={{
          position: 'absolute',
          width: size,
          height: size,
          transform: [{ rotate: '-90deg' }],
        }}
      >
        <Path path={path} style="stroke" strokeWidth={stroke} color={track} />
        <Path path={path} style="stroke" strokeWidth={stroke} strokeCap="round" color={sage} start={0} end={end} />
      </Canvas>
      <T w="heavy" className="text-base">
        {done}/{total}
      </T>
    </View>
  );
}
