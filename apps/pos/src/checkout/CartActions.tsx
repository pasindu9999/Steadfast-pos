import { Button } from '../ui/Button';
import { useCart, useRegisterState } from '../ui/context';
import { KeyHint } from '../ui/KeyHint';
import { undoLastScan } from './cart';
import { discountAmount } from './describe-discount';
import { ParkButtons } from './ParkButtons';
import { PaymentButtons } from './PaymentButtons';

export function CartActions() {
  const empty = useCart((cart) => cart.lines.length === 0);
  const undoable = useCart((cart) => cart.scanHistory.length > 0);
  const cartDiscount = useCart((cart) => cart.cartDiscount);
  const replace = useCart((cart) => cart.replace);
  const cart = useCart((state) => state);
  const openDialog = useRegisterState((register) => register.openDialog);

  return (
    // One row of five in the portrait dock; three short rows beside the cart in landscape.
    <div className="grid shrink-0 grid-cols-5 items-start gap-2 text-sm wide:grid-cols-6">
      <Button
        tight
        className="wide:col-span-3"
        disabled={!undoable}
        onClick={() => replace(undoLastScan(cart))}
      >
        Undo last scan
      </Button>
      <div className="wide:col-span-3">
        <Button
          tight
          className="w-full"
          disabled={empty}
          aria-keyshortcuts="F4"
          onClick={() => openDialog({ type: 'discount', target: { type: 'cart' } })}
        >
          Cart discount <KeyHint name="F4" />
        </Button>
        {cartDiscount && (
          <p className="text-center">{discountAmount(cartDiscount)} off the whole sale</p>
        )}
      </div>
      <Button
        variant="quietDanger"
        tight
        className="wide:col-span-2"
        disabled={empty}
        onClick={() => openDialog({ type: 'clear_sale' })}
      >
        Clear sale
      </Button>
      <ParkButtons />
      <PaymentButtons />
    </div>
  );
}
