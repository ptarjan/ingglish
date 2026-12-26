import type { ComponentProps } from 'react';
import { useEffect, useRef } from 'react';

/** The button a screen wants pressed next: it takes focus when it appears. */
export function AutoFocusButton(props: ComponentProps<'button'>) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const id = setTimeout(() => ref.current?.focus(), 0);
    return () => {
      clearTimeout(id);
    };
  }, []);
  return <button className="btn-primary" {...props} ref={ref} />;
}

/** Leaves an answered round. */
export function NextButton({ isLast, onClick }: { isLast: boolean; onClick: () => void }) {
  return <AutoFocusButton onClick={onClick}>{isLast ? 'See Results' : 'Next'}</AutoFocusButton>;
}
