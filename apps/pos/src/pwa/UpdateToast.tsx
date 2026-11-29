import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { useStore } from 'zustand';

import { Button } from '../ui/Button';
import { useCart, useRegisterState, useServices, useSession } from '../ui/context';
import { WARNING } from '../ui/styles';
import { isTillIdle } from './till-idle';

/** Says that a new version is ready. It never takes the focus and never interrupts (ARCH §7.6). */
export function UpdateToast() {
  const { updates, stores } = useServices();
  const { available, applying } = useStore(updates.status);
  const { pathname } = useLocation();
  const signedIn = useSession((session) => session.staff !== null);
  const cartLines = useCart((cart) => cart.lines.length);
  const committing = useCart((cart) => cart.committing);
  const dialog = useRegisterState((register) => register.dialog?.type ?? null);
  const idle = isTillIdle({ signedIn, path: pathname, cartLines, committing, dialog });

  const path = useRef(pathname);
  useEffect(() => {
    path.current = pathname;
  }, [pathname]);

  /** The till as it is at that moment, which may be after the new version has taken over. */
  const idleNow = () => {
    const cart = stores.cart.getState();
    return isTillIdle({
      signedIn: stores.session.getState().staff !== null,
      path: path.current,
      cartLines: cart.lines.length,
      committing: cart.committing,
      dialog: stores.register.getState().dialog?.type ?? null,
    });
  };

  // Bottom left. In portrait the sale screen has its payment buttons there and its cart above, so
  // the message lies over the end of the scan box, where it covers no button.
  const place =
    pathname === '/'
      ? 'top-18 right-4 wide:top-auto wide:right-auto wide:bottom-4 wide:left-4'
      : 'bottom-4 left-4';

  return (
    <div role="status" className={`fixed z-[4] max-w-md print:hidden ${place}`}>
      {available && (
        <div className={`${WARNING} flex items-center gap-3 py-1.5 pr-1.5 pl-3 text-sm shadow-xl`}>
          <div>
            <p className="font-bold">Update available</p>
            <p>
              {idle ? 'You will enter your PIN again.' : 'Finish the current sale or return first.'}
            </p>
          </div>
          <Button
            variant="primary"
            className="shrink-0"
            disabled={!idle || applying}
            onClick={() => updates.apply(idleNow)}
          >
            {applying ? 'Updating…' : 'Update now'}
          </Button>
        </div>
      )}
    </div>
  );
}
