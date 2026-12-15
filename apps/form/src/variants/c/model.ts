import { fixtures as F } from './generatedfixtures';
import { addDays, DAY_NAMES, describeTime, isoFromLabel, type DayKey, type LoggedSet, type LoggedWorkout, type ScheduledItem, type TimeChoice } from '../../features/shared/controls/model';
import type { ScreenId } from '../../types';
export type MovementId=keyof typeof F.movements;
export type Movement=(typeof F.movements)[MovementId];
export type SetValue={reps:number;loadKg:number};
export type DraftKey=keyof typeof F.coach.drafts;
export type DraftState='hidden'|'draft'|'applied'|'dismissed';
export type Entry={speaker:'you'|'coach';time:string;text:string;draft?:DraftKey};
export type Metric='sets'|'minutes'|'sessions';
export type Notice={text:string;undo?:'version'|'move'|'skip';previous?:'full'|'short'|number|boolean;previousTarget?:FriTarget};
/** Where Friday's session went in the shared Reschedule sheet; the fixture's own move is Saturday, any time. */
export type FriTarget={day:DayKey;time:TimeChoice};
export const DEFAULT_FRI_TARGET:FriTarget={day:'sat',time:{kind:'any'}};
const FRI_TIME:TimeChoice={kind:'period',period:'evening'};
export type State={screen:ScreenId;variant:'full'|'short';squatSwap:boolean;friMoved:boolean;friTarget:FriTarget;movementIndex:number;confirmed:Partial<Record<MovementId,SetValue[]>>;draftSet:SetValue;saved:boolean;lastAction:'confirm'|null;metric:Metric;planExpanded:string|null;weekExpanded:number|null;drafts:Record<DraftKey,DraftState>;entries:Entry[];used:string[];compose:string;notices:Partial<Record<ScreenId,Notice>>;sheet:boolean;feedback:number};
export const movements=(s:State):Movement[] => F.sessions[s.variant].movementIds.map(k=>F.movements[s.squatSwap&&k==='goblet-squat'?'box-squat':k as MovementId]);
export const setsFor=(s:State,m:Movement)=>s.variant==='short'?F.sessions.short.setsPerMovement:m.sets;
export const confirmedCount=(s:State)=>Object.values(s.confirmed).reduce((n,rows)=>n+(rows?.length??0),0);
export const plannedCount=(s:State)=>movements(s).reduce((n,m)=>n+setsFor(s,m),0);
export const recordedMinutes=(s:State)=>Math.round(F.sessions[s.variant].minutes*confirmedCount(s)/plannedCount(s));
export const loadText=(value:SetValue,id?:MovementId)=>value.loadKg===0?'body weight':`${value.loadKg} kg${id==='floor-press'||id==='romanian-deadlift'?' each':''}`;
export const setText=(value:SetValue,id?:MovementId)=>`${value.reps} × ${loadText(value,id)}`;
export const defaults=(m:Movement):SetValue=>({reps:m.repsDefault,loadKg:m.loadKg});
export function initialState(screen:ScreenId='today',fixture='default'):State {
 const s:State={screen,variant:'full',squatSwap:false,friMoved:fixture==='moved',friTarget:DEFAULT_FRI_TARGET,movementIndex:0,confirmed:{},draftSet:defaults(F.movements['goblet-squat']),saved:fixture==='saved',lastAction:null,metric:'sets',planExpanded:null,weekExpanded:null,drafts:{'box-squat':fixture==='applied'?'applied':'draft',short:'hidden'},entries:[],used:[],compose:'',notices:{},sheet:false,feedback:0};
 if(fixture==='confirmed'||fixture==='saved'){s.confirmed['goblet-squat']=[defaults(F.movements['goblet-squat'])];s.lastAction='confirm';}
 if(fixture==='applied'){s.squatSwap=true;s.draftSet=defaults(F.movements['box-squat']);}
 if(fixture==='moved')s.notices.plan={text:F.planMoves.fri.notice,undo:'move',previous:false};
 return s;
}
export type Action={type:'tab';screen:ScreenId}|{type:'version';page:'today'|'plan'}|{type:'undo-notice';page:ScreenId}|{type:'expand-plan';day:string}|{type:'move'}|{type:'reschedule';day:DayKey;time:TimeChoice}|{type:'reset-plan'}|{type:'adjust';field:keyof SetValue;delta:number}|{type:'confirm'}|{type:'undo-set'}|{type:'next'|'skip'|'prev'|'save'|'reset-open'|'reset-close'|'reset-confirm'}|{type:'metric';metric:Metric}|{type:'expand-week';index:number}|{type:'draft';key:DraftKey;operation:'apply'|'undo'|'dismiss'|'reopen'}|{type:'chip';id:string}|{type:'compose';text:string}|{type:'send'|'clear-notes'};
export function reducer(s:State,a:Action):State {
 const count=confirmedCount(s), list=movements(s),m=list[s.movementIndex];
 const base={...s,feedback:s.feedback+1};
 switch(a.type){
 case 'tab':return {...s,screen:a.screen};
 case 'version':{
  if(count||s.saved)return s;const variant=s.variant==='full'?'short':'full';
  return {...base,variant,movementIndex:0,draftSet:defaults(list[0]),notices:{...s.notices,[a.page]:{text:variant==='short'?'Today is now the 20-minute version.':'Today is back to 35 minutes.',undo:'version',previous:s.variant}}};
 }
 case 'undo-notice':{
  const n=s.notices[a.page];if(!n)return s;
  const next={...base,notices:{...s.notices,[a.page]:undefined}};
  if(n.undo==='move'){
   // Undo is acknowledged in words where the person is looking, not just cleared.
   next.friMoved=!!n.previous;next.friTarget=n.previousTarget??s.friTarget;
   next.notices={...next.notices,[a.page]:{text:next.friMoved?`Undone. The session is back on ${DAY_NAMES[next.friTarget.day]}.`:`Undone. The session is back on Friday, ${describeTime(FRI_TIME).toLowerCase()}.`}};
  }
  if(n.undo==='version'&&!count){next.variant=n.previous as 'full'|'short';next.movementIndex=0;next.draftSet=defaults(movements(next)[0]);}
  if(n.undo==='skip'){next.movementIndex=n.previous as number;next.draftSet=defaults(movements(next)[next.movementIndex]);next.saved=false;}
  return next;
 }
 case 'expand-plan':return {...s,planExpanded:s.planExpanded===a.day?null:a.day};
 case 'move':return {...base,friMoved:!s.friMoved,friTarget:s.friMoved?s.friTarget:DEFAULT_FRI_TARGET,planExpanded:null,notices:{...s.notices,plan:{text:!s.friMoved?F.planMoves.fri.notice:'The session is back on Friday.',undo:'move',previous:s.friMoved,previousTarget:s.friTarget}}};
 case 'reschedule':{
  const moved=a.day!=='fri';
  const text=moved?`Friday’s session moved to ${DAY_NAMES[a.day]}, ${describeTime(a.time).toLowerCase()}.`:`Friday’s session stays on Friday, ${describeTime(a.time).toLowerCase()}.`;
  return {...base,friMoved:moved,friTarget:{day:a.day,time:a.time},planExpanded:null,notices:{...s.notices,plan:{text,undo:'move',previous:s.friMoved,previousTarget:s.friTarget}}};
 }
 case 'reset-plan':return {...base,friMoved:false,friTarget:DEFAULT_FRI_TARGET,variant:count?s.variant:'full',notices:{...s.notices,plan:{text:'This week is back to the original plan.'}}};
 case 'adjust':{
  if(s.saved)return s;const min=a.field==='reps'?m.repsMin:m.loadMinKg,max=a.field==='reps'?m.repsMax:m.loadMaxKg;
  return {...s,draftSet:{...s.draftSet,[a.field]:Math.max(min,Math.min(max,s.draftSet[a.field]+a.delta))}};
 }
 case 'confirm':{
  if(s.saved)return s;const rows=s.confirmed[m.id]??[];if(rows.length>=setsFor(s,m))return s;
  return {...base,confirmed:{...s.confirmed,[m.id]:[...rows,{...s.draftSet}]},lastAction:'confirm'};
 }
 case 'undo-set':{
  const rows=s.confirmed[m.id]??[];if(s.saved||s.lastAction!=='confirm'||!rows.length)return s;
  return {...base,confirmed:{...s.confirmed,[m.id]:rows.slice(0,-1)},draftSet:rows[rows.length-1],lastAction:null};
 }
 case 'next':case 'skip':case 'prev':{
  if(s.saved)return s;
  if(a.type==='next'&&(s.confirmed[m.id]?.length??0)<setsFor(s,m))return s;
  const movementIndex=Math.max(0,Math.min(list.length-1,s.movementIndex+(a.type==='prev'?-1:1)));
  const skipped=a.type==='skip';
  return {...base,movementIndex,draftSet:defaults(list[movementIndex]),lastAction:null,saved:skipped&&s.movementIndex===list.length-1&&count>0,notices:{...s.notices,workout:skipped?{text:`Skipped ${m.name}. Nothing was recorded for it.`,undo:'skip',previous:s.movementIndex}:s.notices.workout}};
 }
 case 'save':return count?{...base,saved:true}:s;
 case 'reset-open':return {...s,sheet:true};
 case 'reset-close':return {...s,sheet:false};
 case 'reset-confirm':return {...base,confirmed:{},saved:false,movementIndex:0,draftSet:defaults(list[0]),lastAction:null,sheet:false,notices:{...s.notices,workout:undefined}};
 case 'metric':return {...s,metric:a.metric};
 case 'expand-week':return {...s,weekExpanded:s.weekExpanded===a.index?null:a.index};
 case 'draft':{
  if(count&&(a.operation==='apply'||a.operation==='undo'))return s;
  const state:DraftState=a.operation==='apply'?'applied':a.operation==='dismiss'?'dismissed':'draft';
  const next={...base,drafts:{...s.drafts,[a.key]:state}};
  if(a.operation==='apply'||a.operation==='undo'){
   if(a.key==='box-squat')next.squatSwap=a.operation==='apply';else next.variant=a.operation==='apply'?'short':'full';
   next.movementIndex=0;next.draftSet=defaults(movements(next)[0]);
   if(a.operation==='undo')next.notices={...s.notices,coach:{text:'Undone. Today is back to the original plan.'}};
  }
  return next;
 }
 case 'chip':{
  const chip=F.coach.suggestions.find(x=>x.id===a.id);if(!chip||s.used.includes(a.id))return s;
  const time=F.coach.followUpTimes[Math.min(s.entries.length/2,F.coach.followUpTimes.length-1)];
  const entries:Entry[]=[...s.entries,{speaker:'you',time,text:chip.you},{speaker:'coach',time,text:chip.coach,...(chip.draft?{draft:chip.draft}:{})}];
  return {...s,entries,used:[...s.used,a.id],drafts:chip.draft&&s.drafts[chip.draft]!=='applied'?{...s.drafts,[chip.draft]:'draft'}:s.drafts};
 }
 case 'compose':return {...s,compose:a.text.slice(0,500)};
 case 'send':{
  const text=s.compose.trim();if(!text)return s;
  const time=F.coach.followUpTimes[Math.min(s.entries.length/2,F.coach.followUpTimes.length-1)];
  return {...s,compose:'',entries:[...s.entries,{speaker:'you',time,text},{speaker:'coach',time,text:F.coach.freeNoteReply}]};
 }
 case 'clear-notes':return {...s,entries:[],used:[],compose:'',drafts:{'box-squat':s.drafts['box-squat']==='applied'?'applied':'draft',short:s.drafts.short==='applied'?'applied':'hidden'}};
 }
}

