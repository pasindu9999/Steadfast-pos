import { ColourSize } from './ColourSize';

interface VariantNameProps {
  /** `Linen Shirt — Black / M`, as made by `variantDisplayName`. */
  name: string;
  /** The variant's own colour and size, where the catalogue still knows them. */
  variant?: { color: string; size: string } | undefined;
}

/**
 * A variant's name with its colour and size set apart. The text reads exactly as `name` does; a
 * name that doesn't match the variant is shown as it is.
 */
export function VariantName({ name, variant }: VariantNameProps) {
  const ending = variant && ` — ${variant.color} / ${variant.size}`;
  if (!variant || !ending || !name.endsWith(ending)) return name;

  return (
    <>
      {name.slice(0, -ending.length)}
      {' — '}
      <ColourSize color={variant.color} size={variant.size} />
    </>
  );
}
