/** A back office API in memory: answers set per route, and a record of what was sent. */
import type {
  AdminDailySalesResponse,
  AdminDiscrepancy,
  AdminProduct,
  AdminSyncIssue,
  AdminProductListResponse,
  AdminSessionResponse,
  AdminVariant,
} from '@pos/core';

export const SERVER = 'https://api.test';
export const ADMIN_TOKEN = 'header.payload.signature';

export const PRODUCT_ID = '10000000-0000-4000-8000-000000000001';
export const BLACK_M_ID = '20000000-0000-4000-8000-000000000001';
export const BLACK_L_ID = '20000000-0000-4000-8000-000000000002';
export const SHIRTS_ID = '30000000-0000-4000-8000-000000000001';

export const sessionFixture: AdminSessionResponse = {
  token: ADMIN_TOKEN,
  expiresAt: '2026-11-29T03:00:00.000Z',
  staff: { id: '40000000-0000-4000-8000-000000000001', name: 'Morgan Manager', role: 'manager' },
  store: { code: 'S01', name: 'Demo Boutique', timezone: 'Australia/Sydney', currency: 'AUD' },
};

export const adminVariantFixture = (fields: Partial<AdminVariant> = {}): AdminVariant => ({
  id: BLACK_M_ID,
  sku: 'LIN-BLK-M',
  barcode: '2000000000015',
  size: 'M',
  sizeSort: 3,
  color: 'Black',
  priceCents: 8900,
  isActive: true,
  onHand: 1,
  ...fields,
});

export const adminProductFixture = (fields: Partial<AdminProduct> = {}): AdminProduct => ({
  id: PRODUCT_ID,
  name: 'Linen Shirt',
  brand: 'Harbour & Co',
  categoryId: SHIRTS_ID,
  description: null,
  isActive: true,
  variants: [
    adminVariantFixture(),
    adminVariantFixture({
      id: BLACK_L_ID,
      sku: 'LIN-BLK-L',
      barcode: null,
      size: 'L',
      sizeSort: 4,
      onHand: -1,
    }),
  ],
  ...fields,
});

export const listFixture = (
  fields: Partial<AdminProductListResponse> = {},
): AdminProductListResponse => ({
  products: [
    {
      id: PRODUCT_ID,
      name: 'Linen Shirt',
      brand: 'Harbour & Co',
      categoryName: 'Shirts',
      isActive: true,
      variantCount: 15,
      minPriceCents: 8900,
      maxPriceCents: 9900,
      onHand: 42,
    },
  ],
  page: 1,
  pageSize: 25,
  total: 1,
  ...fields,
});

export const DISCREPANCY_ID = '50000000-0000-4000-8000-000000000001';

export const discrepancyFixture = (fields: Partial<AdminDiscrepancy> = {}): AdminDiscrepancy => ({
  id: DISCREPANCY_ID,
  productId: PRODUCT_ID,
  productName: 'Linen Shirt',
  color: 'Black',
  size: 'M',
  sku: 'LIN-BLK-M',
  onHand: -1,
  onHandAtDetection: -1,
  detectedAt: '2026-11-20T01:00:00.000Z',
  trigger: { receiptNo: 'S01-T2-000001', terminalCode: 'T2' },
  ...fields,
});

export const syncIssueFixture = (fields: Partial<AdminSyncIssue> = {}): AdminSyncIssue => ({
  eventId: '60000000-0000-4000-8000-000000000001',
  terminalCode: 'T1',
  seq: 4,
  type: 'RETURN_COMPLETED',
  status: 'rejected',
  errorCode: 'OVER_RETURN',
  documentNo: 'R-S01-T1-000003',
  occurredAt: '2026-11-20T01:00:00.000Z',
  receivedAt: '2026-11-20T01:05:00.000Z',
  ...fields,
});

export const dailySalesFixture = (
  fields: Partial<AdminDailySalesResponse> = {},
): AdminDailySalesResponse => ({
  date: '2026-11-20',
  timezone: 'Australia/Sydney',
  totals: {
    saleCount: 2,
    salesCents: 26700,
    taxCents: 2427,
    cashCents: 8900,
    cardCents: 17800,
    voidCount: 1,
    voidedCents: 3500,
    returnCount: 1,
    refundCents: 4500,
    cashRefundCents: 0,
    cardRefundCents: 4500,
    netCents: 22200,
  },
  sales: [
    {
      id: '70000000-0000-4000-8000-000000000001',
      receiptNo: 'S01-T1-000002',
      terminalCode: 'T1',
      occurredAt: '2026-11-20T02:00:00.000Z',
      status: 'completed',
      methods: ['card'],
      totalCents: 17800,
      flags: ['price_drift'],
    },
    {
      id: '70000000-0000-4000-8000-000000000002',
      receiptNo: 'S01-T1-000001',
      terminalCode: 'T1',
      occurredAt: '2026-11-20T01:00:00.000Z',
      status: 'voided',
      methods: ['cash'],
      totalCents: 3500,
      flags: [],
    },
  ],
  returns: [
    {
      id: '80000000-0000-4000-8000-000000000001',
      returnNo: 'R-S01-T2-000001',
      receiptNo: 'S01-T1-000002',
      terminalCode: 'T2',
      occurredAt: '2026-11-20T03:00:00.000Z',
      methods: ['card'],
      refundCents: 4500,
    },
  ],
  ...fields,
});

export interface SentRequest {
  /** `GET /admin/products` */
  route: string;
  query: Record<string, string>;
  body: unknown;
  token: string | null;
}

export interface Reply {
  status?: number;
  body: unknown;
}

type Route = Reply | ((request: SentRequest) => Reply);

export const failure = (status: number, code: string, extra: object = {}): Reply => ({
  status,
  body: { error: { code, message: 'details for developers' }, ...extra },
});

export function fakeAdminServer(routes: Record<string, Route> = {}) {
  const server = {
    online: true,
    requests: [] as SentRequest[],
    routes: {
      'POST /admin/session': { body: sessionFixture },
      'GET /admin/categories': { body: { categories: [{ id: SHIRTS_ID, name: 'Shirts' }] } },
      'GET /admin/products': { body: listFixture() },
      [`GET /admin/products/${PRODUCT_ID}`]: { body: { product: adminProductFixture() } },
      'GET /admin/discrepancies': { body: { discrepancies: [discrepancyFixture()] } },
      'GET /admin/sync/issues': { body: { issues: [syncIssueFixture()], total: 1 } },
      'GET /admin/sales/today': { body: dailySalesFixture() },
      ...routes,
    } as Record<string, Route>,
    /** The requests made to one route. */
    sent: (route: string) => server.requests.filter((request) => request.route === route),
    fetchFn: ((input: string, init: RequestInit = {}) => {
      if (!server.online) return Promise.reject(new TypeError('offline'));
      const url = new URL(input);
      const route = `${init.method ?? 'GET'} ${url.pathname.replace(/^\/v1/, '')}`;
      if (route === 'GET /health') return Promise.resolve(Response.json({ status: 'ok' }));

      const request: SentRequest = {
        route,
        query: Object.fromEntries(url.searchParams),
        body: typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
        token: new Headers(init.headers).get('authorization'),
      };
      server.requests.push(request);
      const found = server.routes[route] ?? failure(404, 'NOT_FOUND');
      const { status = 200, body } = typeof found === 'function' ? found(request) : found;
      return Promise.resolve(Response.json(body, { status }));
    }) as typeof fetch,
  };
  return server;
}

export type FakeAdminServer = ReturnType<typeof fakeAdminServer>;
