import test from 'node:test'
import assert from 'node:assert/strict'
import * as training from '../live/browser/training/index.mjs'
import { visibleBlocks, resumeBar } from '../live/browser/training/home.mjs'
import { acceptSet, setCommand, changeTimer, remainingMs } from '../live/browser/training/workouts.mjs'
import { setLabel, sessionDetails, civil, historyPath, schedulePath } from '../live/browser/training/calendar.mjs'
import { reportPoints, trendsPath } from '../live/browser/training/reports.mjs'
import { canonicalLoad, displayedLoad, escape } from '../live/browser/training/charts.mjs'
import { constraints, exerciseFields, exerciseForm, cuePatch, customCommand, catalog } from '../live/browser/training/exercises.mjs'
import { planDraft, newItem, reorder, planCommand } from '../live/browser/training/plans.mjs'

const { buildCalendarGrid, buildSvgBarChart, formatWeight, computeWorkoutDiff, createRestTimerState } = training
const attack = '"><img src=x onerror="alert(1)"> &\''
const workout = () => ({ id:'s1',revision:1,planSnapshot:{name:attack},startedAt:'2026-03-08T02:00:00Z',
  occurrences:[{id:'a',exerciseId:'x',target:{setTarget:1}},{id:'b',exerciseId:'y',target:{setTarget:2}}],sets:[] })

test('six shell entry points are exported',() => {
  for (const name of ['Home','Workouts','Reports','Calendar','Exercises','Plans'])
    assert.equal(typeof training['mount'+name+'View'],'function')
})

test('saved order wins, hidden blocks are skipped and active workouts remain reachable',() => {
  const blocks = [{type:'report',settings:{maxReports:2}},{type:'workout',hidden:true},{type:'greeting'},
    {type:'shortcuts',settings:{items:['plans']}},{type:'coach_prompt'}]
  const shown = visibleBlocks({home:{blocks}})
  assert.deepEqual(shown,[blocks[0],...blocks.slice(2)])
  assert.match(resumeBar(shown,workout()),/Workout in progress · Resume/)
  assert.equal(resumeBar(shown,null),'')
  blocks[1].hidden = false
  assert.equal(resumeBar(visibleBlocks({home:{blocks}}),workout()),'')
  assert.deepEqual(visibleBlocks({workouts:{blocks:[{type:'recent_workouts'},{type:'workout_start'}]}},'workouts')
    .map(x => x.type),['recent_workouts','workout_start'])
})

test('Enter and Shift+Enter commands keep retry identity and reconcile duplicate or delayed receipts',async () => {
  const s = workout(), values = {reps:7,weightKg:21}
  const command = setCommand(s,'a',values,false)
  assert.equal(command[0],'/v1/workout-sessions/s1/sets')
  assert.equal(command[1],'POST')
  assert.deepEqual(command[2],{...values,id:command[3],next:true,occurrenceId:'a',status:'confirmed'})
  assert.match(command[3],/^[0-9a-f-]{36}$/)
  const draft = setCommand(s,'b',values,true)
  assert.equal(draft[2].status,'draft')
  assert.notEqual(draft[3],command[3])
  const receipts = new Map()
  async function send([,,body,key]) {
    if (!receipts.has(key)) {
      receipts.set(key,{set:{...body,setNumber:1,revision:1},sessionRevision:2})
      throw new Error('lost response')
    }
    acceptSet(s,receipts.get(key))
  }
  await assert.rejects(send(command),/lost response/)
  await send(JSON.parse(JSON.stringify(command)))
  await send(command)
  assert.equal(s.sets.length,1)
  const edit = setCommand(s,'a',values,true,s.sets[0])
  assert.equal(edit[1],'PATCH')
  assert.equal(edit[2].expectedRevision,1)
  const remove = setCommand(s,'a',null,false,s.sets[0])
  assert.equal(remove[0],edit[0]+'/void')
  assert.deepEqual(remove[2],{expectedRevision:1})
  acceptSet(s,{set:{...s.sets[0],revision:3,status:'voided',updatedAt:'today'},sessionRevision:4})
  await send(command)
  assert.equal(s.revision,4)
  assert.match(setLabel(s.sets[0],'lb'),/<s>Set 1.*<\/s> · Removed.*today/)
  assert.deepEqual(computeWorkoutDiff(s),{planned:3,confirmed:0,remaining:3})
})

