import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Presets } from 'react-native-pulsar';

import { ChipSelect } from '@/components/care/chip-select';
import { Field } from '@/components/care/field';
import { PillButton } from '@/components/care/pill-button';
import { SheetHeader } from '@/components/care/sheet-header';
import { SoftCard } from '@/components/care/soft-card';
import { Image } from '@/components/image';
import { T } from '@/components/t';
import { useCareStore } from '@/features/care/store/care-store';
import type { ExpenseCategory } from '@/features/care/types/care';
import { addDays, dayOptions, todayKey } from '@/features/care/utils/dates';
import { errorText } from '@/features/care/utils/errors';
import { EXPENSE_LOOK } from '@/features/care/utils/look';
import { type PickedPhoto, pickPhoto } from '@/features/care/utils/pick-photo';

const CATS = (Object.keys(EXPENSE_LOOK) as ExpenseCategory[]).map((c) => ({
  value: c,
  label: EXPENSE_LOOK[c].label,
}));

function toCents(v: string): number {
  const clean = v.replace(/[^\d.,]/g, '');
  const normal = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  return Math.round(Number(normal) * 100);
}

export default function NewExpenseScreen() {
  const me = useCareStore((s) => s.me);
  const members = useCareStore((s) => s.members);
  const addExpense = useCareStore((s) => s.addExpense);
  const today = todayKey();
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('medicamentos');
  const [concept, setConcept] = useState('');
  const [place, setPlace] = useState('');
  const [date, setDate] = useState(today);
  const [payer, setPayer] = useState<string>(me?.id ?? '');
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [saving, setSaving] = useState(false);
  const days = dayOptions(addDays(today, -13), 14).reverse();

  const save = async () => {
    const cents = toCents(amount);
    if (!cents || cents <= 0) {
      Alert.alert('Falta el importe', 'Escribe cuánto costó, por ejemplo 45,90.');
      return;
    }
    setSaving(true);
    try {
      await addExpense({
        amount_cents: cents,
        category,
        concept: concept.trim() || EXPENSE_LOOK[category].label,
        place: place.trim(),
        date,
        receiptBase64: photo?.base64,
        member_id: payer || undefined,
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
      <SheetHeader title="Registrar gasto" subtitle="Cuentas claras entre todos" />
      <SoftCard className="gap-4">
        <Field label="Importe" placeholder="0,00" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} autoFocus />
        <ChipSelect label="Categoría" options={CATS} value={category} onChange={setCategory} scroll />
        <Field label="Concepto" placeholder="Ej. Pastillas de la tensión" value={concept} onChangeText={setConcept} />
        <Field label="Dónde" placeholder="Ej. Farmacia Central" value={place} onChangeText={setPlace} />
        <ChipSelect label="Fecha" options={days} value={date} onChange={setDate} scroll />
        <ChipSelect
          label="Lo pagó"
          options={members.map((m) => ({ value: m.id, label: m.name }))}
          value={payer}
          onChange={setPayer}
          scroll
        />
      </SoftCard>

      <SoftCard>
        <T w="strong" className="text-sm">
          Foto del recibo
        </T>
        {photo ? <Image source={{ uri: photo.uri }} className="h-48 w-full rounded-2xl bg-peach" contentFit="cover" /> : null}
        <View className="flex-row gap-2">
          <PillButton
            label={photo ? 'Cambiar foto' : 'Añadir foto'}
            plus={!photo}
            onPress={() => pickPhoto().then((p) => (p ? setPhoto(p) : null))}
          />
          {photo ? <PillButton variant="ghost" label="Quitar" onPress={() => setPhoto(null)} /> : null}
        </View>
      </SoftCard>

      <PillButton variant="solid" wide label="Guardar gasto" loading={saving} onPress={save} />
    </KeyboardAwareScrollView>
  );
}
