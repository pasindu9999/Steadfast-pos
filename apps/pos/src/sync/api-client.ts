/**
 * The only code in the app that calls `fetch` (CLAUDE.md rule 1). Checkout never imports it; the
 * back office builds its calls on `createRequest`.
 * Every response is parsed with the shared contracts before anything uses it.
 */
import {
  apiErrorSchema,
  duplicateValuesSchema,
  type EnrolResponse,
  enrolResponseSchema,
  healthResponseSchema,
  type PullResponse,
  pullResponseSchema,
  type PushRequest,
  type PushResponse,
  pushResponseSchema,
  seqGapResponseSchema,
} from '@pos/core';

/** Long enough for a sleeping server to wake and for a first catalogue download. */
const DEFAULT_TIMEOUT_MS = 60_000;
/** Connectivity is judged quickly (ARCH §4.7). */
export const HEALTH_TIMEOUT_MS = 3_000;

/** `network` covers offline, timeouts and refused connections. */
export type ApiFailureKind = 'network' | 'http' | 'invalid_response';

/** Carries no body and no headers, so it is safe to log. */
export class ApiRequestError extends Error {
  override readonly name = 'ApiRequestError';

  constructor(
    readonly kind: ApiFailureKind,
    readonly status: number | null = null,
    /** The API's error code, when it sent one. */
    readonly code: string | null = null,
    /** Where to resend from, after a `SEQ_GAP` (ARCH §4.4). */
    readonly expectedSeq: number | null = null,
    /** The SKUs or barcodes a duplicate error names. */
    readonly values: readonly string[] = [],
  ) {
    super(`API request failed: ${[kind, status, code].filter((part) => part !== null).join(' ')}`);
  }
}

export interface ApiClientOptions {
  /** Without `/v1`, as returned by `normaliseApiUrl`. */
  baseUrl: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

export interface ApiClient {
  /** Resolves only for a real answer from the API within 3 s. */
  health(): Promise<void>;
  enrol(enrolmentCode: string): Promise<EnrolResponse>;
  /** Omit the cursor for the first, full pull. */
  pull(deviceToken: string, cursor?: string): Promise<PullResponse>;
  push(deviceToken: string, request: PushRequest): Promise<PushResponse>;
}

interface Schema<T> {
  safeParse(value: unknown): { success: true; data: T } | { success: false };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** One call to a path under `/v1`, with its answer checked against a contract. */
export function createRequest({
  baseUrl,
  fetchFn = (input, init) => fetch(input, init),
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: ApiClientOptions) {
  return async function request<T>(
    path: string,
    schema: Schema<T>,
    init: RequestInit,
    limitMs = timeoutMs,
  ): Promise<T> {
    let response: Response;
    let text: string;
    // Not `AbortSignal.timeout`: this timer also covers reading the body and can be faked in tests.
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), limitMs);
    try {
      response = await fetchFn(`${baseUrl}/v1${path}`, {
        ...init,
        cache: 'no-store',
        signal: abort.signal,
      });
      text = await response.text();
    } catch {
      throw new ApiRequestError('network');
    } finally {
      clearTimeout(timer);
    }

    const body = parseJson(text);
    if (!response.ok) {
      if (response.status === 409) {
        const gap = seqGapResponseSchema.safeParse(body);
        if (gap.success) {
          const { error, expectedSeq } = gap.data;
          throw new ApiRequestError('http', 409, error.code, expectedSeq);
        }
      }
      const failure = apiErrorSchema.safeParse(body);
      const code = failure.success ? failure.data.error.code : null;
      const duplicate = duplicateValuesSchema.safeParse(body);
      const values = duplicate.success ? duplicate.data.values : [];
      throw new ApiRequestError('http', response.status, code, null, values);
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new ApiRequestError('invalid_response', response.status);
    return parsed.data;
  };
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const request = createRequest(options);

  return {
    health: async () => {
      await request('/health', healthResponseSchema, { method: 'GET' }, HEALTH_TIMEOUT_MS);
    },
    enrol: (enrolmentCode) =>
      request('/terminals/enrol', enrolResponseSchema, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ enrolmentCode }),
      }),
    pull: (deviceToken, cursor) => {
      const query = cursor === undefined ? '' : `?${new URLSearchParams({ cursor }).toString()}`;
      return request(`/sync/pull${query}`, pullResponseSchema, {
        method: 'GET',
        headers: { authorization: `Bearer ${deviceToken}` },
      });
    },
    push: (deviceToken, body) =>
      request('/sync/push', pushResponseSchema, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${deviceToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      }),
  };
}
