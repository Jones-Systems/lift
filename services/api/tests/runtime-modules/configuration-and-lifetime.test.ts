import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRuntimeModules, strictJson } from '../../src/runtime-modules/configuration.js';
import { RuntimeOwner, initializeAuthority, admissionSchema } from '../../src/runtime-modules/admission.js';
import { ledgerSchemaDigest } from '../../src/runtime-modules/currentness.js';
import { canonicalPath, fileDigest } from '../../src/runtime-modules/files.js';
import { runtimeMigrations } from '../../src/runtime-modules/migrations.js';
import { migrations } from '../../src/storage.js';
import { createServer } from '../../src/server.js';
import { copySeededStorageTemplateWithState } from '../template-db.js';
import { deployment, login, request, start, users, readAdmission, origin, secret, emails, type Deployment } from './fixture.js';
import { usefulActivity } from './http-fixture.js';
import { usageSettings } from '../usage-limits/policy-fixture.js';

type Provisioned16State = {
  authorityId: string;
  ledgerBase64: string;
  admission: Record<string, unknown>;
  witness: Record<string, unknown>;
};

async function provisioned16Deployment(t: TestContext): Promise<Deployment> {
  const d = await deployment(t);
  const uid = d.configuration.ownerUid;
  const state = await copySeededStorageTemplateWithState<Provisioned16State>(d.path, 'runtime-config-clean-16', async templatePath => {
    const buildRoot = mkdtempSync(join(homedir(), '.form-runtime-config-clean16-'));
    chmodSync(buildRoot, 0o700);
    try {
      mkdirSync(join(buildRoot, 'backups'), { mode: 0o700 });
      const mainPath = join(buildRoot, 'main.sqlite');
      copyFileSync(d.path, mainPath);
      chmodSync(mainPath, 0o600);
      const authorityDirectory = join(buildRoot, 'authority');
      const authorityId = randomUUID();
      const configuration = { ...d.configuration, authorityDirectory, authorityId };
      initializeAuthority({ configuration, mainPath, expectedMainDigest: fileDigest(mainPath, uid), operationId: randomUUID(), expectedAbsence: true, expectedSchemaDigest: ledgerSchemaDigest });
      const owner = new RuntimeOwner(configuration, mainPath);
      const server = await createServer({ dbPath: mainPath, baseURL: origin, secret, registration: { mode: 'allowlist', emails: [...emails] }, runtimeOwner: owner });
      await server.close();
      copyFileSync(mainPath, templatePath);
      chmodSync(templatePath, 0o600);
      return {
        authorityId,
        ledgerBase64: readFileSync(join(authorityDirectory, 'ledger.sqlite')).toString('base64'),
        admission: JSON.parse(readFileSync(join(authorityDirectory, 'admission.json'), 'utf8')) as Record<string, unknown>,
        witness: JSON.parse(readFileSync(join(authorityDirectory, 'currentness.json'), 'utf8')) as Record<string, unknown>,
      };
    } finally {
      rmSync(buildRoot, { recursive: true, force: true });
    }
  });
  d.configuration = { ...d.configuration, authorityId: state.authorityId };
  const authorityDir = d.configuration.authorityDirectory;
  mkdirSync(authorityDir, { mode: 0o700 });
  chmodSync(authorityDir, 0o700);
  const ledgerPath = join(authorityDir, 'ledger.sqlite');
  writeFileSync(ledgerPath, Buffer.from(state.ledgerBase64, 'base64'), { mode: 0o600 });
  chmodSync(ledgerPath, 0o600);
  const witnessPath = join(authorityDir, 'currentness.json');
  writeFileSync(witnessPath, JSON.stringify({ ...state.witness, directory: canonicalPath(authorityDir, uid, true), ledger: canonicalPath(ledgerPath, uid) }), { mode: 0o600 });
  chmodSync(witnessPath, 0o600);
  const admissionPath = join(authorityDir, 'admission.json');
  writeFileSync(admissionPath, JSON.stringify({ ...state.admission, mainPath: d.path, main: canonicalPath(d.path, uid), closedDigest: fileDigest(d.path, uid) }), { mode: 0o600 });
  chmodSync(admissionPath, 0o600);
  return d;
}

