/** Class names shared by the back-office screens. Tap targets are at least 48 px (ARCH §9). */
export const LINK = 'inline-flex min-h-12 min-w-12 items-center font-semibold underline';

/** A link that is the screen's next step, so it looks like a button. */
export const ACTION_LINK =
  'inline-flex min-h-12 items-center rounded-md border-2 border-slate-900 bg-slate-900 px-4 font-semibold text-white hover:bg-slate-800';

export const INPUT = 'min-h-12 w-full rounded-md border-2 border-slate-500 bg-white px-2';

/** Around a table, which scrolls sideways inside it on a narrow screen. */
export const TABLE = 'overflow-x-auto rounded-lg border border-slate-300 bg-white';
export const CELL = 'border-b border-slate-300 p-2 text-left align-middle';
export const HEAD = 'border-b-2 border-slate-400 bg-slate-200 p-2 text-left align-bottom';
/** Added to a cell or heading of figures, which line up on the right. */
export const FIGURE = 'text-right! tabular-nums';
export const CAPTION = 'p-2 text-left text-lg font-bold';

export const PAGE_TITLE = 'text-2xl font-bold';
