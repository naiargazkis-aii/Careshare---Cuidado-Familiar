import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

import type { DependentStatus, ExpenseCategory, MemberColor, ShiftKind, TaskCategory } from '@/features/care/types/care';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
export type Tone = 'sage' | 'coral' | 'lavender' | 'gold' | 'sky';

/** Static class strings per tone (Tailwind needs them written out in full). */
export const TONE = {
  sage: { soft: 'bg-sage-soft', solid: 'bg-sage', text: 'text-sage', accent: 'accent-sage' },
  coral: { soft: 'bg-peach', solid: 'bg-coral', text: 'text-coral', accent: 'accent-coral' },
  lavender: { soft: 'bg-lavender-soft', solid: 'bg-lavender', text: 'text-lavender', accent: 'accent-lavender' },
  gold: { soft: 'bg-gold-soft', solid: 'bg-gold', text: 'text-gold', accent: 'accent-gold' },
  sky: { soft: 'bg-sky-soft', solid: 'bg-sky', text: 'text-sky', accent: 'accent-sky' },
} as const;

export const MEMBER_TONE: Record<MemberColor, Tone> = {
  green: 'sage',
  lavender: 'lavender',
  coral: 'coral',
  gold: 'gold',
  sky: 'sky',
};

export const TASK_LOOK: Record<TaskCategory, { icon: IconName; tone: Tone; group: string }> = {
  medicacion: { icon: 'pill', tone: 'sage', group: 'Medicación' },
  comida: { icon: 'bowl-mix-outline', tone: 'coral', group: 'Comidas' },
  actividad: { icon: 'walk', tone: 'lavender', group: 'Actividades' },
  cita: { icon: 'stethoscope', tone: 'coral', group: 'Citas' },
  higiene: { icon: 'shower-head', tone: 'sky', group: 'Higiene' },
};

export const TASK_LABEL: Record<TaskCategory, string> = {
  medicacion: 'Medicación',
  comida: 'Comida',
  actividad: 'Actividad',
  cita: 'Cita médica',
  higiene: 'Higiene',
};

export const SHIFT_LOOK: Record<ShiftKind, { icon: IconName; tone: Tone; label: string }> = {
  turno: { icon: 'account-heart-outline', tone: 'coral', label: 'Turno' },
  medicacion: { icon: 'pill', tone: 'sage', label: 'Medicación' },
  paseo: { icon: 'walk', tone: 'lavender', label: 'Paseo' },
  cita: { icon: 'stethoscope', tone: 'coral', label: 'Cita' },
  comida: { icon: 'bowl-mix-outline', tone: 'gold', label: 'Comida' },
};

export const EXPENSE_LOOK: Record<ExpenseCategory, { icon: IconName; tone: Tone; label: string }> = {
  medicamentos: { icon: 'pill', tone: 'coral', label: 'Medicamentos' },
  alimentacion: { icon: 'bowl-mix-outline', tone: 'sage', label: 'Alimentación' },
  consultas: { icon: 'stethoscope', tone: 'lavender', label: 'Consultas' },
  transporte: { icon: 'car-outline', tone: 'coral', label: 'Transporte' },
};

export const STATUS_LOOK: Record<DependentStatus, { icon: IconName; tone: Tone; label: string; line: string }> = {
  bien: { icon: 'heart-outline', tone: 'sage', label: 'Todo bien', line: 'Bien' },
  en_camino: { icon: 'walk', tone: 'lavender', label: 'En camino', line: 'En camino' },
  atencion: { icon: 'alert-circle-outline', tone: 'coral', label: 'Atención', line: 'Necesita atención' },
  descansando: { icon: 'bed-outline', tone: 'sky', label: 'Descansando', line: 'Descansando' },
};

export const ROLE_LABEL = { admin: 'Administrador', cuidador: 'Cuidador', visualizador: 'Visualizador' } as const;

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}
