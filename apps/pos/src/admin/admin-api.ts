/** The back office's calls to `/v1/admin` (ARCH Appendix A). */
import {
  adminCategoriesResponseSchema,
  adminDailySalesResponseSchema,
  adminDiscrepanciesResponseSchema,
  type AdminLoginRequest,
  type AdminProductListQuery,
  adminProductListResponseSchema,
  adminProductResponseSchema,
  adminSessionResponseSchema,
  adminSyncIssuesResponseSchema,
  type CreateProductRequest,
  type ReceiveStockRequest,
  receiveStockResponseSchema,
  type ResolveDiscrepancyRequest,
  resolveDiscrepancyResponseSchema,
  type UpdateProductRequest,
  type UpdateVariantRequest,
} from '@pos/core';

import { createRequest } from '../sync/api-client';

export interface AdminApiOptions {
  /** Without `/v1`, as returned by `normaliseApiUrl`. */
  baseUrl: string;
  /** Absent before signing in. */
  token?: string;
  fetchFn?: typeof fetch;
}

export function createAdminApi({ baseUrl, token, fetchFn }: AdminApiOptions) {
  const request = createRequest({ baseUrl, fetchFn });
  const headers: Record<string, string> =
    token === undefined ? {} : { authorization: `Bearer ${token}` };

  const get = <T>(path: string, schema: Parameters<typeof request<T>>[1]) =>
    request(`/admin${path}`, schema, { method: 'GET', headers });
  const send = <T>(
    method: 'POST' | 'PATCH',
    path: string,
    body: unknown,
    schema: Parameters<typeof request<T>>[1],
  ) =>
    request(`/admin${path}`, schema, {
      method,
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  const id = encodeURIComponent;

  return {
    signIn: (body: AdminLoginRequest) => send('POST', '/session', body, adminSessionResponseSchema),
    categories: () => get('/categories', adminCategoriesResponseSchema),
    products: ({ q, archived, page }: AdminProductListQuery) => {
      const query = new URLSearchParams({ q, archived: String(archived), page: String(page) });
      return get(`/products?${query.toString()}`, adminProductListResponseSchema);
    },
    product: (productId: string) => get(`/products/${id(productId)}`, adminProductResponseSchema),
    createProduct: (body: CreateProductRequest) =>
      send('POST', '/products', body, adminProductResponseSchema),
    updateProduct: (productId: string, body: UpdateProductRequest) =>
      send('PATCH', `/products/${id(productId)}`, body, adminProductResponseSchema),
    updateVariant: (variantId: string, body: UpdateVariantRequest) =>
      send('PATCH', `/variants/${id(variantId)}`, body, adminProductResponseSchema),
    receiveStock: (body: ReceiveStockRequest) =>
      send('POST', '/stock/receive', body, receiveStockResponseSchema),
    discrepancies: () => get('/discrepancies', adminDiscrepanciesResponseSchema),
    resolveDiscrepancy: (discrepancyId: string, body: ResolveDiscrepancyRequest) =>
      send('PATCH', `/discrepancies/${id(discrepancyId)}`, body, resolveDiscrepancyResponseSchema),
    syncIssues: () => get('/sync/issues', adminSyncIssuesResponseSchema),
    /** Without a date, the store's today. */
    dailySales: (date?: string) => {
      const query = date ? `?${new URLSearchParams({ date }).toString()}` : '';
      return get(`/sales/today${query}`, adminDailySalesResponseSchema);
    },
  };
}

export type AdminApi = ReturnType<typeof createAdminApi>;
