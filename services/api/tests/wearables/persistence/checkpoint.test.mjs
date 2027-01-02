import test from 'node:test';
import assert from 'node:assert/strict';
import { createHealthRouter } from '../../../src/wearables/router.ts';
import { fixture,a,b,connection,page,record } from './fixture.mjs';

const binding=()=>({ctx:{...a},connectionId:'hk',generation:1,type:'steps',from:'2026-10-09T00:00:00Z',to:'2026-10-10T00:00:00Z'});
const stream=input=>JSON.stringify(['healthkit-v1',input.type,input.from,input.to]);
const changes=db=>db.prepare('SELECT total_changes() AS n').get().n;
function committed(h,input=binding()) {
  h.service.ingest(input.ctx,'committed-page',page({stream:stream(input)}));
}

test('checkpoint reads only the canonical committed cursor and never writes',t=>{
  const h=fixture(t),input=binding(),reader=h.healthKitCheckpoint(input);
  let before=changes(h.db);
  assert.deepEqual(reader.read(),{stream:stream(input),cursor:null});assert.equal(changes(h.db),before);
  assert.throws(()=>h.write(a,()=>{committed(h);throw Error('rollback');}),/rollback/);
  assert.equal(reader.read().cursor,null);
  committed(h);before=changes(h.db);
  assert.deepEqual(reader.read(),{stream:stream(input),cursor:'private-cursor'});assert.equal(changes(h.db),before);
});
test('checkpoint preserves exact type, window spelling, account and captured binding',t=>{
  const h=fixture(t),input=binding(),reader=h.healthKitCheckpoint(input);committed(h);
  input.ctx.accountId='b';input.ctx.sessionId='session-b';input.type='bodyMass';input.from='2026-10-08T00:00:00Z';
  assert.equal(reader.read().cursor,'private-cursor');
  assert.equal(h.healthKitCheckpoint({...binding(),ctx:b}).read().cursor,null);
  assert.equal(h.healthKitCheckpoint({...binding(),from:'2026-10-09T00:00:00+00:00'}).read().cursor,null);
  assert.equal(h.healthKitCheckpoint({...binding(),to:'2026-10-11T00:00:00Z'}).read().cursor,null);
  h.write(a,()=>h.store.putConnection(a,{...connection,types:['steps','body_mass']}));
  assert.equal(h.healthKitCheckpoint({...binding(),type:'bodyMass'}).read().cursor,null);
});
test('policy denial, disconnected state and revoked retention never become empty checkpoints',t=>{
  const h=fixture(t),reader=h.healthKitCheckpoint(binding());committed(h);
  h.setPermitted(false);assert.throws(()=>reader.read(),/no_save_or_consent/);h.setPermitted(true);
  h.write(a,()=>h.store.putConnection(a,{...connection,retentionConsent:false}));assert.throws(()=>reader.read(),/health_consent_required/);
  h.write(a,()=>h.store.putConnection(a,{...connection,connected:false}));assert.throws(()=>reader.read(),/health_consent_required/);
});
test('wrong provider, changed generation and missing connection reject checkpoint access',t=>{
  const h=fixture(t);
  h.write(a,()=>h.store.putConnection(a,{...connection,id:'oura',provider:'oura'}));
  assert.throws(()=>h.healthKitCheckpoint({...binding(),connectionId:'oura'}).read(),/health_route_mismatch/);
  assert.throws(()=>h.healthKitCheckpoint({...binding(),generation:2}).read(),/health_connection_changed/);
  assert.throws(()=>h.healthKitCheckpoint({...binding(),connectionId:'missing'}).read(),/health_not_found/);
  const reader=h.healthKitCheckpoint(binding());
  h.service.disconnect(a,'disconnect',{connectionId:'hk',generation:1});
  h.service.connectHealthKit(a,'reconnect',{connectionId:'hk',types:['steps'],consentVersion:'apple-health-connect-v3',retentionConsent:true});
  assert.throws(()=>reader.read(),/health_connection_changed/);
});
test('all emitted metrics require consent for every native type',t=>{
  const h=fixture(t);
  const required={steps:['steps'],activeEnergy:['active_energy'],restingHeartRate:['resting_hr'],hrvSdnn:['hrv_sdnn'],
    sleep:['sleep_asleep','sleep_in_bed'],bodyMass:['body_mass'],workouts:['workout_duration','workout_energy','workout_distance']};
  for(const [type,metrics] of Object.entries(required)){
    const reader=h.healthKitCheckpoint({...binding(),type});
    for(const omitted of metrics){
      h.write(a,()=>h.store.putConnection(a,{...connection,types:metrics.filter(metric=>metric!==omitted)}));
      assert.throws(()=>reader.read(),/health_type_not_consented/);
    }
    h.write(a,()=>h.store.putConnection(a,{...connection,types:metrics}));assert.equal(reader.read().cursor,null);
  }
});
test('checkpoint remains bound to its original live session and lifecycle epoch',t=>{
  const h=fixture(t),reader=h.healthKitCheckpoint(binding());committed(h);
  assert.throws(()=>h.healthKitCheckpoint({...binding(),ctx:{...a,epoch:1}}).read(),/account_epoch_changed/);
  assert.throws(()=>h.healthKitCheckpoint({...binding(),ctx:{...a,accountId:'b'}}).read(),/account_session_invalid/);
  h.db.prepare('DELETE FROM session WHERE id=?').run(a.sessionId);
  h.db.prepare('INSERT INTO session VALUES(?,?,?)').run('new-session',a.authUserId,Date.now()+3600000);
  assert.throws(()=>reader.read(),/account_session_invalid/);
  const current=h.healthKitCheckpoint({...binding(),ctx:{...a,sessionId:'new-session'}});
  assert.equal(current.read().cursor,'private-cursor');
  h.disable(a);assert.throws(()=>current.read(),/account_disabled/);
});
test('post-read policy, metric consent, generation and session changes prevent cursor return',t=>{
  for(const revoke of ['policy','metrics','generation','session']){
    const h=fixture(t),reader=h.healthKitCheckpoint(binding());committed(h);
    const cursor=h.store.cursor;
    h.store.cursor=(...args)=>{
      const result=cursor(...args);
      if(revoke==='policy')h.setPermitted(false);
      if(revoke==='metrics')h.write(a,()=>h.store.putConnection(a,{...connection,types:[]}));
      if(revoke==='generation')h.write(a,()=>h.store.putConnection(a,{...connection,generation:2}));
      if(revoke==='session')h.db.prepare('DELETE FROM session WHERE id=?').run(a.sessionId);
      return result;
    };
    assert.throws(()=>reader.read(),/no_save_or_consent|health_type_not_consented|health_connection_changed|account_session_invalid/);
  }
});
test('invalid binding and unreadable storage reject rather than returning a null cursor',t=>{
  const h=fixture(t);
  for(const invalid of [{type:'hrvRmssd'},{generation:-1},{from:'yesterday'},{from:'2026-10-11T00:00:00Z'}])
    assert.throws(()=>h.healthKitCheckpoint({...binding(),...invalid}).read());
  h.store.cursor=()=>{throw Error('cursor_unreadable');};
  assert.throws(()=>h.healthKitCheckpoint(binding()).read(),/cursor_unreadable/);
});

