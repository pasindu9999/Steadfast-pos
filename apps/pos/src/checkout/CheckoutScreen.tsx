import { CartPanel } from './CartPanel';
import { NoticeBar } from './NoticeBar';
import { ScanBar } from './ScanBar';
import { TotalsPanel } from './TotalsPanel';

/**
 * Landscape: the sale on the left, totals and payment on the right. Portrait: totals and payment
 * docked below. Where the screen is large enough, only the cart scrolls.
 */
export function CheckoutScreen() {
  return (
    <div className="flex flex-col gap-3 fit:h-full wide:grid wide:grid-cols-[minmax(0,1fr)_22rem] wide:grid-rows-[minmax(0,1fr)]">
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <ScanBar />
        <NoticeBar />
        <CartPanel />
      </div>
      <TotalsPanel />
    </div>
  );
}
