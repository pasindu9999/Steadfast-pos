import { Button } from '../ui/Button';
import { useRegister, useRegisterState, useServices } from '../ui/context';
import { WARNING } from '../ui/styles';
import { noticeText } from './notice-text';

/** A message under the scan box. It never blocks: the next item replaces it. */
export function NoticeBar() {
  const { scanFocus } = useServices();
  const { catalog } = useRegister();
  const notice = useRegisterState((register) => register.notice);
  const dismiss = useRegisterState((register) => register.dismiss);
  const openDialog = useRegisterState((register) => register.openDialog);
  if (notice === null) return null;

  return (
    // Read out by the announcer, which is there before the message is.
    <div data-testid="notice" className={`${WARNING} flex items-center gap-3 p-2`}>
      <p className="mr-auto min-w-0 pl-1 font-semibold break-words">{noticeText(notice)}</p>
      {notice.type === 'not_found' && catalog.miscItem && (
        <Button
          className="shrink-0"
          onClick={() => openDialog({ type: 'misc_item', code: notice.code })}
        >
          Add misc item
        </Button>
      )}
      <Button
        className="shrink-0"
        onClick={() => {
          dismiss();
          scanFocus.focus();
        }}
      >
        Dismiss
      </Button>
    </div>
  );
}