/* ---------------- shared controls: reschedule week and ledger ---------------- */

export const RESCHEDULE_ITEM='strength-fri';
export const RESCHEDULE_DATES=Object.fromEntries(F.week.map(d=>[d.key,d.dayNumber])) as Record<DayKey,number>;
/** Margin's week as the Reschedule sheet sees it: the three sessions and the suggested walk. */
export function rescheduleWeek(s:State):ScheduledItem[] {
 const sessions:ScheduledItem[]=[
  {id:'strength-mon',day:'mon',title:'Full-body strength',duration:34,time:{kind:'period',period:'morning'},kind:'strength'},
  {id:'walk-tue',day:'tue',title:'Easy walk',duration:20,time:{kind:'any'},kind:'walk'},
  {id:'strength-wed',day:'wed',title:'Full-body strength',duration:F.sessions[s.variant].minutes,time:{kind:'any'},kind:'strength'},
  {id:RESCHEDULE_ITEM,day:'fri',title:'Full-body strength',duration:F.sessions.full.minutes,time:FRI_TIME,kind:'strength'},
 ];
 return s.friMoved?sessions.map(item=>item.id===RESCHEDULE_ITEM?{...item,day:s.friTarget.day,time:s.friTarget.time}:item):sessions;
}

const LEDGER_YEAR=2026;
/** Session days within a fixture week: Monday, Wednesday, Friday. */
const SESSION_OFFSETS=[0,2,4] as const;
function setsFrom(count:number):LoggedSet[] {
 const order=F.sessions.full.movementIds.flatMap(id=>{const m=F.movements[id as MovementId];return Array.from({length:m.sets},()=>m);});
 return Array.from({length:count},(_,i)=>{const m=order[i%order.length];return {exercise:m.name,reps:m.repsDefault,weight:m.loadKg};});
}
/** Margin's eight fixture weeks as ledger entries (sessions on Mon/Wed/Fri, the week's sets split evenly), plus today once saved. */
export function ledgerRecords(s:State):LoggedWorkout[] {
 const out:LoggedWorkout[]=[];
 for(const week of F.progress.weeks){
  const start=isoFromLabel(week.start,LEDGER_YEAR);if(!start)continue;
  for(let i=0;i<week.sessions;i++){
   const date=addDays(start,SESSION_OFFSETS[i]??i*2);
   out.push({id:`c-${date}`,date,title:'Full-body strength',minutes:Math.round(week.minutes/week.sessions),sets:setsFrom(Math.round(week.sets/week.sessions))});
  }
 }
 if(s.saved){
  const sets=Object.entries(s.confirmed).flatMap(([id,rows])=>(rows??[]).map(row=>({exercise:F.movements[id as MovementId].name,reps:row.reps,weight:row.loadKg})));
  out.push({id:'c-today',date:F.calendar.todayIso,title:s.variant==='short'?'Short version':'Full-body strength',minutes:recordedMinutes(s),sets});
 }
 return out;
}
/** Total lifted in today's confirmed sets, and the same sets at last Monday's numbers (like for like). */
export function savedVolumes(s:State):{volume:number;previous:number|undefined} {
 let volume=0,previous=0,known=true;
 for(const [id,rows] of Object.entries(s.confirmed)){
  const m=F.movements[id as MovementId];const last=parseFloat(m.last.loadLabel);
  for(const row of rows??[]){volume+=row.reps*row.loadKg;if(Number.isFinite(last))previous+=m.last.reps*last;else known=false;}
 }
 return {volume,previous:known?previous:undefined};
}
