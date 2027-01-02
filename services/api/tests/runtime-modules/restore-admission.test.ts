import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { prepareAdmission, RuntimeOwner } from '../../src/runtime-modules/admission.js';
import { fileDigest } from '../../src/runtime-modules/files.js';
import { populateCommunity } from './community-fixture.js';
import { deployment, request, readAdmission, start, type Deployment, type User } from './fixture.js';
import {disable} from './lifecycle-fixture.js';
import { hydrateSeededDeployment } from './seeded-template.js';

async function clonedDeployment(t: TestContext): Promise<{ d: Deployment; users: readonly [User, User]; initialSchema7Bytes: Buffer }> {
  const d = await deployment(t);
  const initialSchema7Bytes = readFileSync(d.path);
  const seededUsers = await hydrateSeededDeployment(d);
  return { d, users: seededUsers, initialSchema7Bytes };
}

test('main failure after committed ledger cannot remove disable; clean subsequent suppression replay reconciles',async t=>{
 const {d,users:[a,b]}=await clonedDeployment(t);const first=await start(d,{publicSynthetic:true});
 first.server.db.exec("CREATE TRIGGER synthetic_main_failure BEFORE UPDATE ON account_lifecycle BEGIN SELECT RAISE(ABORT,'synthetic-main-failure'); END;");
 const result=await disable(first.server,a);assert.equal(result.response.status,503);assert.equal(first.owner.ledger.lookup(a.actor.accountId)?.epoch,1);
 assert.equal((await request(first.server,'/v1/me',a)).status,403);assert.equal((await request(first.server,'/v1/me',b)).status,200);
 first.server.db.exec('DROP TRIGGER synthetic_main_failure');await first.server.close();const second=await start(d);
 assert.equal((second.server.db.prepare('SELECT state FROM account_lifecycle WHERE account_id=?').get(a.actor.accountId) as {state:string}).state,'disabled');
});
test('unclean ordinary restart and wrong predecessor hold; exact offline recovery requires prior nonce then full barrier',async t=>{
 const {d}=await clonedDeployment(t);const first=await start(d);await first.server.close(false);
 assert.throws(()=>new RuntimeOwner(d.configuration,d.path));const predecessor=readAdmission(d);
 const lock=JSON.parse(readFileSync(join(d.configuration.authorityDirectory,'owner.lock','owner.json'),'utf8')) as {nonce:string;operationId:string};
 const input={configuration:d.configuration,mainPath:d.path,mode:'recovery' as const,operationId:randomUUID(),expectedRevision:predecessor.revision as number,
  expectedGeneration:predecessor.databaseGeneration as number,expectedPredecessorDigest:predecessor.closedDigest as string,expectedCandidateDigest:fileDigest(d.path,d.configuration.ownerUid),reason:'synthetic unclean close',provenance:'task-owned exact stopped main',oldWriterStopped:true as const,priorLock:lock};
 assert.throws(()=>prepareAdmission({...input,expectedGeneration:999}));prepareAdmission(input);const second=await start(d);
 assert.equal((second.server.db.prepare('SELECT count(*) n FROM session').get() as {n:number}).n,0);
});
test('account-absent restore remains held and never manufactures an identity',async t=>{
 const {d,users:[a],initialSchema7Bytes:initialBackup}=await clonedDeployment(t);const first=await start(d,{publicSynthetic:true});assert.equal((await disable(first.server,a)).response.status,200);
 await first.server.close();const predecessor=readAdmission(d);writeFileSync(d.path,initialBackup);
 prepareAdmission({configuration:d.configuration,mainPath:d.path,mode:'restore',operationId:randomUUID(),expectedRevision:predecessor.revision as number,expectedGeneration:predecessor.databaseGeneration as number,
  expectedPredecessorDigest:predecessor.closedDigest as string,expectedCandidateDigest:fileDigest(d.path,d.configuration.ownerUid),reason:'synthetic absent account restore',provenance:'exact pre-account schema7 snapshot',oldWriterStopped:true});
 await assert.rejects(()=>start(d),error=>error instanceof Error && error.message.includes('restore_account_absent_unqualified'));
 const check=new Database(d.path,{readonly:true});try{assert.equal((check.prepare('SELECT count(*) n FROM form_accounts').get() as {n:number}).n,0);}finally{check.close();}
});
test('full real-derived Community admission holds unknown-owner, excluded-pair, subjects, runs, snapshot-bytes, single-snapshot-bytes and malformed without rescuing work',async t=>{
 const {d,users:[a,b]}=await clonedDeployment(t);const first=await start(d,{textSynthetic:true});const populated=await populateCommunity(first.server,a,b);
 await first.server.close();
 const baseMain=readFileSync(d.path),admissionPath=join(d.configuration.authorityDirectory,'admission.json'),baseAdmission=readFileSync(admissionPath),lockPath=join(d.configuration.authorityDirectory,'owner.lock');
 for(const kind of ['unknown-owner','excluded-pair','subjects','runs','snapshot-bytes','single-snapshot-bytes','malformed'] as const){
  rmSync(lockPath,{recursive:true,force:true});writeFileSync(admissionPath,baseAdmission);writeFileSync(d.path,baseMain);
  const db=new Database(d.path,{fileMustExist:true});
  try{
   db.pragma('foreign_keys=ON');
   if(kind==='unknown-owner')db.prepare('INSERT INTO community_blocks(id,owner_account_id,subject_account_id,revision,active,created_at) VALUES(?,?,?,1,1,?)').run(randomUUID(),'unmapped-owner',b.actor.accountId,new Date().toISOString());
   if(kind==='excluded-pair')db.prepare('UPDATE community_match_runs SET snapshot=? WHERE id=?').run(JSON.stringify({intent:'accountability',language:'en',candidates:[],exclusionsKnown:true,exclusionGeneration:1,excludedPairs:[['unmapped-owner',a.actor.accountId]]}),populated.run);
   if(kind==='subjects')for(let i=0;i<1001;i++)db.prepare('INSERT INTO community_blocks(id,owner_account_id,subject_account_id,revision,active,created_at) VALUES(?,?,?,1,1,?)').run(randomUUID(),`unmapped-${i}`,b.actor.accountId,new Date().toISOString());
   if(kind==='runs'||kind==='snapshot-bytes') {const row=db.prepare('SELECT * FROM community_match_runs WHERE id=?').get(populated.run) as Record<string,unknown>;
    for(let i=0;i<(kind==='runs'?201:6);i++)db.prepare('INSERT INTO community_match_runs VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(randomUUID(),row.policy_version,row.zone,`synthetic-${i}`,row.intent,row.language,row.policy,row.input_digest,kind==='runs'?row.snapshot:JSON.stringify({payload:'x'.repeat(400000)}),row.state,randomUUID(),row.created_at,null);
   }
   if(kind==='single-snapshot-bytes'){db.pragma('ignore_check_constraints=ON');try{db.prepare('UPDATE community_match_runs SET snapshot=? WHERE id=?').run(JSON.stringify({payload:'x'.repeat(524289)}),populated.run);}finally{db.pragma('ignore_check_constraints=OFF');}}
   if(kind==='malformed')db.prepare("UPDATE community_match_runs SET snapshot='{}'").run();
   db.pragma('wal_checkpoint(TRUNCATE)');
  }finally{db.close();}
  const predecessor=readAdmission(d);prepareAdmission({configuration:d.configuration,mainPath:d.path,mode:'recovery',operationId:randomUUID(),expectedRevision:predecessor.revision as number,
   expectedGeneration:predecessor.databaseGeneration as number,expectedPredecessorDigest:predecessor.closedDigest as string,expectedCandidateDigest:fileDigest(d.path,d.configuration.ownerUid),reason:'synthetic full barrier check',provenance:'exact task-owned candidate',oldWriterStopped:true});
  await assert.rejects(()=>start(d),Error,kind);const check=new Database(d.path,{readonly:true});try{assert.ok((check.prepare('SELECT count(*) n FROM session').get() as {n:number}).n>0,kind);assert.equal((check.prepare('SELECT visibility FROM community_board_submissions WHERE id=?').get(populated.board.id) as {visibility:string}).visibility,'pending',kind);}finally{check.close();}
 }
});
