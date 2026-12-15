import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { withUniwind } from 'uniwind';

import { MemberAvatar } from '@/components/care/member-avatar';
import { Pressable } from '@/components/pressable';
import { T } from '@/components/t';
import { cn } from '@/lib/cn';
import { fadeIn } from '@/lib/motion';
import { confirmDelete } from '@/lib/confirm';
import { useCareStore } from '@/features/care/store/care-store';
import { SYSTEM_MEMBER, type Message } from '@/features/care/types/care';
import { clockOf } from '@/features/care/utils/dates';

const Icon = withUniwind(MaterialCommunityIcons);
export const EMOJIS = ['❤️', '👍', '🙏', '😊'];

interface MessageBubbleProps {
  message: Message;
  picking: boolean;
  onLongPress: () => void;
  onPicked: () => void;
}

export function MessageBubble({ message, picking, onLongPress, onPicked }: MessageBubbleProps) {
  const me = useCareStore((s) => s.me);
  const author = useCareStore((s) => s.members.find((m) => m.id === message.member_id));
  const react = useCareStore((s) => s.react);
  const remove = useCareStore((s) => s.deleteMessage);
  const mine = message.member_id === me?.id;
  const automatic = message.member_id === SYSTEM_MEMBER;
  const urgent = message.urgent > 0;
  const reactions = Object.entries(message.reactions ?? {}).filter(([, who]) => who.length > 0);

  const pick = (emoji: string) => {
    react(message.id, emoji).catch(() => undefined);
    onPicked();
  };

  return (
    <View className={cn('flex-row gap-2', mine ? 'justify-end' : null)}>
      {mine ? null : automatic ? (
        <View className="size-10 items-center justify-center rounded-full bg-peach">
          <Icon name="pill" size={20} colorClassName="accent-coral" />
        </View>
      ) : (
        <MemberAvatar member={author} size="md" />
      )}
      <View className={cn('max-w-4/5 gap-1', mine ? 'items-end' : 'items-start')}>
        <View className="flex-row items-baseline gap-2">
          {mine ? null : (
            <T w="heavy" className="text-sm">
              {automatic ? 'Aviso de medicación' : (author?.name ?? 'Familiar')}
            </T>
          )}
          <T className="text-xs text-muted">{clockOf(message.created_at)}</T>
        </View>
        <Pressable onLongPress={onLongPress} onPress={picking ? onPicked : undefined} delayLongPress={300}>
          <View
            className={cn(
              'gap-1 rounded-3xl px-4 py-2.5',
              urgent ? 'border border-coral bg-peach' : mine ? 'bg-lavender-soft' : 'bg-surface-secondary',
            )}
          >
            {urgent ? (
              <View className="flex-row items-center gap-1">
                <Icon name="alert-circle" size={14} colorClassName="accent-coral" />
                <T w="heavy" className="text-xs text-coral">
                  Aviso urgente
                </T>
              </View>
            ) : null}
            <T className="text-base">{message.text}</T>
          </View>
        </Pressable>
        {reactions.length > 0 ? (
          <View className="flex-row gap-1.5">
            {reactions.map(([emoji, who]) => {
              const on = !!me && who.includes(me.id);
              return (
                <Pressable key={emoji} onPress={() => pick(emoji)}>
                  <View className={cn('flex-row items-center gap-1 rounded-full px-2.5 py-1', on ? 'bg-peach' : 'bg-surface-secondary')}>
                    <T className="text-sm">{emoji}</T>
                    <T w="strong" className="text-xs text-muted">
                      {who.length}
                    </T>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {picking ? (
          <Animated.View
            entering={fadeIn}
            className="flex-row items-center gap-1 rounded-full border border-border bg-surface px-2 py-1 shadow-sm"
          >
            {EMOJIS.map((e) => (
              <Pressable key={e} onPress={() => pick(e)} accessibilityLabel={`Reaccionar ${e}`}>
                <T className="px-1.5 py-0.5 text-xl">{e}</T>
              </Pressable>
            ))}
            {mine ? (
              <Pressable
                accessibilityLabel="Eliminar mensaje"
                onPress={() => {
                  onPicked();
                  confirmDelete({
                    title: '¿Eliminar este mensaje?',
                    message: 'Desaparecerá para toda la familia.',
                    onConfirm: () => remove(message.id).catch(() => undefined),
                  });
                }}
              >
                <View className="px-1.5">
                  <Icon name="trash-can-outline" size={20} colorClassName="accent-danger" />
                </View>
              </Pressable>
            ) : null}
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}
