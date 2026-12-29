// Loaded only by the renderer's synthetic CLI child. No network fallback, even for unexpected requests.
const { writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');
process.env.FORM_CREDENTIAL_MAIL = JSON.stringify({ from: 'codes@journey.invalid', apiKey: 'synthetic-inbox' });
globalThis.fetch = async (_url, init) => {
  const { To, TextBody } = JSON.parse(init.body);
  if (!/^[a-z]+@journey\.invalid$/.test(To)) throw new Error('Unexpected test recipient');
  const code = TextBody.match(/\b\d{8}\b/)?.[0];
  if (!code) throw new Error('Expected a sign-up code');
  writeFileSync(join(dirname(process.env.FORM_DATABASE_PATH), To), code, { mode: 0o600 });
  return new Response('{}');
};
