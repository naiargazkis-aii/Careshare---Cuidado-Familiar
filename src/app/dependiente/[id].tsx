import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Presets } from 'react-native-pulsar';

import { ChipSelect } from '@/components/care/chip-select';
import { DependentAvatar } from '@/components/care/dependent-avatar';
import { Field } from '@/components/care/field';
import { IconBubble } from '@/components/care/icon-bubble';
import { PillButton } from '@/components/care/pill-button';
import { SheetHeader } from '@/components/care/sheet-header';
import { SoftCard } from '@/components/care/soft-card';
import { Image } from '@/components/image';
import { Pressable } from '@/components/pressable';
import { T } from '@/components/t';
import { useCanEdit, useCareStore, useIsAdmin } from '@/features/care/store/care-store';
import type { DependentStatus, EmergencyContact } from '@/features/care/types/care';
import { errorText } from '@/features/care/utils/errors';
import { STATUS_LOOK } from '@/features/care/utils/look';
import { type PickedPhoto, pickPhoto } from '@/features/care/utils/pick-photo';
import { confirmDelete } from '@/lib/confirm';
import { apiDelete, apiPatch } from '@/utils/api';

const STATUSES = (Object.keys(STATUS_LOOK) as DependentStatus[]).map((s) => ({
  value: s,
  label: STATUS_LOOK[s].label,
}));

