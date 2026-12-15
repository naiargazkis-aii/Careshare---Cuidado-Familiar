import { router } from 'expo-router';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { SoftCard } from '@/components/care/soft-card';

import { PillButton } from '@/components/care/pill-button';
import { ProgressRing } from '@/components/care/progress-ring';
import { ScreenHeader } from '@/components/care/screen-header';
import { TintedCard } from '@/components/care/tinted-card';
import { T } from '@/components/t';
import { AllDone } from '@/features/care/components/all-done';
import { DayNote } from '@/features/care/components/day-note';
import { RemindersCard } from '@/features/care/components/reminders-card';
import { StatusPill } from '@/features/care/components/status-pill';
import { TaskRow } from '@/features/care/components/task-row';
import { useTasksScreen } from '@/features/care/hooks/use-tasks-screen';
import { useCanEdit, useCareStore } from '@/features/care/store/care-store';
import { TASK_LOOK } from '@/features/care/utils/look';

export default function TasksScreen() {
  const s = useTasksScreen();
  const canEdit = useCanEdit();
  const name = useCareStore((st) => st.dependents[0]?.name ?? 'Tu familiar');
  const allDone = s.tasks.length > 0 && s.done === s.tasks.length;

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="px-5 pt-safe-offset-2 pb-safe-offset-22 gap-4">
      <ScreenHeader title="Tareas de hoy" subtitle={s.title} />

      <View className="flex-row items-center gap-3 rounded-3xl bg-peach px-4 py-3">
        <ProgressRing done={s.done} total={s.tasks.length} size={60} />
        <View className="flex-1 gap-0.5">
          <T w="heavy" className="text-base">
            {s.headline}
          </T>
          <T className="text-xs text-muted">
            {s.done} de {s.tasks.length} tareas completadas
          </T>
        </View>
        <StatusPill status={s.status} />
      </View>

      {allDone ? <AllDone name={name} /> : null}

      <RemindersCard />

      {!s.loaded ? <ActivityIndicator /> : null}

      {s.groups.map((g) => {
        const look = TASK_LOOK[g.cat];
        const d = g.tasks.filter((t) => t.done_by).length;
        return (
          <TintedCard key={g.cat} icon={look.icon} tone={look.tone} title={look.group} subtitle={`${d} de ${g.tasks.length} completadas`}>
            {g.tasks.map((t) => (
              <TaskRow key={t.id} task={t} date={s.today} />
            ))}
          </TintedCard>
        );
      })}

      {s.loaded && s.tasks.length === 0 ? (
        <SoftCard className="items-center gap-2 py-6">
          <T w="heavy" className="text-base">
            Sin tareas para hoy
          </T>
          <T className="text-center text-xs text-muted">Añade la medicación, las comidas o una cita para que todos lo vean.</T>
        </SoftCard>
      ) : null}

      {canEdit ? <PillButton variant="solid" wide plus label="Añadir tarea" onPress={() => router.push('/nueva-tarea')} /> : null}

      <DayNote date={s.today} />
    </ScrollView>
  );
}
