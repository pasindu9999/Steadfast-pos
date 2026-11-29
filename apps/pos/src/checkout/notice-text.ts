import type { Notice } from './register-store';

/** The words of a notice, as shown and as read out. */
export function noticeText(notice: Notice): string {
  return notice.type === 'not_found' ? `No item with code ${notice.code}` : notice.text;
}
