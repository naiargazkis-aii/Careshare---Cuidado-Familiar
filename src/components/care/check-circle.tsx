import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Presets } from 'react-native-pulsar';

import { Pressable } from '@/components/pressable';
import { durations, easings, timing } from '@/lib/motion';

interface CheckCircleProps {
  done: boolean;
  onToggle?: () => void;
  disabled?: boolean;
}

/**
 * The signature moment: tapping fills the ring with sage from the centre, the tick
 * draws in with a small pop, and a success haptic lands with it.
 */
export function CheckCircle({ done, onToggle, disabled }: CheckCircleProps) {
  const fill = useSharedValue(done ? 1 : 0);
  const pop = useSharedValue(1);

  useEffect(() => {
    fill.set(withTiming(done ? 1 : 0, done ? timing.enter : timing.exit));
  }, [done, fill]);

  const fillStyle = useAnimatedStyle(() => ({
    opacity: fill.get(),
    transform: [{ scale: 0.4 + fill.get() * 0.6 }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.get() }],
  }));

  const press = () => {
    if (disabled || !onToggle) return;
    if (!done) {
      Presets.System.notificationSuccess();
      pop.set(
        withSequence(
          withTiming(1.18, { duration: durations.fast, easing: easings.enter }),
          withTiming(1, { duration: durations.base, easing: easings.move }),
        ),
      );
    }
    onToggle();
  };

  return (
    <Pressable onPress={press} isDisabled={disabled} hitSlop={10} accessibilityRole="checkbox" accessibilityState={{ checked: done }}>
      <Animated.View style={ringStyle} className="size-6 items-center justify-center rounded-full border-2 border-border">
        <Animated.View style={fillStyle} className="absolute size-6 items-center justify-center rounded-full bg-sage">
          <Ionicons name="checkmark" size={15} color="white" />
        </Animated.View>
        <View />
      </Animated.View>
    </Pressable>
  );
}
