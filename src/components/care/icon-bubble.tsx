import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';
import { withUniwind } from 'uniwind';

import { cn } from '@/lib/cn';
import { TONE, type IconName, type Tone } from '@/features/care/utils/look';

const Icon = withUniwind(MaterialCommunityIcons);

interface IconBubbleProps {
  icon: IconName;
  tone: Tone;
  /** sm 32, md 44, lg 52 */
  size?: 'sm' | 'md' | 'lg';
  solid?: boolean;
}

const BOX = { sm: 'size-8', md: 'size-11', lg: 'size-13' } as const;
const GLYPH = { sm: 17, md: 22, lg: 26 } as const;

/** A soft tinted circle holding a line icon: the design's recurring motif. */
export function IconBubble({ icon, tone, size = 'md', solid }: IconBubbleProps) {
  const t = TONE[tone];
  return (
    <View className={cn('items-center justify-center rounded-full', BOX[size], solid ? t.solid : t.soft)}>
      <Icon name={icon} size={GLYPH[size]} colorClassName={solid ? 'accent-white' : t.accent} />
    </View>
  );
}
