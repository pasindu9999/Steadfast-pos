import { useState } from 'react';
import { Link } from 'react-router';

import { Button } from '../../ui/Button';
import { EMPTY } from '../../ui/styles';
import { TextField } from '../../ui/TextField';
import { QueryState } from '../QueryState';
import { ACTION_LINK, CELL, FIGURE, HEAD, LINK, PAGE_TITLE, TABLE } from '../styles';
import { useAdminQuery } from '../use-admin-query';
import { useDebounced } from '../use-debounced';
import { priceRange } from './price-text';

const COLUMNS = ['Product', 'Brand', 'Category', 'Variants', 'Price', 'In stock'];
/** The columns from here on hold figures. */
const FIRST_FIGURE = 3;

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
        <h2 className={PAGE_TITLE}>Products</h2>
        <Link to="/admin/products/new" className={`${ACTION_LINK} ml-auto`}>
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
        <p className={EMPTY}>No products found.</p>
      ) : (
        <>
          <div className={TABLE}>
            <table className="w-full">
              <thead>
                <tr>
                  {COLUMNS.map((name, index) => (
                    <th
                      key={name}
                      scope="col"
                      className={`${HEAD} ${index >= FIRST_FIGURE ? FIGURE : ''}`}
                    >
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
                    <td className={`${CELL} ${FIGURE}`}>{product.variantCount}</td>
                    <td className={`${CELL} ${FIGURE}`}>
                      {priceRange(product.minPriceCents, product.maxPriceCents)}
                    </td>
                    <td className={`${CELL} ${FIGURE}`}>{product.onHand}</td>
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
