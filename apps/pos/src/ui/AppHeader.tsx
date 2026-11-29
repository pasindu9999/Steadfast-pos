import { useOpenReturns } from '../returns/use-open-returns';
import { SyncBadge } from '../sync/SyncBadge';
import { Button } from './Button';
import { useCart, useRegister, useSession } from './context';
import { KeyHint } from './KeyHint';

export function AppHeader() {
  const { store, terminalCode } = useRegister();
  const staff = useSession((session) => session.staff);
  const signOut = useSession((session) => session.signOut);
  // Another person must not inherit a half-built sale and its approvals.
  const selling = useCart((cart) => cart.lines.length > 0);
  const openReturns = useOpenReturns();

  return (
    // One row from 820 px: the names are stacked to leave the sync badge its room.
    <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-slate-300 bg-white px-3 py-2">
      <div className="leading-tight">
        <h1 className="text-lg font-bold">{store.name}</h1>
        <p className="text-sm text-slate-600">Terminal {terminalCode}</p>
      </div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
        <SyncBadge />
        <Button aria-keyshortcuts="F8" onClick={() => openReturns()}>
          Returns <KeyHint name="F8" />
        </Button>
        <p className="text-right text-sm leading-tight">
          <span className="block font-semibold">{staff?.name} </span>
          <span className="block text-slate-600">({staff?.role})</span>
        </p>
        <Button
          onClick={signOut}
          disabled={selling}
          title={selling ? 'Finish, park or clear the sale first' : undefined}
        >
          Log out
        </Button>
      </div>
    </header>
  );
}