test('startup config preflight reports sanitized config and rejects invalid inputs without runtime effects', async t => {
  const root = mkdtempSync(join(tmpdir(), 'form-startup-config-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cli = new URL('../../src/cli.js', import.meta.url);
  const noRuntime = `
    import net from 'node:net';
    import { registerHooks } from 'node:module';
    const unexpected = () => process.exit(97);
    // A free port shows whether the address exists. The server's own port is never taken.
    const { listen } = net.Server.prototype;
    net.Server.prototype.listen = function (options) { return options?.port === 0 ? listen.call(this, options) : unexpected(); };
    net.Socket.prototype.connect = unexpected;
    globalThis.fetch = unexpected;
    registerHooks({ resolve(specifier, context, nextResolve) {
      if (['./server.js', './runtime-modules/admission.js', '@hono/node-server', 'better-sqlite3'].includes(specifier))
        unexpected();
      return nextResolve(specifier, context);
    } });
  `;
  const guard = 'data:text/javascript,' + encodeURIComponent(noRuntime);
  type CliOutcome = {
    status: number | null;
    signal: NodeJS.Signals | null;
    spawnError: Error | null;
    stdout: string;
    stderr: string;
    entries: string[];
    guardStatus?: number;
    emptyMessage: string;
  };
  type EnvOverrides = Record<string, string> | ((caseRoot: string) => Record<string, string>);
  function runCli(args: string[], overrides: EnvOverrides, timeout: number, emptyMessage: string, guardStatus?: number): Promise<CliOutcome> {
    const caseRoot = mkdtempSync(join(root, 'case-'));
    const dbPath = join(caseRoot, 'data', 'main.sqlite');
    const resolvedOverrides = typeof overrides === 'function' ? overrides(caseRoot) : overrides;
    return new Promise(resolve => {
      execFile(process.execPath, args, {
        env: { FORM_DATABASE_PATH: dbPath, BETTER_AUTH_SECRET: secret, FORM_BASE_URL: origin, ...resolvedOverrides },
        encoding: 'utf8', timeout,
      }, (error, stdout, stderr) => {
        const spawnError = error && (error.killed || error.signal !== null || typeof error.code !== 'number') ? error : null;
        const status = error ? (typeof error.code === 'number' ? error.code : null) : 0;
        const signal = error?.signal ?? null;
        resolve({ status, signal, spawnError, stdout, stderr, entries: readdirSync(caseRoot), ...(guardStatus !== undefined ? { guardStatus } : {}), emptyMessage });
      });
    });
  }
  function check(overrides: EnvOverrides = {}, args = ['--check-config']): Promise<CliOutcome> {
    return runCli(['--import', guard, fileURLToPath(cli), ...args], overrides, 5000, 'preflight created database or authority files', 97);
  }
  function assertCliClean(outcome: CliOutcome): { status: number | null; stdout: string; stderr: string } {
    assert.ifError(outcome.spawnError);
    assert.equal(outcome.signal, null);
    if (outcome.guardStatus !== undefined) assert.notEqual(outcome.status, outcome.guardStatus, 'preflight attempted to load or use runtime resources');
    assert.deepEqual(outcome.entries, [], outcome.emptyMessage);
    return { status: outcome.status, stdout: outcome.stdout, stderr: outcome.stderr };
  }

  const defaults = {
    check: 'startup-config-preflight', valid: true, registration: 'closed', runtimeModulesConfigured: false,
    promosConfigured: false, browserOriginsConfigured: false, trustedProxyConfigured: false, starterPlanEnabled: false, googleConfigured: false, appleSignInConfigured: false,
    grokTranscriptionConfigured: false, phoneConfigured: false, credentialMailConfigured: false, applePurchasesConfigured: false, usageLimitsConfigured: false,
    accountDeletionConfigured: false,
  };
  const queued: (() => Promise<() => void>)[] = [];
  function queueSuccess(overrides: EnvOverrides, expected: typeof defaults & { plusPreviewConfigured?: true }, args = ['--check-config']) {
    queued.push(async () => {
      const outcome = await check(overrides, args);
      return () => {
        const result = assertCliClean(outcome);
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stderr, '');
        assert.deepEqual(JSON.parse(result.stdout), expected);
      };
    });
  }
  queueSuccess({}, defaults);
  queueSuccess({ BETTER_AUTH_SECRET: ' ' + secret.slice(0, 30) + ' ' }, defaults);

  queueSuccess({ FORM_STARTER_FIRST_PLAN: 'true' }, { ...defaults, starterPlanEnabled: true });

  const modulesBase = {
    version: 1, mode: 'private-modules', authorityId: randomUUID(),
    ownerUid: 1000, publicLifecycle: 'disabled', communityLimiter: 'bounded-single-process-v1',
  };
  const modulesFor = (caseRoot: string) => ({ ...modulesBase, authorityDirectory: join(caseRoot, 'authority') });
  queueSuccess(caseRoot => ({
    FORM_HOST: 'localhost',
    FORM_REGISTRATION: JSON.stringify({ mode: 'allowlist', emails: ['preflight@synthetic.invalid'] }),
    FORM_PROMOS: JSON.stringify([{ code: 'TEST_PROMO', entitlement: 'form_plus', days: 7, maxRedemptions: 1, expiresAt: '2099-01-01T00:00:00Z' }]),
    FORM_BROWSER_ORIGINS: JSON.stringify(['https://preflight.synthetic.invalid']),
    FORM_TRUSTED_PROXY: JSON.stringify({ addresses: ['127.0.0.1', '::1'] }),
    FORM_SOCIAL_PROVIDERS: JSON.stringify({ google: { clientId: 'synthetic-client', clientSecret: secret },
      apple: { clientId: 'synthetic-apple-client', clientSecret: secret } }),
    FORM_GROK_STT_ENABLED: 'true',
    FORM_GROK_STT_KEY: secret,
    FORM_PHONE: JSON.stringify({ allowCloudRequests: true, accountSid: 'AC' + 'a'.repeat(32), serviceSid: 'VA' + 'a'.repeat(32),
      apiKeySid: 'SK' + 'a'.repeat(32), apiKeySecret: secret, allowedPhones: ['+12025550100'] }),
    FORM_CREDENTIAL_MAIL: JSON.stringify({ apiKey: secret, from: 'codes@synthetic.invalid' }),
    FORM_APPLE_PURCHASES: JSON.stringify({ bundleId: 'invalid.synthetic.form',
      products: [{ productId: 'synthetic.product', type: 'Non-Consumable', entitlement: 'form_plus' }] }),
    FORM_RUNTIME_MODULES: JSON.stringify(modulesFor(caseRoot)),
    FORM_USAGE_LIMITS: JSON.stringify(usageSettings()),
  }), {
    ...defaults, registration: 'allowlist', runtimeModulesConfigured: true, promosConfigured: true,
    browserOriginsConfigured: true, trustedProxyConfigured: true, googleConfigured: true, appleSignInConfigured: true,
    grokTranscriptionConfigured: true, phoneConfigured: true, credentialMailConfigured: true, applePurchasesConfigured: true, usageLimitsConfigured: true,
  });

  // Startup loads the server before it reads settings, so this run has no import guard.
  function boot(overrides: EnvOverrides, ...args: string[]): Promise<CliOutcome> {
    return runCli([fileURLToPath(cli), ...args], overrides, 20000, 'a refused start created files');
  }

  // Each wrong setting is named with what it accepts, and its value never appears.
  // Startup reads settings through the same function, so three kinds of failure cover it: missing, malformed and refused.
  const alsoAtStartup = new Set(['BETTER_AUTH_SECRET', 'FORM_BASE_URL', 'FORM_PHONE']);
  function rejects(name: string, value: string | ((caseRoot: string) => string), hint: RegExp, others: EnvOverrides = {}, hidden: string[] | ((caseRoot: string) => string[]) = []) {
    const includeBoot = alsoAtStartup.delete(name);
    const enqueue = (opening: string, run: (overrides: EnvOverrides) => Promise<CliOutcome>) => {
      queued.push(async () => {
        let resolvedValue = '';
        let resolvedHidden: string[] = [];
        const outcome = await run(caseRoot => {
          resolvedValue = typeof value === 'function' ? value(caseRoot) : value;
          resolvedHidden = typeof hidden === 'function' ? hidden(caseRoot) : hidden;
          const base = typeof others === 'function' ? others(caseRoot) : others;
          return { ...base, [name]: resolvedValue };
        });
        return () => {
          const result = assertCliClean(outcome);
          assert.equal(result.status, 1, `${name}: ${result.stderr}`);
          assert.equal(result.stdout, '');
          assert.ok(result.stderr.startsWith(`${opening}${name} must be `), result.stderr);
          assert.match(result.stderr, hint);
          assert.equal(result.stderr.split('\n').length, 2, 'one line');
          // "true" is also part of the hint for an on/off setting.
          for (const text of [resolvedValue, secret, ...resolvedHidden]) if (text && text !== 'true') assert.ok(!result.stderr.includes(text), `${name} printed its value`);
        };
      });
    };
    enqueue('Form startup config preflight failed: ', overrides => check(overrides));
    if (includeBoot) enqueue('Form did not start: ', overrides => boot(overrides));
  }
  rejects('FORM_DATABASE_PATH', '', /absolute path/);
  rejects('FORM_DATABASE_PATH', 'relative.sqlite', /absolute path/);
  rejects('FORM_DATABASE_PATH', fileURLToPath(new URL('./preflight.sqlite', cli)), /outside the server/);
  rejects('BETTER_AUTH_SECRET', 'too-short-secret', /at least 32 characters/);
  rejects('BETTER_AUTH_SECRET', ' \t'.repeat(16), /at least 32 characters/);
  for (const url of ['', 'not a url', 'https://user:hidden-word@form.invalid', 'https://form.invalid/path'])
    rejects('FORM_BASE_URL', url, /http:\/\/ or https:\/\//, {}, ['hidden-word']);
  rejects('FORM_HOST', '192.0.2.7', /address of this computer/);
  rejects('FORM_PORT', '70001', /1 to 65535/);
  rejects('FORM_RELEASE_ID', 'has spaces', /up to 64 letters/);
  rejects('FORM_REGISTRATION', '{"mode":"allowlist","emails":["ok@synthetic.invalid","hidden-word"]}', /check emails\[1\]/, {}, ['hidden-word', 'ok@synthetic']);
  rejects('FORM_PROMOS', '[{"code":"HIDDEN"}]', /list of up to 100 promos/, {}, ['HIDDEN']);
  const testers = Array.from({ length: 5 }, () => randomUUID());
  queueSuccess({ FORM_PLUS_PREVIEW_ACCOUNT_IDS: JSON.stringify(testers) }, { ...defaults, plusPreviewConfigured: true });
  for (const invalid of [null, testers[0], ['Private Name'], ['private@synthetic.invalid'], [testers[0], testers[0]], [...testers, randomUUID()]])
    rejects('FORM_PLUS_PREVIEW_ACCOUNT_IDS', JSON.stringify(invalid), /up to five distinct Form account IDs/, {}, [...testers, 'Private Name', 'private@synthetic.invalid']);
  rejects('FORM_SOCIAL_PROVIDERS', `{"google":{"clientSecret":"${secret}"`, /valid JSON/);
  rejects('FORM_SOCIAL_PROVIDERS', JSON.stringify({ [secret]: secret }), /field that isn’t accepted/);
  rejects('FORM_SOCIAL_PROVIDERS', JSON.stringify({ google: { clientSecret: secret } }), /check google\.clientId/);
  rejects('FORM_GROK_STT_KEY', '', /provider key/, { FORM_GROK_STT_ENABLED: 'true' });
  rejects('FORM_BROWSER_ORIGINS', '["http://hidden-word.invalid"]', /https:\/\/ origins/, {}, ['hidden-word']);
  rejects('FORM_PHONE', JSON.stringify({ apiKeySecret: secret }), /check allowCloudRequests/);
  rejects('FORM_CREDENTIAL_MAIL', JSON.stringify({ apiKey: secret, from: 'hidden-word' }), /check from/, {}, ['hidden-word']);
  rejects('FORM_STARTER_FIRST_PLAN', '"yes"', /true or false/);
  rejects('FORM_APPLE_SANDBOX_CHECKOUT', 'true', /needs FORM_APPLE_PURCHASES and FORM_RUNTIME_MODULES/);
  rejects('FORM_APPLE_PURCHASES', '{"bundleId":"hidden-word"}', /bundleId, products/, {}, ['hidden-word']);
  for (const proxy of [{}, { addresses: [] }, { addresses: ['10.0.0.0/8'] }, { addresses: ['*'] }, { addresses: ['proxy.invalid'] },
    { addresses: ['127.0.0.1'], header: 'x-form-peer-ip' }, { addresses: ['127.0.0.1'], trustAll: true }])
    rejects('FORM_TRUSTED_PROXY', JSON.stringify(proxy), /exact IP addresses/);
  rejects('FORM_RUNTIME_MODULES', JSON.stringify({ ...modulesBase, authorityDirectory: fileURLToPath(new URL('./authority', cli)) }), /outside the server’s folder and apart from the database/, {}, [fileURLToPath(new URL('./authority', cli))]);
  rejects('FORM_RUNTIME_MODULES', caseRoot => JSON.stringify({ ...modulesBase, authorityDirectory: caseRoot }), /outside the server’s folder and apart from the database/, {}, caseRoot => [caseRoot]);
  rejects('FORM_RUNTIME_MODULES', caseRoot => JSON.stringify({ ...modulesFor(caseRoot), ownerUid: 1001 }), /ownerUid has to be 1000, and that user has to run the server/);
  const limits = usageSettings();
  const withModules = (caseRoot: string) => ({ FORM_RUNTIME_MODULES: JSON.stringify(modulesFor(caseRoot)) });
  rejects('FORM_USAGE_LIMITS', JSON.stringify(limits), /also needs FORM_ACCOUNT_DELETION or FORM_RUNTIME_MODULES/);
  // Both settings read well together. What is left to do is setting up the ledger, which the server refuses to start without.
  queued.push(async () => {
    const outcome = await boot(caseRoot => ({ FORM_USAGE_LIMITS: JSON.stringify(limits), FORM_ACCOUNT_DELETION: JSON.stringify({ ledgerPath: join(caseRoot, 'ledger', 'closed.sqlite') }) }), '--check-config');
    return () => {
      const unready = assertCliClean(outcome);
      assert.equal(unready.status, 1); assert.match(unready.stderr, /^Form startup config preflight failed: Account deletion is not set up for this database\./);
    };
  });
  const grants = (change: object) => ({ ...limits, grants: { ...limits.grants, ...change } });
  for (const [invalid, hint] of [
    [{}, /check policy/], [{ policy: limits.policy }, /check grants/], [{ ...limits, enabled: true }, /field that isn’t accepted/],
    [{ ...limits, policy: { ...limits.policy, limits: { ...limits.policy.limits, coach_messages: -1 } } }, /policy and grants/],
    [grants({ operations: ['live_voice_session'] }), /policy and grants/],
    [grants({ everyone: ['has a space'] }), /check grants\.everyone\[0\]/],
    [grants({ entitlements: { form_plus: ['cap.ok', 'has a space'] } }), /check grants\.entitlements\.form_plus\[1\]/],
    [grants({ everyone: Array.from({ length: 32 }, (_, i) => `cap.${i}`), entitlements: { form_plus: ['cap.more'] } }), /check grants/],
  ] as const) rejects('FORM_USAGE_LIMITS', JSON.stringify(invalid), hint, withModules);
  rejects('FORM_ACCOUNT_DELETION', JSON.stringify({ ledgerPath: 'hidden-word.sqlite' }), /check ledgerPath/, {}, ['hidden-word']);
  assert.equal(alsoAtStartup.size, 0);
  queued.push(async () => {
    const outcome = await check({}, ['--check-config', 'unexpected']);
    return () => {
      assert.deepEqual(assertCliClean(outcome), { status: 1, stdout: '', stderr: 'Usage: cli.js [--check-config | --set-up-account-deletion [--first-time | --ledger ID --closed-accounts NUMBER] | --finish-account-deletion REQUEST_ID]\n' });
    };
  });

  const concurrency = 4;
  const verifiers = new Array<() => void>(queued.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, queued.length) }, async () => {
    while (next < queued.length) {
      const index = next++;
      verifiers[index] = await queued[index]!();
    }
  }));
  for (const verify of verifiers) verify();
});

