// Only the disposable HTTPS distribution contains this entry and its pinned origin.
import { mountAccount } from './account.mjs';
import { checkoutOrigin } from './checkout-origin.mjs';

export function mountHostedCheckout(root) {
  const view = root.ownerDocument.defaultView;
  return mountAccount(root, {
    hostedTestOrigin: checkoutOrigin,
    openCheckout: url => view.location.assign(url),
  });
}

if (typeof document !== 'undefined') {
  const root = document.querySelector('[data-account]');
  if (root) await mountHostedCheckout(root);
}
