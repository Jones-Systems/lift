const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const { transpileCached } = require('./fixtures/transpile-cache.cjs');
const root = path.resolve(__dirname, '../..'), cache = new Map(), compiled = new Map();
function load(file, mocks) {
  file = path.resolve(root, file);
  assert.ok(file.startsWith(root + path.sep));
  if (!mocks && cache.has(file)) return cache.get(file).exports;
  const m = { exports: {} };
  if (!mocks) cache.set(file, m);
  if (!compiled.has(file)) {
    const code = transpileCached(ts, file, fs.readFileSync(file, 'utf8'), {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
    });
    compiled.set(file, new Function('require', 'module', 'exports', code));
  }
  compiled.get(file)(name => {
    if (mocks && Object.hasOwn(mocks, name)) return mocks[name];
    assert.ok(name.startsWith('.'));
    return load(path.relative(root, path.resolve(path.dirname(file), name + '.ts')));
  }, m, m.exports);
  return m.exports;
}
const {createAuthSession}=load('integration/authSession.ts');
const {FormTransport}=load('api/transport.ts');
const deferred=()=>{let resolve;return{promise:new Promise(r=>resolve=r),resolve:v=>resolve(v)}};
function fixture(){
 const response=deferred(),calls=[],storage={value:null,async save(v){this.value=v},async clear(){this.value=null},async load(){return this.value}};
 const api=new FormTransport('http://127.0.0.1:8766',storage,async(url,init)=>{calls.push({url,init});if(url.endsWith('/sign-out'))return new Response(JSON.stringify({success:true}));return response.promise});
 return{api,response,calls,storage};
}
test('inert auth scope does not dispatch until activated',async()=>{
 const f=fixture(),auth=createAuthSession(f.api);
 await assert.rejects(auth.signIn('owner@example.invalid','password'),{code:'session_changed'});
 assert.equal(f.calls.length,0);
});
test('route departure rejects late email session before storage and revokes only issued token',async()=>{
 const f=fixture(),auth=createAuthSession(f.api);auth.activate();
 const pending=auth.signIn('owner@example.invalid','password');
 auth.invalidate();
 f.response.resolve(new Response(JSON.stringify({user:{id:'synthetic'}}),{headers:{'set-auth-token':'synthetic-issued-old'}}));
 await assert.rejects(pending,{code:'session_changed'});
 assert.equal(f.storage.value,null);
 assert.equal(f.calls.length,2);
 assert.equal(f.calls[1].init.headers.Authorization,'Bearer synthetic-issued-old');
 assert.equal(f.calls[1].url.endsWith('/sign-out'),true);
});
test('mount cleanup/setup never revives old signup guard',async()=>{
 const seen=[],wait=deferred(),api={signUp:(_n,_e,_p,g)=>{seen.push(g);return wait.promise}};
 const auth=createAuthSession(api);auth.activate();
 const pending=auth.signUp('Owner','owner@example.invalid','password');
 auth.deactivate();auth.activate();
 assert.equal(seen[0].isCurrent(),false);
 wait.resolve({status:true});await assert.rejects(pending,{code:'session_changed',originalEffectUnknown:true});
 assert.equal(auth.isActive(),true);
});
test('native provider receives lifecycle fence and cannot dispatch auth after background',async()=>{
 const f=fixture(),credential=deferred();
 const auth=createAuthSession(f.api,{apple:async guard=>{await credential.promise;return f.api.signInIdentity('apple',{token:'synthetic'},guard)}});
 auth.activate();const pending=auth.identity('apple');auth.deactivate();credential.resolve();
 await assert.rejects(pending,{code:'session_changed'});assert.equal(f.calls.length,0);
});
test('phone factory is lazy and disposed on navigation and background; next action uses fresh guard',async()=>{
 const fences=[],disposed=[],calls=[];
 const auth=createAuthSession({}, {phoneFactory:guard=>{
  const id=fences.length;fences.push(guard);
  return{async challenge(){calls.push(id);return{challengeId:String(id)}},async resend(){},async verify(){},dispose(){disposed.push(id)}};
 }});
 assert.equal(fences.length,0);auth.activate();
 await auth.phone.challenge('+12025550123','caller-key');
 auth.invalidate();assert.equal(fences[0].isCurrent(),false);assert.deepEqual(disposed,[0]);
 await auth.phone.challenge('+12025550123','new-key');assert.deepEqual(calls,[0,1]);
 auth.deactivate();assert.equal(fences[1].isCurrent(),false);assert.deepEqual(disposed,[0,1]);
});
test('unknown remote effects are preserved on stale phone callbacks and never auto-replayed',async()=>{
 const wait=deferred();let count=0;
 const auth=createAuthSession({}, {phoneFactory:()=>({challenge:()=>{count++;return wait.promise},async resend(){},async verify(){},dispose(){}})});
 auth.activate();const pending=auth.phone.challenge('+12025550123','caller-key');auth.deactivate();
 wait.resolve({challengeId:'old'});await assert.rejects(pending,{code:'session_changed',originalEffectUnknown:true});assert.equal(count,1);
});

