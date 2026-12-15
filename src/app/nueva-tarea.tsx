import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Presets } from 'react-native-pulsar';

import { ChipSelect } from '@/components/care/chip-select';
import { Field } from '@/components/care/field';
import { PillButton } from '@/components/care/pill-button';
import { SheetHeader } from '@/components/care/sheet-header';
import { SoftCard } from '@/components/care/soft-card';
import { T } from '@/components/t';
import { useCareStore } from '@/features/care/store/care-store';
import type { TaskCategory } from '@/features/care/types/care';
import { isTime, normaliseTime, todayKey } from '@/features/care/utils/dates';
import { errorText } from '@/features/care/utils/errors';
import { TASK_LABEL } from '@/features/care/utils/look';

const CATS = (Object.keys(TASK_LABEL) as TaskCategory[]).map((c) => ({
  value: c,
  label: TASK_LABEL[c],
}));
const ANYONE = 'cualquiera';

export default function NewTaskScreen() {
  const members = useCareStore((s) => s.members);
  const me = useCareStore((s) => s.me);
  const dependents = useCareStore((s) => s.dependents);
  const addTask = useCareStore((s) => s.addTask);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskCategory>('medicacion');
  const [time, setTime] = useState('09:00');
  const [detail, setDetail] = useState('');
  const [place, setPlace] = useState('');
  const [forName, setForName] = useState(dependents[0]?.name ?? '');
  const [assignee, setAssignee] = useState<string>(ANYONE);
  const [daily, setDaily] = useState(true);
  const [saving, setSaving] = useState(false);

  const people = [
    { value: ANYONE, label: 'Cualquiera' },
    ...members.map((m) => ({
      value: m.id,
      label: m.id === me?.id ? `${m.name} (yo)` : m.name,
    })),
  ];

  const save = async () => {
    const t = normaliseTime(time);
    if (!title.trim()) {
      Alert.alert('Falta la tarea', 'Ej. Pastilla de la tensión.');
      return;
    }
    if (!isTime(t)) {
      Alert.alert('Revisa la hora', 'Escríbela así: 09:00.');
      return;
    }
    setSaving(true);
    try {
      await addTask({
        title: title.trim(),
        category,
        time: t,
        detail: detail.trim(),
        place: place.trim(),
        for_name: forName,
        assignee_id: assignee === ANYONE ? null : assignee,
        daily,
        date: todayKey(),
      });
      Presets.System.notificationSuccess();
      router.back();
    } catch (e) {
      Alert.alert('No se pudo guardar', errorText(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAwareScrollView
      className="flex-1 bg-background"
      contentContainerClassName="px-5 pt-safe-offset-2 pb-safe-offset-4 gap-4"
      bottomOffset={24}
      keyboardShouldPersistTaps="handled"
    >
      <SheetHeader title="Nueva tarea" subtitle="Aparece en la lista de hoy de toda la familia." />
      <SoftCard className="gap-4">
        <Field label="Tarea" placeholder="Ej. Pastilla de la tensión" value={title} onChangeText={setTitle} autoFocus />
        <ChipSelect label="Tipo" options={CATS} value={category} onChange={setCategory} scroll />
        <Field label="Hora" placeholder="09:00" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" />
        <Field label="Detalle" placeholder="Ej. 1 pastilla con el desayuno" value={detail} onChangeText={setDetail} />
        {category === 'cita' ? <Field label="Lugar" placeholder="Ej. Centro de salud" value={place} onChangeText={setPlace} /> : null}
        {dependents.length > 1 ? (
          <ChipSelect
            label="Para"
            options={dependents.map((d) => ({ value: d.name, label: d.name }))}
            value={forName}
            onChange={setForName}
            scroll
          />
        ) : null}
        <ChipSelect label="Responsable" options={people} value={assignee} onChange={setAssignee} scroll />
        <View className="flex-row items-center gap-3">
          <View className="flex-1 gap-0.5">
            <T w="strong" className="text-sm">
              Repetir cada día
            </T>
            <T className="text-xs text-muted">Si lo apagas, solo cuenta para hoy.</T>
          </View>
          <Switch value={daily} onValueChange={setDaily} />
        </View>
      </SoftCard>
      <PillButton variant="solid" wide label="Guardar tarea" loading={saving} onPress={save} />
    </KeyboardAwareScrollView>
  );
}
