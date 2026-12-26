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

const googleNonce = Buffer.alloc(32, 7).toString('base64url');
const configured = { status: 'configured_unverified' };
const challengePath = '/api/auth/google/challenge', socialPath = '/api/auth/sign-in/social';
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

function googleFixture({ available = true, appleAvailable = true, google = { ...configured, nativeChallenge: 'nonce-v1' }, apple = configured,
  identity = { token: 'native-proof' }, pauseAt } = {}) {
  const calls = [], revoked = [], entered = deferred(), resume = deferred();
  const storage = { value: null, async save(value) { this.value = JSON.parse(value).token; },
    async clear() { this.value = null; }, async load() { return null; } };
  async function step(name) {
    calls.push(name);
    if (name === pauseAt) { entered.resolve(); await resume.promise; }
  }
  const api = new FormTransport('https://form.example.invalid', storage, async (url, init) => {
    const route = new URL(url).pathname;
    await step(route);
    if (route === '/v1/capabilities') return Response.json({ authentication: { google, apple } });
    if (route === challengePath) return Response.json({ nonce: googleNonce });
    if (route === '/api/auth/sign-out') {
      revoked.push(init.headers.Authorization);
      return Response.json({ success: true });
    }
    if (route === '/api/auth/sign-in/email') return Response.json({}, { headers: { 'set-auth-token': 'signed-new' } });
    assert.equal(route, socialPath);
    assert.deepEqual(JSON.parse(init.body), { provider: 'google', idToken: { token: 'native-proof', nonce: googleNonce } });
    return Response.json({ token: 'raw-server-token', user: { id: 'synthetic' } }, { headers: { 'set-auth-token': 'signed-google' } });
  });
  const { signInWithGoogle } = load('api/googleSignIn.ts', {
    './client': { ...load('api/transport.ts'), formApi: api },
    './resources': { formResources: { capabilities: () => api.request('/v1/capabilities') } },
    'expo-apple-authentication': { isAvailableAsync: async () => appleAvailable },
    '../native/googleSignIn': { googleSignInAvailable: () => available, requestGoogleIdentity: async nonce => {
      assert.equal(nonce, googleNonce);
      await step('native');
      if (identity instanceof Error) throw identity;
      return identity;
    } },
  });
  const auth = createAuthSession(api, { google: signInWithGoogle });
  auth.activate();
  return { auth, api, storage, calls, revoked, entered: entered.promise, resume: resume.resolve };
}

test('Google exchanges the server challenge only on explicit sign-in and adopts the signed session', async () => {
  const f = googleFixture();
  assert.deepEqual(f.calls, []);
  await f.auth.identity('google');
  assert.deepEqual(f.calls, ['/v1/capabilities', challengePath, 'native', socialPath]);
  assert.equal(f.storage.value, 'signed-google');
});

test('Google requires native support and current server and device support for both providers', async () => {
  for (const options of [{ available: false }, { appleAvailable: false }, { google: { status: 'unconfigured' } },
    { apple: { status: 'unconfigured' } }, { google: { status: 'unknown' } }, { apple: null },
    { google: configured }, { google: { ...configured, nativeChallenge: 'unsupported' } }]) {
    const f = googleFixture(options);
    const code = 'google' in options || 'apple' in options ? 'google_unconfigured' : 'google_unavailable';
    await assert.rejects(f.auth.identity('google'), { code });
    assert.deepEqual(f.calls, options.available === false ? [] : ['/v1/capabilities']);
    assert.equal(f.storage.value, null);
  }
});

test('Google sheet cancellation follows the silent Apple cancellation path without a session exchange', async () => {
  const f = googleFixture({ identity: null });
  await assert.rejects(f.auth.identity('google'), isUserCancel);
  assert.deepEqual(f.calls, ['/v1/capabilities', challengePath, 'native']);
  assert.equal(f.storage.value, null);
});

test('native Google failures are distinct from cancellation and do not expose SDK details or send a proof', async () => {
  const f = googleFixture({ identity: new Error('synthetic private SDK detail') });
  await assert.rejects(f.auth.identity('google'), { code: 'invalid_google_response', message: 'Google sign-in could not be verified.' });
  assert.deepEqual(f.calls, ['/v1/capabilities', challengePath, 'native']);
  assert.equal(f.storage.value, null);
});

test('backgrounding during Google sign-in fences each stage, including cleanup of a late signed session', async () => {
  const stages = ['/v1/capabilities', challengePath, 'native', socialPath];
  for (const pauseAt of stages) {
    const f = googleFixture({ pauseAt });
    const pending = f.auth.identity('google');
    await f.entered;
    f.auth.deactivate(); f.auth.activate();
    f.resume();
    await assert.rejects(pending, { code: 'session_changed' });
    const expected = stages.slice(0, stages.indexOf(pauseAt) + 1);
    if (pauseAt === socialPath) expected.push('/api/auth/sign-out');
    assert.deepEqual(f.calls, expected);
    assert.deepEqual(f.revoked, pauseAt === socialPath ? ['Bearer signed-google'] : []);
    assert.equal(f.storage.value, null);
  }
});

test('a Google sheet cannot displace a newer session even when the route stays mounted', async () => {
  const f = googleFixture({ pauseAt: 'native' });
  const pending = f.auth.identity('google');
  await f.entered;
  await f.api.signIn('later@example.invalid', 'synthetic-password');
  f.resume();
  await assert.rejects(pending, { code: 'session_changed' });
  assert.equal(f.calls.includes(socialPath), false);
  assert.equal(f.storage.value, 'signed-new');
});

test('native provider buttons require both SDKs and block either action during a pending sheet', async () => {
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
    '../shared/ui': { Stack: 'Stack', Txt: 'Txt' },
  });
  assert.equal(await loadNativeSignInButtons(), null);
  google = true;
  assert.equal(await loadNativeSignInButtons(), null);
  assert.deepEqual(bindings, []);
  apple = true;
  const Buttons = await loadNativeSignInButtons();
  assert.deepEqual(bindings, ['FormGoogleSignIn']);
  for (const active of ['google', 'apple', null]) {
    const [appleButton, googleButton] = Buttons({ active, onPress: provider => pressed.push(provider) }).props.children;
    assert.equal(appleButton.type, 'AppleButton');
    assert.equal(googleButton.type, 'GoogleButton');
    assert.equal(googleButton.props.disabled, active !== null);
    appleButton.props.onPress();
    googleButton.props.onPress();
    assert.deepEqual(pressed, active ? [] : ['apple', 'google']);
  }
});
