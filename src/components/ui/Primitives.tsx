import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  children: ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  style,
  children,
  ...rest
}: ButtonProps) {
  const sizeClass = size === 'sm' ? 'px-2.5 py-1.5 text-xs min-h-[34px]' : 'px-3.5 py-2 text-sm min-h-[40px]';

  const variantStyle =
    variant === 'primary'
      ? {
          backgroundColor: 'var(--accent-primary)',
          color: 'var(--accent-primary-fg)',
          border: '1px solid var(--accent-primary)',
        }
      : variant === 'danger'
        ? {
            backgroundColor: 'var(--status-error-bg)',
            color: 'var(--status-error)',
            border: '1px solid var(--status-error)',
          }
        : variant === 'ghost'
          ? {
              backgroundColor: 'transparent',
              color: 'var(--text-secondary)',
              border: '1px solid transparent',
            }
          : {
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-hairline)',
            };

  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${sizeClass} ${className}`}
      style={{ ...variantStyle, ...style }}
      {...rest}
    >
      {children}
    </button>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  unit?: string;
  error?: string | null;
}

export function FieldInput({ label, unit, error, className = '', id, ...rest }: InputProps) {
  const inputId = id ?? (label ? `field-${label.toLowerCase().replace(/\W+/g, '-')}` : undefined);
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={inputId} className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          {label}
        </label>
      )}
      <div
        className="flex items-center rounded-md border overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: error ? 'var(--status-error)' : 'var(--border-hairline)',
        }}
      >
        <input
          id={inputId}
          className={`w-full bg-transparent px-2.5 py-1.5 text-sm outline-none min-h-[38px] ${className}`}
          style={{ color: 'var(--text-primary)' }}
          {...rest}
        />
        {unit && (
          <span
            className="px-2.5 py-1.5 text-xs border-l shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface-muted)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            {unit}
          </span>
        )}
      </div>
      {error && (
        <span className="text-xs" style={{ color: 'var(--status-error)' }}>
          {error}
        </span>
      )}
    </div>
  );
}
