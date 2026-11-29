import { useEffect, useState } from 'react';

import { describeCartChange } from '../checkout/describe-cart-change';
import { noticeText } from '../checkout/notice-text';
import { useServices } from './context';

/** Tells screen readers what a scan did, and what else changed on the sale. */
export function Announcer() {
  const { stores } = useServices();
  const [said, setSaid] = useState({ text: '', count: 0 });

  useEffect(() => {
    function say(text: string | null) {
      if (text !== null) setSaid(({ count }) => ({ text, count: count + 1 }));
    }
    const stopCart = stores.cart.subscribe((cart, before) => say(describeCartChange(before, cart)));
    const stopNotices = stores.register.subscribe(({ notice }, before) => {
      if (notice !== before.notice && notice !== null) say(noticeText(notice));
    });
    return () => {
      stopCart();
      stopNotices();
    };
  }, [stores]);

  return (
    <p aria-live="polite" data-testid="announcement" className="sr-only">
      {/* A new element each time, so that the same words are read out again. */}
      <span key={said.count}>{said.text}</span>
    </p>
  );
}
