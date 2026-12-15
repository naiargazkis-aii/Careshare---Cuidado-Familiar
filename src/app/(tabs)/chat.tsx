import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { AlertBanner } from '@/components/care/alert-banner';
import { ScreenHeader } from '@/components/care/screen-header';
import { TintedCard } from '@/components/care/tinted-card';
import { Pressable } from '@/components/pressable';
import { T } from '@/components/t';
import { cn } from '@/lib/cn';
import { MessageBubble } from '@/features/care/components/message-bubble';
import { Tile } from '@/features/care/components/tile';
import { useChatScreen } from '@/features/care/hooks/use-chat-screen';
import { useCanEdit } from '@/features/care/store/care-store';

export default function ChatScreen() {
  const c = useChatScreen();
  const canEdit = useCanEdit();
  const ready = c.text.trim().length > 0;

  return (
    <KeyboardAwareScrollView
      className="flex-1 bg-background"
      contentContainerClassName="px-5 pt-safe-offset-2 pb-safe-offset-22 gap-4"
      keyboardShouldPersistTaps="handled"
      bottomOffset={24}
    >
      <ScreenHeader title="Chat familiar" subtitle="Siempre conectados" />

      <AlertBanner title="Avisos urgentes" text="Si alguien necesita ayuda, avísenlo aquí." onPress={() => router.push('/aviso')} />

      <TintedCard
        icon="account-group-outline"
        tone="sage"
        title="Chat familiar"
        subtitle={c.count === 1 ? '1 miembro' : `${c.count} miembros`}
      >
        <View className="gap-4 py-4">
          {c.messages.length === 0 ? (
            <T className="py-4 text-center text-sm text-muted">Escribe el primer mensaje: un saludo, cómo va el día…</T>
          ) : null}
          {c.messages.map((m) => (
            <MessageBubble
              key={m.id}
              message={m}
              picking={c.picking === m.id}
              onLongPress={() => c.setPicking(c.picking === m.id ? null : m.id)}
              onPicked={() => c.setPicking(null)}
            />
          ))}
          {c.messages.length > 0 ? <T className="text-center text-xs text-muted">Mantén pulsado un mensaje para reaccionar</T> : null}
        </View>
        {canEdit ? (
          <View className="flex-row items-center gap-2 py-3">
            <TextInput
              value={c.text}
              onChangeText={c.setText}
              placeholder="Escribe un mensaje…"
              placeholderTextColorClassName="accent-muted"
              className="h-11 flex-1 rounded-full bg-surface-secondary px-4 font-body text-base leading-none text-foreground"
              onSubmitEditing={c.send}
              returnKeyType="send"
            />
            <Pressable onPress={c.send} isDisabled={!ready || c.sending} accessibilityLabel="Enviar">
              <View className={cn('size-11 items-center justify-center rounded-full', ready ? 'bg-lavender' : 'bg-lavender-soft')}>
                <Ionicons name="send" size={18} color="white" />
              </View>
            </Pressable>
          </View>
        ) : null}
      </TintedCard>

      <View className="flex-row gap-3">
        <Tile
          row
          icon="bell-outline"
          tone="sage"
          title="Aviso rápido"
          text="Envía un aviso a toda la familia"
          onPress={() => router.push('/aviso')}
        />
        <Tile row icon="phone-outline" tone="coral" title="Llamada familiar" text="Llama a un familiar" onPress={c.call} />
      </View>

      <Tile
        row
        icon="account-multiple-plus-outline"
        tone="lavender"
        title="Invita a un familiar"
        text="Crezcamos este espacio juntos"
        onPress={c.invite}
      />
    </KeyboardAwareScrollView>
  );
}
