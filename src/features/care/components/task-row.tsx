import { router } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { CheckCircle } from '@/components/care/check-circle';
import { IconBubble } from '@/components/care/icon-bubble';
import { PillButton } from '@/components/care/pill-button';
import { Pressable } from '@/components/pressable';
import { RowChevron } from '@/components/list-row';
import { T } from '@/components/t';
import { useToggleTask } from '@/features/care/hooks/use-toggle-task';
import { useCanEdit } from '@/features/care/store/care-store';
import type { Task } from '@/features/care/types/care';
import { hhmm } from '@/features/care/utils/dates';
import { TASK_LOOK } from '@/features/care/utils/look';
import { fadeIn } from '@/lib/motion';

interface TaskRowProps {
  task: Task;
  date: string;
  /** compact: the home list (no detail line, chevron instead of the mark button). */
  compact?: boolean;
}

export function TaskRow({ task, date, compact }: TaskRowProps) {
  const toggle = useToggleTask();
  const canEdit = useCanEdit();
  const done = Boolean(task.done_by);
  const look = TASK_LOOK[task.category];
  const where = task.place || task.for_name;
  const open = () => router.push({ pathname: '/tarea/[id]', params: { id: task.id, date } });

  const right = () => {
    if (done) {
      return (
        <Animated.View entering={fadeIn}>
          <T className="text-xs text-muted line-through">Completada</T>
        </Animated.View>
      );
    }
    if (task.category === 'cita') return <PillButton label="Ver detalles" chevron onPress={open} />;
    if (compact || !canEdit) return <RowChevron />;
    return <PillButton label="Marcar como hecha" onPress={() => toggle(task.id, date, true)} />;
  };

  return (
    <View className="flex-row items-center gap-3 py-3">
      <CheckCircle done={done} disabled={!canEdit} onToggle={() => toggle(task.id, date, !done)} />
      <Pressable onPress={open} className="flex-1">
        <View className="flex-row items-center gap-3">
          <IconBubble icon={look.icon} tone={done ? 'sage' : look.tone} size="md" />
          <View className="flex-1 gap-0.5">
            <T w="strong" className="text-sm" numberOfLines={1}>
              {task.title}
            </T>
            <T className="text-xs text-muted" numberOfLines={1}>
              {hhmm(task.time)}
              {where ? ` · ${where}` : ''}
            </T>
            {!compact && task.detail ? (
              <T className="text-xs text-muted" numberOfLines={1}>
                {task.detail}
              </T>
            ) : null}
          </View>
        </View>
      </Pressable>
      {right()}
    </View>
  );
}