const nativeNonce = Buffer.alloc(32, 7).toString('base64url');
const configured = { status: 'configured_unverified' };
const socialPath = '/api/auth/sign-in/social';
const { isUserCancel } = load('features/shared/copy.ts', { '../../api/client': load('api/transport.ts') });

function appleFixture(capabilities, waitForSheet) {
  const calls = [], entered = deferred(), resume = deferred();
  const storage = { value: null, async load() { return this.value; }, async save(value) { this.value = value; }, async clear() { this.value = null; } };
  const api = new FormTransport('https://form.example.invalid', storage, async (url, init) => {
    const route = new URL(url).pathname;
    calls.push(route);
    if (route === '/v1/capabilities') return Response.json(capabilities);
    if (route === '/api/auth/sign-in/email') return Response.json({}, { headers: { 'set-auth-token': 'signed-new' } });
    assert.equal(route, socialPath);
    assert.equal(JSON.parse(init.body).provider, 'apple');
    return Response.json({}, { headers: { 'set-auth-token': 'signed-apple' } });
  });
  const { signInWithApple } = load('api/appleSignIn.ts', {
    './client': { ...load('api/transport.ts'), formApi: api },
    './resources': { formResources: { capabilities: () => api.request('/v1/capabilities') } },
    'react-native': { Platform: { OS: 'ios' } },
    'expo-crypto': { randomUUID: () => 'synthetic' },
    'expo-apple-authentication': {
      AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 }, isAvailableAsync: async () => true,
      signInAsync: async ({ state }) => {
        calls.push('native');
        entered.resolve();
        if (waitForSheet) await resume.promise;
        return { state, identityToken: 'native-proof' };
      },
    },
  });
  const auth = createAuthSession(api, { apple: signInWithApple });
  auth.activate();
  return { auth, calls, storage, entered: entered.promise, resume: resume.resolve };
}

test('Apple needs an explicit current capability before prompting or exchanging a proof', async () => {
  for (const capabilities of [{ authentication: { apple: { status: 'unknown' } } }, { authentication: { apple: {} } },
    { authentication: { apple: { status: 'unconfigured' } } }, { authentication: {} }, {}]) {
    const f = appleFixture(capabilities);
    await assert.rejects(f.auth.identity('apple'), { code: 'apple_unconfigured' });
    assert.deepEqual(f.calls, ['/v1/capabilities']);
    assert.equal(f.storage.value, null);
  }
  for (const status of ['configured_unverified', 'verified']) {
    const f = appleFixture({ authentication: { apple: { status } } });
    await f.auth.identity('apple');
    assert.deepEqual(f.calls, ['/v1/capabilities', 'native', socialPath]);
    assert.equal(JSON.parse(f.storage.value).token, 'signed-apple');
  }
});

test('an Apple sheet cannot displace a newer sign-in on the same route', async () => {
  const f = appleFixture({ authentication: { apple: configured } }, true);
  const pending = f.auth.identity('apple');
  await f.entered;
  await f.auth.signIn('later@example.invalid', 'synthetic-password');
  f.resume();
  await assert.rejects(pending, { code: 'session_changed' });
  assert.equal(f.calls.includes(socialPath), false);
  assert.equal(JSON.parse(f.storage.value).token, 'signed-new');
});

