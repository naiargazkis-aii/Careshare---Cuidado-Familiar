import { router, useLocalSearchParams } from 'expo-router';
import { Alert, ScrollView, View } from 'react-native';

import { CheckCircle } from '@/components/care/check-circle';
import { IconBubble } from '@/components/care/icon-bubble';
import { MemberAvatar } from '@/components/care/member-avatar';
import { PillButton } from '@/components/care/pill-button';
import { SheetHeader } from '@/components/care/sheet-header';
import { SoftCard } from '@/components/care/soft-card';
import { T } from '@/components/t';
import { useToggleTask } from '@/features/care/hooks/use-toggle-task';
import { useCanEdit, useCareStore } from '@/features/care/store/care-store';
import { clockOf, hhmm, todayKey } from '@/features/care/utils/dates';
import { errorText } from '@/features/care/utils/errors';
import { TASK_LABEL, TASK_LOOK } from '@/features/care/utils/look';
import { confirmDelete } from '@/lib/confirm';

export default function TaskScreen() {
  const params = useLocalSearchParams<{ id: string; date?: string }>();
  const date = params.date ?? todayKey();
  const task = useCareStore((s) => s.days[date]?.tasks.find((t) => t.id === params.id));
  const members = useCareStore((s) => s.members);
  const deleteTask = useCareStore((s) => s.deleteTask);
  const toggle = useToggleTask();
  const canEdit = useCanEdit();

  if (!task) {
    return (
      <View className="flex-1 gap-4 bg-background px-5 pt-safe-offset-2">
        <SheetHeader kind="back" title="Tarea" subtitle="Esta tarea ya no existe." />
      </View>
    );
  }

  const look = TASK_LOOK[task.category];
  const doneBy = members.find((m) => m.id === task.done_by);
  const assignee = members.find((m) => m.id === task.assignee_id);
  const done = Boolean(task.done_by);

  const remove = () =>
    confirmDelete({
      title: '¿Eliminar esta tarea?',
      message: task.date ? 'Se quitará de la lista de hoy.' : 'Dejará de aparecer cada día.',
      onConfirm: async () => {
        try {
          await deleteTask(task.id, date);
          router.back();
        } catch (e) {
          Alert.alert('No se pudo eliminar', errorText(e));
        }
      },
    });

  const facts = [
    { label: 'Hora', value: hhmm(task.time) },
    { label: 'Tipo', value: TASK_LABEL[task.category] },
    { label: 'Para', value: task.for_name },
    { label: 'Lugar', value: task.place },
    { label: 'Se repite', value: task.date ? 'Solo hoy' : 'Cada día' },
  ].filter((f) => f.value);

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="px-5 pt-safe-offset-2 pb-safe-offset-4 gap-4">
      <SheetHeader kind="back" title={task.title} subtitle={task.detail || undefined} />

      <SoftCard className={done ? 'bg-sage-soft' : undefined}>
        <View className="flex-row items-center gap-3">
          <IconBubble icon={look.icon} tone={look.tone} size="lg" />
          <View className="flex-1 gap-0.5">
            <T w="heavy" className="text-base">
              {done ? 'Hecho' : 'Pendiente'}
            </T>
            <T className="text-xs text-muted">
              {done && task.done_at
                ? `${doneBy?.name ?? 'Alguien'} lo marcó a las ${clockOf(task.done_at)}`
                : 'Toca el círculo cuando esté hecho'}
            </T>
          </View>
          <CheckCircle done={done} disabled={!canEdit} onToggle={() => toggle(task.id, date, !done)} />
        </View>
      </SoftCard>

      <SoftCard className="gap-2">
        {facts.map((f) => (
          <View key={f.label} className="flex-row justify-between gap-3 py-1">
            <T className="text-sm text-muted">{f.label}</T>
            <T w="strong" className="flex-1 text-right text-sm">
              {f.value}
            </T>
          </View>
        ))}
        <View className="flex-row items-center justify-between gap-3 py-1">
          <T className="text-sm text-muted">Responsable</T>
          {assignee ? (
            <View className="flex-row items-center gap-2">
              <MemberAvatar member={assignee} size="sm" />
              <T w="strong" className="text-sm">
                {assignee.name}
              </T>
            </View>
          ) : (
            <T w="strong" className="text-sm">
              Cualquiera
            </T>
          )}
        </View>
      </SoftCard>

      {canEdit ? <PillButton variant="ghost" wide label="Eliminar tarea" onPress={remove} /> : null}
    </ScrollView>
  );
}
