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
      className={`rounded-md border-2 p-3 font-semibold ${problem ? 'border-red-700 bg-red-100 text-red-900' : 'border-green-800 bg-green-100 text-green-900'}`}
    >
      {notice.text}
    </p>
  );
}
