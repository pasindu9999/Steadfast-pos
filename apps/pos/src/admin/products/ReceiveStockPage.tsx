import { useParams } from 'react-router';

import { QueryState } from '../QueryState';
import { useAdminQuery } from '../use-admin-query';
import { ReceiveStockForm } from './ReceiveStockForm';

export function ReceiveStockPage() {
  const { id = '' } = useParams();
  const { data, error, reload } = useAdminQuery(`product:${id}`, (api) => api.product(id));

  if (data === null) return <QueryState error={error} onRetry={reload} />;
  return <ReceiveStockForm product={data.product} onChanged={reload} />;
}
