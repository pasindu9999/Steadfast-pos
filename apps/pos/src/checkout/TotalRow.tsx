/** Receipts use this too: `print/print.css` styles a row through `flex` and `data-large`. */
interface TotalRowProps {
  label: string;
  value: string;
  /** Marks the amount for tests. */
  id: string;
  large?: boolean;
  /** The amount to be paid, readable across the counter. Never on a receipt. */
  hero?: boolean;
  className?: string;
}

export function TotalRow({ label, value, id, large, hero, className = '' }: TotalRowProps) {
  const size = hero
    ? 'flex-wrap items-baseline font-bold'
    : large
      ? 'text-3xl font-bold'
      : 'text-lg';
  return (
    <p
      data-large={large || hero || undefined}
      className={`flex justify-between gap-x-4 ${size} ${className}`}
    >
      <span className={hero ? 'text-2xl' : undefined}>{label}</span>
      <span
        data-testid={id}
        className={`tabular-nums ${hero ? 'ml-auto text-6xl leading-none' : ''}`}
      >
        {value}
      </span>
    </p>
  );
}