test('omission keeps ordinary7; strict explicit selects actual contiguous16',()=>{
 assert.equal(parseRuntimeModules(undefined),undefined);assert.equal(migrations.length,7);assert.deepEqual(runtimeMigrations.map(m=>m.version),Array.from({length:16},(_,i)=>i+1));
 for(const value of [null,true,'private-modules',{}, {version:1}]) assert.throws(()=>parseRuntimeModules(value));
});
test('duplicate keys, unknown/trailing/oversized JSON and unsafe identities deny',()=>{
 for(const input of ['{"a":1,"a":2}','{"a":{"x":1,"x":2}}','{}x','[1,]','{"a":01}', ' '.repeat(65537)])assert.throws(()=>strictJson(input));
 assert.deepEqual(strictJson('{"a":[1,{"b":true}]}'),{a:[1,{b:true}]});
 const value={version:1,mode:'private-modules',authorityDirectory:'/safe/authority',authorityId:randomUUID(),ownerUid:1000,publicLifecycle:'disabled',communityLimiter:'bounded-single-process-v1'};
 for(const changes of [{unknown:true},{ownerUid:Number.MAX_SAFE_INTEGER+1},{ownerUid:999},{authorityDirectory:'/safe/../authority'},{authorityDirectory:'relative'},{publicLifecycle:'enabled'}])assert.throws(()=>parseRuntimeModules({...value,...changes},true));
});
test('canonical existing paths reject link aliases, mode and UID mismatch',async t=>{
 const d=await deployment(t);const alias=join(d.root,'alias.sqlite');symlinkSync(d.path,alias);assert.throws(()=>canonicalPath(alias,d.configuration.ownerUid));unlinkSync(alias);
 linkSync(d.path,alias);assert.throws(()=>canonicalPath(d.path,d.configuration.ownerUid));unlinkSync(alias);
 chmodSync(d.path,0o644);assert.throws(()=>canonicalPath(d.path,d.configuration.ownerUid));chmodSync(d.path,0o600);
 assert.throws(()=>canonicalPath(d.path,d.configuration.ownerUid+1));
});
test('missing main is never recreated; repeated init is exclusive and partial init held',async t=>{
 const d=await provisioned16Deployment(t);assert.throws(()=>initializeAuthority({configuration:d.configuration,mainPath:d.path,expectedMainDigest:fileDigest(d.path,d.configuration.ownerUid),operationId:randomUUID(),expectedAbsence:true,expectedSchemaDigest:ledgerSchemaDigest}));
 unlinkSync(d.path);assert.throws(()=>new RuntimeOwner(d.configuration,d.path));assert.equal(existsSync(d.path),false);
});
test('usage limits are off by default and turn on for the runtime only through their setting',async t=>{
 const d=await provisioned16Deployment(t);
 const off=await start(d),user=await login(off.server,emails[0],true);
 assert.equal((await request(off.server,'/v1/usage',user)).status,404);
 await off.server.close();
 const on=await start(d,{usageLimits:usageSettings()});
 assert.equal((await request(on.server,'/v1/usage')).status,401);
 const after=await (await request(on.server,'/v1/usage',user)).json() as {configured:boolean;metrics:{coach_messages:object}};assert.equal(after.configured,true);assert.deepEqual(after.metrics.coach_messages,{limit:2,settled:0,reserved:0,unknown:0,remaining:2});
 await on.server.close();
});
test('starter plans and Activity work together, and each keeps what it saved after a restart',async t=>{
 const d=await provisioned16Deployment(t);const first=await start(d,{starterFirstPlan:true});const [a]=await users(first.server);
 const {entry}=await usefulActivity(first.server,a);
 const send=async<T>(path:string,method:string,value:unknown,key?:string)=>{const response=await request(first.server,path,a,method,value,key);assert.ok(response.ok,await response.clone().text());return await response.json() as T;};
 const injuryHistory=JSON.stringify({format:'form.injury.v1',areas:[],worsening:null,note:''});
 const draft=await send<{revision:number}>('/v1/me/onboarding','PATCH',{expectedRevision:0,step:'review',answers:{age:30,trainingBackground:'regular',goals:['stronger'],injuryHistory},
  preferences:{equipment:['dumbbells','bands'],trainingDaysPerWeek:3,sessionMinutes:35}});
 await send('/v1/me/onboarding/complete','POST',{expectedRevision:draft.revision},'complete');
 const me=await (await request(first.server,'/v1/me',a)).json() as {profile:{revision:number};preferences:{revision:number}};
 const {plan}=await send<{plan:{id:string}}>('/v1/plans/first','POST',{profileRevision:me.profile.revision,preferencesRevision:me.preferences.revision},'starter');
 await first.server.close();
 const again=await start(d,{starterFirstPlan:true}),back=await login(again.server,emails[0]);
 const plans=await (await request(again.server,'/v1/plans',back)).json() as {items:{id:string}[]};assert.deepEqual(plans.items.map(item=>item.id),[plan.id]);
 assert.equal((await request(again.server,'/v1/activity/entries/'+entry.id,back)).status,200);
 await again.server.close();
});
test('runtime and raw source injection cannot be mixed; acquired owner is closed as failed',async t=>{
 const d=await provisioned16Deployment(t);const owner=new RuntimeOwner(d.configuration,d.path);
 await assert.rejects(()=>createServer({dbPath:d.path,baseURL:origin,secret,runtimeOwner:owner,publicStagedLifecycleEnabled:true}));
 assert.throws(()=>owner.assert());assert.equal(readAdmission(d).state,'opening');
});
for(const point of ['server:before-open','server:lifecycle','owner:opening','owner:main','barrier:before-commit','barrier:after-commit','running-admission:before-fsync','running-admission:after-rename'])test(`startup acquisition failure ${point} stays nonclean and closes handles`,async t=>{
 const d=await provisioned16Deployment(t);await assert.rejects(()=>start(d,{fault:p=>{if(p===point)throw new Error('synthetic crash seam');}}));
 assert.notEqual(readAdmission(d).state,'closed_clean');assert.ok(existsSync(join(d.configuration.authorityDirectory,'owner.lock')));
});
test('normal close checkpoints exact closed bytes and repeat close is harmless; app cannot serve afterward',async t=>{
 const d=await provisioned16Deployment(t);const {server}=await start(d);await server.close();await server.close();
 assert.equal(readAdmission(d).state,'closed_clean');assert.equal(readAdmission(d).closedDigest,fileDigest(d.path,d.configuration.ownerUid));
 assert.equal((await server.app.request('/health')).status,503);assert.equal((await server.handleRequest(new Request(origin+'/health'),'synthetic')).status,503);
});
test('unknown sidecar and independently changed candidate hold before writable opening',async t=>{
 const d=await provisioned16Deployment(t);writeFileSync(d.path+'-wal','synthetic-unknown');assert.throws(()=>new RuntimeOwner(d.configuration,d.path));
});

