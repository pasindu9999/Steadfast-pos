import { formatAUD } from '@pos/core';
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';

import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { MoneyField } from '../ui/MoneyField';
import { ERROR_TEXT } from '../ui/styles';
import { CashKeypad } from './CashKeypad';
import { QuickTender } from './QuickTender';
import { amountKeypad, checkCash, EMPTY_KEYPAD, pressKey, typeAmount } from './tender';
import { TotalRow } from './TotalRow';
import { useCartTotals } from './use-cart-totals';
import { useCompleteSale } from './use-complete-sale';
import { useShortcut } from './use-shortcut';

export function CashDialog() {
  const totals = useCartTotals('cash');
  const { complete, cancel, committing, error } = useCompleteSale();
  const [keypad, setKeypad] = useState(EMPTY_KEYPAD);
  const field = useRef<HTMLInputElement>(null);
  const cash = checkCash(keypad.text, totals.totalCents);

  // After a quick amount, go back to it: Enter then completes, and typing replaces it.
  useLayoutEffect(() => {
    if (!keypad.replace) return;
    field.current?.focus();
    field.current?.select();
  }, [keypad]);

  // F2 a second time: the customer paid the exact amount.
  useShortcut((shortcut) => {
    if (shortcut === 'exact') setKeypad(amountKeypad(totals.totalCents));
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (cash.status !== 'ready') return;
    complete({ method: 'cash', tenderedCents: cash.tenderedCents });
  }

  return (
    <Dialog title="Cash payment" onClose={cancel} wide>
      <div>
        <TotalRow
          label="Total"
          id="pay-total"
          value={formatAUD(totals.totalCents - totals.roundingCents)}
        />
        {totals.roundingCents !== 0 && (
          <TotalRow
            label="Cash rounding"
            id="pay-rounding"
            value={formatAUD(totals.roundingCents)}
          />
        )}
        <TotalRow label="To pay" id="pay-due" value={formatAUD(totals.totalCents)} hero />
      </div>
      {/* In landscape the keypad stands beside the amounts. The tab order stays top to bottom. */}
      <form
        onSubmit={submit}
        className="grid gap-3 wide:grid-cols-2 wide:grid-rows-[auto_1fr_auto] wide:gap-x-5"
      >
        <MoneyField
          ref={field}
          label="Cash received"
          value={keypad.text}
          onChange={(text) => setKeypad((current) => typeAmount(current, text))}
          error={cash.status === 'invalid' ? cash.message : null}
        />
        <div className="space-y-3 wide:col-start-2 wide:row-span-3 wide:row-start-1 wide:self-end">
          <QuickTender
            dueCents={totals.totalCents}
            onAmount={(cents) => setKeypad(amountKeypad(cents))}
          />
          <CashKeypad onKey={(key) => setKeypad((current) => pressKey(current, key))} />
        </div>
        <p
          data-testid="change"
          role="status"
          className="flex min-h-28 flex-col justify-center rounded-lg bg-slate-100 px-3 py-2 font-bold tabular-nums"
        >
          {cash.status === 'ready' && (
            <>
              <span className="text-xl">Change </span>
              <span className="text-7xl leading-none">{formatAUD(cash.changeCents)}</span>
            </>
          )}
          {cash.status === 'short' && (
            <>
              <span className="text-xl">Still to pay </span>
              <span className="text-4xl">{formatAUD(cash.remainingCents)}</span>
            </>
          )}
        </p>
        <div className="space-y-3">
          {error !== null && (
            <p role="alert" className={ERROR_TEXT}>
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button
              type="submit"
              variant="primary"
              className="min-h-16 flex-1 text-xl"
              disabled={cash.status !== 'ready' || committing}
            >
              Complete sale
            </Button>
            <Button className="min-h-16" disabled={committing} onClick={cancel}>
              Cancel
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
