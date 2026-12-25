import type { LifecycleAdapter, LifecycleResult } from '../../lifecycle/types.js';
import { fail } from '../validation.js';
import { exportMeasures } from './export-measures.js';
import { wearablePurgeOrder, wearableTables } from './schema.js';
import type { WearablePersistenceDependencies } from './types.js';

/** Left for the export's own manifest and whatever the external part adds. */
const exportReserve=256*1024;
/** For a caller that can't say how much room there is. */
const exportRoom=4*1024*1024;

export function createWearableLifecycleAdapter(deps: WearablePersistenceDependencies): LifecycleAdapter {
  const {db,lifecycle,control,externalLifecycle:external}=deps;
  const unavailable=():LifecycleResult=>({status:'unavailable',reason:'wearable_external_lifecycle_required'});
  const externalCall=(effect:()=>LifecycleResult):LifecycleResult=>{
    try{return effect();}catch{return {status:'unknown',reason:'wearable_external_effect_unknown_reconcile_before_retry'};}
  };
  const count=(accountId:string)=>wearableTables.reduce((total,table)=>total+
    (db.prepare(`SELECT count(*) AS n FROM ${table} WHERE account_id=?`).get(accountId) as {n:number}).n,0);
  function verify(accountId:string,epoch:number):LifecycleResult {
    try{control.assertSuppression(accountId,epoch);}catch{return {status:'unknown',reason:'wearable_canonical_suppression_unproved'};}
    if(!external)return unavailable();
    const result=externalCall(()=>external.verifySuppressed(accountId,epoch));
    if(result.status!=='complete')return result;
    try{control.assertSuppression(accountId,epoch);}catch{return {status:'unknown',reason:'wearable_canonical_suppression_unproved'};}
    return {status:'complete',reason:'canonical_ledger_and_external_fences_confirmed'};
  }
  return {
    category:'wearables',exportLast:true,
    inventory(ctx) {
      lifecycle.assertActive(ctx);const localCount=count(ctx.accountId);
      const result=external?externalCall(()=>external.inventory(ctx)):unavailable();
      lifecycle.assertActive(ctx);
      return {status:result.status,category:'wearables',count:localCount+(result.count??0),
        reason:result.status==='complete'?'local_relations_and_external_state_inventoried':result.reason??'external_inventory_unproved'};
    },
    export(ctx,snapshot) {
      lifecycle.assertActive(ctx);
      if(!snapshot||typeof snapshot.append!=='function'||!Number.isFinite(snapshot.snapshotAtMs))fail('health_export_snapshot_required',503);
      const append=(value:unknown)=>{lifecycle.assertActive(ctx);snapshot.append('wearables',value);lifecycle.assertActive(ctx);};
      // Every wearable account-data class this export does not emit, so a manifest never implies completeness.
      // Keep stable codes in values so the account export can scrub sensitive keys throughout the document.
      // qualifyExport covers measures only. Connection/consent metadata and suggestions require their own qualification.
      const omissionReasons=[
        {code:'credentials',reason:'credentials_never_exported_auth_state_owned_separately'},
        {code:'cursors',reason:'provider_sync_position_internal'},
        {code:'raw_provider_intents',reason:'raw_provider_pages_restricted'},
        {code:'receipt_results',reason:'idempotency_receipts_internal'},
        {code:'suggestion_plan_snapshots',reason:'plan_snapshots_restricted'},
        {code:'connection_consent_metadata',reason:'export_qualification_covers_measures_only'},
        {code:'suggestion_records',reason:'export_qualification_covers_measures_only'},
        {code:'measure_tombstones',reason:'deleted_records_not_exported'},
      ];
      const omissions=omissionReasons.map(({code})=>code);
      if(!deps.qualifyExport){
        append({kind:'manifest',status:'unavailable',reason:'trusted_export_qualification_required',omissions,omissionReasons});
        return {category:'wearables',status:'unavailable',reason:'trusted_export_qualification_required',count:0};
      }
      // Years of measures can be more than one export carries. It takes what fits, counts the rest and says where to go on.
      const room=Math.max(0,(snapshot.remainingBytes?.()??exportRoom)-exportReserve);
      const {exported,unqualified,remaining,next}=exportMeasures(deps,ctx,room,data=>append({kind:'measure',data}),snapshot.next);
      // The first part already asked for what is kept elsewhere.
      const result:LifecycleResult=snapshot.next?{status:'complete'}:external?externalCall(()=>external.export(ctx,{snapshotAtMs:snapshot.snapshotAtMs,
        append:(category,value)=>{lifecycle.assertActive(ctx);snapshot.append(category,value);lifecycle.assertActive(ctx);}})):unavailable();
      lifecycle.assertActive(ctx);
      const status=unqualified?'unavailable':result.status==='complete'&&remaining?'pending':result.status;
      append({kind:'manifest',status,exported,unqualified,...(next?{remaining,next}:{}),omissions,omissionReasons,...(snapshot.next?{}:{externalStatus:result.status}),aiEligible:false});
      return {category:'wearables',status,count:exported,reason:unqualified?'unqualified_records_omitted':result.reason??(remaining?'measures_did_not_fit':'qualified_local_export_only')};
    },
    suppress(accountId,epoch) {
      if(!db.inTransaction)return {status:'unavailable',reason:'root_lifecycle_transaction_required'};
      try{control.assertSuppression(accountId,epoch);}catch{return {status:'unknown',reason:'wearable_canonical_suppression_unproved'};}
      if(!external)return unavailable();
      const result=externalCall(()=>external.suppress(accountId,epoch));
      return result.status==='complete'?verify(accountId,epoch):result;
    },
    purge(requestId,accountId) {
      if(!db.inTransaction)return {status:'unavailable',reason:'root_lifecycle_transaction_required'};
      const ready=control.purgeReadiness(requestId,accountId);
      if(ready.status!=='ready')return ready;
      const suppressed=verify(accountId,ready.epoch);if(suppressed.status!=='complete')return suppressed;
      const result=externalCall(()=>external!.purge(requestId,accountId));if(result.status!=='complete')return result;
      let removed=0;
      for(const table of wearablePurgeOrder)removed+=db.prepare(`DELETE FROM ${table} WHERE account_id=?`).run(accountId).changes;
      if(count(accountId)!==0||verify(accountId,ready.epoch).status!=='complete')fail('health_purge_readback_failed',503);
      return {status:'complete',count:removed,reason:'owned_local_rows_erased_remote_provider_deletion_not_asserted'};
    },
    verifySuppressed:verify,
  };
}
