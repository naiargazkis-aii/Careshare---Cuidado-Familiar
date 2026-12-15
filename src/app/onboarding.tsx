import { useState } from 'react';
import { Alert, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { ChipSelect } from '@/components/care/chip-select';
import { Field } from '@/components/care/field';
import { PillButton } from '@/components/care/pill-button';
import { SoftCard } from '@/components/care/soft-card';
import { Image } from '@/components/image';
import { PillToggle } from '@/components/pill-toggle';
import { T } from '@/components/t';
import { useAuth } from '@/contexts/AuthContext';
import { useCareStore } from '@/features/care/store/care-store';
import { errorText } from '@/features/care/utils/errors';
import { apiPost } from '@/utils/api';

type Mode = 'crear' | 'unirme';
const RELATIONS = ['Hija', 'Hijo', 'Nieta', 'Nieto', 'Sobrina/o', 'Pareja', 'Cuidador/a', 'Otro'];

export default function OnboardingScreen() {
  const { user, signOut } = useAuth();
  const loadFamily = useCareStore((s) => s.loadFamily);
  const [mode, setMode] = useState<Mode>('crear');
  const [myName, setMyName] = useState(user?.name ?? '');
  const [relation, setRelation] = useState('Hija');
  const [first, setFirst] = useState('Mamá');
  const [second, setSecond] = useState('Papá');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!myName.trim()) return Alert.alert('¿Cómo te llamas?', 'Así te verá tu familia.');
    setBusy(true);
    try {
      if (mode === 'crear') {
        const dependents = [first, second].map((s) => s.trim()).filter(Boolean);
        if (dependents.length === 0) {
          setBusy(false);
          return Alert.alert('¿A quién cuidan?', 'Escribe al menos un nombre.');
        }
        await apiPost('/care/family', {
          myName: myName.trim(),
          relation,
          dependents,
          tzOffset: new Date().getTimezoneOffset(),
        });
      } else {
        await apiPost('/care/family/join', {
          code: code.trim().toUpperCase(),
          myName: myName.trim(),
          relation,
        });
      }
      await loadFamily();
    } catch (e) {
      Alert.alert('No se pudo continuar', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAwareScrollView
      className="flex-1 bg-background"
      contentContainerClassName="px-5 pt-safe-offset-6 pb-safe-offset-6 gap-6"
      keyboardShouldPersistTaps="handled"
    >
      <View className="flex-row items-center gap-3">
        <View className="flex-1 gap-1">
          <T w="heavy" className="text-2xl">
            Su familia
          </T>
          <T className="text-sm text-muted">Crea el espacio de cuidado o únete al de tus hermanos.</T>
        </View>
        <Image source={require('../../assets/images/family.png')} className="h-22 w-32" contentFit="contain" />
      </View>

      <PillToggle values={['crear', 'unirme'] as const} labels={['Crear familia', 'Tengo un código']} value={mode} onChange={setMode} />

      <SoftCard className="gap-4 shadow-sm">
        <Field label="Tu nombre" placeholder="Ej. Laura" value={myName} onChangeText={setMyName} />
        <ChipSelect
          label="Tu relación"
          scroll
          options={RELATIONS.map((r) => ({ value: r, label: r }))}
          value={relation}
          onChange={setRelation}
        />
      </SoftCard>

      {mode === 'crear' ? (
        <SoftCard className="gap-4 shadow-sm">
          <T w="heavy" className="text-lg">
            ¿A quién cuidan?
          </T>
          <Field label="Persona 1" placeholder="Ej. Mamá" value={first} onChangeText={setFirst} />
          <Field label="Persona 2 (opcional)" placeholder="Ej. Papá" value={second} onChangeText={setSecond} />
          <T className="text-xs text-muted">Te prepararemos las tareas básicas del día para empezar. Después puedes cambiarlas.</T>
        </SoftCard>
      ) : (
        <SoftCard className="gap-4 shadow-sm">
          <Field
            label="Código de invitación"
            placeholder="Ej. K7P2QX"
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            hint="Pídeselo a quien creó la familia: lo encuentra en su perfil."
          />
        </SoftCard>
      )}

      <PillButton variant="solid" wide label={mode === 'crear' ? 'Crear nuestra familia' : 'Unirme'} onPress={submit} loading={busy} />
      <PillButton variant="ghost" label="Salir de la cuenta" onPress={() => signOut()} />
    </KeyboardAwareScrollView>
  );
}
