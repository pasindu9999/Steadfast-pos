/**
 * An approximate swatch for a colour name, as a CSS background. The catalogue holds names only, so
 * this is a picture beside the name and never replaces it.
 */
const SWATCHES = new Map<string, string>([
  ['assorted', 'conic-gradient(#dc2626 0 25%, #facc15 0 50%, #16a34a 0 75%, #2563eb 0)'],
  ['black', '#111111'],
  ['camel', '#c19a6b'],
  ['champagne', '#f1ddb3'],
  ['charcoal', '#3f444a'],
  ['coral', '#ff7f66'],
  ['emerald', '#0f8a5f'],
  ['ivory', '#fbf6e3'],
  ['natural', '#ddd0b3'],
  ['navy', '#1b2a52'],
  ['olive', '#6b6e23'],
  ['rust', '#a9461d'],
  ['sage', '#9caf88'],
  ['sand', '#d6bf93'],
  ['sky', '#87c5eb'],
  ['stone', '#a8a29a'],
  ['tan', '#b98a5b'],
  ['terracotta', '#c4603f'],
  ['white', '#ffffff'],
]);

/** `undefined` for a name without one. */
export function colourSwatch(colour: string): string | undefined {
  return SWATCHES.get(colour.trim().toLowerCase());
}
