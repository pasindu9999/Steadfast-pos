/** The key beside a button. Screen readers get it from `aria-keyshortcuts` instead. */
export function KeyHint({ name }: { name: string }) {
  return (
    <kbd
      aria-hidden="true"
      className="ml-1 rounded border border-current px-1 align-middle text-xs font-normal"
    >
      {name}
    </kbd>
  );
}
