import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { SoftCard } from '@/components/care/soft-card';

import { PillButton } from '@/components/care/pill-button';
import { ScreenHeader } from '@/components/care/screen-header';
import { IconBubble } from '@/components/care/icon-bubble';
import { Pressable } from '@/components/pressable';
import { RowChevron } from '@/components/list-row';
import { PillToggle } from '@/components/pill-toggle';
import { T } from '@/components/t';
import { MonthGrid } from '@/features/care/components/month-grid';
import { ShiftCard } from '@/features/care/components/shift-card';
import { useCalendarScreen } from '@/features/care/hooks/use-calendar-screen';
import { useCanEdit } from '@/features/care/store/care-store';

export default function CalendarScreen() {
  const c = useCalendarScreen();
  const canEdit = useCanEdit();
  const n = c.dayShifts.length;

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="px-5 pt-safe-offset-2 pb-safe-offset-22 gap-4">
      <ScreenHeader title="Calendario" subtitle="Organizamos el cuidado, una familia más tranquila" />

      <PillToggle values={['mes', 'semana'] as const} labels={['Mes', 'Semana']} value={c.view} onChange={c.setView} />

      {c.view === 'mes' ? (
        <MonthGrid
          year={c.cursor.y}
          month={c.cursor.m}
          selected={c.selected}
          dots={c.dots}
          onSelect={c.select}
          onPrev={() => c.moveMonth(-1)}
          onNext={() => c.moveMonth(1)}
        />
      ) : (
        <MonthGrid
          year={c.cursor.y}
          month={c.cursor.m}
          days={c.week}
          title={c.weekTitle}
          selected={c.selected}
          dots={c.dots}
          onSelect={c.select}
          onPrev={() => c.moveWeek(-1)}
          onNext={() => c.moveWeek(1)}
        />
      )}

      <SoftCard>
        <View className="flex-row items-center gap-3">
          <View className="flex-1 gap-0.5">
            <T w="heavy" className="text-lg">
              {c.dayTitle}
            </T>
            <T className="text-xs text-muted">
              {n === 0 ? 'Nadie tiene turno todavía' : n === 1 ? '1 turno programado' : `${n} turnos programados`}
            </T>
          </View>
          {c.isToday ? null : <PillButton label="Hoy" onPress={c.goToday} />}
          {c.isToday ? (
            <View className="rounded-full bg-peach px-4 py-2">
              <T w="strong" className="text-xs text-coral">
                Hoy
              </T>
            </View>
          ) : null}
        </View>

        {c.dayShifts.map((s) => (
          <ShiftCard key={s.id} shift={s} />
        ))}

        {canEdit ? (
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/nuevo-turno',
                params: { date: c.selected },
              })
            }
          >
            <View className="flex-row items-center gap-3 rounded-3xl bg-peach px-4 py-3">
              <IconBubble icon="plus" tone="coral" solid size="md" />
              <T w="strong" className="flex-1 text-base">
                Añadir turno
              </T>
              <RowChevron />
            </View>
          </Pressable>
        ) : null}
      </SoftCard>
    </ScrollView>
  );
}
