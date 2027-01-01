export const kinds = {
  guideline: 'Guideline',
  review_of_trials: 'Review of trials',
  trial: 'Trial',
  observational_study: 'Observational study',
  other: 'Other',
};
const reserved = new Set(('api v1 health library articles index manifest admin assets search new edit ' +
  'settings auth login logout account me constructor prototype').split(' '));
export const segment = value => typeof value === 'string' && value.length <= 100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
export const slug = value => segment(value) && !reserved.has(value);
export const text = (value, max) => typeof value === 'string' && value.length <= max && /\S/.test(value);
export const date = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
export const list = (values, max, valid) => Array.isArray(values) && values.length > 0 &&
  values.length <= max && values.every(valid);
export function fields(value, names) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).every(key => names.includes(key));
}
export function check(ok) {
  if (!ok) throw new Error('Invalid published library');
}
export function secureLink(value) {
  if (!text(value, 2048) || value.trim() !== value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}
// The API, the build and this page hash the same text. Plain code order keeps the result independent of a reader's language.
export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    return '{' + Object.entries(value).sort(([a], [b]) => a < b ? -1 : 1)
      .map(([k, v]) => JSON.stringify(k) + ':' + canonical(v)).join(',') + '}';
  }
  return JSON.stringify(value);
}

const common = ['schemaVersion', 'slug', 'area', 'title', 'summary', 'contentHash'];
export const metadata = item => slug(item.slug) && segment(item.area) && text(item.title, 180) &&
  text(item.summary, 600) && typeof item.contentHash === 'string' && /^[a-f0-9]{64}$/.test(item.contentHash);

export function indexArticles(feed) {
  check(fields(feed, ['schemaVersion', 'articles']) && feed.schemaVersion === 1 &&
    Array.isArray(feed.articles) && feed.articles.length <= 1000);
  const seen = new Set();
  for (const item of feed.articles) {
    check(fields(item, [...common, 'kinds']) && item.schemaVersion === 1 && metadata(item) &&
      !seen.has(item.slug) && list(item.kinds, 5, k => typeof k === 'string' && Object.hasOwn(kinds, k)) &&
      new Set(item.kinds).size === item.kinds.length);
    seen.add(item.slug);
  }
  return feed.articles;
}

export function validateArticle(item) {
  check(fields(item, [...common, 'sections', 'sources']) && item.schemaVersion === 1 && metadata(item));
  check(list(item.sections, 24, s => fields(s, ['heading', 'paragraphs', 'checklist']) &&
    text(s.heading, 160) && list(s.paragraphs, 12, p => text(p, 2400)) &&
    (s.checklist === undefined || list(s.checklist, 12, p => text(p, 400)))));
  check(list(item.sources, 32, s => fields(s, ['kind', 'title', 'url', 'publisher', 'accessed', 'supports']) &&
    typeof s.kind === 'string' && Object.hasOwn(kinds, s.kind) && text(s.title, 240) && secureLink(s.url) &&
    (s.publisher === undefined || text(s.publisher, 160)) && (s.accessed === undefined || date(s.accessed)) &&
    (s.supports === undefined || text(s.supports, 800))));
  return item;
}

/** Refuses an article whose text no longer matches its published hash. */
export async function verifyArticle(item, subtle = globalThis.crypto?.subtle) {
  const { contentHash, ...content } = validateArticle(item);
  // Browsers only hash on a secure page. The API has already checked the file, so a plain http preview still opens.
  if (subtle) {
    const digest = new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(canonical(content))));
    check([...digest].map(byte => byte.toString(16).padStart(2, '0')).join('') === contentHash);
  }
  return item;
}
