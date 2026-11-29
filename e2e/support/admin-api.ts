/**
 * What the server holds, read through its back-office endpoints and parsed with the shared
 * contracts, so the stack tests assert on the database rather than on a till's screen.
 */
import {
  adminDailySalesResponseSchema,
  adminDiscrepanciesResponseSchema,
  adminProductListResponseSchema,
  adminProductResponseSchema,
  adminSessionResponseSchema,
  adminSyncIssuesResponseSchema,
} from '@pos/core';

/** The demo seed's manager. */
export const MANAGER = { name: 'Morgan Manager', pin: '9999' };

export async function signInOwner(apiUrl: string) {
  const request = async (path: string, init: RequestInit = {}): Promise<unknown> => {
    const response = await fetch(`${apiUrl}/v1/admin${path}`, init);
    if (!response.ok) throw new Error(`${path} answered ${response.status}`);
    return response.json();
  };

  const { token } = adminSessionResponseSchema.parse(
    await request('/session', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ storeCode: 'S01', pin: MANAGER.pin }),
    }),
  );
  const get = (path: string) => request(path, { headers: { authorization: `Bearer ${token}` } });

  return {
    /** Today in the store's time zone. */
    today: async () => adminDailySalesResponseSchema.parse(await get('/sales/today')),
    openDiscrepancies: async () =>
      adminDiscrepanciesResponseSchema.parse(await get('/discrepancies')).discrepancies,
    syncIssues: async () => adminSyncIssuesResponseSchema.parse(await get('/sync/issues')).issues,
    /** The server's stock level of one variant. */
    async onHand(sku: string): Promise<number> {
      const { products } = adminProductListResponseSchema.parse(
        await get(`/products?q=${encodeURIComponent(sku)}`),
      );
      for (const { id } of products) {
        const { product } = adminProductResponseSchema.parse(await get(`/products/${id}`));
        const variant = product.variants.find((each) => each.sku === sku);
        if (variant) return variant.onHand;
      }
      throw new Error(`no variant ${sku}`);
    },
  };
}

export type Owner = Awaited<ReturnType<typeof signInOwner>>;