const provisioned = { ...configured, nativeChallenge: 'nonce-v1' };
const origin = 'https://form.example.invalid';
function nativeFixture(provider, { available = true, appleAvailable = true, capability = provisioned, apple = configured,
  identity = { token: 'native-proof' }, pauseAt, base = origin, challenge = { nonce: nativeNonce }, signed = true } = {}) {
  const calls = [], revoked = [], entered = deferred(), resume = deferred();
  const storage = { value: null, async save(value) { this.value = value; },
    async clear() { this.value = null; }, async load() { return this.value; } };
  async function step(name) {
    calls.push(name);
    if (name === pauseAt) { entered.resolve(); await resume.promise; }
  }
  const api = new FormTransport(base, storage, async (url, init) => {
    const route = new URL(url).pathname;
    await step(route);
    if (route === '/v1/capabilities') return Response.json({ authentication: { [provider]: capability, apple } });
    if (route === '/api/auth/sign-out') {
      revoked.push(init.headers.Authorization);
      return Response.json({ success: true });
    }
    if (route === '/api/auth/sign-in/email') return Response.json({}, { headers: { 'set-auth-token': 'signed-new' } });
    assert.equal(init.method, 'POST');
    assert.equal(init.headers.Authorization, undefined);
    assert.equal(init.credentials, 'omit');
    assert.equal(init.redirect, 'error');
    if (route === `/api/auth/${provider}/challenge`) {
      assert.deepEqual(JSON.parse(init.body), {});
      return Response.json(challenge);
    }
    assert.equal(route, socialPath);
    assert.deepEqual(JSON.parse(init.body), { provider, idToken: { token: 'native-proof', nonce: nativeNonce } });
    return Response.json({ token: 'raw-server-token', user: { id: 'synthetic' } },
      { headers: signed ? { 'set-auth-token': `signed-${provider}` } : {} });
  });
  async function requestIdentity(nonce) {
    assert.equal(nonce, nativeNonce);
    await step('native');
    if (identity instanceof Error) throw identity;
    return identity;
  }
  const mocks = {
    './client': { ...load('api/transport.ts'), formApi: api },
    './resources': { formResources: { capabilities: () => api.request('/v1/capabilities') } },
    'expo-apple-authentication': { isAvailableAsync: async () => appleAvailable },
  };
  const action = provider === 'google'
    ? load('api/googleSignIn.ts', { ...mocks,
      '../native/googleSignIn': { googleSignInAvailable: () => available, requestGoogleIdentity: requestIdentity },
    }).signInWithGoogle
    : load('api/facebookSignIn.ts', { ...mocks,
      '../native/facebookSignIn': { facebookSignInAvailable: () => available, requestFacebookIdentity: requestIdentity },
    }).signInWithFacebook;
  const auth = createAuthSession(api, { [provider]: action });
  auth.activate();
  return { auth, api, storage, calls, revoked, entered: entered.promise, resume: resume.resolve };
}

