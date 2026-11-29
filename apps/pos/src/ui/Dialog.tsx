import { useEffect, useEffectEvent, useId, type ReactNode } from 'react';

import { useRegisterState } from './context';
import { WARNING } from './styles';

interface DialogProps {
  title: string;
  onClose: () => void;
  /** Room for two columns in landscape. */
  wide?: boolean;
  children: ReactNode;
}

/** One step of the sale on top of the till. The till behind it is inert, so focus stays here. */
export function Dialog({ title, onClose, wide = false, children }: DialogProps) {
  const titleId = useId();
  const scanIgnored = useRegisterState((register) => register.scanIgnored);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      close();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    // An auto margin centres the dialog, and still lets a tall one be scrolled to its top.
    <div className="fixed inset-0 z-10 flex overflow-auto bg-slate-900/60 p-3">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`m-auto w-full max-w-md space-y-3 rounded-xl bg-white p-5 shadow-2xl ${wide ? 'wide:max-w-3xl' : ''}`}
      >
        <h2 id={titleId} className="text-xl font-bold">
          {title}
        </h2>
        {children}
        {/* There before its message is, so that the message is read out. */}
        <div role="status" className="empty:-mt-3">
          {scanIgnored && (
            <p className={`${WARNING} p-2 font-semibold`}>
              Scan ignored. Finish or close this step first.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
