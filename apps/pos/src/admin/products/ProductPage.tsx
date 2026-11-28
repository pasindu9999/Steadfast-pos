import type { AdminProductResponse } from '@pos/core';
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';

import type { AdminApi } from '../admin-api';
import { adminMessage } from '../admin-message';
import { useAdminCall } from '../context';
import { Message, type Notice } from '../Message';
import { QueryState } from '../QueryState';
import { CELL, LINK } from '../styles';
import { useAdminQuery } from '../use-admin-query';
import { ProductDetailsForm } from './ProductDetailsForm';
import { VariantEditor } from './VariantEditor';

type Save = (api: AdminApi) => Promise<AdminProductResponse>;

const COLUMNS = ['Variant', 'SKU', 'Barcode', 'Price ($)', 'In stock', 'Actions'];

export function ProductPage() {
  const { id = '' } = useParams();
  const call = useAdminCall();
  const { data, error, reload, setData } = useAdminQuery(`product:${id}`, (api) => api.product(id));
  // Set by the new product screen.
  const arrived = (useLocation().state as { notice?: string } | null)?.notice;
  const [notice, setNotice] = useState<Notice | null>(
    arrived ? { kind: 'done', text: arrived } : null,
  );
  const [busy, setBusy] = useState(false);
  const problem = (text: string) => setNotice({ kind: 'problem', text });

  /** `null` when a form had nothing to change. */
  async function save(action: Save | null) {
    if (action === null) {
      setNotice({ kind: 'done', text: 'Nothing to save.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      setData(await call(action));
      setNotice({ kind: 'done', text: 'Saved. Tills get the change at their next sync.' });
    } catch (reason) {
      problem(adminMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  if (data === null) return <QueryState error={error} onRetry={reload} />;
  const { product } = data;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="text-2xl font-bold">{product.name}</h2>
        {!product.isActive && (
          <span className="rounded-md bg-slate-200 px-2 py-1 font-semibold">Archived</span>
        )}
        <Link to={`/admin/products/${product.id}/receive`} className={`${LINK} ml-auto`}>
          Receive stock
        </Link>
      </div>
      <Message notice={notice} />
      <ProductDetailsForm
        // A saved product starts the form again from what the server stored.
        key={JSON.stringify([product.name, product.brand, product.categoryId, product.description])}
        product={product}
        busy={busy}
        onProblem={problem}
        onSave={(changes) =>
          void save(changes && ((api) => api.updateProduct(product.id, changes)))
        }
      />
      <h3 className="text-xl font-bold">Variants</h3>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr>
              {COLUMNS.map((name) => (
                <th key={name} scope="col" className={CELL}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {product.variants.map((variant) => (
              <VariantEditor
                key={JSON.stringify([variant.id, variant.sku, variant.barcode, variant.priceCents])}
                variant={variant}
                busy={busy}
                onProblem={problem}
                onSave={(changes) =>
                  void save(changes && ((api) => api.updateVariant(variant.id, changes)))
                }
              />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
