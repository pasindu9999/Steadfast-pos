import { CELL, INPUT } from '../styles';
import type { FormRow, RowEdit } from './product-form';

const COLUMNS = [
  { field: 'sku', heading: 'SKU', label: 'SKU', inputMode: 'text' },
  { field: 'barcode', heading: 'Barcode (optional)', label: 'Barcode', inputMode: 'text' },
  { field: 'price', heading: 'Price ($)', label: 'Price', inputMode: 'decimal' },
  { field: 'qty', heading: 'Opening stock', label: 'Opening stock', inputMode: 'numeric' },
] as const;

/** One editable row for each colour and size of a new product. */
export function VariantMatrixTable({
  rows,
  onEdit,
}: {
  rows: readonly FormRow[];
  onEdit: (key: string, edit: RowEdit) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr>
            <th scope="col" className={CELL}>
              Variant
            </th>
            {COLUMNS.map((column) => (
              <th key={column.field} scope="col" className={CELL}>
                {column.heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row" className={CELL}>
                {row.label}
              </th>
              {COLUMNS.map(({ field, label, inputMode }) => (
                <td key={field} className={CELL}>
                  <input
                    aria-label={`${label} for ${row.label}`}
                    autoComplete="off"
                    inputMode={inputMode}
                    value={row[field]}
                    onChange={(event) => onEdit(row.key, { [field]: event.target.value })}
                    className={`${INPUT} min-w-28`}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
