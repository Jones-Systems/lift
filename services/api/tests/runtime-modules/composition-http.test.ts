import test from 'node:test';
import assert from 'node:assert/strict';
import type { TestContext } from 'node:test';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { connect, createServer as listen, type AddressInfo } from 'node:net';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { localDate, type ActivityEntry } from '../../src/activity/index.js';
import { createServer, createSubjectEligibilityProvider } from '../../src/server.js';
import { initializeAuthority, RuntimeOwner } from '../../src/runtime-modules/admission.js';
import { ledgerSchemaDigest } from '../../src/runtime-modules/currentness.js';
import { canonicalPath, fileDigest } from '../../src/runtime-modules/files.js';
import { createSourceRequestFactories } from '../../src/lifecycle/request-factories.js';
import { assertActive, withActiveWrite, adultEligibility } from '../../src/lifecycle/guards.js';
import { personalFields, unknownLoad } from '../activity/fixture.js';
import { copySeededStorageTemplateWithState } from '../template-db.js';
import { deployment, provision, start, users, login, request, boardInput, origin, readAdmission, secret, emails, type Deployment, type User } from './fixture.js';
import {usefulActivity,paused} from './http-fixture.js';
type SeededRuntimeState = {
  users: readonly [User, User];
  authorityId: string;
  ledgerBase64: string;
  admission: Record<string, unknown>;
  witness: Record<string, unknown>;
};
async function seededDeployment(t:TestContext):Promise<{d:Deployment;seededUsers:readonly [User,User]}> {
 const d=await deployment(t);
 const uid=d.configuration.ownerUid;
 const state=await copySeededStorageTemplateWithState<SeededRuntimeState>(d.path,'runtime-composition-users-16',async templatePath=>{
  const buildRoot=mkdtempSync(join(homedir(),'.form-runtime-composition-seed-'));chmodSync(buildRoot,0o700);
  try {
   mkdirSync(join(buildRoot,'backups'),{mode:0o700});
   const mainPath=join(buildRoot,'main.sqlite');
   copyFileSync(d.path,mainPath);chmodSync(mainPath,0o600);
   const authorityDirectory=join(buildRoot,'authority');
   const authorityId=randomUUID();
   const configuration={...d.configuration,authorityDirectory,authorityId};
   initializeAuthority({configuration,mainPath,expectedMainDigest:fileDigest(mainPath,uid),operationId:randomUUID(),expectedAbsence:true,expectedSchemaDigest:ledgerSchemaDigest});
   const owner=new RuntimeOwner(configuration,mainPath);
   const server=await createServer({dbPath:mainPath,baseURL:origin,secret,registration:{mode:'allowlist',emails:[...emails]},runtimeOwner:owner});
   let seeded:[User,User];
   try {
    const [a,b]=await users(server);
    seeded=[a,b];
   } finally {
    await server.close();
   }
   copyFileSync(mainPath,templatePath);chmodSync(templatePath,0o600);
   return {
    users:seeded,
    authorityId,
    ledgerBase64:readFileSync(join(authorityDirectory,'ledger.sqlite')).toString('base64'),
    admission:JSON.parse(readFileSync(join(authorityDirectory,'admission.json'),'utf8')) as Record<string,unknown>,
    witness:JSON.parse(readFileSync(join(authorityDirectory,'currentness.json'),'utf8')) as Record<string,unknown>,
   };
  } finally {
   rmSync(buildRoot,{recursive:true,force:true});
  }
 });
 d.configuration={...d.configuration,authorityId:state.authorityId};
 const authorityDir=d.configuration.authorityDirectory;
 mkdirSync(authorityDir,{mode:0o700});chmodSync(authorityDir,0o700);
 const ledgerPath=join(authorityDir,'ledger.sqlite');
 writeFileSync(ledgerPath,Buffer.from(state.ledgerBase64,'base64'),{mode:0o600});chmodSync(ledgerPath,0o600);
 const witnessPath=join(authorityDir,'currentness.json');
 writeFileSync(witnessPath,JSON.stringify({...state.witness,directory:canonicalPath(authorityDir,uid,true),ledger:canonicalPath(ledgerPath,uid)}),{mode:0o600});chmodSync(witnessPath,0o600);
 const admissionPath=join(authorityDir,'admission.json');
 writeFileSync(admissionPath,JSON.stringify({...state.admission,mainPath:d.path,main:canonicalPath(d.path,uid),closedDigest:fileDigest(d.path,uid)}),{mode:0o600});chmodSync(admissionPath,0o600);
 const [a,b]=state.users;
 return {d,seededUsers:[{token:a.token,actor:Object.freeze({...a.actor})},{token:b.token,actor:Object.freeze({...b.actor})}] as const};
}
type ProvisionedRuntimeState = {
  authorityId: string;
  ledgerBase64: string;
  admission: Record<string, unknown>;
  witness: Record<string, unknown>;
};
async function provisioned16Deployment(t:TestContext):Promise<Deployment> {
 const d=await deployment(t);
 const uid=d.configuration.ownerUid;
 const state=await copySeededStorageTemplateWithState<ProvisionedRuntimeState>(d.path,'runtime-composition-clean-16',async templatePath=>{
  const buildRoot=mkdtempSync(join(homedir(),'.form-runtime-composition-clean-'));chmodSync(buildRoot,0o700);
  try {
   mkdirSync(join(buildRoot,'backups'),{mode:0o700});
   const mainPath=join(buildRoot,'main.sqlite');
   copyFileSync(d.path,mainPath);chmodSync(mainPath,0o600);
   const authorityDirectory=join(buildRoot,'authority');
   const authorityId=randomUUID();
   const configuration={...d.configuration,authorityDirectory,authorityId};
   initializeAuthority({configuration,mainPath,expectedMainDigest:fileDigest(mainPath,uid),operationId:randomUUID(),expectedAbsence:true,expectedSchemaDigest:ledgerSchemaDigest});
   const owner=new RuntimeOwner(configuration,mainPath);
   const server=await createServer({dbPath:mainPath,baseURL:origin,secret,registration:{mode:'allowlist',emails:[...emails]},runtimeOwner:owner});
   await server.close();
   copyFileSync(mainPath,templatePath);chmodSync(templatePath,0o600);
   return {
    authorityId,
    ledgerBase64:readFileSync(join(authorityDirectory,'ledger.sqlite')).toString('base64'),
    admission:JSON.parse(readFileSync(join(authorityDirectory,'admission.json'),'utf8')) as Record<string,unknown>,
    witness:JSON.parse(readFileSync(join(authorityDirectory,'currentness.json'),'utf8')) as Record<string,unknown>,
   };
  } finally {
   rmSync(buildRoot,{recursive:true,force:true});
  }
 });
 d.configuration={...d.configuration,authorityId:state.authorityId};
 const authorityDir=d.configuration.authorityDirectory;
 mkdirSync(authorityDir,{mode:0o700});chmodSync(authorityDir,0o700);
 const ledgerPath=join(authorityDir,'ledger.sqlite');
 writeFileSync(ledgerPath,Buffer.from(state.ledgerBase64,'base64'),{mode:0o600});chmodSync(ledgerPath,0o600);
 const witnessPath=join(authorityDir,'currentness.json');
 writeFileSync(witnessPath,JSON.stringify({...state.witness,directory:canonicalPath(authorityDir,uid,true),ledger:canonicalPath(ledgerPath,uid)}),{mode:0o600});chmodSync(witnessPath,0o600);
 const admissionPath=join(authorityDir,'admission.json');
 writeFileSync(admissionPath,JSON.stringify({...state.admission,mainPath:d.path,main:canonicalPath(d.path,uid),closedDigest:fileDigest(d.path,uid)}),{mode:0o600});chmodSync(admissionPath,0o600);
 return d;
}
test('Activity can be turned off after use, keeps every entry, and shows them again when it is back on',async t=>{
 const {d,seededUsers:[a]}=await seededDeployment(t);const first=await start(d);
 const {entry}=await usefulActivity(first.server,a);await first.server.close();
 const off={...d,configuration:{...d.configuration,activity:'off' as const}};
 const owner=new RuntimeOwner(off.configuration,d.path);
 const server=await createServer({dbPath:d.path,baseURL:origin,secret,registration:{mode:'allowlist',emails:[...emails]},runtimeOwner:owner});
 let open=true;t.after(()=>{if(open)server.close(false);});
 const again=await login(server,emails[0]);
 const unavailable=await request(server,'/v1/activity/calendar',again);assert.equal(unavailable.status,503);
 assert.equal((await unavailable.json() as {error:{code:string}}).error.code,'activity_persistability_unavailable');
 assert.equal((await request(server,'/v1/activity/entries/'+entry.id+'/void',again,'POST',{expectedRevision:entry.revision},'off-void')).status,503);
 assert.equal((await request(server,'/v1/plans',again)).status,200);
 // Deletion and export still cover what was logged.
 assert.ok(server.lifecycle!.adapters.some(adapter=>adapter.category==='activity'));
 await server.close();open=false;
 const on=await start(d);const back=await login(on.server,emails[0]);
 const kept=await request(on.server,'/v1/activity/entries/'+entry.id,back);assert.equal(kept.status,200);
 assert.equal((await kept.json() as ActivityEntry).revision,entry.revision);
});
test('maintained auth plus durable witness actual16 supports useful isolated Activity and private pending board',async t=>{
 const {d,seededUsers:[a,b]}=await seededDeployment(t);const {server,owner}=await start(d);
 const {entry,exerciseId}=await usefulActivity(server,a);
 assert.equal((await request(server,'/v1/activity/entries/'+entry.id,b)).status,404);
 assert.equal((await request(server,'/v1/activity/exercises/'+exerciseId,b)).status,404);
 assert.equal((await request(server,'/v1/activity/entries/'+entry.id+'/void',a,'POST',{expectedRevision:entry.revision},'void')).status,200);
 const submitted=await request(server,'/v1/community/board/features',a,'POST',boardInput,'submit');assert.equal(submitted.status,201);
 const row=await submitted.json() as {id:string;featureId:string;revision:number;visibility:string};assert.equal(row.visibility,'pending');
 assert.equal((await request(server,'/v1/community/board/features/'+row.featureId,b)).status,404);
 assert.deepEqual((await (await request(server,'/v1/community/board/features',b)).json() as {features:unknown[]}).features,[]);
 assert.equal(owner.ledger.currentSequence(),0);assert.deepEqual(server.lifecycle!.adapters.map(a=>a.category).sort(),['activity','bugIntake','coach','community','usage_limits']);
 assert.equal((await request(server,'/v1/community/me/matching',a)).status,200);
 assert.equal((await request(server,'/v1/community/me/blocks',a)).status,200);
});
for(const mutation of ['session','epoch','disable'])test(`durable runtime Activity retains actor across interleaved body and denies late ${mutation}`,async t=>{
 const {d,seededUsers:[a,b]}=await seededDeployment(t);const {server,owner}=await start(d);
 const slow=paused(server,a,'/v1/activity/calendar',{timeZone:'America/New_York',confirmed:true},t);await slow.ready;
 assert.equal((await request(server,'/v1/activity/calendar',b)).status,200);
 if(mutation==='session')server.db.prepare('DELETE FROM session WHERE id=?').run(a.actor.sessionId);
 else if(mutation==='epoch')server.db.prepare('UPDATE account_lifecycle SET epoch=epoch+1 WHERE account_id=?').run(a.actor.accountId);
 else owner.ledger.recordDisable({accountId:a.actor.accountId,authUserId:a.actor.authUserId,epoch:1,requestId:'synthetic-disable',disabledAtMs:Date.now()});
 slow.finish();assert.ok([401,403].includes((await slow.pending).status));assert.equal((server.db.prepare('SELECT count(*) n FROM activity_calendar').get() as {n:number}).n,0);
});
test('Activity owner lease cannot be copied or reused after release; legacy remains absent',async t=>{
 const {d,seededUsers:[a]}=await seededDeployment(t);const {server}=await start(d);
 const db=server.db,lifecycle={assertActive:(actor:User['actor'])=>assertActive(db,actor),withActiveWrite:<T>(actor:User['actor'],fn:()=>T)=>withActiveWrite(db,actor,fn),adultEligibility:(actor:User['actor'])=>adultEligibility(db,actor)};
 // Source-only lease boundary probe; this separate probe adapter is never registered on the runtime.
 const probe=createSourceRequestFactories({db,lifecycle,configuration:{mode:'source-only',activityCommands:'owner-input'},subjectEligibilityFor:actor=>createSubjectEligibilityProvider(db,actor)});
 const integration=probe.activityIntegration!;assert.equal(integration.service.deps.legacy,undefined);const lease=integration.openOwnerRequest(a.actor);
 assert.throws(()=>integration.service.createCalendar({...lease.context},'copied',{timeZone:'America/New_York',confirmed:true}));lease.release();
 assert.throws(()=>integration.service.createCalendar(lease.context,'released',{timeZone:'America/New_York',confirmed:true}));
});
test('B4 real durable actor dispatch can block/unblock independently of parent invitation gating',async t=>{
 const {d,seededUsers:[a,b]}=await seededDeployment(t);const first=await start(d,{textSynthetic:true});
 const {populateCommunity}=await import('./community-fixture.js');const populated=await populateCommunity(first.server,a,b);
 const member=(first.server.db.prepare('SELECT member_id FROM community_members WHERE group_id=? AND account_id=?').get(populated.group.id,b.actor.accountId) as {member_id:string}).member_id;
 await first.server.close();const {server}=await start(d);
 assert.equal((await request(server,`/v1/community/groups/${populated.group.id}/members/${member}/block`,a,'POST',{},'block')).status,200);
 const block=server.db.prepare('SELECT id,active,revision FROM community_blocks WHERE owner_account_id=? AND subject_account_id=?').get(a.actor.accountId,b.actor.accountId) as {id:string;active:number;revision:number};assert.equal(block.active,1);
 const targets=()=>request(server,`/v1/community/groups/${populated.group.id}/removal-targets`,a);
 assert.equal((await targets()).status,403);
 const since=new Date(Date.now()-8*86400000).toISOString();
 server.db.prepare('UPDATE community_members SET joined_at=? WHERE group_id=?').run(since,populated.group.id);
 assert.equal((await targets()).status,403,'membership tenure alone is insufficient');
 server.db.prepare('UPDATE form_accounts SET created_at=? WHERE id=?').run(since,a.actor.accountId);
 const available=await targets();assert.equal(available.status,200);
 assert.deepEqual(await available.json(),[],'two members cannot supply three independent electors');
 assert.equal((await request(server,`/v1/community/me/blocks/${block.id}/unblock`,a,'POST',{expectedRevision:block.revision},'unblock')).status,200);
 assert.equal((server.db.prepare('SELECT active FROM community_blocks WHERE id=?').get(block.id) as {active:number}).active,0);
});
test('streamed B4 enrollment retains A while B reads and late minor profile denies all positive effects',async t=>{
 const {d,seededUsers:[a,b]}=await seededDeployment(t);const {server}=await start(d,{textSynthetic:true});
 const input={expectedRevision:0,preferences:{alias:'Owner',intent:'accountability',language:'en',goals:['consistency'],region:null,location:'anywhere',priorities:['location','goals'],relax:{broaderRegion:false,mixedGoals:false},willingHost:true,fillExistingGroups:false,membershipDisclosureAccepted:true,policyVersion:'community-v1'}};
 const slow=paused(server,a,'/v1/community/me/matching/enroll',input,t);await slow.ready;
 assert.equal((await request(server,'/v1/community/me/matching',b)).status,200);
 const profile=await (await request(server,'/v1/me/profile',a)).json() as {revision:number};assert.equal((await request(server,'/v1/me/profile',a,'PATCH',{expectedRevision:profile.revision,age:17})).status,200);
 slow.finish();assert.equal((await slow.pending).status,403);assert.equal((server.db.prepare('SELECT count(*) n FROM community_match_enrollments').get() as {n:number}).n,0);
});

