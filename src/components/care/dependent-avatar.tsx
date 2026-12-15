import { View } from 'react-native';

import { Image } from '@/components/image';
import { T } from '@/components/t';
import { cn } from '@/lib/cn';
import { API_URL } from '@/lib/auth';
import { useBearer } from '@/features/care/hooks/use-bearer';
import type { Dependent } from '@/features/care/types/care';
import { initials } from '@/features/care/utils/look';

const PORTRAITS = {
  mama: require('../../../assets/images/mama.png'),
  papa: require('../../../assets/images/papa.png'),
} as const;

interface DependentAvatarProps {
  dependent: Pick<Dependent, 'name' | 'photo'> | undefined;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Show the small green "online" dot from the design. */
  dot?: boolean;
}

const BOX = {
  sm: 'size-8',
  md: 'size-12',
  lg: 'size-14',
  xl: 'size-24',
} as const;

/** The person the family cares for: their own photo, or a warm portrait until one is added. */
export function DependentAvatar({ dependent, size = 'md', dot }: DependentAvatarProps) {
  const token = useBearer();
  const photo = dependent?.photo ?? null;
  const portrait = photo === 'mama' || photo === 'papa' ? PORTRAITS[photo] : null;
  const remote =
    photo?.startsWith('file:') && token
      ? {
          uri: `${API_URL}/care/files/${photo.slice(5)}`,
          headers: { Authorization: `Bearer ${token}` },
        }
      : null;
  const source = portrait ?? remote;
  return (
    <View className={cn('relative', BOX[size])}>
      {source ? (
        <Image source={source} className={cn('rounded-full bg-peach', BOX[size])} contentFit="cover" transition={150} />
      ) : (
        <View className={cn('items-center justify-center rounded-full bg-peach-strong', BOX[size])}>
          <T w="heavy" className="text-base text-coral">
            {initials(dependent?.name ?? '?')}
          </T>
        </View>
      )}
      {dot ? <View className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-surface bg-sage" /> : null}
    </View>
  );
}
