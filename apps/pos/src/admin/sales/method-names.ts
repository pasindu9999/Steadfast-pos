const NAMES: Readonly<Record<string, string>> = {
  cash: 'Cash',
  card: 'Card',
  store_credit: 'Store credit',
};

/** `Cash`, or `Cash, Card` for a split payment. */
export const methodNames = (methods: readonly string[]) =>
  methods.map((method) => NAMES[method] ?? method).join(', ');
