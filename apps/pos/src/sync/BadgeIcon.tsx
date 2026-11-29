import type { BadgeTone } from './badge-state';

/** A different shape for each state, so it can be told apart at a glance without colour. */
const SHAPES: Record<BadgeTone, string> = {
  // A tick in a circle.
  green: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-5 10 3.5 3.5L17 9',
  // Two arrows chasing each other.
  blue: 'M4 11a8 8 0 0 1 14-5l2 2m0-5v5h-5M20 13a8 8 0 0 1-14 5l-2-2m0 5v-5h5',
  // A cloud struck through.
  amber: 'M7 18h10a4 4 0 0 0 .8-7.9A6 6 0 0 0 6.4 9.5 4.3 4.3 0 0 0 7 18ZM3 3l18 18',
  // A warning triangle.
  red: 'M12 3 2 21h20L12 3Zm0 6v6m0 3v.5',
  // Three dots.
  grey: 'M5 12h.5M12 12h.5M19 12h.5',
};

export function BadgeIcon({ tone }: { tone: BadgeTone }) {
  return (
    <svg
      aria-hidden="true"
      data-icon={tone}
      viewBox="0 0 24 24"
      className="size-6 shrink-0 fill-none stroke-current"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={SHAPES[tone]} />
    </svg>
  );
}
