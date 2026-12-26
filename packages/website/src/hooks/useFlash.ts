import { useCallback, useEffect, useRef, useState } from 'react';

/** Something shown briefly: true for `ms` after each call. */
export function useFlash(ms = 1500): [boolean, () => void] {
  const [on, setOn] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
    },
    []
  );

  const flash = useCallback(() => {
    setOn(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setOn(false);
    }, ms);
  }, [ms]);

  return [on, flash];
}
