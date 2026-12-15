import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Share, Switch, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Presets } from 'react-native-pulsar';

import { ChipSelect } from '@/components/care/chip-select';
import { DependentAvatar } from '@/components/care/dependent-avatar';
import { Field } from '@/components/care/field';
import { MemberAvatar } from '@/components/care/member-avatar';
import { PillButton } from '@/components/care/pill-button';
import { SheetHeader } from '@/components/care/sheet-header';
import { SoftCard } from '@/components/care/soft-card';
import { RowChevron } from '@/components/list-row';
import { Pressable } from '@/components/pressable';
import { T } from '@/components/t';
import { useAuth } from '@/contexts/AuthContext';
import { useRemindersToggle } from '@/features/care/hooks/use-reminders-toggle';
import { useCareStore, useIsAdmin } from '@/features/care/store/care-store';
import type { Member, MemberColor, Role } from '@/features/care/types/care';
import { errorText } from '@/features/care/utils/errors';
import { MEMBER_TONE, ROLE_LABEL, TONE } from '@/features/care/utils/look';
import { authClient } from '@/lib/auth';
import { confirmDelete } from '@/lib/confirm';
import { cn } from '@/lib/cn';
import { apiDelete, apiPatch, apiPost } from '@/utils/api';

const RELATIONS = ['Hija', 'Hijo', 'Nieta', 'Nieto', 'Pareja', 'Sobrina', 'Cuidadora', 'Otro'].map((r) => ({ value: r, label: r }));
const COLORS: MemberColor[] = ['green', 'lavender', 'coral', 'gold', 'sky'];
const ROLES: Role[] = ['admin', 'cuidador', 'visualizador'];

