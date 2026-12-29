// Only the in-memory sample visit can use these keys. Never patch the browser's Crypto object.
function httpTryout() {
  if (typeof window === 'undefined' || window.isSecureContext || window.location?.protocol !== 'http:') return false;
  const query = new URLSearchParams(window.location.search);
  return query.get('gallery') === '1' && query.get('page') === 'tryout';
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

export function sampleCommandKey() {
  if (!httpTryout()) return null;
  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = toHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// Browser workout storage lasts only until reload. Give each sample binding a stable,
// opaque name for exactly that lifetime, without needing SubtleCrypto on plain HTTP.
const names = new Map<string, string>();
export function sampleStorageName(binding: string) {
  if (!httpTryout()) return null;
  const [baseURL, accountId] = JSON.parse(binding);
  if (baseURL !== 'https://gallery.invalid' || accountId !== 'gallery') return null;
  const name = names.get(binding) ?? toHex(window.crypto.getRandomValues(new Uint8Array(32)));
  names.set(binding, name);
  return name;
}