test('extra sets on one movement never satisfy a different movement',() => {
  const s = workout()
  s.sets = ['confirmed','confirmed','draft'].map(status => ({occurrenceId:'a',status}))
  assert.deepEqual(computeWorkoutDiff(s),{planned:3,confirmed:2,remaining:2})
})

test('rest uses elapsed wall time across delayed ticks, pause, extend, presets and skip',() => {
  let t = createRestTimerState(90,1000)
  assert.equal(t.endAtMs,91000)
  assert.equal(remainingMs(t,51821),39179)
  t = changeTimer(t,'pause',51821)
  assert.equal(remainingMs(t,200000),39179)
  t = changeTimer(t,'extend',200000)
  t = changeTimer(t,'pause',300000)
  assert.equal(remainingMs(t,301000),53179)
  assert.equal(remainingMs(t,900000),0)
  for (const n of [60,90,120,180]) assert.equal(changeTimer(t,n,10).endAtMs,n*1000+10)
  assert.equal(remainingMs(changeTimer(t,'skip',10),10),0)
})

test('weights distinguish unknown, zero and converted loads',() => {
  assert.equal(formatWeight(null),'No measured weight')
  assert.equal(formatWeight(0),'Body weight')
  assert.equal(formatWeight(10,'lb'),'22 lb')
  assert.equal(canonicalLoad(100,'lb'),45.359)
  assert.equal(displayedLoad(45.359,'lb'),100)
})

test('SVG and real data table share escaped values, missing measurements and partial periods',() => {
  const data = {series:{items:[{start:attack,volumeKg:null},{start:'2026-01-12',volumeKg:28}]}}
  const points = reportPoints(data,'volume','weekly','kg')
  assert.equal(points[0].value,null)
  assert.equal(points[1].partial,true)
  const svg = buildSvgBarChart(points)
  assert.match(svg,/stroke-dasharray/)
  assert.match(svg,/in progress/)
  assert.match(svg,/No measured weight/)
  assert.doesNotMatch(svg,/<img|>0 kg</)
  assert.match(svg,/<details><summary>Table<\/summary><table>/)
  assert.match(svg,/tabindex="0"/)
  assert.match(svg,/tabindex="-1"/)
  assert.equal(svg.match(/<tr>/g).length,2)
})

test('estimated strength leaves gaps, balance and ring retain keyboard/table alternatives',() => {
  const points = reportPoints({exercise:{items:[100,null,105].map(n => ({date:'2026-04-01',e1rm:n?{e1rmKg:n}:null}))}},'estimated_strength','weekly','kg')
  const line = buildSvgBarChart(points,{kind:'line',title:'Estimated 1RM',hue:2})
  assert.match(line,/Estimated 1RM/)
  assert.doesNotMatch(line,/ L[0-9]/)
  assert.equal(line.match(/<circle/g).length,2)
  for (const kind of ['ring','balance']) {
    const chart = buildSvgBarChart([{label:'Done',value:70}],{kind})
    assert.match(chart,/data-point tabindex="0"/)
    assert.match(chart,/<table>/)
  }
})

test('trend windows encode zone and exercise, paging preserves opaque cursor',() => {
  assert.equal(trendsPath('America/New_York','monthly','cx_a'),'/v1/stats/trends?zone=America%2FNew_York&bucket=month&count=6&exercise=cx_a')
  assert.match(trendsPath('UTC','90d'),/bucket=week&count=13/)
  assert.equal(historyPath(),'/v1/history?limit=20')
  assert.equal(historyPath('a+/=&'),'/v1/history?limit=20&before=a%2B%2F%3D%26')
  assert.equal(schedulePath('2026-01-01','2026-01-07','UTC'),'/v1/schedule?from=2026-01-01&to=2026-01-07&zone=UTC')
})

