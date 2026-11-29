import { type AdminProduct, receiveStockRequestSchema, STOCK_NOTE_MAX_LENGTH } from '@pos/core';
import { type FormEvent, useRef, useState } from 'react';
import { Link } from 'react-router';
import { v7 as uuidv7 } from 'uuid';

import { ApiRequestError } from '../../sync/api-client';
import { Button } from '../../ui/Button';
import { ColourSize } from '../../ui/ColourSize';
import { TextField } from '../../ui/TextField';
import { adminMessage } from '../admin-message';
import { useAdminCall } from '../context';
import { Message, type Notice } from '../Message';
import { CELL, FIGURE, HEAD, INPUT, LINK, PAGE_TITLE, TABLE } from '../styles';
import { readDelivery } from './delivery';

const COLUMNS = ['Variant', 'SKU', 'In stock', 'Quantity received'];

export function ReceiveStockForm({
  product,
  onChanged,
}: {
  product: AdminProduct;
  /** The stock shown is out of date. */
  onChanged: () => void;
}) {
  const call = useAdminCall();
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  // Kept until the delivery is recorded, so that a retry can't count it twice.
  const ids = useRef(new Map<string, string>());
  const variants = product.variants.filter((variant) => variant.isActive);

  function idFor(variantId: string) {
    const id = ids.current.get(variantId) ?? uuidv7();
    ids.current.set(variantId, id);
    return id;
  }

  function startAgain() {
    ids.current.clear();
    setTyped({});
    setNote('');
    onChanged();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const delivery = readDelivery(variants, typed, idFor);
    if (!delivery.ok) {
      setNotice({ kind: 'problem', text: delivery.problem });
      return;
    }
    const request = receiveStockRequestSchema.safeParse({ lines: delivery.lines, note });
    if (!request.success) {
      setNotice({ kind: 'problem', text: 'Check the note.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await call((api) => api.receiveStock(request.data));
      const units = `${delivery.units} ${delivery.units === 1 ? 'unit' : 'units'}`;
      setNotice({
        kind: 'done',
        text: `Received ${units}. Tills get the new stock at their next sync.`,
      });
      startAgain();
    } catch (reason) {
      setNotice({ kind: 'problem', text: adminMessage(reason) });
      if (reason instanceof ApiRequestError && reason.code === 'DUPLICATE_ID') startAgain();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="space-y-4">
      <h2 className={PAGE_TITLE}>Receive stock</h2>
      <p>
        {product.name}.{' '}
        <Link to={`/admin/products/${product.id}`} className={LINK}>
          Back to the product
        </Link>
      </p>
      <div className={TABLE}>
        <table className="w-full">
          <thead>
            <tr>
              {COLUMNS.map((name) => (
                <th
                  key={name}
                  scope="col"
                  className={`${HEAD} ${name === 'In stock' ? FIGURE : ''}`}
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {variants.map(({ id, color, size, sku, onHand }) => (
              <tr key={id}>
                <th scope="row" className={`${CELL} whitespace-nowrap`}>
                  <ColourSize color={color} size={size} />
                </th>
                <td className={CELL}>{sku}</td>
                <td className={`${CELL} ${FIGURE} ${onHand < 0 ? 'font-bold text-red-800' : ''}`}>
                  {onHand}
                </td>
                <td className={CELL}>
                  <input
                    aria-label={`Quantity received of ${color} / ${size}`}
                    autoComplete="off"
                    inputMode="numeric"
                    value={typed[id] ?? ''}
                    onChange={(event) => setTyped({ ...typed, [id]: event.target.value })}
                    className={`${INPUT} max-w-32`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TextField
        label="Note (optional)"
        maxLength={STOCK_NOTE_MAX_LENGTH}
        value={note}
        onChange={setNote}
        error={null}
      />
      <Message notice={notice} />
      <Button type="submit" variant="primary" disabled={busy}>
        Receive stock
      </Button>
    </form>
  );
}
