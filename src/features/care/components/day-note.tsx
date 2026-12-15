import { useState } from 'react';
import { Alert, View } from 'react-native';

import { SoftCard } from '@/components/care/soft-card';

import { Field } from '@/components/care/field';
import { PillButton } from '@/components/care/pill-button';
import { T } from '@/components/t';
import { useCanEdit, useCareStore } from '@/features/care/store/care-store';
import { clockOf } from '@/features/care/utils/dates';
import { errorText } from '@/features/care/utils/errors';

/** "Notas del día": one shared note per day that anyone caring can update. */
export function DayNote({ date }: { date: string }) {
  const note = useCareStore((s) => s.days[date]?.note ?? null);
  const author = useCareStore((s) => s.members.find((m) => m.id === note?.member_id));
  const saveNote = useCareStore((s) => s.saveNote);
  const canEdit = useCanEdit();
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const text = draft ?? note?.text ?? '';
  const dirty = draft !== null && draft !== (note?.text ?? '');

  const save = async () => {
    setBusy(true);
    try {
      await saveNote(date, text.trim());
      setDraft(null);
    } catch (e) {
      Alert.alert('No se pudo guardar', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SoftCard>
      <View className="gap-0.5">
        <T w="heavy" className="text-lg">
          Notas del día
        </T>
        <T className="text-xs text-muted">
          {note?.text && author
            ? `Actualizado por ${author.name} a las ${clockOf(note.updated_at)}`
            : 'Cómo durmió, cómo comió, cómo se sintió…'}
        </T>
      </View>
      <Field multiline editable={canEdit} placeholder="Ej. Durmió bien, comió poco en el almuerzo." value={text} onChangeText={setDraft} />
      {dirty ? <PillButton variant="solid" label="Guardar nota" onPress={save} loading={busy} /> : null}
    </SoftCard>
  );
}