test('Monday first grids handle leap day, year boundaries and DST without skipping civil dates',() => {
  const month = buildCalendarGrid('2024-02-05')
  assert.equal(month[0],'2024-01-29')
  assert.ok(month.includes('2024-02-29'))
  assert.equal(month.at(-1),'2024-03-03')
  assert.equal(buildCalendarGrid('2026-03-01').length,42)
  const week = buildCalendarGrid('2026-01-01','calendar_week')
  assert.equal(week.length,7)
  assert.equal(week[0],'2025-12-29')
  for (const count of [7,14,28]) assert.equal(buildCalendarGrid('2026-03-07','list',count).length,count)
  assert.equal(civil('2026-03-08T02:00:00Z','America/New_York'),'2026-03-07')
})

test('exercise forms serialize all supported fields and revisioned writes',async () => {
  const data = new FormData()
  for (const [name,value] of Object.entries({name:'Row',loadLabel:'Total',movementPattern:'pull',description:'Notes',
    equipment:'band, mat',muscleGroups:'back',safetyNotes:'My note',defaultSets:'4',defaultRepMin:'6',defaultRepMax:'8',cues:'one\ntwo'})) data.set(name,value)
  const fields = exerciseFields(data)
  assert.deepEqual(fields.cues,['one','two'])
  assert.deepEqual(fields.equipment,['band','mat'])
  assert.equal(fields.defaultSets,4)
  const item = {...fields,id:'cx_1',revision:4}
  const calls = []
  const all = await catalog({get:async path => { calls.push(path); return {items:path.includes('custom')?[item]:[{id:'row'}]} }})
  assert.equal(all.length,2)
  assert.deepEqual(calls,['/v1/exercises','/v1/me/custom-exercises'])
  assert.deepEqual(customCommand(null,fields,'k'),['/v1/me/custom-exercises','POST',fields,'k'])
  assert.deepEqual(customCommand(item,fields,'k'),['/v1/me/custom-exercises/cx_1','PATCH',{...fields,expectedRevision:4},'k'])
  assert.deepEqual(customCommand(item,null,'k'),['/v1/me/custom-exercises/cx_1/retire','POST',{expectedRevision:4},'k'])
  data.set('defaultRepMin','10')
  assert.throws(() => exerciseFields(data),/Minimum reps/)
})

test('required constraints never enter the mutable cue list',() => {
  const prefs = {revision:3,requiredConstraints:[{id:'safe',text:attack}],availableCues:[{id:'safe'},{id:'a'},{id:'b'},{id:'c'}]}
  assert.deepEqual(cuePatch(prefs,[{id:'safe',keep:false},{id:'b',keep:true,star:true},{id:'a',keep:false,replace:true}]),
    {expectedRevision:3,kept:['b'],order:['b'],primary:['b'],rejected:['a'],replacementRequested:['a']})
  assert.throws(() => cuePatch(prefs,['a','b','c'].map(id => ({id,keep:true,star:true}))),/two/)
  assert.match(constraints(prefs),/Required/)
  assert.doesNotMatch(constraints(prefs),/<img/)
})

test('mixed plans preserve movement identity on reorder and duplicate archived plans as new',() => {
  const items = [newItem({id:'press'}),newItem({id:'cx_b',defaultSets:5})]
  const plan = {id:'p',name:'My plan',minutes:30,revision:4,archived:true,items}
  const draft = planDraft(plan,true)
  assert.notEqual(draft.items[0].id,items[0].id)
  assert.equal(draft.items[1].setTarget,5)
  const id = draft.items[1].id
  reorder(draft.items,1,0)
  assert.equal(draft.items[0].id,id)
  assert.equal(draft.items[0].exerciseId,'cx_b')
  assert.equal(items[0].exerciseId,'press')
  assert.deepEqual(planCommand(null,draft,'k'),['/v1/plans','POST',draft,'k'])
  assert.equal(planCommand(plan,draft)[2].expectedRevision,4)
  assert.deepEqual(planCommand(plan,null,'k'),['/v1/plans/p/archive','POST',{expectedRevision:4},'k'])
  assert.equal('archived' in draft,false)
})