for (const [provider, name] of [['google', 'Google'], ['facebook', 'Facebook']]) {
  const challengePath = `/api/auth/${provider}/challenge`;
  test(`${name} exchanges the server challenge only on explicit sign-in and adopts the signed session`, async () => {
    const f = nativeFixture(provider, { identity: { token: 'native-proof', user: {}, accessToken: 'unused' } });
    assert.deepEqual(f.calls, []);
    await f.auth.identity(provider);
    assert.deepEqual(f.calls, ['/v1/capabilities', challengePath, 'native', socialPath]);
    assert.deepEqual(JSON.parse(f.storage.value), { version: 1, baseURL: origin, token: `signed-${provider}` });
  });

  test(`${name} requires native support, HTTPS, current server provisioning and Apple availability`, async () => {
    for (const options of [{ available: false }, { appleAvailable: false }, { base: 'http://127.0.0.1:9' },
      { capability: { ...provisioned, status: 'unconfigured' } }, { capability: { ...provisioned, status: 'unknown' } },
      { apple: { status: 'unconfigured' } }, { apple: null }, { capability: null },
      { capability: configured }, { capability: { ...configured, nativeChallenge: 'unsupported' } }]) {
      const f = nativeFixture(provider, options);
      const code = 'capability' in options || 'apple' in options ? `${provider}_unconfigured` : `${provider}_unavailable`;
      await assert.rejects(f.auth.identity(provider), { code });
      assert.deepEqual(f.calls, options.available === false || options.base ? [] : ['/v1/capabilities']);
      assert.equal(f.storage.value, null);
    }
  });

  test(`${name} sheet cancellation follows the silent Apple cancellation path without a session exchange`, async () => {
    const f = nativeFixture(provider, { identity: null });
    await assert.rejects(f.auth.identity(provider), isUserCancel);
    assert.deepEqual(f.calls, ['/v1/capabilities', challengePath, 'native']);
    assert.equal(f.storage.value, null);
  });

  test(`native ${name} failures do not expose SDK details or send a proof`, async () => {
    const f = nativeFixture(provider, { identity: new Error('synthetic private SDK detail') });
    await assert.rejects(f.auth.identity(provider), { code: `invalid_${provider}_response`, message: `${name} sign-in could not be verified.` });
    assert.deepEqual(f.calls, ['/v1/capabilities', challengePath, 'native']);
    assert.equal(f.storage.value, null);
  });

  test(`backgrounding during ${name} sign-in fences each stage, including cleanup of a late signed session`, async () => {
    const stages = ['/v1/capabilities', challengePath, 'native', socialPath];
    for (const pauseAt of stages) {
      const f = nativeFixture(provider, { pauseAt });
      const pending = f.auth.identity(provider);
      await f.entered;
      f.auth.deactivate(); f.auth.activate();
      f.resume();
      await assert.rejects(pending, { code: 'session_changed' });
      const expected = stages.slice(0, stages.indexOf(pauseAt) + 1);
      if (pauseAt === socialPath) expected.push('/api/auth/sign-out');
      assert.deepEqual(f.calls, expected);
      assert.deepEqual(f.revoked, pauseAt === socialPath ? [`Bearer signed-${provider}`] : []);
      assert.equal(f.storage.value, null);
    }
  });

  test(`a ${name} sheet cannot displace a newer session even when the route stays mounted`, async () => {
    const f = nativeFixture(provider, { pauseAt: 'native' });
    const pending = f.auth.identity(provider);
    await f.entered;
    await f.api.signIn('later@example.invalid', 'synthetic-password');
    f.resume();
    await assert.rejects(pending, { code: 'session_changed' });
    assert.equal(f.calls.includes(socialPath), false);
    assert.equal(JSON.parse(f.storage.value).token, 'signed-new');
  });
}

test('Facebook rejects unusable challenges before prompting and never stores an unsigned server token', async () => {
  for (const challenge of [{ nonce: 'short' }, { nonce: 'A'.repeat(42) + 'B' }, { nonce: nativeNonce, session: {} }]) {
    const f = nativeFixture('facebook', { challenge });
    await assert.rejects(f.auth.identity('facebook'), { code: 'invalid_facebook_challenge' });
    assert.deepEqual(f.calls, ['/v1/capabilities', '/api/auth/facebook/challenge']);
    assert.equal(f.storage.value, null);
  }
  const f = nativeFixture('facebook', { signed: false });
  await assert.rejects(f.auth.identity('facebook'), { code: 'missing_session' });
  assert.equal(f.storage.value, null);
});

test('Facebook transport requires HTTPS and a canonical nonce even outside the sign-in screen', async () => {
  const insecure = fixture();
  const proof = { token: 'native-proof', nonce: nativeNonce, user: { email: 'extra@example.invalid' }, accessToken: 'unused' };
  await assert.rejects(insecure.api.facebookChallenge(), { code: 'facebook_unavailable' });
  await assert.rejects(insecure.api.signInIdentity('facebook', proof), { code: 'facebook_unavailable' });
  assert.deepEqual(insecure.calls, []);

  const f = nativeFixture('facebook');
  await assert.rejects(f.api.signInIdentity('facebook', { token: proof.token }), { code: 'invalid_identity_proof' });
  await f.api.signIn('existing@example.invalid', 'synthetic-password');
  await f.api.facebookChallenge();
  await f.api.signInIdentity('facebook', proof);
  assert.deepEqual(f.calls, ['/api/auth/sign-in/email', '/api/auth/facebook/challenge', socialPath]);
});

