import { View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { RowChevron } from '@/components/list-row';
import { T } from '@/components/t';
import { IconBubble } from '@/components/care/icon-bubble';

interface AlertBannerProps {
  title: string;
  text: string;
  onPress?: () => void;
}

/** The peach "!" banner from the design: urgent alerts and gentle reminders. */
export function AlertBanner({ title, text, onPress }: AlertBannerProps) {
  const body = (
    <View className="flex-row items-center gap-3 rounded-3xl bg-peach px-4 py-4">
      <IconBubble icon="exclamation-thick" tone="coral" solid size="md" />
      <View className="flex-1 gap-0.5">
        <T w="strong" className="text-base">
          {title}
        </T>
        <T className="text-xs text-muted" numberOfLines={3}>
          {text}
        </T>
      </View>
      {onPress ? <RowChevron /> : null}
    </View>
  );
  if (!onPress) return body;
  return <Pressable onPress={onPress}>{body}</Pressable>;
}
