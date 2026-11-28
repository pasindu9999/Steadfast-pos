import { ApiRequestError } from '../sync/api-client';

const BY_CODE: Readonly<Record<string, string>> = {
  INVALID_CREDENTIALS:
    'That store code or PIN isn’t right. Only a manager or owner can sign in here.',
  LOGIN_LOCKED: 'Too many attempts. Wait five minutes and try again.',
  RATE_LIMITED: 'Too many requests. Wait a minute and try again.',
  UNAUTHORIZED: 'Your session has ended. Sign in again.',
  NOT_FOUND: 'That item no longer exists.',
  NOT_EDITABLE: 'This item can’t be changed.',
  DUPLICATE_ID:
    'This delivery was already recorded with other quantities. The stock shown is up to date: enter only what is still missing.',
  STOCK_CHANGED:
    'The stock changed since this list was loaded. It has been refreshed: check your count and save again.',
  ALREADY_RESOLVED: 'This one is already resolved. The list has been refreshed.',
  VALIDATION_FAILED: 'The server refused those details. Check them and try again.',
};

/** What to tell the owner. Raw errors are never shown. */
export function adminMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) return 'Something went wrong. Try again.';
  const { kind, code, values } = error;
  if (kind === 'network') return 'Can’t reach the server. Check the connection and try again.';
  if (kind === 'invalid_response') {
    return 'The server sent an unexpected reply. Check the server address and any Wi-Fi sign-in page.';
  }
  if (code === 'DUPLICATE_SKU') return `SKU already used: ${values.join(', ')}. Change it.`;
  if (code === 'DUPLICATE_BARCODE') {
    return `Barcode already used: ${values.join(', ')}. Change it.`;
  }
  return (code !== null && BY_CODE[code]) || 'The server had a problem. Try again shortly.';
}
