import { type CalculatedLine, formatAUD } from '@pos/core';
import { useEffect, useRef } from 'react';

import { Button } from '../ui/Button';
import { useCart, useRegister, useRegisterState } from '../ui/context';
import { VariantName } from '../ui/VariantName';
import { type CartLine, isMiscLine, removeLine } from './cart';
import { discountSources } from './describe-discount';
import { changeQty } from './register-actions';
import { StockChip } from './StockChip';
import { useActionDeps } from './use-register-actions';

interface CartLineItemProps {
  line: CartLine;
  priced: CalculatedLine;
}

export function CartLineItem({ line, priced }: CartLineItemProps) {
  const deps = useActionDeps();
  const { catalog } = useRegister();
  const flash = useRegisterState((register) => register.flashKey === line.key);
  const openDialog = useRegisterState((register) => register.openDialog);
  const replace = useCart((cart) => cart.replace);
  const { key, name, qty, discount } = line;
  const row = useRef<HTMLLIElement>(null);

  // The line just added or counted again may be out of sight on a long cart.
  useEffect(() => {
    if (flash) row.current?.scrollIntoView?.({ block: 'nearest' });
  }, [flash, qty]);

  return (
    <li
      ref={row}
      data-flash={flash}
      className="space-y-1 px-3 py-2 data-[flash=true]:bg-blue-100 data-[flash=true]:shadow-[inset_6px_0_0_var(--color-blue-700)]"
    >
      <div className="flex items-center gap-x-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
          <span className="text-lg font-semibold">
            <VariantName name={name} variant={catalog.byVariantId(line.variantId)} />
          </span>
          {!isMiscLine(line) && <StockChip variantId={line.variantId} />}
        </div>
        <span className="text-sm text-slate-600">{formatAUD(line.unitPriceCents)} each</span>
        <span
          data-testid="line-total"
          className="min-w-24 text-right text-xl font-bold tabular-nums"
        >
          {formatAUD(priced.lineTotalCents)}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1">
          <Button
            aria-label={`Decrease quantity of ${name}`}
            className="text-2xl"
            disabled={qty <= 1}
            onClick={() => changeQty(deps, key, qty - 1)}
          >
            −
          </Button>
          <Button
            // The number shown is part of the name, for anyone who asks for it by voice.
            aria-label={`Edit quantity of ${name}, now ${qty}`}
            className="min-w-14 text-xl tabular-nums"
            onClick={() => openDialog({ type: 'quantity', key })}
          >
            <span data-testid="qty">{qty}</span>
          </Button>
          <Button
            aria-label={`Increase quantity of ${name}`}
            className="text-2xl"
            onClick={() => changeQty(deps, key, qty + 1)}
          >
            +
          </Button>
        </div>
        <div className="min-w-32 flex-1 text-sm">
          {priced.discountCents > 0 && (
            <p>
              Discount {formatAUD(-priced.discountCents)} ({discountSources(discount, priced)})
            </p>
          )}
        </div>
        <Button
          aria-label={`Discount on ${name}`}
          onClick={() => openDialog({ type: 'discount', target: { type: 'line', key } })}
        >
          Discount
        </Button>
        <Button
          variant="quietDanger"
          aria-label={`Remove ${name}`}
          onClick={() => replace(removeLine(deps.cart.getState(), key))}
        >
          Remove
        </Button>
      </div>
    </li>
  );
}