test('a Facebook account restores and signs out with just the Form session when the provider is unavailable', async () => {
  const f = nativeFixture('facebook', { capability: { ...provisioned, status: 'verified' } });
  await f.auth.identity('facebook');
  const calls = [];
  const restored = new FormTransport(origin, f.storage, async (url, init) => {
    const route = new URL(url).pathname;
    calls.push([route, init.headers.Authorization]);
    if (route === '/v1/me') return Response.json({ accountId: 'returning' });
    if (route === '/v1/me/settings') return Response.json({ identity: { signInMethods: ['facebook'] } });
    assert.equal(route, '/api/auth/sign-out');
    return Response.json({ success: true });
  });
  const auth = createAuthSession(restored);
  auth.activate();
  assert.equal(await restored.restore(), true);
  assert.deepEqual((await restored.request('/v1/me/settings')).identity.signInMethods, ['facebook']);
  await assert.rejects(auth.identity('facebook'), { code: 'identity_unavailable' });
  await restored.signOut();
  assert.equal(f.storage.value, null);
  assert.deepEqual(calls, ['/v1/me', '/v1/me/settings', '/api/auth/sign-out'].map(route => [route, 'Bearer signed-facebook']));
});

test('native provider buttons require Apple and block other actions during any pending sheet', async () => {
  const jsx = (type, props) => ({ type, props });
  let google = false, apple = false;
  const bindings = [], pressed = [];
  const { loadNativeSignInButtons } = load('features/auth/NativeSignInButtons.tsx', {
    'react/jsx-runtime': { jsx, jsxs: jsx },
    expo: { requireNativeView(name) { bindings.push(name); return 'GoogleButton'; } },
    'expo-apple-authentication': { isAvailableAsync: async () => apple, AppleAuthenticationButton: 'AppleButton',
      AppleAuthenticationButtonType: { SIGN_IN: 0 }, AppleAuthenticationButtonStyle: { WHITE_OUTLINE: 1 } },
    '../../native/googleSignIn': { googleSignInAvailable: () => google },
    '../shared/announce': { useAnnounce() {} },
    '../shared/tokens': { t: { space: { s48: 48 } } },
    '../shared/ui': { Stack: 'Stack', Txt: 'Txt', OutlineAction: 'OutlineAction' },
  });
  assert.equal(await loadNativeSignInButtons(), null);
  assert.equal(await loadNativeSignInButtons({ google: false, facebook: true }), null);
  google = true;
  assert.equal(await loadNativeSignInButtons(), null);
  assert.deepEqual(bindings, []);
  apple = true;
  const AppleOnly = await loadNativeSignInButtons({ google: false, facebook: false });
  const [appleOnly, noGoogle, noFacebook] = AppleOnly({ active: null, onPress: provider => pressed.push(provider) }).props.children;
  assert.equal(appleOnly.type, 'AppleButton');
  assert.equal(noGoogle, null);
  assert.equal(noFacebook, null);
  appleOnly.props.onPress();
  assert.deepEqual(pressed.splice(0), ['apple']);
  const FacebookButtons = await loadNativeSignInButtons({ google: false, facebook: true });
  const [, absent, facebook] = FacebookButtons({ active: null, onPress: provider => pressed.push(provider) }).props.children;
  assert.deepEqual(bindings, []);
  assert.equal(absent, null);
  assert.equal(facebook.props.label, 'Continue with Facebook');
  facebook.props.onPress();
  assert.deepEqual(pressed.splice(0), ['facebook']);
  const Buttons = await loadNativeSignInButtons();
  assert.deepEqual(bindings, ['FormGoogleSignIn']);
  for (const active of ['google', 'apple', null]) {
    const [appleButton, googleButton, noFacebook] = Buttons({ active, onPress: provider => pressed.push(provider) }).props.children;
    assert.equal(appleButton.type, 'AppleButton');
    assert.equal(googleButton.type, 'GoogleButton');
    assert.equal(noFacebook, null);
    assert.equal(googleButton.props.disabled, active !== null);
    appleButton.props.onPress();
    googleButton.props.onPress();
    assert.deepEqual(pressed.splice(0), active ? [] : ['apple', 'google']);
  }
  const All = await loadNativeSignInButtons({ google: true, facebook: true });
  for (const active of ['google', 'apple', 'facebook']) {
    const [appleButton, googleButton, facebookButton, waiting] = All({ active, onPress: provider => pressed.push(provider) }).props.children;
    assert.equal(facebookButton.props.disabled, true);
    assert.equal(facebookButton.props.loading, active === 'facebook');
    if (active === 'facebook') assert.equal(waiting.props.children, 'Waiting for Facebook…');
    for (const button of [appleButton, googleButton, facebookButton]) button.props.onPress();
    assert.deepEqual(pressed, []);
  }
});
