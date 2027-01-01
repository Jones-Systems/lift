// The driver pins the disposable API origin. Use a separate session for the Studio write.
if (!E2E_API_ORIGIN || E2E_API_ORIGIN !== E2E_CONTROL_URL.replace(/:47622$/, ':47621')) {
  throw new Error('Unexpected test API origin');
}
var login = http.post(E2E_API_ORIGIN + '/api/auth/sign-in/email', {
  headers: { Origin: E2E_API_ORIGIN, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: E2E_EMAIL, password: E2E_PASSWORD })
});
var session = login.headers['set-auth-token'] || login.headers['Set-Auth-Token'];
if (login.status !== 200 || !session) throw new Error('Studio test sign-in failed');
var endpoint = E2E_API_ORIGIN + '/v1/me/ui-customization?version=2';
var headers = { Authorization: 'Bearer ' + session, Origin: E2E_API_ORIGIN, 'Content-Type': 'application/json' };
var read = http.get(endpoint, { headers: headers });
if (read.status !== 200) throw new Error('Studio read failed');
var view = JSON.parse(read.body);
if (view.config.schema !== 'form.ui-customization/v2') throw new Error('Expected a v2 layout');
view.config.navigation.items = [
  { destination: 'home', label: null, icon: null },
  { destination: 'screen:s_summary', label: 'Numbers', icon: null },
  { destination: 'history', label: null, icon: null }
];
view.config.screens = [{ id: 's_summary', title: 'Studio summary', icon: 'star', blocks: [
  { id: 'prompt', type: 'coach_prompt', hidden: false, settings: { style: 'compact' } },
  { id: 'total', type: 'totals', hidden: false, settings: {} }
] }];
headers['Idempotency-Key'] = 'studio-save-' + view.revision;
var saved = http.put(endpoint, {
  headers: headers, body: JSON.stringify({ expectedRevision: view.revision, config: view.config })
});
if (saved.status !== 200 || JSON.parse(saved.body).revision !== view.revision + 1) throw new Error('Studio save failed');
