import { useState } from 'react';
import { Alert, Linking, Share } from 'react-native';
import { Presets } from 'react-native-pulsar';

import { usePoll } from '@/features/care/hooks/use-poll';
import { useCareStore } from '@/features/care/store/care-store';
import { errorText } from '@/features/care/utils/errors';

export function useChatScreen() {
  const messages = useCareStore((s) => s.messages);
  const members = useCareStore((s) => s.members);
  const me = useCareStore((s) => s.me);
  const family = useCareStore((s) => s.family);
  const sendMessage = useCareStore((s) => s.sendMessage);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);

  usePoll(async () => {
    await useCareStore.getState().loadMessages();
    await useCareStore.getState().markRead();
  }, 4000);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      await sendMessage(body, false);
      setText('');
      Presets.System.impactLight();
    } catch (e) {
      Alert.alert('No se pudo enviar', errorText(e));
    } finally {
      setSending(false);
    }
  };

  const call = () => {
    const others = members.filter((m) => m.id !== me?.id && m.phone);
    if (others.length === 0) {
      Alert.alert('Nadie tiene teléfono todavía', 'Cada familiar puede añadir su teléfono en su perfil para poder llamarle desde aquí.');
      return;
    }
    Alert.alert('Llamar a…', undefined, [
      ...others
        .slice(0, 5)
        .map((m) => ({ text: `${m.name} · ${m.phone}`, onPress: () => Linking.openURL(`tel:${m.phone.replace(/\s/g, '')}`) })),
      { text: 'Cancelar', style: 'cancel' as const },
    ]);
  };

  const invite = () => {
    if (!family) return;
    Share.share({
      message: `Únete a "${family.name}" en Cuidado Familiar para organizar juntos el cuidado. Tu código de invitación es ${family.invite_code}.`,
    }).catch(() => undefined);
  };

  return {
    messages: messages.slice(-40),
    count: members.length,
    text,
    setText,
    send,
    sending,
    picking,
    setPicking,
    call,
    invite,
  };
}
