import { formatAUD } from '@pos/core';

import { useRegister } from '../ui/context';
import { PANEL } from '../ui/styles';
import { ApprovalBanner } from './ApprovalBanner';
import { CartActions } from './CartActions';
import { TotalRow } from './TotalRow';
import { useCartTotals } from './use-cart-totals';

/** In the portrait dock the small rows sit left of the total. */
const SMALL = 'col-start-1 wide:col-auto';

export function TotalsPanel() {
  const { store } = useRegister();
  const card = useCartTotals('card');
  const cash = useCartTotals('cash');

  return (
    <section aria-label="Totals" className={`${PANEL} flex min-h-0 flex-col gap-3 p-4`}>
      {/* Scrolls only on a screen too short for both, so payment stays in reach. */}
      <div className="min-h-0 space-y-3 wide:flex-1 wide:overflow-auto">
        <div className="grid grid-cols-2 items-center gap-x-8 wide:grid-cols-1">
          <TotalRow
            className={SMALL}
            label="Subtotal"
            id="subtotal"
            value={formatAUD(card.subtotalCents)}
          />
          {card.discountCents > 0 && (
            <TotalRow
              className={SMALL}
              label="Discount"
              id="discount"
              value={formatAUD(-card.discountCents)}
            />
          )}
          <TotalRow
            className={SMALL}
            label={store.pricesIncludeTax ? 'GST included' : 'GST'}
            id="tax"
            value={formatAUD(card.taxCents)}
          />
          <TotalRow
            className="col-start-2 row-span-5 row-start-1 wide:col-auto wide:row-auto wide:my-1 wide:border-y-2 wide:border-slate-900 wide:py-3"
            label="Total"
            id="total"
            value={formatAUD(card.totalCents)}
            hero
          />
          {cash.roundingCents !== 0 && (
            <>
              <TotalRow
                className={SMALL}
                label="Cash rounding"
                id="rounding"
                value={formatAUD(cash.roundingCents)}
              />
              <TotalRow
                className={`${SMALL} text-2xl font-bold`}
                label="Cash total"
                id="cash-total"
                value={formatAUD(cash.totalCents)}
              />
            </>
          )}
        </div>
        <ApprovalBanner />
      </div>
      <CartActions />
    </section>
  );
}
