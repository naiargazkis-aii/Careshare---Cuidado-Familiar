import { View } from 'react-native';

import { T } from '@/components/t';
import { cn } from '@/lib/cn';
import type { Member } from '@/features/care/types/care';
import { MEMBER_TONE, TONE, initials } from '@/features/care/utils/look';

interface MemberAvatarProps {
  member: Pick<Member, 'name' | 'color'> | undefined;
  size?: 'sm' | 'md' | 'lg';
}

const BOX = { sm: 'size-7', md: 'size-10', lg: 'size-13' } as const;
const TXT = { sm: 'text-xs', md: 'text-sm', lg: 'text-base' } as const;

/** A family member: their initials on a circle in their own color. */
export function MemberAvatar({ member, size = 'md' }: MemberAvatarProps) {
  const tone = TONE[MEMBER_TONE[member?.color ?? 'green']];
  return (
    <View className={cn('items-center justify-center rounded-full', BOX[size], tone.solid)}>
      <T w="heavy" className={cn('text-white', TXT[size])}>
        {initials(member?.name ?? '?')}
      </T>
    </View>
  );
}
