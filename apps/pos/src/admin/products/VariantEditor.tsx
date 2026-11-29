import type { AdminVariant, UpdateVariantRequest } from '@pos/core';
import { useState } from 'react';

import { Button } from '../../ui/Button';
import { CELL, INPUT } from '../styles';
import { priceInput } from './price-text';
import { variantChanges } from './product-changes';

interface VariantEditorProps {
  variant: AdminVariant;
  busy: boolean;
  /** `null` when there is nothing to change. */
  onSave: (changes: UpdateVariantRequest | null) => void;
  onProblem: (problem: string) => void;
}

const FIELDS = [
  { field: 'sku', name: 'SKU', inputMode: 'text' },
  { field: 'barcode', name: 'Barcode', inputMode: 'text' },
  { field: 'price', name: 'Price', inputMode: 'decimal' },
] as const;

/** One variant's row on the product page. */
export function VariantEditor({ variant, busy, onSave, onProblem }: VariantEditorProps) {
  const label = `${variant.color} / ${variant.size}`;
  const [values, setValues] = useState({
    sku: variant.sku,
    barcode: variant.barcode ?? '',
    price: priceInput(variant.priceCents),
  });

  function save() {
    const result = variantChanges(variant, label, values);
    if (result.ok) onSave(result.changes);
    else onProblem(result.problem);
  }

  return (
    <tr>
      <th scope="row" className={CELL}>
        {label}
        {!variant.isActive && <span className="block font-normal">Archived</span>}
      </th>
      {FIELDS.map(({ field, name, inputMode }) => (
        <td key={field} className={CELL}>
          <input
            aria-label={`${name} for ${label}`}
            autoComplete="off"
            inputMode={inputMode}
            value={values[field]}
            onChange={(event) => setValues({ ...values, [field]: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !busy) save();
            }}
            className={`${INPUT} min-w-28`}
          />
        </td>
      ))}
      <td className={CELL}>{variant.onHand}</td>
      <td className={`${CELL} whitespace-nowrap`}>
        <Button aria-label={`Save ${label}`} disabled={busy} onClick={save}>
          Save
        </Button>{' '}
        <Button
          aria-label={`${variant.isActive ? 'Archive' : 'Restore'} ${label}`}
          variant={variant.isActive ? 'danger' : 'secondary'}
          disabled={busy}
          onClick={() => onSave({ isActive: !variant.isActive })}
        >
          {variant.isActive ? 'Archive' : 'Restore'}
        </Button>
      </td>
    </tr>
  );
}
