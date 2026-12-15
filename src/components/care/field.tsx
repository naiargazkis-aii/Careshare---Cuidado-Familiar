import type { ComponentProps } from 'react';
import { TextInput, View } from 'react-native';

import { T } from '@/components/t';
import { cn } from '@/lib/cn';

type FieldProps = ComponentProps<typeof TextInput> & {
  label?: string;
  hint?: string;
};

/** A labelled rounded input in the app's own type. */
export function Field({ label, hint, multiline, className, ...rest }: FieldProps) {
  return (
    <View className="gap-1.5">
      {label ? (
        <T w="strong" className="text-xs text-muted">
          {label}
        </T>
      ) : null}
      <TextInput
        placeholderTextColorClassName="accent-muted"
        multiline={multiline}
        className={cn(
          'rounded-2xl border border-border bg-field-background px-4 font-body text-base text-foreground',
          multiline ? 'min-h-24 py-3' : 'h-12 leading-none',
          className,
        )}
        textAlignVertical={multiline ? 'top' : 'center'}
        {...rest}
      />
      {hint ? <T className="text-xs text-muted">{hint}</T> : null}
    </View>
  );
}
