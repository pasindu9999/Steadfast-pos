import { DEMO_FOOTER } from '../print/receipt-text';

/** The demo watermark under each screen (task P9-6). Receipts print it in their own footer. */
export function DemoFooter() {
  return (
    <footer className="shrink-0 py-1 text-center text-xs text-slate-600 print:hidden">
      {DEMO_FOOTER}
    </footer>
  );
}