test('the phone reads its saved position over the route, which never writes and refuses other accounts and bad input',t=>{
  const h=fixture(t),input=binding(),route=createHealthRouter(h.service,h.healthKitCheckpoint),path='/v1/health/connections/healthkit/checkpoint';
  const get=(ctx,changes={},router=route)=>router(ctx,{method:'GET',path,query:new URLSearchParams({connectionId:input.connectionId,
    generation:'1',type:input.type,from:input.from,to:input.to,...changes})});
  assert.deepEqual(get(a),{status:200,body:{stream:stream(input),cursor:null}});
  committed(h);const before=changes(h.db);
  assert.deepEqual(get(a),{status:200,body:{stream:stream(input),cursor:'private-cursor'}});
  assert.equal(get(b).body.cursor,null);assert.equal(changes(h.db),before);
  for(const [change,code] of [[{generation:'2'},'health_connection_changed'],[{generation:''},'health_invalid_input'],[{generation:'1.0'},'health_invalid_input'],
    [{type:'unknown'},'health_invalid_type'],[{type:'bodyMass'},'health_type_not_consented'],[{connectionId:'missing'},'health_not_found']])
    assert.equal(get(a,change).body.code,code,JSON.stringify(change));
  assert.equal(get(a,{},createHealthRouter(h.service)).status,404);
  h.service.disconnect(a,'disconnect',{connectionId:'hk',generation:1});assert.notEqual(get(a).status,200);
});

