import { useCart } from '../ui/context';
import { PANEL } from '../ui/styles';
import { CartLineItem } from './CartLineItem';
import { useCartTotals } from './use-cart-totals';

export function CartPanel() {
  const lines = useCart((cart) => cart.lines);
  // Line amounts are the same for cash and card: only the cart total is rounded.
  const totals = useCartTotals('card');

  return (
    // On a fitted screen only this scrolls.
    <section aria-label="Cart" className={`${PANEL} min-h-0 flex-1 overflow-auto`}>
      {lines.length === 0 ? (
        <div className="flex h-full min-h-40 flex-col items-center justify-center gap-3 p-6 text-center text-slate-600">
          <svg aria-hidden="true" viewBox="0 0 48 32" className="h-12 fill-current">
            <path d="M0 0h4v32H0zm7 0h2v32H7zm5 0h6v32h-6zm9 0h2v32h-2zm5 0h4v32h-4zm7 0h2v32h-2zm5 0h6v32h-6zm9 0h2v32h-2z" />
          </svg>
          <p className="text-lg">No items yet. Scan or search to start a sale.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-300">
          {lines.map((line, index) => (
            <CartLineItem key={line.key} line={line} priced={totals.lines[index]!} />
          ))}
        </ul>
      )}
    </section>
  );
}
