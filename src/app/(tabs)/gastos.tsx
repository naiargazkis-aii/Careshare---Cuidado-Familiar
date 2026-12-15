import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Alert, ScrollView, View } from 'react-native';
import { withUniwind } from 'uniwind';

import { AlertBanner } from '@/components/care/alert-banner';
import { IconBubble } from '@/components/care/icon-bubble';
import { MemberAvatar } from '@/components/care/member-avatar';
import { MiniBars } from '@/components/care/mini-bars';
import { PillButton } from '@/components/care/pill-button';
import { ProgressBar } from '@/components/care/progress-bar';
import { ScreenHeader } from '@/components/care/screen-header';
import { SoftCard } from '@/components/care/soft-card';
import { Pressable } from '@/components/pressable';
import { T } from '@/components/t';
import { ExpenseRow } from '@/features/care/components/expense-row';
import { useExpensesScreen } from '@/features/care/hooks/use-expenses-screen';
import { useCanEdit } from '@/features/care/store/care-store';
import { money } from '@/features/care/utils/dates';
import { EXPENSE_LOOK, MEMBER_TONE, TONE } from '@/features/care/utils/look';

const Icon = withUniwind(MaterialCommunityIcons);

export default function ExpensesScreen() {
  const s = useExpensesScreen();
  const canEdit = useCanEdit();

  const pickMonth = () =>
    Alert.alert('Elige el mes', undefined, [
      ...s.months
        .slice()
        .reverse()
        .map((m) => ({
          text: m.label,
          onPress: () => s.setCursor({ y: m.y, m: m.m }),
        })),
      { text: 'Cancelar', style: 'cancel' as const },
    ]);

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="px-5 pt-safe-offset-2 pb-safe-offset-22 gap-4">
      <ScreenHeader title="Cuidando juntos" subtitle="Gastos" />

      <AlertBanner
        title="Recuerda incluir todos los gastos"
        text="Así mantenemos las cuentas claras entre todos."
        onPress={canEdit ? () => router.push('/nuevo-gasto') : undefined}
      />

      <SoftCard className="gap-2 bg-sage-soft shadow-none">
        <View className="flex-row items-center gap-3">
          <IconBubble icon="wallet-outline" tone="sage" size="md" />
          <T w="strong" className="flex-1 text-base">
            Gastos de este mes
          </T>
          <Pressable onPress={pickMonth}>
            <View className="flex-row items-center gap-1 rounded-full border border-border bg-surface px-3 py-1.5">
              <T w="strong" className="text-xs">
                {s.title}
              </T>
              <Icon name="chevron-down" size={16} colorClassName="accent-muted" />
            </View>
          </Pressable>
        </View>
        <View className="flex-row items-end justify-between gap-3">
          <View className="gap-0.5">
            <T w="heavy" className="text-3xl">
              {money(s.total)}
            </T>
            <T className="text-xs text-muted">{s.month.length === 1 ? '1 gasto registrado' : `${s.month.length} gastos registrados`}</T>
          </View>
          <MiniBars values={s.bars} active={s.activeBar} />
        </View>
      </SoftCard>

      {canEdit ? <PillButton variant="solid" wide plus label="Registrar gasto" onPress={() => router.push('/nuevo-gasto')} /> : null}

      <SoftCard>
        <T w="heavy" className="text-lg">
          Gastos por persona
        </T>
        {s.byPerson.length === 0 ? <T className="text-xs text-muted">Nadie ha registrado gastos este mes.</T> : null}
        {s.byPerson.map((p) => (
          <View key={p.member.id} className="flex-row items-center gap-3">
            <MemberAvatar member={p.member} size="md" />
            <View className="w-28 gap-0.5">
              <T w="strong" className="text-sm" numberOfLines={1}>
                {p.member.name}
              </T>
              <T className="text-xs text-muted">
                {money(p.cents)} ({s.pct(p.cents)}%)
              </T>
            </View>
            <View className="flex-1">
              <ProgressBar value={s.total ? p.cents / s.total : 0} fill={TONE[MEMBER_TONE[p.member.color]].solid} thick />
            </View>
          </View>
        ))}
      </SoftCard>

      <SoftCard>
        <T w="heavy" className="text-lg">
          Gastos por categoría
        </T>
        <View className="flex-row">
          {s.byCategory.map((c) => {
            const look = EXPENSE_LOOK[c.cat];
            return (
              <View key={c.cat} className="flex-1 items-center gap-1">
                <IconBubble icon={look.icon} tone={look.tone} size="lg" />
                <T className="text-xs text-muted" numberOfLines={1} adjustsFontSizeToFit>
                  {look.label}
                </T>
                <T w="heavy" className="text-sm">
                  {money(c.cents)}
                </T>
                <T className="text-xs text-muted">{s.pct(c.cents)}%</T>
              </View>
            );
          })}
        </View>
      </SoftCard>

      <SoftCard className="gap-1">
        <T w="heavy" className="text-lg">
          Últimos gastos
        </T>
        {s.month.length === 0 ? <T className="py-2 text-xs text-muted">Aún no hay gastos en {s.title.toLowerCase()}.</T> : null}
        {s.month.map((e, i) => (
          <View key={e.id}>
            {i > 0 ? <View className="h-px bg-border" /> : null}
            <ExpenseRow expense={e} />
          </View>
        ))}
      </SoftCard>
    </ScrollView>
  );
}