const at=day=>new Date(Date.parse('2026-01-01T00:00:00Z')+day*86400000).toISOString();
const daily=(day,value=100+day,order=1)=>({...record(),id:'day-'+day,value,start:at(day),end:at(day+1),day:at(day).slice(0,10),revision:{token:day+':'+order,order}});
/** One phone reading of a window: the saved position, then a page carrying on from it. */
function read(h,from,to,batch,key){
  const route=createHealthRouter(h.service,h.healthKitCheckpoint),position=route(a,{method:'GET',path:'/v1/health/connections/healthkit/checkpoint',
    query:new URLSearchParams({connectionId:'hk',generation:'1',type:'steps',from:at(from),to:at(to)})}).body;
  const body=page({stream:position.stream,fromCursor:position.cursor,nextCursor:key+'-cursor',pageId:key,batch});
  return {body,send:()=>route(a,{method:'POST',path:'/v1/health/imports',query:new URLSearchParams(),key,body})};
}
const held=h=>h.db.prepare('SELECT day FROM wearable_measures WHERE account_id=? ORDER BY day').all('a').map(row=>row.day);
const days=(from,to)=>Array.from({length:to-from},(_,index)=>at(from+index).slice(0,10));

test('windows that follow on for eight months keep every day once under one connection, and disconnecting deletes them all',t=>{
  const h=fixture(t);
  for(let from=0;from<238;from+=14){
    const batch=Array.from({length:14},(_,index)=>daily(from+index)),first=read(h,from,from+14,batch,'window-'+from);
    assert.equal(first.send().body.accepted,14);
    // The reply was lost, so the phone sends the same page again.
    assert.deepEqual(first.send(),first.send());
    if(from)assert.equal(read(h,from-14,from,[daily(from-1,9999,2)],'late-'+from).send().body.accepted,1);
  }
  assert.deepEqual(held(h),days(0,238));
  assert.equal(h.store.connections(a).length,1);assert.equal(h.store.connection(a,'hk').generation,1);
  h.service.disconnect(a,'disconnect',{connectionId:'hk',generation:1});
  for(const table of ['wearable_measures','wearable_cursors'])assert.equal(h.db.prepare(`SELECT count(*) AS n FROM ${table} WHERE account_id='a'`).get().n,0);
});
test('an older phone build with one 31-day window keeps working, and its connection carries on from there',t=>{
  const h=fixture(t);
  assert.equal(read(h,0,31,Array.from({length:20},(_,day)=>daily(day)),'old-1').send().status,200);
  assert.equal(read(h,0,31,Array.from({length:11},(_,index)=>daily(20+index)),'old-2').send().status,200);
  h.service.renewHealthKitConsent(a,'agree',{connectionId:'hk',generation:1,consentVersion:'apple-health-connect-v3',retentionConsent:true});
  assert.equal(read(h,0,31,[daily(30,5,2)],'old-3').send().status,200);
  assert.equal(read(h,31,45,Array.from({length:14},(_,index)=>daily(31+index)),'new-1').send().status,200);
  assert.deepEqual(held(h),days(0,45));
});
test('agreeing to go on changes only the agreement, repeats safely, and needs a live connection of this account',t=>{
  const h=fixture(t),route=createHealthRouter(h.service),input={connectionId:'hk',generation:1,consentVersion:'apple-health-connect-v3',retentionConsent:true};
  const agree=(ctx,key,body)=>route(ctx,{method:'POST',path:'/v1/health/connections/healthkit/consent',query:new URLSearchParams(),key,body});
  committed(h);const before=h.store.connection(a,'hk');
  assert.deepEqual(agree(a,'agree',input),{status:200,body:{...before,consentVersion:'apple-health-connect-v3'}});
  assert.deepEqual(agree(a,'agree',input).body,h.store.connection(a,'hk'));
  assert.equal(h.store.connection(b,'hk').consentVersion,'apple-health-connect-v2');
  assert.equal(h.healthKitCheckpoint(binding()).read().cursor,'private-cursor');
  for(const [change,code] of [[{retentionConsent:false},'health_consent_required'],[{generation:2},'health_connection_changed'],
    [{connectionId:'missing'},'health_not_found'],[{consentVersion:''},'health_invalid_input'],[{types:['steps']},'health_invalid_input']])
    assert.equal(agree(a,'bad-'+JSON.stringify(change),{...input,...change}).body.code,code);
  h.service.disconnect(a,'disconnect',{connectionId:'hk',generation:1});
  assert.equal(agree(a,'after',{...input,generation:2}).body.code,'health_consent_required');
  assert.equal(h.store.connection(a,'hk').connected,false);
});
test('an unknown or ended agreement stops reading and saving at once, and agreeing again lets the same connection go on',t=>{
  const h=fixture(t),agreement=version=>h.write(a,()=>h.store.putConnection(a,{...h.store.connection(a,'hk'),consentVersion:version}));
  const page=(from,to,key)=>read(h,from,to,[daily(from)],key);
  // The service's clock says 11 October 2026, day 283.
  const next=page(280,294,'before');agreement('apple-health-connect-v9');
  assert.deepEqual(next.send(),{status:409,body:{code:'health_agreement_required'}});
  assert.throws(()=>h.service.authorizeImport(a,'healthkit','hk',1,at(294)),/health_agreement_required/);
  agreement('apple-health-connect-v1');
  assert.throws(()=>h.service.authorizeImport(a,'healthkit','hk',1,at(283)),/health_agreement_required/);
  h.service.authorizeImport(a,'healthkit','hk',1,at(284));
  assert.equal(next.send().status,200);assert.deepEqual(held(h),days(280,281));
  const ended={...next.body,stream:JSON.stringify(['healthkit-v1','steps',at(252),at(283)]),fromCursor:null,pageId:'ended'};
  assert.throws(()=>h.service.ingest(a,'ended',ended),/health_agreement_required/);
  h.service.renewHealthKitConsent(a,'agree',{connectionId:'hk',generation:1,consentVersion:'apple-health-connect-v3',retentionConsent:true});
  assert.equal(h.service.ingest(a,'ended',ended).accepted,0);
});
test('an account has one live Apple Health connection, whichever phone asks',t=>{
  const h=fixture(t),connect=(id,key=id)=>h.service.connectHealthKit(a,key,{connectionId:id,types:['steps'],consentVersion:'apple-health-connect-v3',retentionConsent:true});
  assert.throws(()=>connect('second'),/health_connection_exists/);assert.equal(h.store.connections(a).length,1);
  h.service.disconnect(a,'disconnect',{connectionId:'hk',generation:1});
  // Neither phone saw a connection; only the first to arrive gets one, and a repeat of it is the same one.
  assert.equal(connect('second').connected,true);assert.throws(()=>connect('third'),/health_connection_exists/);
  assert.equal(connect('second').connected,true);
});