export default function ProfileScreen() {
  const { signOut } = useAuth();
  const family = useCareStore((s) => s.family);
  const me = useCareStore((s) => s.me);
  const members = useCareStore((s) => s.members);
  const dependents = useCareStore((s) => s.dependents);
  const loadFamily = useCareStore((s) => s.loadFamily);
  const reset = useCareStore((s) => s.reset);
  const isAdmin = useIsAdmin();
  const reminders = useRemindersToggle();

  const [name, setName] = useState(me?.name ?? '');
  const [relation, setRelation] = useState(me?.relation ?? 'Hija');
  const [phone, setPhone] = useState(me?.phone ?? '');
  const [color, setColor] = useState<MemberColor>(me?.color ?? 'green');
  const [saving, setSaving] = useState(false);
  const [newDep, setNewDep] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState('');

  const run = async (fn: () => Promise<unknown>, fail = 'No se pudo guardar') => {
    try {
      await fn();
      await loadFamily();
      return true;
    } catch (e) {
      Alert.alert(fail, errorText(e));
      return false;
    }
  };

  const saveMe = async () => {
    setSaving(true);
    const ok = await run(() =>
      apiPatch('/care/me', {
        name: name.trim(),
        relation,
        phone: phone.trim(),
        color,
      }),
    );
    setSaving(false);
    if (ok) Presets.System.notificationSuccess();
  };

  const addDependent = async () => {
    if (!newDep.trim()) return;
    const ok = await run(() => apiPost('/care/dependents', { name: newDep.trim() }));
    if (ok) setNewDep('');
  };

  const invite = () =>
    Share.share({
      message: `Únete a nuestra familia en Cuidado Familiar para organizar juntos el cuidado. Código: ${family?.invite_code ?? ''}`,
    });

  const newCode = () =>
    Alert.alert('¿Crear un código nuevo?', 'El código anterior dejará de servir para unirse.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Crear código',
        onPress: () => run(() => apiPost('/care/family/code', {})),
      },
    ]);

  const manage = (m: Member) => {
    if (!isAdmin || m.id === me?.id) return;
    Alert.alert(m.name, `Ahora es ${ROLE_LABEL[m.role]}.`, [
      ...ROLES.filter((r) => r !== m.role).map((r) => ({
        text: `Hacer ${ROLE_LABEL[r]}`,
        onPress: () => {
          run(() => apiPatch(`/care/members/${m.id}`, { role: r }));
        },
      })),
      {
        text: 'Quitar de la familia',
        style: 'destructive' as const,
        onPress: () =>
          confirmDelete({
            title: `¿Quitar a ${m.name}?`,
            message: 'Dejará de ver el calendario, las tareas y el chat.',
            confirmLabel: 'Quitar',
            onConfirm: () => run(() => apiDelete(`/care/members/${m.id}`), 'No se pudo quitar'),
          }),
      },
      { text: 'Cancelar', style: 'cancel' as const },
    ]);
  };

  const leave = async () => {
    await signOut();
    reset();
  };

  const deleteAccount = () =>
    confirmDelete({
      title: '¿Eliminar tu cuenta?',
      message: 'Saldrás de la familia y se borrará tu cuenta. Si eres la última persona, se borran también los datos de la familia.',
      confirmLabel: 'Eliminar cuenta',
      onConfirm: async () => {
        setDeleting(true);
        try {
          await apiDelete('/care/me');
          const r = await authClient.deleteUser({ password });
          if (r.error) throw new Error(r.error.message ?? 'No se pudo eliminar la cuenta.');
          await leave();
        } catch (e) {
          Alert.alert('No se pudo eliminar la cuenta', e instanceof Error && !e.message.includes('{') ? e.message : errorText(e));
        } finally {
          setDeleting(false);
        }
      },
    });

  return (
    <KeyboardAwareScrollView
      className="flex-1 bg-background"
      contentContainerClassName="px-5 pt-safe-offset-2 pb-safe-offset-4 gap-4"
      bottomOffset={24}
      keyboardShouldPersistTaps="handled"
    >
      <SheetHeader kind="back" title="Mi familia" subtitle={family?.name} />

      <SoftCard className="gap-4">
        <View className="flex-row items-center gap-3">
          {me ? <MemberAvatar member={{ ...me, name, color }} size="lg" /> : null}
          <View className="flex-1 gap-0.5">
            <T w="heavy" className="text-lg">
              Mis datos
            </T>
            <T className="text-xs text-muted">{me ? ROLE_LABEL[me.role] : ''}</T>
          </View>
        </View>
        <Field label="Tu nombre" value={name} onChangeText={setName} />
        <ChipSelect label="Eres su…" options={RELATIONS} value={relation} onChange={setRelation} scroll />
        <Field label="Teléfono" placeholder="Para la llamada familiar" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
        <View className="gap-1.5">
          <T w="strong" className="text-xs text-muted">
            Tu color en el calendario
          </T>
          <View className="flex-row gap-3">
            {COLORS.map((c) => (
              <Pressable key={c} onPress={() => setColor(c)} accessibilityLabel={`Color ${c}`}>
                <View
                  className={cn(
                    'size-9 rounded-full border-4',
                    TONE[MEMBER_TONE[c]].solid,
                    c === color ? 'border-foreground/30' : 'border-surface',
                  )}
                />
              </Pressable>
            ))}
          </View>
        </View>
        <PillButton variant="solid" wide label="Guardar mis datos" loading={saving} onPress={saveMe} />
      </SoftCard>

      <SoftCard>
        <T w="heavy" className="text-lg">
          A quién cuidamos
        </T>
        {dependents.map((d) => (
          <Pressable
            key={d.id}
            onPress={() =>
              router.push({
                pathname: '/dependiente/[id]',
                params: { id: d.id },
              })
            }
          >
            <View className="flex-row items-center gap-3 py-1">
              <DependentAvatar dependent={d} size="md" />
              <View className="flex-1 gap-0.5">
                <T w="strong" className="text-sm">
                  {d.name}
                </T>
                <T className="text-xs text-muted">{d.age ? `${d.age} años · ficha médica` : 'Ficha médica y contactos'}</T>
              </View>
              <RowChevron />
            </View>
          </Pressable>
        ))}
        {isAdmin ? (
          <View className="flex-row items-end gap-2">
            <View className="flex-1">
              <Field placeholder="Añadir a otra persona" value={newDep} onChangeText={setNewDep} onSubmitEditing={addDependent} />
            </View>
            <PillButton label="Añadir" onPress={addDependent} disabled={!newDep.trim()} />
          </View>
        ) : null}
      </SoftCard>

      <SoftCard>
        <T w="heavy" className="text-lg">
          Familiares
        </T>
        {members.map((m) => (
          <Pressable key={m.id} onPress={() => manage(m)} isDisabled={!isAdmin || m.id === me?.id}>
            <View className="flex-row items-center gap-3 py-1">
              <MemberAvatar member={m} size="md" />
              <View className="flex-1 gap-0.5">
                <T w="strong" className="text-sm">
                  {m.name}
                  {m.id === me?.id ? ' (yo)' : ''}
                </T>
                <T className="text-xs text-muted">{[m.relation, ROLE_LABEL[m.role]].filter(Boolean).join(' · ')}</T>
              </View>
              {isAdmin && m.id !== me?.id ? <RowChevron /> : null}
            </View>
          </Pressable>
        ))}
        <T className="text-xs text-muted">
          Administrador: lo gestiona todo. Cuidador: turnos, tareas y gastos. Visualizador: solo mira y escribe en el chat.
        </T>
      </SoftCard>

      <SoftCard className="bg-peach">
        <T w="heavy" className="text-lg">
          Invita a un familiar
        </T>
        <T className="text-xs text-muted">Comparte este código. Al crear su cuenta, elige «Unirme a una familia».</T>
        <T w="heavy" className="text-3xl tracking-widest text-coral" selectable>
          {family?.invite_code}
        </T>
        <View className="flex-row gap-2">
          <PillButton variant="solid" label="Compartir código" onPress={invite} />
          {isAdmin ? <PillButton variant="ghost" label="Código nuevo" onPress={newCode} /> : null}
        </View>
      </SoftCard>

      <SoftCard>
        <View className="flex-row items-center gap-3">
          <View className="flex-1 gap-0.5">
            <T w="strong" className="text-sm">
              Recordatorios de medicación
            </T>
            <T className="text-xs text-muted">Un aviso en este móvil a la hora de cada medicación que te toque.</T>
          </View>
          <Switch value={reminders.enabled} disabled={reminders.busy} onValueChange={reminders.setOn} />
        </View>
      </SoftCard>

      <PillButton variant="ghost" wide label="Cerrar sesión" onPress={leave} />

      <SoftCard>
        <T w="strong" className="text-sm">
          Eliminar mi cuenta
        </T>
        <T className="text-xs text-muted">Escribe tu contraseña para confirmar que eres tú.</T>
        <Field placeholder="Contraseña" secureTextEntry value={password} onChangeText={setPassword} />
        <PillButton variant="ghost" wide label="Eliminar mi cuenta" loading={deleting} disabled={!password} onPress={deleteAccount} />
      </SoftCard>
    </KeyboardAwareScrollView>
  );
}