export default function DependentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const dep = useCareStore((s) => s.dependents.find((d) => d.id === id));
  const loadFamily = useCareStore((s) => s.loadFamily);
  const canEdit = useCanEdit();
  const isAdmin = useIsAdmin();

  const [name, setName] = useState(dep?.name ?? '');
  const [age, setAge] = useState(dep?.age ? String(dep.age) : '');
  const [status, setStatus] = useState<DependentStatus>(dep?.status ?? 'bien');
  const [location, setLocation] = useState(dep?.location ?? '');
  const [allergies, setAllergies] = useState(dep?.allergies ?? '');
  const [medications, setMedications] = useState(dep?.medications ?? '');
  const [notes, setNotes] = useState(dep?.medical_notes ?? '');
  const [contacts, setContacts] = useState<EmergencyContact[]>(dep?.contacts ?? []);
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [saving, setSaving] = useState(false);

  if (!dep) {
    return (
      <View className="flex-1 gap-4 bg-background px-5 pt-safe-offset-2">
        <SheetHeader kind="back" title="Perfil" subtitle="Esta persona ya no está en la familia." />
      </View>
    );
  }

  const setContact = (i: number, patch: Partial<EmergencyContact>) =>
    setContacts(contacts.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const save = async () => {
    const n = Number(age);
    setSaving(true);
    try {
      await apiPatch(`/care/dependents/${dep.id}`, {
        name: name.trim(),
        age: age.trim() && Number.isFinite(n) ? Math.round(n) : null,
        status,
        location: location.trim(),
        allergies: allergies.trim(),
        medications: medications.trim(),
        medical_notes: notes.trim(),
        contacts: contacts.filter((c) => c.name.trim() || c.phone.trim()),
        photoBase64: photo?.base64,
      });
      await loadFamily();
      Presets.System.notificationSuccess();
      router.back();
    } catch (e) {
      Alert.alert('No se pudo guardar', errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = () =>
    confirmDelete({
      title: `¿Quitar a ${dep.name}?`,
      message: 'Se borrará su perfil de la familia.',
      confirmLabel: 'Quitar',
      onConfirm: async () => {
        try {
          await apiDelete(`/care/dependents/${dep.id}`);
          await loadFamily();
          router.back();
        } catch (e) {
          Alert.alert('No se pudo quitar', errorText(e));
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
      <SheetHeader kind="back" title={dep.name} subtitle={dep.age ? `${dep.age} años` : 'Su ficha de cuidado'} />

      <SoftCard className="items-center gap-3">
        {photo ? (
          <Image source={{ uri: photo.uri }} className="size-24 rounded-full" contentFit="cover" />
        ) : (
          <DependentAvatar dependent={dep} size="xl" />
        )}
        {canEdit ? (
          <PillButton
            label={dep.photo || photo ? 'Cambiar foto' : 'Añadir foto'}
            onPress={() => pickPhoto().then((p) => (p ? setPhoto(p) : null))}
          />
        ) : null}
      </SoftCard>

      <SoftCard className="gap-4">
        <ChipSelect label="¿Cómo está?" options={STATUSES} value={status} onChange={setStatus} scroll />
        <Field label="Dónde está" placeholder="Ej. En casa" value={location} onChangeText={setLocation} />
      </SoftCard>

      <SoftCard className="gap-4">
        <T w="heavy" className="text-lg">
          Datos
        </T>
        <View className="flex-row gap-3">
          <View className="flex-2">
            <Field label="Nombre" value={name} onChangeText={setName} editable={canEdit} />
          </View>
          <View className="flex-1">
            <Field label="Edad" value={age} onChangeText={setAge} keyboardType="number-pad" editable={canEdit} />
          </View>
        </View>
        <Field label="Alergias" placeholder="Ej. Penicilina" value={allergies} onChangeText={setAllergies} multiline editable={canEdit} />
        <Field
          label="Medicamentos"
          placeholder="Ej. Enalapril 10 mg, 1 en el desayuno"
          value={medications}
          onChangeText={setMedications}
          multiline
          editable={canEdit}
        />
        <Field
          label="Notas médicas e historial"
          placeholder="Diagnósticos, operaciones, médico de cabecera…"
          value={notes}
          onChangeText={setNotes}
          multiline
          editable={canEdit}
        />
      </SoftCard>

      <SoftCard className="gap-4">
        <T w="heavy" className="text-lg">
          Contactos de emergencia
        </T>
        {contacts.length === 0 ? <T className="text-xs text-muted">Añade el médico, un vecino o quien pueda ayudar.</T> : null}
        {contacts.map((c, i) => (
          <View key={i} className="gap-2 border-t border-border pt-3">
            <View className="flex-row items-center gap-2">
              <View className="flex-1">
                <Field placeholder="Nombre" value={c.name} onChangeText={(v) => setContact(i, { name: v })} editable={canEdit} />
              </View>
              {c.phone ? (
                <Pressable onPress={() => Linking.openURL(`tel:${c.phone.replace(/\s/g, '')}`)} accessibilityLabel={`Llamar a ${c.name}`}>
                  <IconBubble icon="phone" tone="sage" size="md" />
                </Pressable>
              ) : null}
            </View>
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Field
                  placeholder="Teléfono"
                  keyboardType="phone-pad"
                  value={c.phone}
                  onChangeText={(v) => setContact(i, { phone: v })}
                  editable={canEdit}
                />
              </View>
              <View className="flex-1">
                <Field placeholder="Relación" value={c.relation} onChangeText={(v) => setContact(i, { relation: v })} editable={canEdit} />
              </View>
            </View>
            {canEdit ? (
              <PillButton
                variant="ghost"
                label="Quitar contacto"
                onPress={() =>
                  confirmDelete({
                    title: '¿Quitar este contacto?',
                    confirmLabel: 'Quitar',
                    onConfirm: () => setContacts(contacts.filter((_, j) => j !== i)),
                  })
                }
              />
            ) : null}
          </View>
        ))}
        {canEdit ? (
          <PillButton label="Añadir contacto" plus onPress={() => setContacts([...contacts, { name: '', phone: '', relation: '' }])} />
        ) : null}
      </SoftCard>

      <PillButton variant="solid" wide label="Guardar" loading={saving} onPress={save} />
      {isAdmin ? <PillButton variant="ghost" wide label={`Quitar a ${dep.name} de la familia`} onPress={remove} /> : null}
    </KeyboardAwareScrollView>
  );
}