test('synthetic listener activation failure closes the actual owner and never records clean admission',async t=>{
 const d=await provisioned16Deployment(t);const {server,owner}=await start(d);
 const {startListener}=await import('../../src/runtime-modules/composition.js');
 await assert.rejects(()=>startListener(server,()=>{throw new Error('synthetic no listener acquired');}));
 assert.equal(server.db.open,false);assert.throws(()=>owner.assertServing());assert.equal(readAdmission(d).state,'running');
});

for(const point of ['init:directory','init:ledger','init:witness','init:admission'])test(`partial exclusive init at ${point} is retained and never resumed as first use`,async t=>{
 const d=await deployment(t);const input={configuration:d.configuration,mainPath:d.path,expectedMainDigest:fileDigest(d.path,d.configuration.ownerUid),operationId:randomUUID(),expectedAbsence:true as const,expectedSchemaDigest:ledgerSchemaDigest};
 assert.throws(()=>initializeAuthority(input,p=>{if(p===point)throw new Error('synthetic provisioning failure');}));
 assert.ok(existsSync(join(d.configuration.authorityDirectory,'owner.lock')));assert.throws(()=>initializeAuthority(input));assert.throws(()=>new RuntimeOwner(d.configuration,d.path));
});

test('qualified offline storage uses the same exclusive current authority and preserves clean main provenance',async t=>{
 const d=await provisioned16Deployment(t);const {server}=await start(d);const {operateClosedStorage}=await import('../../src/runtime-modules/storage-operations.js');
 await assert.rejects(()=>operateClosedStorage({configuration:d.configuration,mainPath:d.path,expectedClosedDigest:readAdmission(d).closedDigest as string,action:'check'}));
 await server.close();const before=readAdmission(d);await operateClosedStorage({configuration:d.configuration,mainPath:d.path,expectedClosedDigest:before.closedDigest as string,action:'backup',destination:join(d.root,'backups','qualified-backup.sqlite')});
 assert.equal(existsSync(join(d.root,'backups','qualified-backup.sqlite')),true);assert.deepEqual(readAdmission(d),before);assert.equal(fileDigest(d.path,d.configuration.ownerUid),before.closedDigest);
});

test('historical13 admission cannot authorize current16 or rewrite authority; overflow17 is rejected',async t=>{
 const d=await provisioned16Deployment(t);
 const current=readAdmission(d), path=join(d.configuration.authorityDirectory,'admission.json');
 const digests=current.migrationDigests as string[];
 assert.equal(digests.length,16);
 assert.equal(admissionSchema.safeParse({...current,migrationDigests:[...digests,'a'.repeat(64)]}).success,false);
 assert.equal(admissionSchema.safeParse({...current,appliedDigests:[...digests,'a'.repeat(64)]}).success,false);
 const historical={...current,migrationDigests:digests.slice(0,13)};
 assert.equal(admissionSchema.safeParse(historical).success,false);
 writeFileSync(path,JSON.stringify(historical));
 const before=readFileSync(path),main=fileDigest(d.path,d.configuration.ownerUid);
 assert.throws(()=>new RuntimeOwner(d.configuration,d.path));
 assert.deepEqual(readFileSync(path),before);assert.equal(fileDigest(d.path,d.configuration.ownerUid),main);
});
