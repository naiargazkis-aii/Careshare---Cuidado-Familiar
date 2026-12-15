import type { ComponentProps } from 'react';
import { Text } from 'react-native';

import { cn } from '@/lib/cn';

type TProps = ComponentProps<typeof Text> & {
  /** Nunito weight: body (600), strong (700), heavy (800). */
  w?: 'body' | 'strong' | 'heavy';
};

const WEIGHT = {
  body: 'font-body',
  strong: 'font-strong',
  heavy: 'font-heavy',
} as const;

/** The app's text: Nunito, slate by default. Every visible string goes through it. */
export function T({ w = 'body', className, ...rest }: TProps) {
  return <Text className={cn('text-sm text-foreground', className, WEIGHT[w])} {...rest} />;
}
