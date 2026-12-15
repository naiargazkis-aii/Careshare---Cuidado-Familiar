import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { IconBubble } from '@/components/care/icon-bubble';
import { T } from '@/components/t';
import { fadeIn } from '@/lib/motion';

/** Shown once every task of the day is ticked: the one celebration. */
export function AllDone({ name }: { name: string }) {
  return (
    <Animated.View entering={fadeIn}>
      <View className="flex-row items-center gap-3 rounded-3xl bg-sage-soft px-4 py-4">
        <IconBubble icon="party-popper" tone="sage" solid size="md" />
        <View className="flex-1">
          <T w="heavy" className="text-base text-sage">
            ¡Todo hecho por hoy!
          </T>
          <T className="text-xs text-muted">{name} queda en buenas manos. Gracias por estar.</T>
        </View>
      </View>
    </Animated.View>
  );
}
