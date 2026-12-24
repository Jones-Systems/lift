// Facts only the owner can supply. Nothing here has a default: a preview marks a missing fact on the page, and a
// public build refuses to run without it.
const text = max => value => value === value.trim() && value.length <= max && !/[\u0000-\u001f\u007f]/u.test(value);
const publicOrigin = value => {
  let url;
  try { url = new URL(value); } catch { return false; }
  return url.protocol === 'https:' && value.replace(/\/$/, '') === url.origin &&
    /\.[a-z][a-z0-9-]*$/i.test(url.hostname) && !/\.(?:local|internal|localhost|ts\.net)$/i.test(url.hostname);
};

const facts = {
  legalName: { variable: 'FORM_LEGAL_NAME', label: 'legal name', expects: 'the person or company that runs Form', valid: text(120) },
  contactEmail: { variable: 'FORM_CONTACT_EMAIL', label: 'contact email', expects: 'one email address people can write to',
    valid: value => value.length <= 254 && /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(value) },
  siteUrl: { variable: 'FORM_SITE_URL', label: 'web address', expects: 'the public https:// address of this site, without a path',
    valid: publicOrigin, normalize: value => value.replace(/\/$/, '') },
  // The app and server reject any age below 13, so a lower minimum could not be true.
  minimumAge: { variable: 'FORM_MINIMUM_AGE', label: 'minimum age', expects: 'a whole number from 13 to 21',
    valid: value => /^(?:1[3-9]|2[01])$/.test(value) },
};

export function readOwnerFacts(env = {}, { required = false } = {}) {
  const result = {}, missing = [];
  for (const [key, { variable, expects, valid, normalize = value => value }] of Object.entries(facts)) {
    const value = env[variable];
    if (value === undefined || value === '') { result[key] = null; missing.push(`  ${variable}: ${expects}`); continue; }
    if (!valid(value)) throw new Error(`${variable} must be ${expects}`);
    result[key] = normalize(value);
  }
  if (required && missing.length) throw new Error(`A public build needs these owner facts:\n${missing.join('\n')}`);
  return Object.freeze(result);
}

export const factLabel = key => facts[key].label;
