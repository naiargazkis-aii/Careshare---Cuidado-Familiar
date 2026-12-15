import { View } from 'react-native';

import { IconBubble } from '@/components/care/icon-bubble';
import { Pressable } from '@/components/pressable';
import { RowChevron } from '@/components/list-row';
import { T } from '@/components/t';
import { cn } from '@/lib/cn';
import { TONE, type IconName, type Tone } from '@/features/care/utils/look';

interface TileProps {
  icon: IconName;
  tone: Tone;
  title: string;
  text: string;
  onPress: () => void;
  /** row: icon beside the text (Aviso rápido); otherwise stacked (Chat familiar). */
  row?: boolean;
}

/** The soft tinted shortcut tiles under the main cards. */
export function Tile({ icon, tone, title, text, onPress, row }: TileProps) {
  return (
    <Pressable onPress={onPress} className="flex-1">
      <View className={cn('flex-1 gap-2 rounded-3xl p-4', TONE[tone].soft, row ? 'flex-row items-center gap-3' : null)}>
        <IconBubble icon={icon} tone={tone} solid={!row} size="md" />
        <View className="flex-1 flex-row items-center gap-1">
          <View className="flex-1 gap-0.5">
            <T w="heavy" className={cn('text-sm', row ? TONE[tone].text : null)}>
              {title}
            </T>
            <T className="text-xs text-muted">{text}</T>
          </View>
          <RowChevron />
        </View>
      </View>
    </Pressable>
  );
}
