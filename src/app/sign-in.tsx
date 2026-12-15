import { useState } from 'react';
import { Alert, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { Field } from '@/components/care/field';
import { PillButton } from '@/components/care/pill-button';
import { SoftCard } from '@/components/care/soft-card';
import { Image } from '@/components/image';
import { PillToggle } from '@/components/pill-toggle';
import { T } from '@/components/t';
import { useAuth } from '@/contexts/AuthContext';

type Mode = 'entrar' | 'crear';

export default function SignInScreen() {
  const { signInWithEmail, signUpWithEmail } = useAuth();
  const [mode, setMode] = useState<Mode>('crear');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const mail = email.trim().toLowerCase();
    if (!mail.includes('@')) return Alert.alert('Revisa tu correo', 'Escribe un correo válido.');
    if (password.length < 8) return Alert.alert('Contraseña muy corta', 'Usa al menos 8 caracteres.');
    if (mode === 'crear' && !name.trim()) return Alert.alert('¿Cómo te llamas?', 'Escribe tu nombre.');
    setBusy(true);
    try {
      if (mode === 'crear') await signUpWithEmail(mail, password, name.trim());
      else await signInWithEmail(mail, password);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      Alert.alert(
        mode === 'crear' ? 'No se pudo crear la cuenta' : 'No se pudo entrar',
        /exist/i.test(msg)
          ? 'Ya hay una cuenta con ese correo. Prueba a entrar.'
          : /invalid|incorrect/i.test(msg)
            ? 'El correo o la contraseña no coinciden.'
            : 'Revisa tu conexión e inténtalo de nuevo.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAwareScrollView
      className="flex-1 bg-background"
      contentContainerClassName="px-5 pt-safe-offset-10 pb-safe-offset-6 gap-6"
      keyboardShouldPersistTaps="handled"
    >
      <View className="items-center gap-3">
        <Image source={require('../../assets/images/family.png')} className="h-36 w-52" contentFit="contain" />
        <T w="heavy" className="text-center text-3xl">
          Cuidando juntos
        </T>
        <T className="text-center text-base text-muted">Turnos, tareas, avisos y gastos de la familia, en un solo lugar.</T>
      </View>

      <PillToggle values={['crear', 'entrar'] as const} labels={['Crear cuenta', 'Entrar']} value={mode} onChange={setMode} />

      <SoftCard className="gap-4 shadow-sm">
        {mode === 'crear' ? (
          <Field label="Tu nombre" placeholder="Ej. Laura" value={name} onChangeText={setName} autoComplete="name" />
        ) : null}
        <Field
          label="Correo"
          placeholder="tu@correo.com"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />
        <Field
          label="Contraseña"
          placeholder="Mínimo 8 caracteres"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={mode === 'crear' ? 'new-password' : 'current-password'}
          onSubmitEditing={submit}
        />
        <PillButton variant="solid" wide label={mode === 'crear' ? 'Crear mi cuenta' : 'Entrar'} onPress={submit} loading={busy} />
      </SoftCard>

      <T className="text-center text-xs text-muted">
        Después podrás crear el espacio de tu familia o unirte con el código que te compartan.
      </T>
    </KeyboardAwareScrollView>
  );
}
