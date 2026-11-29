import { Button } from '../ui/Button';
import { useCart } from '../ui/context';
import { WARNING } from '../ui/styles';
import { unapprovedDiscountLines } from './approvals';
import { approveDiscounts } from './register-actions';
import { useCartTotals } from './use-cart-totals';
import { useActionDeps } from './use-register-actions';

/** Shown when a later change leaves a discount over the limit. Scanning carries on. */
export function ApprovalBanner() {
  const deps = useActionDeps();
  const cart = useCart((state) => state);
  const totals = useCartTotals('card');
  const waiting = unapprovedDiscountLines(cart, totals).length > 0;

  return (
    // There before its message is, so that the message is read out.
    <div role="status" className="empty:-mt-3">
      {waiting && (
        <div data-testid="approval-banner" className={`${WARNING} flex items-center gap-3 p-2`}>
          <p className="mr-auto font-semibold">A discount needs manager approval before payment.</p>
          <Button onClick={() => approveDiscounts(deps)}>Approve</Button>
        </div>
      )}
    </div>
  );
}
