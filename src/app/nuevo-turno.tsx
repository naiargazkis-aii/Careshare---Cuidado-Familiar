import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Presets } from 'react-native-pulsar';

import { ChipSelect } from '@/components/care/chip-select';
import { Field } from '@/components/care/field';
import { PillButton } from '@/components/care/pill-button';
import { SheetHeader } from '@/components/care/sheet-header';
import { SoftCard } from '@/components/care/soft-card';
import { useCanEdit, useCareStore } from '@/features/care/store/care-store';
import type { ShiftKind } from '@/features/care/types/care';
import { addDays, dayOptions, isTime, normaliseTime, todayKey } from '@/features/care/utils/dates';
import { errorText } from '@/features/care/utils/errors';
import { SHIFT_LOOK } from '@/features/care/utils/look';
import { confirmDelete } from '@/lib/confirm';

const KINDS = (Object.keys(SHIFT_LOOK) as ShiftKind[]).map((k) => ({
  value: k,
  label: SHIFT_LOOK[k].label,
}));
const NOBODY = 'nadie';

export default function ShiftScreen() {
  const params = useLocalSearchParams<{ id?: string; date?: string }>();
  const existing = useCareStore((s) => s.shifts.find((x) => x.id === params.id));
  const me = useCareStore((s) => s.me);
  const members = useCareStore((s) => s.members);
  const dependents = useCareStore((s) => s.dependents);
  const createShift = useCareStore((s) => s.createShift);
  const updateShift = useCareStore((s) => s.updateShift);
  const deleteShift = useCareStore((s) => s.deleteShift);
  const canEdit = useCanEdit();
  const today = todayKey();

  const [title, setTitle] = useState(existing?.title ?? 'Turno de cuidado');
  const [kind, setKind] = useState<ShiftKind>(existing?.kind ?? 'turno');
  const [date, setDate] = useState(existing?.date ?? params.date ?? addDays(today, 1));
  const [start, setStart] = useState(existing?.start ?? '09:00');
  const [end, setEnd] = useState(existing?.end ?? '17:00');
  const [forName, setForName] = useState(existing?.for_name ?? dependents[0]?.name ?? '');
  const [caregiver, setCaregiver] = useState<string>(existing ? (existing.caregiver_id ?? NOBODY) : (me?.id ?? NOBODY));
  const [note, setNote] = useState(existing?.note ?? '');
  const [saving, setSaving] = useState(false);

  const days = dayOptions(today, 21, date);
  const people = [
    ...members.map((m) => ({
      value: m.id,
      label: m.id === me?.id ? `${m.name} (yo)` : m.name,
    })),
    { value: NOBODY, label: 'Sin asignar' },
  ];
  const forOptions = dependents.map((d) => ({ value: d.name, label: d.name }));

  const save = async (override?: Partial<{ caregiver: string }>) => {
    const s = normaliseTime(start);
    const e = normaliseTime(end);
    if (!title.trim()) {
      Alert.alert('Falta el nombre', 'Ej. Turno de mañana o Cita con el médico.');
      return;
    }
    if (!isTime(s) || !isTime(e)) {
      Alert.alert('Revisa las horas', 'Escríbelas así: 09:00 y 17:00.');
      return;
    }
    const who = override?.caregiver ?? caregiver;
    const input = {
      title: title.trim(),
      kind,
      date,
      start: s,
      end: e,
      for_name: forName,
      note: note.trim(),
      caregiver_id: who === NOBODY ? null : who,
    };
    setSaving(true);
    try {
      if (existing) await updateShift(existing.id, input);
      else await createShift(input);
      Presets.System.notificationSuccess();
      router.back();
    } catch (err) {
      Alert.alert('No se pudo guardar', errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = () =>
    confirmDelete({
      title: '¿Eliminar este turno?',
      message: 'Desaparecerá del calendario de toda la familia.',
      onConfirm: async () => {
        if (!existing) return;
        try {
          await deleteShift(existing.id);
          router.back();
        } catch (err) {
          Alert.alert('No se pudo eliminar', errorText(err));
        }
      },
    });

  const isMine = existing?.caregiver_id === me?.id;

  return (
    <KeyboardAwareScrollView
      className="flex-1 bg-background"
      contentContainerClassName="px-5 pt-safe-offset-2 pb-safe-offset-4 gap-4"
      bottomOffset={24}
      keyboardShouldPersistTaps="handled"
    >
      <SheetHeader
        title={existing ? 'Turno' : 'Nuevo turno'}
        subtitle={existing ? 'Cambia la hora o pásaselo a otra persona.' : '¿Quién se encarga y cuándo?'}
      />

      {existing && canEdit && !isMine && me ? (
        <PillButton label="Me lo quedo yo" onPress={() => save({ caregiver: me.id })} loading={saving} />
      ) : null}

      <SoftCard className="gap-4">
        <Field label="Nombre" placeholder="Ej. Turno de mañana" value={title} onChangeText={setTitle} editable={canEdit} />
        <ChipSelect label="Tipo" options={KINDS} value={kind} onChange={canEdit ? setKind : () => undefined} scroll />
        <ChipSelect label="Día" options={days} value={date} onChange={canEdit ? setDate : () => undefined} scroll />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Field
              label="Desde"
              placeholder="09:00"
              value={start}
              onChangeText={setStart}
              keyboardType="numbers-and-punctuation"
              editable={canEdit}
            />
          </View>
          <View className="flex-1">
            <Field
              label="Hasta"
              placeholder="17:00"
              value={end}
              onChangeText={setEnd}
              keyboardType="numbers-and-punctuation"
              editable={canEdit}
            />
          </View>
        </View>
        {forOptions.length > 1 ? (
          <ChipSelect label="Para" options={forOptions} value={forName} onChange={canEdit ? setForName : () => undefined} scroll />
        ) : null}
        <ChipSelect label="Se encarga" options={people} value={caregiver} onChange={canEdit ? setCaregiver : () => undefined} scroll />
        <Field label="Nota" placeholder="Ej. Llevar las recetas" value={note} onChangeText={setNote} multiline editable={canEdit} />
      </SoftCard>

      {canEdit ? (
        <PillButton variant="solid" wide label={existing ? 'Guardar cambios' : 'Crear turno'} loading={saving} onPress={() => save()} />
      ) : null}
      {existing && canEdit ? <PillButton variant="ghost" wide label="Eliminar turno" onPress={remove} /> : null}
    </KeyboardAwareScrollView>
  );
}
