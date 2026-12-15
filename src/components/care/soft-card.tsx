import type { ReactNode } from 'react';
import { View } from 'react-native';

import { cn } from '@/lib/cn';

/** The plain white rounded card (Estado de la familia, Gastos por persona). */
export function SoftCard({ children, className }: { children: ReactNode; className?: string }) {
  return <View className={cn('gap-3 rounded-3xl border border-border bg-surface p-4 shadow-sm', className)}>{children}</View>;
}
