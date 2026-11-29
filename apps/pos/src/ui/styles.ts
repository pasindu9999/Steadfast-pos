/** Class names shared by the app's screens. Tap targets are at least 48 px (ARCH §9). */
export const PANEL = 'rounded-lg border border-slate-300 bg-white';

export const INPUT = 'min-h-12 w-full rounded-md border-2 border-slate-500 bg-white px-3 text-xl';

/** The box that takes a scan or a search. */
export const SCAN_INPUT =
  'min-h-14 w-full rounded-lg border-2 border-slate-700 bg-white px-4 text-xl';

/** A message to act on, which never blocks: notices, approvals, scans ignored and updates. */
export const WARNING = 'rounded-md border-2 border-amber-700 bg-amber-100 text-amber-950';

export const ERROR_TEXT = 'font-semibold text-red-800';

/** A short status beside the thing it describes. */
const CHIP = 'inline-block rounded-full border-2 px-3 font-semibold';
export const CHIP_AMBER = `${CHIP} border-amber-700 bg-amber-100 text-amber-950`;
export const CHIP_RED = `${CHIP} border-red-700 bg-red-50 text-red-800`;

export const LOADING = 'p-6 text-center text-lg text-slate-600';

/** There is nothing to show, and that is not a fault. */
export const EMPTY =
  'rounded-lg border-2 border-dashed border-slate-300 bg-white p-6 text-center text-slate-600';
