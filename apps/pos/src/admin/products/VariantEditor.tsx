import type { AdminVariant, UpdateVariantRequest } from '@pos/core';
import { useState } from 'react';

import { Button } from '../../ui/Button';
import { ColourSize } from '../../ui/ColourSize';
import { CELL, FIGURE, INPUT } from '../styles';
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
  // Wide enough for a whole SKU or 13-digit barcode on a tablet held upright.
  { field: 'sku', name: 'SKU', inputMode: 'text', width: 'min-w-36' },
  { field: 'barcode', name: 'Barcode', inputMode: 'text', width: 'min-w-36' },
  { field: 'price', name: 'Price', inputMode: 'decimal', width: 'min-w-20' },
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
      <th scope="row" className={`${CELL} whitespace-nowrap`}>
        <ColourSize color={variant.color} size={variant.size} />
        {!variant.isActive && <span className="block font-normal">Archived</span>}
      </th>
      {FIELDS.map(({ field, name, inputMode, width }) => (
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
            className={`${INPUT} ${width}`}
          />
        </td>
      ))}
      <td className={`${CELL} ${FIGURE} ${variant.onHand < 0 ? 'font-bold text-red-800' : ''}`}>
        {variant.onHand}
      </td>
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
