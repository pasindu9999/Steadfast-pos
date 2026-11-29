import {
  type AdminDiscrepancy,
  DISCREPANCY_REASONS,
  type DiscrepancyReason,
  type ResolveDiscrepancyRequest,
  resolveDiscrepancyRequestSchema,
  STOCK_NOTE_MAX_LENGTH,
} from '@pos/core';
import { type FormEvent, useId, useState } from 'react';
import { Link } from 'react-router';

import { variantDisplayName } from '../../catalog/display-name';
import { Button } from '../../ui/Button';
import { formatStoreDateTime } from '../../ui/format-time';
import { PANEL } from '../../ui/styles';
import { VariantName } from '../../ui/VariantName';
import { parseQty } from '../products/quantity';
import { INPUT, LINK } from '../styles';

const REASON_NAMES: Record<DiscrepancyReason, string> = {
  missed_receipt: 'A delivery wasn’t recorded',
  unlogged_return: 'A return wasn’t recorded',
  theft_or_loss: 'Theft or loss',
  miscount: 'Counting mistake',
};

interface DiscrepancyItemProps {
  item: AdminDiscrepancy;
  timeZone: string;
  busy: boolean;
  onSave: (request: ResolveDiscrepancyRequest) => void;
  onProblem: (problem: string) => void;
}

/** One item to count. What was typed stays when the list is refreshed. */
export function DiscrepancyItem({ item, timeZone, busy, onSave, onProblem }: DiscrepancyItemProps) {
  const headingId = useId();
  const name = variantDisplayName(item.productName, item.color, item.size);
  const [counted, setCounted] = useState('');
  // Nothing chosen to begin with, so the reason is always a decision.
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const countedQty = parseQty(counted);
    if (countedQty === null) {
      onProblem(`${name}: enter the counted quantity, 0 or more.`);
      return;
    }
    if (reason === '') {
      onProblem(`${name}: choose a reason.`);
      return;
    }
    const request = resolveDiscrepancyRequestSchema.safeParse({
      countedQty,
      onHandSeen: item.onHand,
      reason,
      note,
    });
    if (request.success) onSave(request.data);
    else onProblem(`${name}: check the note.`);
  }

  return (
    <article aria-labelledby={headingId} className={`${PANEL} space-y-2 p-4`}>
      <h3 id={headingId} className="text-xl font-bold">
        <VariantName name={name} variant={item} />
      </h3>
      <p>
        SKU {item.sku}.{' '}
        <strong className={item.onHand < 0 ? 'text-red-800' : undefined}>
          System shows {item.onHand}.
        </strong>
      </p>
      <p>
        Went below zero on {formatStoreDateTime(item.detectedAt, timeZone)}
        {item.trigger &&
          ` with receipt ${item.trigger.receiptNo} from ${item.trigger.terminalCode}`}
        , showing {item.onHandAtDetection}.
      </p>
      <Link to={`/admin/products/${item.productId}`} className={LINK}>
        View product
      </Link>
      <form noValidate onSubmit={submit} className="grid items-end gap-3 sm:grid-cols-4">
        <label className="block">
          Counted quantity
          <input
            aria-label={`Counted quantity of ${name}`}
            autoComplete="off"
            inputMode="numeric"
            value={counted}
            onChange={(event) => setCounted(event.target.value)}
            className={INPUT}
          />
        </label>
        <label className="block">
          Reason
          <select
            aria-label={`Reason for ${name}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className={INPUT}
          >
            <option value="">Choose a reason</option>
            {DISCREPANCY_REASONS.map((value) => (
              <option key={value} value={value}>
                {REASON_NAMES[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          Note (optional)
          <input
            aria-label={`Note for ${name}`}
            autoComplete="off"
            maxLength={STOCK_NOTE_MAX_LENGTH}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={INPUT}
          />
        </label>
        <Button
          type="submit"
          variant="primary"
          aria-label={`Save count for ${name}`}
          disabled={busy}
        >
          Save count
        </Button>
      </form>
    </article>
  );
}
