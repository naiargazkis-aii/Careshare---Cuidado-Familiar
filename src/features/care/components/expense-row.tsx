import { router } from 'expo-router';
import { Alert, View } from 'react-native';

import { IconBubble } from '@/components/care/icon-bubble';
import { Pressable } from '@/components/pressable';
import { RowChevron } from '@/components/list-row';
import { T } from '@/components/t';
import { confirmDelete } from '@/lib/confirm';
import { useCareStore } from '@/features/care/store/care-store';
import type { Expense } from '@/features/care/types/care';
import { money, shortDay } from '@/features/care/utils/dates';
import { errorText } from '@/features/care/utils/errors';
import { EXPENSE_LOOK } from '@/features/care/utils/look';

export function ExpenseRow({ expense }: { expense: Expense }) {
  const look = EXPENSE_LOOK[expense.category];
  const payer = useCareStore((s) => s.members.find((m) => m.id === expense.member_id));
  const me = useCareStore((s) => s.me);
  const remove = useCareStore((s) => s.deleteExpense);
  const canDelete = me?.role === 'admin' || me?.id === expense.member_id;
  const line = [shortDay(expense.date), expense.place, payer?.name].filter(Boolean).join(' · ');

  const open = () => {
    const actions: {
      text: string;
      style?: 'cancel' | 'destructive';
      onPress?: () => void;
    }[] = [];
    if (expense.receipt_key) {
      actions.push({
        text: 'Ver recibo',
        onPress: () =>
          router.push({
            pathname: '/recibo',
            params: { key: expense.receipt_key ?? '' },
          }),
      });
    }
    if (canDelete) {
      actions.push({
        text: 'Eliminar gasto',
        style: 'destructive',
        onPress: () =>
          confirmDelete({
            title: '¿Eliminar este gasto?',
            message: 'Dejará de contar en el resumen de la familia.',
            onConfirm: () => remove(expense.id).catch((e) => Alert.alert('No se pudo eliminar', errorText(e))),
          }),
      });
    }
    actions.push({ text: 'Cerrar', style: 'cancel' });
    Alert.alert(
      `${expense.concept || look.label} · ${money(expense.amount_cents)}`,
      `Pagado por ${payer?.name ?? 'un familiar'}${expense.receipt_key ? ' · con recibo' : ''}`,
      actions,
    );
  };

  return (
    <Pressable onPress={open}>
      <View className="flex-row items-center gap-3 py-2.5">
        <IconBubble icon={look.icon} tone={look.tone} size="md" />
        <View className="flex-1 gap-0.5">
          <T w="strong" className="text-sm" numberOfLines={1}>
            {expense.concept || look.label}
          </T>
          <T className="text-xs text-muted" numberOfLines={1}>
            {line}
          </T>
        </View>
        <T w="heavy" className="text-sm">
          {money(expense.amount_cents)}
        </T>
        <RowChevron />
      </View>
    </Pressable>
  );
}
