import { useId } from 'react';

import { INPUT } from '../styles';
import { useAdminQuery } from '../use-admin-query';

export function CategorySelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (categoryId: string) => void;
}) {
  const id = useId();
  const { data, error } = useAdminQuery('categories', (api) => api.categories());

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block">
        Category
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={INPUT}
      >
        <option value="">None</option>
        {data?.categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </select>
      {error !== null && <p className="font-semibold text-red-800">{error}</p>}
    </div>
  );
}
