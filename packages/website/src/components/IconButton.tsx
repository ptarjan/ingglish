import type { ComponentProps, ReactNode } from 'react';
import { CheckIcon } from './Icons';

/** An icon button that copies something: it shows a tick just after. */
export function CopyButton({
  copied,
  copiedLabel = 'Copied',
  icon,
  label,
  ...props
}: ComponentProps<'button'> & {
  copied: boolean;
  copiedLabel?: string;
  icon: ReactNode;
  label: string;
}) {
  return (
    <IconButton
      className={copied ? 'btn-copied' : ''}
      label={copied ? copiedLabel : label}
      title={copied ? 'Copied!' : label}
      {...props}
    >
      {copied ? <CheckIcon /> : icon}
    </IconButton>
  );
}

/** A toolbar button that is only an icon, named for screen readers and in its tooltip. */
export function IconButton({
  children,
  className = '',
  label,
  title = label,
  ...props
}: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      aria-label={label}
      className={`btn-secondary btn-icon ${className}`}
      title={title}
      {...props}
    >
      {children}
    </button>
  );
}
