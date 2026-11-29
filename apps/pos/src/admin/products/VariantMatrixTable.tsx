import { ColourSize } from '../../ui/ColourSize';
import { CELL, HEAD, INPUT, TABLE } from '../styles';
import type { FormRow, RowEdit } from './product-form';

const COLUMNS = [
  { field: 'sku', heading: 'SKU', label: 'SKU', inputMode: 'text', width: 'min-w-40' },
  {
    field: 'barcode',
    heading: 'Barcode (optional)',
    label: 'Barcode',
    inputMode: 'text',
    width: 'min-w-36',
  },
  { field: 'price', heading: 'Price ($)', label: 'Price', inputMode: 'decimal', width: 'min-w-20' },
  {
    field: 'qty',
    heading: 'Opening stock',
    label: 'Opening stock',
    inputMode: 'numeric',
    width: 'min-w-20',
  },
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
    <div className={TABLE}>
      <table className="w-full">
        <thead>
          <tr>
            <th scope="col" className={HEAD}>
              Variant
            </th>
            {COLUMNS.map((column) => (
              <th key={column.field} scope="col" className={HEAD}>
                {column.heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row" className={`${CELL} whitespace-nowrap`}>
                <ColourSize color={row.color} size={row.size} />
              </th>
              {COLUMNS.map(({ field, label, inputMode, width }) => (
                <td key={field} className={CELL}>
                  <input
                    aria-label={`${label} for ${row.label}`}
                    autoComplete="off"
                    inputMode={inputMode}
                    value={row[field]}
                    onChange={(event) => onEdit(row.key, { [field]: event.target.value })}
                    className={`${INPUT} ${width}`}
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
