import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

/** Runs `fn` when the screen gains focus and every `ms` while it stays focused. */
export function usePoll(fn: () => Promise<unknown>, ms: number, key = ''): void {
  const ref = useRef(fn);
  ref.current = fn;
  useFocusEffect(
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useCallback(() => {
      const run = () => {
        ref.current().catch(() => undefined);
      };
      run();
      const t = setInterval(run, ms);
      return () => clearInterval(t);
    }, [ms, key]),
  );
}
