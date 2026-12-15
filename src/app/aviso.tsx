import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Presets } from 'react-native-pulsar';

import { Field } from '@/components/care/field';
import { IconBubble } from '@/components/care/icon-bubble';
import { PillButton } from '@/components/care/pill-button';
import { SheetHeader } from '@/components/care/sheet-header';
import { SoftCard } from '@/components/care/soft-card';
import { Pressable } from '@/components/pressable';
import { T } from '@/components/t';
import { useCareStore } from '@/features/care/store/care-store';
import { errorText } from '@/features/care/utils/errors';

export default function UrgentAlertScreen() {
  const dependents = useCareStore((s) => s.dependents);
  const sendMessage = useCareStore((s) => s.sendMessage);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const who = dependents[0]?.name ?? 'Mamá';
  const templates = [
    `${who} tiene fiebre, ¿alguien puede venir?`,
    `${who} se ha caído, voy para allá.`,
    `Necesito que alguien me cubra ahora.`,
    `${who} no quiere tomar las medicinas.`,
    `Vamos camino a urgencias.`,
  ];

  const send = async () => {
    const t = text.trim();
    if (!t) {
      Alert.alert('Escribe el aviso', 'Elige una frase o escribe lo que pasa.');
      return;
    }
    setSending(true);
    try {
      await sendMessage(t, true);
      Presets.System.notificationWarning();
      router.back();
    } catch (e) {
      Alert.alert('No se pudo enviar', errorText(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAwareScrollView
      className="flex-1 bg-background"
      contentContainerClassName="px-5 pt-safe-offset-2 pb-safe-offset-4 gap-4"
      bottomOffset={24}
      keyboardShouldPersistTaps="handled"
    >
      <SheetHeader title="Aviso urgente" subtitle="Toda la familia lo verá destacado en el chat." />
      <SoftCard className="border-coral bg-peach">
        <View className="flex-row items-center gap-3">
          <IconBubble icon="bell-ring-outline" tone="coral" size="md" />
          <T w="strong" className="flex-1 text-sm">
            ¿Qué está pasando?
          </T>
        </View>
        <Field multiline placeholder="Ej. Papá tiene fiebre, ¿alguien puede venir?" value={text} onChangeText={setText} />
      </SoftCard>

      <View className="gap-2">
        <T w="strong" className="text-xs text-muted">
          Frases rápidas
        </T>
        {templates.map((t) => (
          <Pressable key={t} onPress={() => setText(t)}>
            <SoftCard className="rounded-2xl py-3 shadow-none">
              <T className="text-sm">{t}</T>
            </SoftCard>
          </Pressable>
        ))}
      </View>

      <PillButton variant="solid" wide label="Enviar aviso a todos" loading={sending} onPress={send} />
    </KeyboardAwareScrollView>
  );
}
