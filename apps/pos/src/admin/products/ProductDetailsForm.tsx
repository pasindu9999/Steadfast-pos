import type { AdminProduct, UpdateProductRequest } from '@pos/core';
import { type FormEvent, useState } from 'react';

import { Button } from '../../ui/Button';
import { detailsOf, productChanges } from './product-changes';
import { ProductFields } from './ProductFields';

interface ProductDetailsFormProps {
  product: AdminProduct;
  busy: boolean;
  /** `null` when there is nothing to change. */
  onSave: (changes: UpdateProductRequest | null) => void;
  onProblem: (problem: string) => void;
}

export function ProductDetailsForm({ product, busy, onSave, onProblem }: ProductDetailsFormProps) {
  const [values, setValues] = useState(() => detailsOf(product));
  // Archiving takes two taps: it takes the product off every till.
  const [confirming, setConfirming] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = productChanges(product, values);
    if (result.ok) onSave(result.changes);
    else onProblem(result.problem);
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-3">
      <ProductFields
        values={values}
        onChange={(changes) => setValues((now) => ({ ...now, ...changes }))}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="primary" disabled={busy}>
          Save details
        </Button>
        {!product.isActive ? (
          <Button disabled={busy} onClick={() => onSave({ isActive: true })}>
            Restore product
          </Button>
        ) : confirming ? (
          <>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                setConfirming(false);
                onSave({ isActive: false });
              }}
            >
              Confirm archive
            </Button>
            <Button onClick={() => setConfirming(false)}>Keep product</Button>
          </>
        ) : (
          <Button variant="danger" disabled={busy} onClick={() => setConfirming(true)}>
            Archive product
          </Button>
        )}
      </div>
    </form>
  );
}
