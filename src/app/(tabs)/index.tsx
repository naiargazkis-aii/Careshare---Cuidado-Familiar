import { router } from 'expo-router';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { AlertBanner } from '@/components/care/alert-banner';
import { PillButton } from '@/components/care/pill-button';
import { ProgressBar } from '@/components/care/progress-bar';
import { ScreenHeader } from '@/components/care/screen-header';
import { TintedCard } from '@/components/care/tinted-card';
import { T } from '@/components/t';
import { AllDone } from '@/features/care/components/all-done';
import { FamilyStatus } from '@/features/care/components/family-status';
import { TaskRow } from '@/features/care/components/task-row';
import { Tile } from '@/features/care/components/tile';
import { useHomeScreen } from '@/features/care/hooks/use-home-screen';

export default function HomeScreen() {
  const { today, tasks, done, todayShifts, unread, alert, loaded, firstName } = useHomeScreen();
  const allDone = tasks.length > 0 && done === tasks.length;

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="px-5 pt-safe-offset-2 pb-safe-offset-22 gap-4">
      <ScreenHeader title="Cuidando juntos" subtitle="Hoy" />

      {alert ? <AlertBanner title={alert.title} text={alert.text} onPress={() => router.push(alert.to)} /> : null}

      {allDone ? <AllDone name={firstName} /> : null}

      <TintedCard
        icon="calendar-check-outline"
        tone="sage"
        title="Tareas de hoy"
        onPress={() => router.push('/tareas')}
        right={
          <View className="w-20 items-end gap-1.5">
            <T w="strong" className="text-sm text-muted">
              {done}/{tasks.length}
            </T>
            <ProgressBar value={tasks.length ? done / tasks.length : 0} />
          </View>
        }
      >
        {!loaded ? (
          <View className="items-center py-6">
            <ActivityIndicator />
          </View>
        ) : null}
        {loaded && tasks.length === 0 ? (
          <View className="items-start gap-3 py-4">
            <T className="text-sm text-muted">No hay tareas para hoy.</T>
            <PillButton label="Añadir tarea" plus onPress={() => router.push('/nueva-tarea')} />
          </View>
        ) : null}
        {tasks.map((t) => (
          <TaskRow key={t.id} task={t} date={today} compact />
        ))}
      </TintedCard>

      <View className="flex-row gap-3">
        <Tile
          icon="message-processing-outline"
          tone="coral"
          title="Chat familiar"
          text={unread === 0 ? 'Todo leído' : unread === 1 ? '1 mensaje sin leer' : `${unread} mensajes sin leer`}
          onPress={() => router.push('/chat')}
        />
        <Tile
          icon="calendar-month-outline"
          tone="lavender"
          title="Calendario"
          text={
            todayShifts.length === 0
              ? 'Nada programado hoy'
              : todayShifts.length === 1
                ? 'Tienes 1 evento hoy'
                : `Tienes ${todayShifts.length} eventos hoy`
          }
          onPress={() => router.push('/calendario')}
        />
      </View>

      <FamilyStatus />
    </ScrollView>
  );
}