test('untrusted history, user fields and chart labels cannot insert elements',() => {
  assert.equal(escape(attack),'&quot;&gt;&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp;&#39;')
  const s = workout()
  s.sets = [{occurrenceId:'a',reps:attack,setNumber:attack,status:'voided',weightKg:null}]
  for (const html of [exerciseForm({name:attack,cues:['</textarea>'+attack]}),sessionDetails(s,{zone:'UTC',unit:'kg'}),
    buildSvgBarChart([{label:attack,value:attack}],{title:attack,kind:'balance'})]) {
    assert.doesNotMatch(html,/<img/)
    assert.match(html,/&lt;img/)
  }
})

test('home dashboard reserves saved slots before requests resolve and escapes the greeting',async () => {
  const { home } = await import('../live/browser/training/home.mjs')
  const slots = [{},{},{}], jobs = []
  const root = { addEventListener() {}, querySelectorAll:() => slots,
    insertAdjacentHTML(position,html) { assert.equal(position,'afterbegin'); this.bar = html } }
  const blocks = [
    {type:'coach_prompt',settings:{style:'compact'}},
    {type:'workout',hidden:true},
    {type:'greeting',settings:{showIllustration:false}},
    {type:'shortcuts',settings:{items:['calendar','body','exercises']}}
  ]
  home(root,{ config:{home:{blocks}},preferences:{name:attack},get:async path => {
    assert.equal(path,'/v1/workout-sessions/active')
    return {session:workout()}
  }, load:(node,task) => jobs.push(task()) })
  await Promise.all(jobs)
  assert.deepEqual([...root.innerHTML.matchAll(/data-block="([^"]+)"/g)].map(m => m[1]),['coach_prompt','greeting','shortcuts'])
  assert.match(root.bar,/Workout in progress · Resume/)
  assert.doesNotMatch(slots[0].innerHTML,/<h2>/)
  assert.doesNotMatch(slots[1].innerHTML,/<svg|<img/)
  assert.match(slots[1].innerHTML,/&lt;img/)
  assert.match(slots[2].innerHTML,/Calendar.*Exercises/)
  assert.doesNotMatch(slots[2].innerHTML,/body/)
})

test('history appends through the server cursor, exposes unfinished sessions and keeps the first page',async () => {
  const { history } = await import('../live/browser/training/reports.mjs')
  const calls = [], more = {}, list = {children:[],insertAdjacentHTML(position,html) {
    assert.equal(position,'beforeend')
    this.children.push({html,querySelector:() => null})
  }}
  const node = {querySelector:q => q==='div'?list:more}
  const ctx = {unit:'kg',zone:'UTC',get:async path => {
    calls.push(path)
    return {items:[workout()],nextBefore:calls.length===1?'a+/=':null}
  }}
  await history(node,ctx)
  assert.equal(more.hidden,false)
  assert.match(list.children[0].html,/Not finished/)
  await more.onclick()
  assert.deepEqual(calls,['/v1/history?limit=20','/v1/history?limit=20&before=a%2B%2F%3D'])
  assert.equal(more.hidden,true)
  assert.equal(list.children.length,2)
})

test('report cards respect metric ordering, cap, range and shared data fields',async () => {
  const { report } = await import('../live/browser/training/reports.mjs')
  const jobs = [], cards = [{},{}]
  const node = {querySelectorAll:() => cards}
  const ctx = {zone:'UTC',unit:'kg',load:(box,task) => jobs.push(task()),get:async path => {
    assert.match(path,/bucket=month&count=6/)
    return {series:{items:[{start:'2026-12-01',confirmedSets:7,volumeKg:null}]}}
  }}
  report(node,ctx,{range:'monthly',viewMode:'cards',maxReports:2,reportTypes:['confirmed_sets','volume','repetitions']})
  await Promise.all(jobs)
  assert.equal(node.innerHTML.match(/<article>/g).length,2)
  assert.match(cards[0].innerHTML,/Confirmed sets/)
  assert.match(cards[1].innerHTML,/No measured weight/)
  assert.match(cards[1].innerHTML,/This month in progress/)
})
