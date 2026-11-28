import { useState } from 'react';
import { Link } from 'react-router';

import { Button } from '../../ui/Button';
import { TextField } from '../../ui/TextField';
import { QueryState } from '../QueryState';
import { CELL, LINK } from '../styles';
import { useAdminQuery } from '../use-admin-query';
import { useDebounced } from '../use-debounced';
import { priceRange } from './price-text';

const COLUMNS = ['Product', 'Brand', 'Category', 'Variants', 'Price', 'In stock'];

export function ProductListPage() {
  const [search, setSearch] = useState('');
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const query = { q: useDebounced(search.trim(), 300), archived, page };
  const { data, error, reload } = useAdminQuery(`products:${JSON.stringify(query)}`, (api) =>
    api.products(query),
  );
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="text-2xl font-bold">Products</h2>
        <Link to="/admin/products/new" className={`${LINK} ml-auto`}>
          New product
        </Link>
      </div>
      <TextField
        label="Search name, SKU or barcode"
        type="search"
        value={search}
        onChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        error={null}
      />
      <label className="flex min-h-12 items-center gap-2">
        <input
          type="checkbox"
          className="size-6"
          checked={archived}
          onChange={(event) => {
            setArchived(event.target.checked);
            setPage(1);
          }}
        />
        Show archived
      </label>

      {data === null || error !== null ? (
        <QueryState error={error} onRetry={reload} />
      ) : data.products.length === 0 ? (
        <p>No products found.</p>
      ) : (
        <>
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
                {data.products.map((product) => (
                  <tr key={product.id}>
                    <td className={CELL}>
                      <Link to={`/admin/products/${product.id}`} className={LINK}>
                        {product.name}
                      </Link>
                    </td>
                    <td className={CELL}>{product.brand}</td>
                    <td className={CELL}>{product.categoryName}</td>
                    <td className={CELL}>{product.variantCount}</td>
                    <td className={CELL}>
                      {priceRange(product.minPriceCents, product.maxPriceCents)}
                    </td>
                    <td className={CELL}>{product.onHand}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-4">
            <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous page
            </Button>
            <span>{`Page ${data.page} of ${pages}`}</span>
            <Button disabled={page >= pages} onClick={() => setPage(page + 1)}>
              Next page
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