test('measure export rejects negative or non-integer cursors before side effects and refuses zero-progress continuation',t=>{
  let qualified=0;
  const h=fixture(t,{qualifyExport:()=>{qualified++;return true;}});
  h.service.ingest(a,'seed-export',page({batch:[daily(0),daily(1)]}));
  const firstOut=[],first=h.adapter.export(a,{snapshotAtMs:1,append:(_c,v)=>firstOut.push(v),remainingBytes:()=>256*1024+800});
  assert.equal(first.status,'pending');
  const manifest=firstOut.find(v=>v.kind==='manifest');
  assert.equal(manifest.exported,1);assert.equal(manifest.next.after,1);
  for(const badAfter of [-2,1.5,Number.NaN]){
    const out=[];qualified=0;
    assert.throws(()=>h.adapter.export(a,{snapshotAtMs:1,append:(_c,v)=>out.push(v),remainingBytes:()=>1024*1024,next:{...manifest.next,after:badAfter}}),
      e=>e?.status===409&&e?.code==='account_export_changed',String(badAfter));
    assert.equal(out.length,0);assert.equal(qualified,0);
  }
  const zeroOut=[];qualified=0;
  assert.throws(()=>h.adapter.export(a,{snapshotAtMs:1,append:(_c,v)=>zeroOut.push(v),remainingBytes:()=>256*1024+50,next:manifest.next}),
    e=>e?.status===413&&e?.code==='health_export_packaging_required');
  assert.equal(zeroOut.length,0);assert.equal(qualified,0);
});
