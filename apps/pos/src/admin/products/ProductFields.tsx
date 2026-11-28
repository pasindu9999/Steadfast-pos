import { TextField } from '../../ui/TextField';
import { CategorySelect } from './CategorySelect';

export interface ProductDetails {
  name: string;
  brand: string;
  /** Empty for none. */
  categoryId: string;
  description: string;
}

/** The fields a product has of its own, apart from its variants. */
export function ProductFields({
  values,
  onChange,
}: {
  values: ProductDetails;
  onChange: (changes: Partial<ProductDetails>) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField
        label="Product name"
        value={values.name}
        onChange={(name) => onChange({ name })}
        error={null}
      />
      <TextField
        label="Brand (optional)"
        value={values.brand}
        onChange={(brand) => onChange({ brand })}
        error={null}
      />
      <CategorySelect
        value={values.categoryId}
        onChange={(categoryId) => onChange({ categoryId })}
      />
      <TextField
        label="Description (optional)"
        value={values.description}
        onChange={(description) => onChange({ description })}
        error={null}
      />
    </div>
  );
}
