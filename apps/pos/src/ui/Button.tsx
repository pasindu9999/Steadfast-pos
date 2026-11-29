import type { ComponentProps } from 'react';

const OFF = 'disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-500';

const VARIANTS = {
  primary: `border-slate-900 bg-slate-900 text-white hover:bg-slate-800 ${OFF}`,
  secondary: `border-slate-400 bg-white text-slate-900 hover:bg-slate-100 ${OFF}`,
  danger: `border-red-700 bg-white text-red-800 hover:bg-red-50 ${OFF}`,
  /** Destructive, but not to be pressed in place of its neighbours. */
  quietDanger: `border-transparent bg-transparent text-red-800 hover:bg-red-50 disabled:text-slate-500`,
  /** Cash and card: they keep their weight and place while nothing can be paid. */
  pay: 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800 disabled:border-slate-400 disabled:bg-slate-200 disabled:text-slate-600',
};

type ButtonProps = ComponentProps<'button'> & {
  variant?: keyof typeof VARIANTS;
  /** Less room at the sides, for a label in a narrow column. */
  tight?: boolean;
};

/** At least 48 px each way, so it can be tapped (ARCH §9). */
export function Button({
  variant = 'secondary',
  tight = false,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`min-h-12 min-w-12 rounded-md border-2 ${tight ? 'px-1' : 'px-4'} font-semibold disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
