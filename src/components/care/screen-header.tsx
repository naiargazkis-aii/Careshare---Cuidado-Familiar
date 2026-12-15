import { router } from 'expo-router';
import { View } from 'react-native';

import { Image } from '@/components/image';
import { Pressable } from '@/components/pressable';
import { T } from '@/components/t';
import { MemberAvatar } from '@/components/care/member-avatar';
import { useCareStore } from '@/features/care/store/care-store';

const ART = require('@/assets/images/family.png');

interface ScreenHeaderProps {
  title: string;
  subtitle: string;
}

/** The warm header every tab shares: title, a soft subtitle and the family illustration. */
export function ScreenHeader({ title, subtitle }: ScreenHeaderProps) {
  const me = useCareStore((s) => s.me);
  return (
    <View className="flex-row items-end justify-between">
      <View className="flex-1 gap-1 pb-3">
        <T w="heavy" className="text-2xl" numberOfLines={1} adjustsFontSizeToFit>
          {title}
        </T>
        <T className="text-base text-muted">{subtitle}</T>
      </View>
      <View className="relative">
        <Image source={ART} className="h-22 w-32" contentFit="contain" />
        <Pressable
          onPress={() => router.push('/perfil')}
          className="absolute -left-4 top-0"
          accessibilityLabel="Tu perfil y la familia"
          hitSlop={8}
        >
          <View className="rounded-full border-2 border-background">
            <MemberAvatar member={me ?? undefined} size="sm" />
          </View>
        </Pressable>
      </View>
    </View>
  );
}
