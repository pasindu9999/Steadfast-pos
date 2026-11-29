import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '../../ui/Button';
import { PANEL } from '../../ui/styles';
import { TextField } from '../../ui/TextField';
import { adminMessage } from '../admin-message';
import { useAdminCall } from '../context';
import { Message } from '../Message';
import { PAGE_TITLE } from '../styles';
import {
  EMPTY_FORM,
  formRows,
  type ProductForm,
  type RowEdit,
  toCreateRequest,
} from './product-form';
import { ProductFields } from './ProductFields';
import { VariantMatrixTable } from './VariantMatrixTable';

export function NewProductPage() {
  const call = useAdminCall();
  const navigate = useNavigate();
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const change = (changes: Partial<ProductForm>) => setForm((now) => ({ ...now, ...changes }));
  const editRow = (key: string, edit: RowEdit) =>
    setForm((now) => ({ ...now, edits: { ...now.edits, [key]: { ...now.edits[key], ...edit } } }));
  const rows = formRows(form);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = toCreateRequest(form);
    if (!result.ok) {
      setProblem(result.problem);
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const { product } = await call((api) => api.createProduct(result.request));
      await navigate(`/admin/products/${product.id}`, {
        state: { notice: 'Product created. Tills get it at their next sync.' },
      });
    } catch (reason) {
      setProblem(adminMessage(reason));
      setBusy(false);
    }
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="space-y-4">
      <h2 className={PAGE_TITLE}>New product</h2>
      <div className={`${PANEL} space-y-3 p-4`}>
        <ProductFields values={form} onChange={change} />
      </div>
      <div className={`${PANEL} grid gap-3 p-4 sm:grid-cols-2`}>
        <TextField
          label="Colours, separated by commas"
          value={form.colours}
          onChange={(colours) => change({ colours })}
          error={null}
        />
        <TextField
          label="Sizes, separated by commas"
          value={form.sizes}
          onChange={(sizes) => change({ sizes })}
          error={null}
        />
        <TextField
          label="Price for every variant"
          inputMode="decimal"
          value={form.price}
          onChange={(price) => change({ price })}
          error={null}
        />
        <TextField
          label="Opening stock for each"
          inputMode="numeric"
          value={form.openingQty}
          onChange={(openingQty) => change({ openingQty })}
          error={null}
        />
      </div>
      {rows.length > 0 && <VariantMatrixTable rows={rows} onEdit={editRow} />}
      <Message notice={problem === null ? null : { kind: 'problem', text: problem }} />
      <Button type="submit" variant="primary" disabled={busy}>
        Create product
      </Button>
    </form>
  );
}
