export interface Notice {
  kind: 'done' | 'problem';
  text: string;
}

/** The result of the last action, announced to screen readers. */
export function Message({ notice }: { notice: Notice | null }) {
  if (notice === null) return null;
  const problem = notice.kind === 'problem';
  return (
    <p
      role={problem ? 'alert' : 'status'}
      className={`rounded-md p-2 font-semibold ${problem ? 'bg-red-100 text-red-900' : 'bg-green-100 text-green-900'}`}
    >
      {notice.text}
    </p>
  );
}
