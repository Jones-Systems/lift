// Copied beside the built account module only in the disposable test site.
import { mountAccount } from './account.mjs';

export function mountTestAccount(root, fetchImpl, openCheckout) {
  return mountAccount(root, { browserOrigin: 'https://account.example.test', fetchImpl, openCheckout });
}

let captured = null;
export const capturedCheckout = () => captured;

export function mountCheckoutBrowser(root, origin, request = globalThis.fetch) {
  const location = new URL(origin);
  if (location.origin !== origin || location.protocol !== 'http:' || location.hostname !== '127.0.0.1' || !location.port) {
    throw new Error('checkout_loopback_required');
  }
  const runtime = '/assets/runtime-config.json';
  const transport = async (url, init) => {
    let path = runtime;
    if (url !== runtime) {
      const { pathname } = new URL(url);
      if (url !== 'https://api.example.test' + pathname) throw new Error('unexpected_checkout_origin');
      path = '/_checkout-test' + pathname;
    }
    const response = await request(origin + path, {
      ...init, credentials: 'omit', mode: 'same-origin', redirect: 'error',
      headers: { ...init.headers, 'X-Form-Checkout-Test': 'synthetic' },
    });
    if (response.headers.get('X-Form-Checkout-Test') !== 'synthetic') throw new Error('missing_checkout_fixture');
    return response;
  };
  const clearCapture = () => { captured = null; };
  clearCapture();
  root.ownerDocument.defaultView.addEventListener('pagehide', clearCapture);
  root.querySelector('[data-signout]').addEventListener('click', clearCapture);
  root.querySelector('[data-refresh]').addEventListener('click', clearCapture);
  return mountTestAccount(root, transport, url => { captured = url; });
}

if (typeof document !== 'undefined') {
  const root = document.querySelector('[data-account]');
  if (root) await mountCheckoutBrowser(root, window.location.origin);
}