async function freePort() {
  const probe = listen().listen(0, '127.0.0.1'); await once(probe, 'listening');
  const { port } = probe.address() as AddressInfo; probe.close(); await once(probe, 'close'); return port;
}
async function launch(t: TestContext, d: Deployment, { port, preload = [] }: { port?: number; preload?: string[] } = {}) {
  port ??= await freePort();
  const child = spawn(process.execPath, [...['./any-owner.js', ...preload].flatMap(file => ['--import', new URL(file, import.meta.url).href]), fileURLToPath(new URL('../../src/cli.js', import.meta.url))], { stdio: ['ignore', 'ignore', 'pipe'], env: {
    FORM_DATABASE_PATH: d.path, BETTER_AUTH_SECRET: secret, FORM_BASE_URL: `http://127.0.0.1:${port}`, FORM_PORT: String(port),
    FORM_RUNTIME_MODULES: JSON.stringify(d.configuration) } });
  t.after(() => { child.kill('SIGKILL'); });
  let errors = ''; child.stderr.setEncoding('utf8').on('data', (text: string) => { errors += text; });
  const exited = once(child, 'close').then(([code]) => code as number | null);
  return { port, running: () => child.exitCode === null, errors: () => errors, exited,
    signal: (name: NodeJS.Signals) => { child.kill(name); }, stop: () => { child.kill('SIGTERM'); return exited; } };
}
async function serve(t: TestContext, d: Deployment, options?: Parameters<typeof launch>[2]) {
  const server = await launch(t, d, options);
  for (let tries = 0; tries < 1500 && server.running(); tries++) {
    if (await fetch(`http://127.0.0.1:${server.port}/health`, { headers: { connection: 'close' } }).then(response => response.ok, () => false)) return server;
    await delay(10);
  }
  const code = await server.stop();
  return assert.fail(`the server did not start: it ended with ${code} and said ${server.errors() || 'nothing'}`);
}
test('the server starts again after a normal stop while a phone is still sending a request', async t => {
  const d = await provisioned16Deployment(t);
  const first = await serve(t, d);
  const phone = connect(first.port, '127.0.0.1'); phone.on('error', () => {}); t.after(() => { phone.destroy(); });
  phone.write(`POST /api/auth/sign-in/email HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: 200\r\n\r\n{"email":"`);
  await delay(300);
  assert.equal(await first.stop(), 0); assert.equal(readAdmission(d).state, 'closed_clean');
  assert.equal(await (await serve(t, d)).stop(), 0);
});
test('the server starts again after a stop that came while it was starting', async t => {
  const d = await deployment(t); await provision(d);
  const first = await launch(t, d), lock = join(d.configuration.authorityDirectory, 'owner.lock');
  while (!existsSync(lock) && first.running()) await delay(2);
  const code = await first.stop();
  assert.equal(existsSync(lock), false); assert.equal(code, 0, first.errors()); assert.equal(readAdmission(d).state, 'closed_clean');
  assert.equal(await (await serve(t, d)).stop(), 0);
});
test('a server that lost its admission record does not report a clean stop, and stays locked', async t => {
  const d = await provisioned16Deployment(t);
  const server = await serve(t, d), record = join(d.configuration.authorityDirectory, 'admission.json');
  renameSync(record, `${record}.away`);
  assert.equal((await fetch(`http://127.0.0.1:${server.port}/health`, { headers: { connection: 'close' } })).ok, false);
  renameSync(`${record}.away`, record);
  assert.equal(await server.stop(), 1);
  assert.equal(readAdmission(d).state, 'running'); assert.equal(existsSync(join(d.configuration.authorityDirectory, 'owner.lock')), true);
});
test('a server whose port is taken stays unlocked and starts once the port is free', async t => {
  const d = await provisioned16Deployment(t);
  const other = listen().listen(0, '127.0.0.1'); t.after(() => { other.close(); }); await once(other, 'listening');
  const { port } = other.address() as AddressInfo, refused = await launch(t, d, { port });
  assert.equal(await refused.exited, 1); assert.equal(refused.errors(), `Form listener failed: Port ${port} is already in use. Stop the program that uses it, or change FORM_PORT.\n`);
  assert.equal(readAdmission(d).state, 'closed_clean'); assert.equal(existsSync(join(d.configuration.authorityDirectory, 'owner.lock')), false);
  other.close(); await once(other, 'close');
  assert.equal(await (await serve(t, d, { port })).stop(), 0);
});
test('a server started as another user says which user has to run it', async t => {
  const d = await provisioned16Deployment(t);
  const user = process.getuid!(), refused = await launch(t, { ...d, configuration: { ...d.configuration, ownerUid: user + 1 } });
  assert.equal(await refused.exited, 1);
  assert.match(refused.errors(), new RegExp(`^Form did not start: [^\\n]* ownerUid is ${user + 1}, but this is user ${user}\\. [^\\n]*\\n$`));
  assert.equal(await (await serve(t, d)).stop(), 0);
});
test('a server whose listener fails after it has served ends without a clean stop, and stays locked', async t => {
  const d = await provisioned16Deployment(t);
  const failsOnSignal = `data:text/javascript,import{Server}from'node:net';const{listen}=Server.prototype;Server.prototype.listen=function(...input){
    process.on('SIGUSR2',()=>this.emit('error',new Error('synthetic')));return listen.apply(this,input);}`;
  const server = await serve(t, d, { preload: [failsOnSignal] }); server.signal('SIGUSR2');
  assert.equal(await server.exited, 1); assert.equal(server.errors(), 'Form listener failed: Error\n', 'only the kind of an unknown error');
  assert.equal(readAdmission(d).state, 'running'); assert.equal(existsSync(join(d.configuration.authorityDirectory, 'owner.lock')), true);
});
test('the commands in the README unlock a server that was killed, and one whose database was replaced by a backup', { timeout: 90_000 }, async t => {
  const api = fileURLToPath(new URL('../../../', import.meta.url));
  const block = /^```sh\n(export MODE=recovery [\s\S]*?)^```$/m.exec(readFileSync(join(api, 'README.md'), 'utf8'))?.[1];
  assert.ok(block, 'the README has no commands for prepare-admission');
  const d = await deployment(t); await provision(d); const lock = join(d.configuration.authorityDirectory, 'owner.lock');
  const unlock = (mode: string) => {
    const done = spawnSync('bash', ['-e'], { cwd: api, encoding: 'utf8', timeout: 20_000, input: block.replace('MODE=recovery', `MODE=${mode}`), env: {
      PATH: `${dirname(process.execPath)}:/usr/bin:/bin`, NODE_OPTIONS: `--import=${new URL('./any-owner.js', import.meta.url).href}`,
      FORM_DATABASE_PATH: d.path, FORM_RUNTIME_MODULES: JSON.stringify(d.configuration) } });
    assert.equal(done.stderr, ''); assert.deepEqual(JSON.parse(done.stdout), { action: 'prepare-admission', prepared: true, listener: false });
    assert.equal(existsSync(lock), false); assert.equal(readAdmission(d).state, `prepared_${mode}`);
  };
  const refuses = async () => { assert.equal(await (await launch(t, d)).exited, 1); assert.equal(existsSync(lock), true); };

  const killed = await serve(t, d); killed.signal('SIGKILL'); await killed.exited;
  assert.ok(statSync(`${d.path}-wal`).size > 0, 'the last changes are still in the log'); await refuses();
  unlock('recovery'); assert.deepEqual(readdirSync(d.root).sort(), ['authority', 'backups', 'main.sqlite']);
  assert.equal(await (await serve(t, d)).stop(), 0);

  // Renamed over the old one, the copy is another file for certain. A new file can get the number of one just removed.
  const backup = join(d.root, 'backups', 'copy.sqlite'); copyFileSync(d.path, backup); chmodSync(backup, 0o600);
  renameSync(backup, d.path); await refuses();
  unlock('restore'); assert.equal(await (await serve(t, d)).stop(), 0);
});
test('a stop refuses new requests, lets a running save finish and does not wait forever for a stuck one', async t => {
  const { d, seededUsers: [a, b] } = await seededDeployment(t);
  const calendar = '/v1/activity/calendar', input = { timeZone: 'America/New_York', confirmed: true };
  const saved = (server: Awaited<ReturnType<typeof start>>['server']) => server.db.prepare('SELECT count(*) FROM activity_calendar').pluck().get();
  const first = await start(d);
  const stuck = paused(first.server, a, calendar, input, t); await stuck.ready;
  const began = performance.now(); await first.server.stop(100); assert.ok(performance.now() - began < 2000);
  assert.equal(readAdmission(d).state, 'closed_clean');
  stuck.finish(); assert.ok((await stuck.pending).status >= 500);
  const second = await start(d); assert.equal(saved(second.server), 0);
  const running = paused(second.server, a, calendar, input, t); await running.ready;
  const stopped = second.server.stop(5000);
  assert.equal((await request(second.server, calendar, b)).status, 503);
  running.finish(); assert.equal((await running.pending).status, 201); await stopped;
  assert.equal(readAdmission(d).state, 'closed_clean');
  assert.equal(saved((await start(d)).server), 1);
});
