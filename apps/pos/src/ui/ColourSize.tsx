import { colourSwatch } from '../catalog/colour-swatch';

/** `Black / M`, with a swatch beside the colour and the size set apart. */
export function ColourSize({ color, size }: { color: string; size: string }) {
  const swatch = colourSwatch(color);
  return (
    <>
      {swatch !== undefined && (
        <span
          aria-hidden="true"
          data-swatch
          className="mr-1.5 inline-block size-4 rounded-full border border-slate-500 align-[-0.15em]"
          style={{ background: swatch }}
        />
      )}
      {`${color} / `}
      <span className="rounded border border-current px-1.5 font-bold">{size}</span>
    </>
  );
}
