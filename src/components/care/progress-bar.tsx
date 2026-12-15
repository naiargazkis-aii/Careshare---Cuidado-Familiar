import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { cn } from '@/lib/cn';
import { timing } from '@/lib/motion';

interface ProgressBarProps {
  value: number;
  /** A bg-* class for the fill. */
  fill?: string;
  thick?: boolean;
}

export function ProgressBar({ value, fill = 'bg-sage', thick }: ProgressBarProps) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.set(withTiming(Math.max(0, Math.min(1, value)), timing.draw));
  }, [value, w]);
  const style = useAnimatedStyle(() => ({ width: `${w.get() * 100}%` }));
  return (
    <View className={cn('w-full overflow-hidden rounded-full bg-track', thick ? 'h-3' : 'h-2')}>
      <Animated.View style={style} className={cn('h-full rounded-full', fill)} />
    </View>
  );
}
