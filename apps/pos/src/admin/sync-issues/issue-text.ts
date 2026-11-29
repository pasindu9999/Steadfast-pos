/** Words for the events the server is holding or refused (ARCH §4.4). */
import type { AdminSyncIssue, ErrorCode, EventType } from '@pos/core';

const TYPE_NAMES: Record<EventType, string> = {
  SALE_COMPLETED: 'Sale',
  SALE_VOIDED: 'Void',
  RETURN_COMPLETED: 'Return',
};

const REASONS: Partial<Record<ErrorCode, string>> = {
  TERMINAL_MISMATCH: 'It names another till.',
  UNSUPPORTED_EVENT: 'The server doesn’t know this kind of event.',
  INVALID_PAYLOAD: 'Its contents couldn’t be read.',
  STORE_MISMATCH: 'It names another store.',
  RECEIPT_MISMATCH: 'Its number isn’t one of this till’s.',
  DUPLICATE_RECEIPT: 'Its number is already used.',
  DUPLICATE_ID: 'Its id is already used.',
  UNKNOWN_VARIANT: 'It sells an item the server doesn’t have.',
  UNKNOWN_SALE: 'The sale it refers to can’t be found.',
  SALE_NOT_VOIDABLE: 'That sale can’t be voided: it has returns, or belongs to another till.',
  SALE_VOIDED: 'That sale was already voided.',
  UNKNOWN_SALE_LINE: 'It returns a line the sale doesn’t have.',
  OVER_RETURN: 'More was returned than was left of the sale. Check the money handed back.',
};

export const issueType = (type: string) => TYPE_NAMES[type as EventType] ?? type;

export function issueReason({ status, errorCode }: AdminSyncIssue): string {
  if (status === 'parked') {
    return 'Waiting for the original sale. Check that the other till has synced.';
  }
  return REASONS[errorCode as ErrorCode] ?? 'The server refused it.';
}
