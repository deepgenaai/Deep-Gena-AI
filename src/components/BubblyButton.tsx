import { ReactNode } from 'react';

interface BubblyButtonProps {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  variant?: 'primary' | 'purple' | 'blue' | 'white' | 'green' | 'red';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  className?: string;
  fullWidth?: boolean;
  ariaLabel?: string;
}

const innerStyles: Record<NonNullable<BubblyButtonProps['variant']>, string> = {
  primary:
    'bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 text-white hover:brightness-105',
  purple:
    'bg-gradient-to-r from-purple-600 to-violet-600 text-white hover:brightness-105',
  blue:
    'bg-gradient-to-r from-blue-600 to-sky-500 text-white hover:brightness-105',
  white:
    'bg-white/95 text-slate-900 hover:bg-white',
  green:
    'bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:brightness-105',
  red:
    'bg-gradient-to-r from-rose-500 to-red-600 text-white hover:brightness-105',
};

const sizeStyles: Record<NonNullable<BubblyButtonProps['size']>, string> = {
  sm: 'px-4 py-1.5 text-xs',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-7 py-3.5 text-base',
};

export function BubblyButton({
  children,
  onClick,
  type = 'button',
  variant = 'primary',
  size = 'md',
  disabled = false,
  className = '',
  fullWidth = false,
  ariaLabel,
}: BubblyButtonProps) {
  const shellClass = variant === 'white' ? 'bubbly-shell-subtle' : 'bubbly-shell';

  return (
    <span
      className={`${shellClass} ${fullWidth ? 'w-full' : ''} ${
        disabled ? 'opacity-50 pointer-events-none' : ''
      } ${className}`}
    >
      <button
        type={type}
        disabled={disabled}
        onClick={onClick}
        aria-label={ariaLabel}
        className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-all cursor-pointer ${
          fullWidth ? 'w-full' : ''
        } ${innerStyles[variant]} ${sizeStyles[size]}`}
      >
        {children}
      </button>
    </span>
  );
}
