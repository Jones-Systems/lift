import test from 'node:test'
import assert from 'node:assert/strict'
import * as training from '../live/browser/training/index.mjs'
import { visibleBlocks, resumeBar } from '../live/browser/training/home.mjs'
import { acceptSet, setCommand, changeTimer, remainingMs } from '../live/browser/training/workouts.mjs'
import { setLabel, sessionDetails, civil, historyPath, schedulePath } from '../live/browser/training/calendar.mjs'
import { reportPoints, trendsPath } from '../live/browser/training/reports.mjs'
import { canonicalLoad, displayedLoad, escape } from '../live/browser/training/charts.mjs'
import { constraints, exerciseFields, exerciseForm, cuePatch, customCommand, catalog } from '../live/browser/training/exercises.mjs'
import { guardSignOut, trackUnstored } from '../live/browser/training/unsaved.mjs'
import { draftStore, planDraft, newItem, reorder, planCommand } from '../live/browser/training/plans.mjs'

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
  acceptSet(s,{set:{...s.sets[0],revision:2,status:'draft'},sessionRevision:3})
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
  assert.equal(schedulePath('2026-01-01','2026-01-07','UTC'),'/v1/schedule?from=2026-01-01&to=2026-01-07&zone=UTC&include=sessions')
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

test('Today offers web destinations when all visible shortcuts are mobile only',async () => {
  const { home } = await import('../live/browser/training/home.mjs')
  const blocks = [{type:'greeting',hidden:true},{type:'shortcuts',settings:{items:['activity','community','body']}}]
  const slot = {}, jobs = [], destinations = []
  const root = {querySelectorAll:() => [slot],addEventListener(name,fn) { this.click = fn },insertAdjacentHTML() {}}
  home(root,{config:{home:{blocks}},get:async () => ({session:null}),navigate:id => destinations.push(id),
    load:(node,fn) => jobs.push(fn())})
  await Promise.all(jobs)
  assert.match(root.innerHTML,/tr-card/)
  for (const nav of ['workouts','plans','studio']) {
    assert.ok(slot.innerHTML.includes('data-nav="'+nav+'"'))
    root.click({target:{closest:() => ({dataset:{nav}})}})
  }
  assert.deepEqual(destinations,['workouts','plans','studio'])
  assert.deepEqual(blocks[1].settings.items,['activity','community','body'])
})

test('report history and calendar use each session’s frozen custom names without changing the plan catalog',async () => {
  const { history } = await import('../live/browser/training/reports.mjs')
  const { calendar } = await import('../live/browser/training/calendar.mjs')
  const items = ['before','after','missing'].map(id => ({...workout(),id,startedAt:new Date().toISOString(),
    occurrences:[{id:'a',exerciseId:'cx_one'}],completedAt:id==='before' ? new Date().toISOString() : null}))
  const names = new Map([['cx_one','Current name']])
  const jobs = []
  const ctx = {zone:'UTC',unit:'kg',names,load:(_,fn) => jobs.push(fn()),get:async path => {
    if (path.startsWith('/v1/schedule?')) return {days:[]}
    if (path===historyPath()) return {items}
    const id = new URL(path,'https://test.invalid').searchParams.get('sessionId')
    assert.equal(path,'/v1/me/custom-exercises?sessionId='+id)
    if (id==='missing') throw new Error('unavailable')
    return {items:[{id:'cx_one',name:id==='before'?'Old <press>':'New press'}]}
  }}
  const list = {children:[],insertAdjacentHTML(_,html) { this.html = html; this.children.push({}) },
    querySelector:q => q==='details' && list.html ? {} : null}
  const details = {querySelector:q => ['div','[data-history]'].includes(q)?list:{}}
  const check = () => {
    assert.match(list.html,/Old &lt;press&gt;.*New press.*Custom exercise/s)
    assert.doesNotMatch(list.html,/Current name|cx_one/)
    assert.equal(names.get('cx_one'),'Current name')
  }
  await history(details,ctx)
  check()
  list.html = ''
  const node = {querySelectorAll:() => [],querySelector:() => details}
  calendar(node,ctx)
  await Promise.all(jobs)
  node.onclick({target:{closest:() => ({dataset:{date:civil(items[0].startedAt,'UTC')}})}})
  await new Promise(resolve => setImmediate(resolve))
  check()
  const { report } = await import('../live/browser/training/reports.mjs')
  const card = {}
  const records = items.map(({id}) => ({exerciseId:'cx_one',sessionId:id,date:'2026-01-01',kind:'weight',weightKg:20}))
  report({querySelectorAll:() => [card]}, {...ctx,get:async path => path.startsWith('/v1/stats/trends?')
    ? {records:{items:records}} : ctx.get(path)}, {range:'weekly',viewMode:'cards',reportTypes:['personal_records']})
  await Promise.all(jobs)
  assert.match(card.innerHTML,/Old &lt;press&gt;.*New press.*Custom exercise/s)
  assert.doesNotMatch(card.innerHTML,/Current name|cx_one/)
})

async function openLogger(t,send,storage = new Map(),session = workout()) {
  const { workoutStarter } = await import('../live/browser/training/workouts.mjs')
  const calls = [], prompts = [], visited = [], elements = new Map()
  session.occurrences[0].target = {setTarget:1,repMin:6,repMax:8,targetKg:20}
  const form = {elements:{reps:{value:'8',focus() {}},weight:{value:'20'}},reportValidity:() => true,querySelector:() => ({})}
  const find = selector => {
    if (!elements.has(selector)) elements.set(selector,{firstChild:form,querySelector:child => find(selector+' '+child),
      setAttribute() {},showModal() { this.open = true; prompts.push(this.innerHTML) },close() { this.open = false }})
    return elements.get(selector)
  }
  const root = {querySelector:find,insertAdjacentHTML(_,html) { this.innerHTML = html+this.innerHTML },
    get innerHTML() { return this.html },
    set innerHTML(html) { elements.clear(); this.html = html }}
  for (const [key,value] of Object.entries({
    window:{addEventListener() {}},document:{querySelector:() => null},
    sessionStorage:{getItem:k => storage.get(k),setItem:(k,v) => storage.set(k,v),removeItem:k => storage.delete(k)}
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(() => { if (previous) Object.defineProperty(globalThis,key,previous); else delete globalThis[key] })
  }
  let ready
  const controller = new AbortController()
  t.after(() => controller.abort())
  const ctx = {account:{accountId:'member'},unit:'kg',zone:'UTC',signal:controller.signal,
    config:{workouts:{session:{showCues:false,showRestTimer:false}}},
    load:(_,task) => { ready = task() }, get:async () => ({items:[{id:'x',name:'Press'},{id:'y',name:'Row'}]}),
    navigate:to => visited.push(to),
    request:async (...args) => {
      if (!calls.length) { calls.push(args); return session }
      calls.push(args)
      if (args[0].endsWith('/complete')) return {...session,status:'completed'}
      return send(...args)
    }}
  await workoutStarter(root,ctx)(session,true)
  await ready
  const click = async dataset => {
    find('[data-pending]').onclick({target:{dataset}})
    await new Promise(resolve => setImmediate(resolve))
  }
  const save = async () => {
    form.onsubmit({preventDefault() {}})
    await new Promise(resolve => setImmediate(resolve))
  }
  const finish = (confirm = true) => {
    find('[data-finish]').onclick()
    if (find('dialog').open) return find(confirm?'dialog [data-confirm]':'dialog [data-keep]').onclick()
  }
  return {session,calls,prompts,visited,storage,get pending() { return find('[data-pending]') },click,save,finish,find,root}
}

test('a revision gap blocks completion until a full session refresh includes concurrent sets',async t => {
  const refresh = Promise.withResolvers()
  const f = await openLogger(t,(path,method,body) => method==='POST' ?
    {set:{...body,setNumber:2,revision:1},sessionRevision:3} : refresh.promise)
  await f.save()
  assert.equal(f.calls[2]?.[0],'/v1/workout-sessions/s1')
  assert.equal(f.find('[data-sets]').innerHTML,'')
  await f.finish()
  assert.deepEqual(f.prompts,[])
  const own = {...f.calls[1][2],setNumber:2,revision:1}
  refresh.resolve({...workout(),revision:3,sets:[{...own,id:'other',setNumber:1},own]})
  await new Promise(resolve => setImmediate(resolve))
  assert.match(f.find('[data-sets]').innerHTML,/Set 1.*Set 2/s)
  await f.finish()
  assert.match(f.prompts[0],/2 confirmed sets/)
  assert.deepEqual(f.calls.at(-1).slice(0,3),['/v1/workout-sessions/s1/complete','POST',{expectedRevision:3}])
})

test('a failed gap refresh retries only the read and cannot finish from a stale snapshot',async t => {
  let reads = 0, own
  const f = await openLogger(t,(path,method,body) => {
    if (method==='POST') {
      own = {...body,setNumber:1,revision:1}
      return {set:own,sessionRevision:3}
    }
    if (++reads===1) throw new Error('offline')
    return {...workout(),revision:3,sets:[own]}
  })
  await f.save()
  assert.equal(f.storage.size,0)
  assert.match(f.find('[role=alert]').innerHTML,/Retry refresh/)
  await f.finish()
  assert.deepEqual(f.prompts,[])
  await f.find('[role=alert] button').onclick()
  assert.equal(f.calls.filter(([,method]) => method==='POST').length,1)
  await f.finish()
  assert.equal(f.calls.at(-1)[2].expectedRevision,3)
})

test('a definitive set rejection refreshes and can be discarded without a blocking retry after reload',async t => {
  const f = await openLogger(t,(path,method) => {
    if (method==='POST') throw Object.assign(new Error(),{status:409,code:'set_limit_reached'})
    const sets = Array.from({length:100},(_,i) => ({id:'other-'+i,occurrenceId:'a',setNumber:i+1,
      status:'confirmed',reps:1,weightKg:10,revision:1}))
    return {...workout(),sets,revision:101}
  })
  await f.save()
  assert.equal(f.calls[2]?.[0],'/v1/workout-sessions/s1')
  assert.equal(f.storage.size,0)
  assert.match(f.pending.innerHTML,/set_limit_reached.*Discard/s)
  assert.doesNotMatch(f.pending.innerHTML,/Retry save/)
  await f.click({discard:f.calls[1][3]})
  assert.equal(f.pending.innerHTML,'')
  await f.finish()
  assert.match(f.prompts[0],/100 confirmed sets/)
  assert.deepEqual(f.calls.at(-1).slice(0,3),['/v1/workout-sessions/s1/complete','POST',{expectedRevision:101}])
})

test('a session completed elsewhere shows the final summary and the rejection reason',async t => {
  const f = await openLogger(t,(path,method) => {
    if (method==='POST') throw Object.assign(new Error(),{status:409,code:'session_completed'})
    return {...workout(),status:'completed',revision:2}
  })
  await f.save()
  assert.match(f.root.innerHTML,/session_completed.*Workout finished/s)
  assert.doesNotMatch(f.root.innerHTML,/Retry save|Finish workout/)
  assert.equal(f.storage.size,0)
})

async function completeDuringEdit(t,patch) {
  const set = {id:'existing',revision:1,setNumber:1,occurrenceId:'a',status:'confirmed',reps:7,weightKg:10}
  const session = {...workout(),sets:[set],revision:2}
  const draft = setCommand(session,'b',{reps:5,weightKg:10},true)
  const storage = new Map([['form.pending.member.s1',JSON.stringify([draft])]])
  const f = await openLogger(t,(path,method) => {
    if (method==='PATCH') return patch(set)
    if (method==='POST') throw Object.assign(new Error(),{status:409,code:'session_completed'})
    return {...workout(),sets:[set,{...draft[2],revision:1,setNumber:1}],status:'completed',revision:4,
      completedAt:'2026-03-08T02:15:00Z'}
  },storage,session)
  f.find('nav').onclick({target:{closest:() => ({dataset:{index:'0'}})}})
  f.find('[data-sets]').onclick({target:{dataset:{edit:set.id}}})
  await f.save()
  await f.save()
  assert.match(f.root.innerHTML,/Workout finished.*7 reps/s)
  assert.doesNotMatch(f.root.innerHTML,/Finish workout/)
  assert.equal(f.storage.get('form.pending.member.s1'),JSON.stringify([f.calls[1]]))
  return f
}

test('remote completion preserves an uncertain edit for same-key retry until explicitly rejected',async t => {
  let attempts = 0
  const f = await completeDuringEdit(t,() => {
    if (++attempts===1) throw new TypeError('lost reply')
    throw Object.assign(new Error(),{status:409,code:'stale_revision'})
  })
  const edit = f.calls[1]
  assert.equal(edit[1],'PATCH')
  assert.match(f.root.innerHTML,/Retry save/)
  await f.click({retry:edit[3]})
  assert.deepEqual(f.calls[4],edit)
  assert.equal(f.storage.size,0)
  assert.match(f.root.innerHTML,/stale_revision.*Discard/s)
  await f.click({discard:edit[3]})
  assert.doesNotMatch(f.root.innerHTML,/stale_revision|Retry save/)
})

test('a delayed edit receipt updates the completed summary and volume from 7 to 8 reps',async t => {
  const reply = Promise.withResolvers()
  const f = await completeDuringEdit(t,() => reply.promise)
  assert.match(f.root.innerHTML,/Check save/)
  await f.click({check:''})
  assert.deepEqual(f.calls.at(-1),['/v1/workout-sessions/s1'])
  assert.equal(f.storage.get('form.pending.member.s1'),JSON.stringify([f.calls[1]]))
  reply.resolve({set:{...f.session.sets[0],revision:2,reps:8},sessionRevision:5})
  await new Promise(resolve => setImmediate(resolve))
  assert.match(f.root.innerHTML,/Workout finished.*Volume 80 kg.*8 reps/s)
  assert.doesNotMatch(f.root.innerHTML,/7 reps|Saving\.\.\.|Retry save/)
  assert.equal(f.session.revision,5)
  assert.equal(f.storage.size,0)
})

test('reopening a completed workout can retry an uncertain addition and a removal independently',async t => {
  const set = {id:'existing',revision:1,setNumber:1,occurrenceId:'a',status:'confirmed',reps:7,weightKg:10}
  const session = {...workout(),sets:[set],status:'completed',revision:3}
  const add = setCommand(session,'b',{reps:5,weightKg:10},false)
  const remove = setCommand(session,'a',null,false,set)
  const storage = new Map([['form.pending.member.s1',JSON.stringify([add,remove])]])
  let limited = true
  const f = await openLogger(t,(path,method) => {
    if (!method) return session
    if (path.endsWith('/void')) return {set:{...set,revision:2,status:'voided'},sessionRevision:4}
    if (limited) throw Object.assign(new Error(),{status:429})
    throw Object.assign(new Error(),{status:409,code:'session_completed'})
  },storage,session)
  await f.click({retry:add[3]})
  assert.deepEqual(f.calls[1],add)
  assert.equal(storage.get('form.pending.member.s1'),JSON.stringify([add,remove]))
  await f.click({retry:remove[3]})
  assert.deepEqual(f.calls[2],remove)
  assert.match(f.root.innerHTML,/0 confirmed sets.*Removed/s)
  assert.equal(storage.get('form.pending.member.s1'),JSON.stringify([add]))
  limited = false
  await f.click({retry:add[3]})
  assert.deepEqual(f.calls[3],add)
  assert.match(f.root.innerHTML,/session_completed.*Discard/s)
  assert.equal(storage.size,0)
})

test('network and server failures keep the exact command and idempotency key for retry',async t => {
  let tries = 0
  const f = await openLogger(t,(path,method,body) => {
    if (++tries===1) throw new TypeError('lost response')
    if (tries===2) throw Object.assign(new Error(),{status:503})
    return {set:{...body,setNumber:1,revision:1},sessionRevision:2}
  })
  await f.save()
  const original = structuredClone(f.calls[1])
  for (let i=0;i<2;i++) {
    assert.match(f.pending.innerHTML,/Retry save/)
    assert.deepEqual(JSON.parse([...f.storage.values()][0]),[original])
    await f.finish()
    assert.deepEqual(f.prompts,[])
    await f.click({retry:original[3]})
    assert.deepEqual(f.calls.at(-1),original)
  }
  assert.equal(f.storage.size,0)
  await f.finish()
  assert.match(f.prompts[0],/1 confirmed set\. 2 planned sets still unlogged/)
})

test('a reloaded uncertain command keeps its key and a 422 rejection removes it from subsequent retries',async t => {
  const command = setCommand(workout(),'a',{reps:6,weightKg:10},false)
  const storage = new Map([['form.pending.member.s1',JSON.stringify([command])]])
  const f = await openLogger(t,(path,method) => {
    if (method==='POST') throw Object.assign(new Error(),{status:422,code:'invalid_request'})
    return workout()
  },storage)
  assert.match(f.pending.innerHTML,/Retry save/)
  await f.click({retry:command[3]})
  assert.deepEqual(f.calls[1],command)
  assert.equal(storage.size,0)
  assert.match(f.pending.innerHTML,/invalid_request/)
  await f.finish()
  assert.equal(f.calls.at(-1)[0],'/v1/workout-sessions/s1/complete')
})

test('reloaded edits only retry known sets in this session and a stale edit is never replayed again',async t => {
  const set = {id:'existing',revision:1,setNumber:1,occurrenceId:'a',status:'confirmed',reps:7,weightKg:10}
  const session = {...workout(),sets:[set],revision:2}
  const edit = setCommand(session,'a',{reps:8,weightKg:10},false,set)
  const other = setCommand({...session,id:'another'},'a',null,false,set)
  const unknown = setCommand(session,'a',null,false,{...set,id:'unknown'})
  const storage = new Map([['form.pending.member.s1',JSON.stringify([edit,other,unknown])]])
  const f = await openLogger(t,(path,method) => {
    if (method==='PATCH') throw Object.assign(new Error(),{status:409,code:'stale_revision'})
    return {...session,revision:3,sets:[{...set,revision:2,reps:9}]}
  },storage,session)
  assert.deepEqual(JSON.parse([...storage.values()][0]),[edit])
  await f.click({retry:edit[3]})
  assert.deepEqual(f.calls[1],edit)
  assert.equal(storage.size,0)
  assert.match(f.pending.innerHTML,/stale_revision/)
  assert.match(f.find('[data-sets]').innerHTML,/9 reps/)
})

test('report cache shares in-flight requests, refreshes after invalidation and fences aborted results',async () => {
  const controller = new AbortController()
  const { signal } = controller
  let calls = 0
  const data = training.createReportDataAdapter({ get:async (path,options) => {
    assert.equal(options.signal,signal)
    assert.equal(path,'/v1/stats')
    return ++calls
  } },{signal})
  assert.deepEqual(await Promise.all([data.stats(),data.get('/v1/stats')]),[1,1])
  data.invalidate('/v1/stats')
  assert.equal(await data.stats(),2)
  data.invalidate()
  const pending = data.stats()
  controller.abort()
  await assert.rejects(pending,{name:'AbortError'})
  await assert.rejects(data.stats(),{name:'AbortError'})
  assert.equal(calls,3)
})

test('saved blocks keep their order and size, including unavailable and empty form checks',async t => {
  const element = () => ({ dataset:{},children:[],append(child) { this.children.push(child) },
    querySelectorAll:() => [],replaceChildren(child) { this.children = [child] },addEventListener() {} })
  globalThis.document = {createElement:element}
  t.after(() => { delete globalThis.document })
  const root = element()
  const blocks = ['compact','cards','chart'].map(viewMode => ({
    type:'report',settings:{viewMode,range:'weekly',reportTypes:['volume'],maxReports:1}
  }))
  blocks.splice(1,0,{type:'totals',hidden:true},{type:'form_checks'})
  for (const status of [501,200]) {
    await training.renderBlocks(root,blocks,{signal:new AbortController().signal,api:{get:async path => {
      assert.equal(path,'/v1/movement-assessments')
      if (status===501) throw Object.assign(new Error(),{status})
      return {items:[]}
    }}})
    const slots = root.children[0].children
    assert.deepEqual(slots.map(node => node.dataset.block),['report','form_checks','report','report'])
    assert.match(slots[1].innerHTML,status===501 ? /unavailable/ : /No form checks/)
    for (const [i,size] of [[0,'compact'],[2,'cards'],[3,'chart']])
      assert.ok(slots[i].innerHTML.includes('tr-'+size))
  }
})

test('empty completion requires an explicit second action and Keep logging preserves the workout',async t => {
  const f = await openLogger(t,() => assert.fail('Unexpected set write'))
  await f.finish(false)
  assert.match(f.prompts[0],/No sets confirmed.*empty workout.*Keep logging.*Save empty workout/s)
  assert.equal(f.calls.length,1)
  await f.finish()
  assert.deepEqual(f.calls[1].slice(0,3),['/v1/workout-sessions/s1/complete','POST',{expectedRevision:1}])
  assert.match(f.root.innerHTML,/Workout finished.*0 saved.*See this workout/s)
})

test('a workout started by accident can be discarded from the page or the finish prompt, and only while it has no sets',async t => {
  for (const from of ['page','finish']) {
    const f = await openLogger(t,async () => ({sessionId:'s1',discarded:true}))
    assert.equal(f.find('[data-abandon]').hidden,false)
    if (from==='page') {
      f.find('[data-abandon]').onclick()
      assert.match(f.prompts[0],/Discard this workout\?.*won’t appear in your history.*Keep logging.*Discard workout/s)
      await f.find('dialog [data-confirm]').onclick()
    } else {
      f.find('[data-finish]').onclick()
      assert.match(f.prompts[0],/Started by accident\? Discard it and nothing is saved.*Discard workout.*Save empty workout/s)
      await f.find('dialog [data-drop]').onclick()
    }
    assert.deepEqual(f.calls[1].slice(0,3),['/v1/workout-sessions/s1/discard','POST',{}])
    assert.deepEqual(f.visited,['workouts'])
  }
  const removed = {id:'r',occurrenceId:'a',setNumber:1,revision:2,status:'voided',reps:8,weightKg:20}
  const f = await openLogger(t,() => assert.fail('Unexpected write'),undefined,{...workout(),sets:[removed],revision:3})
  assert.equal(f.find('[data-abandon]').hidden,true)
  await f.finish(false)
  assert.doesNotMatch(f.prompts[0],/Discard/)
})

test('an unconfirmed discard retries under the same key and blocks logging until it is answered',async t => {
  let online = false
  const f = await openLogger(t,async () => { if (!online) throw new Error('offline'); return {sessionId:'s1',discarded:true} })
  f.find('[data-abandon]').onclick()
  await f.find('dialog [data-confirm]').onclick()
  assert.match(f.find('[role=alert]').textContent,/Discard unconfirmed/)
  assert.equal(f.find('[data-entry]').inert,true)
  assert.equal(f.find('[data-finish]').disabled,true)
  assert.deepEqual(f.visited,[])
  online = true
  await f.find('[data-abandon]').onclick()
  assert.equal(f.calls[2][3],f.calls[1][3])
  assert.deepEqual(f.visited,['workouts'])
})

test('a set saved on another device keeps the workout and shows it, and a workout discarded there says so',async t => {
  const set = {id:'other',occurrenceId:'a',setNumber:1,revision:1,status:'confirmed',reps:8,weightKg:20}
  const f = await openLogger(t,async (path,method) => {
    if (method==='POST') throw Object.assign(new Error(),{status:409,code:'session_has_sets'})
    return {...workout(),sets:[set],revision:2}
  })
  f.find('[data-abandon]').onclick()
  await f.find('dialog [data-confirm]').onclick()
  assert.match(f.pending.innerHTML,/Workout not discarded\. Sets were saved on another device/)
  assert.match(f.find('[data-sets]').innerHTML,/Set 1/)
  assert.equal(f.find('[data-abandon]').hidden,true)
  assert.equal(f.find('[data-entry]').inert,false)
  assert.deepEqual(f.visited,[])
  const gone = await openLogger(t,async () => { throw Object.assign(new Error(),{status:404,code:'not_found'}) })
  await gone.save()
  await new Promise(resolve => setImmediate(resolve))
  assert.match(gone.find('[role=alert]').innerHTML,/discarded on another device.*Back to workouts/)
})

test('a pending addition cannot double-submit or fill a mark before a confirmed receipt',async t => {
  const response = Promise.withResolvers()
  const f = await openLogger(t,() => response.promise)
  await f.save()
  await f.save()
  assert.equal(f.calls.length,2)
  assert.match(f.pending.innerHTML,/Saving\.\.\./)
  assert.doesNotMatch(f.find('nav').innerHTML,/tr-filled/)
  assert.equal(f.find('[data-feedback]').textContent,'')
  response.resolve({set:{...f.calls[1][2],revision:1,setNumber:1},sessionRevision:2})
  await new Promise(resolve => setImmediate(resolve))
  assert.match(f.find('[data-feedback]').innerHTML,/Set 1 saved/)
  assert.match(f.find('nav').innerHTML,/tr-filled/)
})

test('schedule commands retain full sessions, explicit identity and revision even for undo',async () => {
  const {scheduleCommand,dayStatus,validDrop,dateLabel} = await import('../live/browser/training/calendar.mjs')
  const schedule = {revision:12,zone:'UTC'}, today = '2026-01-06'
  const item = {date:today,sessionId:'t:2026-01-06:p',status:'planned'}
  assert.equal(dateLabel(today),'Tue, Jan 6')
  assert.match(dayStatus({...item,movedFrom:'2026-01-05'},today),/Moved/)
  assert.equal(validDrop(item,'2026-01-05',[],today),false)
  assert.equal(validDrop(item,'2026-01-07',[{status:'done'}],today),false)
  assert.equal(validDrop(item,'2026-01-07',[{status:'planned'}],today),true)
  const move = {kind:'move',sessionId:item.sessionId,fromDate:today,toDate:'2026-01-07',onConflict:'swap'}
  assert.deepEqual(scheduleCommand(schedule,move,'key'),['/v1/schedule/changes?include=sessions','POST',
    {expectedRevision:12,zone:'UTC',...move},'key'])
  assert.deepEqual(scheduleCommand(schedule,{kind:'undo',id:'change'},'key'),
    ['/v1/schedule/changes/change?include=sessions&expectedRevision=12','DELETE',undefined,'key'])
  assert.deepEqual(scheduleCommand(schedule,{template:[]},'key'),['/v1/schedule/template?include=sessions','PUT',
    {expectedRevision:12,zone:'UTC',template:[]},'key'])
})

test('Ready renders every exercise and never writes on open or while choosing movements',async () => {
  const {workouts} = await import('../live/browser/training/workouts.mjs')
  const items = ['goblet-squat','floor-press','starter-push-up','cx_one'].map(id => newItem({id}))
  const exercises = items.map(({exerciseId:id}) => ({id,name:id==='cx_one'?attack:id}))
  const plan = {id:'plan',name:'Strength',minutes:35,items,revision:1}
  const controls = new Map()
  function find(selector) {
    if (!controls.has(selector)) controls.set(selector,{querySelector:find})
    return controls.get(selector)
  }
  const requests = []
  await workouts({querySelector:find},{zone:'UTC',unit:'kg',config:{workouts:{blocks:[{type:'workout_start'}]}},
    request:(...args) => requests.push(args),get:async path => {
      if (path.endsWith('/active')) return {session:null}
      if (path.endsWith('/plans')) return {items:[plan]}
      if (path.startsWith('/v1/schedule?')) return {days:[]}
      return {items:path.endsWith('/custom-exercises')?exercises.slice(-1):exercises.slice(0,3)}
    }})
  const ready = find('[data-ready]')
  assert.match(ready.innerHTML,/Ready.*Strength.*35 min, 4 exercises, 12 sets.*Start workout.*Edit workout/s)
  assert.equal(ready.innerHTML.match(/class="tr-figure"/g).length,4)
  assert.doesNotMatch(ready.innerHTML,/<img/)
  find('[data-edit-workout]').onclick()
  assert.match(ready.innerHTML,/this workout only/)
  assert.equal(ready.innerHTML.match(/type="checkbox"/g).length,4)
  assert.deepEqual(requests,[])
})

test('calendar keeps every same-day session and offers actions only on the editable one',async () => {
  const {calendar} = await import('../live/browser/training/calendar.mjs')
  const date = civil(Date.now(),'UTC')
  const days = [{date,sessionId:'a',planName:'Morning',status:'done'},
    {date,sessionId:'b',planName:'Evening',status:'planned',added:true}]
  const history = {querySelector:() => null,insertAdjacentHTML() {}}
  const details = {querySelector:() => history}
  const node = {querySelectorAll:() => [],querySelector:q => q==='section'?details:{}}
  let ready
  calendar(node,{zone:'UTC',load:(_,task) => { ready = task() },get:async path => {
    if (path===historyPath()) return {items:[]}
    assert.match(path,/include=sessions/)
    return {today:date,days}
  }})
  await ready
  assert.match(node.innerHTML,/Morning · ✓ Done, Evening · ○ Planned/)
  const cards = [...details.innerHTML.matchAll(/<article[^>]*data-session="(.)"[^>]*>(.*?)<\/article>/gs)]
  assert.deepEqual(cards.map(m => m[1]),['a','b'])
  assert.doesNotMatch(cards[0][2],/<button/)
  assert.match(cards[1][2],/Move.*Change time.*Skip this workout.*Put back/s)
  assert.doesNotMatch(details.innerHTML,/\d{4}-\d{2}-\d{2}/)
})

test('an unsaved plan draft stays per account, survives bad storage and clears',() => {
  const values = new Map()
  const storage = {getItem:k => values.get(k) ?? null,setItem:(k,v) => values.set(k,v),removeItem:k => values.delete(k)}
  const mine = draftStore('one',storage), draft = {name:'Legs',minutes:30,items:[newItem({id:'x'})]}
  mine.keep({id:'p',revision:3},draft)
  assert.deepEqual(mine.read(),{planId:'p',revision:3,draft})
  assert.equal(draftStore('two',storage).read(),null)
  values.set('form.plan-draft.one','{broken')
  assert.equal(mine.read(),null)
  mine.clear()
  assert.equal(values.size,0)
  const blocked = draftStore('one',{getItem() { throw new Error('blocked') },setItem() { throw new Error('blocked') }})
  blocked.keep(null,draft)
  assert.equal(blocked.read(),null)
})

test('the "workout in progress" note on totals appears only while a workout is open',async () => {
  const { totals } = await import('../live/browser/training/pieces.mjs')
  for (const session of [null,workout()]) {
    const node = {insertAdjacentHTML(_,html) { this.innerHTML += html }}
    await totals(node,{unit:'kg',get:async path => path==='/v1/stats' ? {completedSessions:1,confirmedSets:1,repetitions:1,volumeKg:0,
      includesActiveConfirmedSets:true} : {session}},false)
    assert.equal(/in progress/.test(node.innerHTML),Boolean(session))
  }
})

test('one press on Start from Today starts the workout, and another device’s workout is never opened in its place',async t => {
  const plan = {id:'p1',name:'Legs',revision:2,minutes:30,items:[{exerciseId:'x',setTarget:1}]}
  const today = civil(Date.now(),'UTC'), settle = () => new Promise(resolve => setTimeout(resolve,20))
  async function press(reply) {
    const f = await openLogger(t,() => assert.fail('no set is sent')), {root,find} = f, sent = []
    Object.assign(root,{addEventListener() {},remove() {},querySelectorAll:() => [find('[data-today]')],
      querySelector:selector => selector==='[data-resume]' ? null : Object.assign(find(selector),{focus() {}})})
    document.createElement = () => root
    const view = training.mountHomeView({replaceChildren() {}},{preferences:{zone:'UTC'},account:{accountId:'member'},
      uiConfig:{config:{home:{blocks:[{type:'workout',settings:{viewMode:'today_card'}}]},
        workouts:{session:{showCues:false,showRestTimer:false}}}},
      transport:async (path,{method,body}) => {
        if (method==='POST') { sent.push([path,body]); return reply }
        if (path==='/v1/plans') return {items:[plan]}
        if (path==='/v1/workout-sessions/active') return {session:null}
        if (path.startsWith('/v1/workout-sessions/')) return reply.session
        if (path.startsWith('/v1/schedule?'))
          return {today,zone:'UTC',days:[{date:today,status:'planned',planId:plan.id,planName:plan.name}]}
        return path.startsWith('/v1/history') ? {items:[]} : {items:[{id:'x',name:'Press'},{id:'y',name:'Row'}]}
      }})
    t.after(() => view.destroy())
    await settle()
    find('[data-today]').querySelector('[data-ready]').onclick()
    assert.match(root.innerHTML,/Workout ready/)
    assert.equal(sent.length,0)
    find('button').onclick()
    await settle()
    assert.deepEqual(sent,[['/v1/workout-sessions',{planId:'p1',expectedPlanRevision:2,ifNoneActive:true}]])
    return f
  }
  const session = {...workout(),planId:'p1',planSnapshot:{name:'Legs'}}
  let f = await press({started:true,session})
  assert.match(f.root.innerHTML,/tr-session/)
  assert.doesNotMatch(f.root.innerHTML,/Start workout/)
  f = await press({started:false,session})
  assert.match(f.find('[data-feedback]').textContent,/already in progress/)
  f = await press({started:false,session:{...session,planId:'p2',planSnapshot:{name:'Arms <b>'}}})
  assert.match(f.root.innerHTML,/already have a workout in progress.*Arms &lt;b&gt; is open, so Legs hasn’t started/s)
  assert.doesNotMatch(f.root.innerHTML,/tr-session/)
  f.find('[data-open]').onclick()
  await settle()
  assert.match(f.root.innerHTML,/tr-session/)
})

test('signing out asks before losing unsaved work, and only a confirmed sign-out removes it',() => {
  const box = entries => {
    const values = new Map(entries)
    return {values,get length() { return values.size },key:i => [...values.keys()][i],
      getItem:k => values.get(k) ?? null,removeItem:k => values.delete(k)}
  }
  const mine = [['form.pending.one.s1','[1,2]'],['form.plan-draft.one','{}']]
  const other = [['form.pending.two.s9','[1]'],['theme','x']]
  function setup(entries,answer) {
    const target = new EventTarget(), storage = box(entries), local = box([['form.session.event','old']]), asked = []
    guardSignOut(target,{account:() => 'one',storage:() => storage,local:() => local,
      confirm:text => { asked.push(text); return answer }})
    return {storage,local,asked,close:() => target.dispatchEvent(new Event('pagehide')),
      leave:() => target.dispatchEvent(new Event('form:before-sign-out',{cancelable:true}))}
  }
  let f = setup([...mine,...other],false)
  assert.equal(f.leave(),false,'declining cancels the sign-out')
  f.local.values.set('form.session.event','new')
  f.close()
  assert.equal(f.storage.values.size,4)
  assert.match(f.asked[0],/2 sets and changes to a plan/)

  f = setup([...mine,...other],true)
  assert.equal(f.leave(),true)
  f.close()
  assert.equal(f.storage.values.size,4,'a failed sign-out keeps everything')
  f.local.values.set('form.session.event','new')
  f.close()
  assert.deepEqual([...f.storage.values],other,'only this account’s work is removed')

  f = setup(other,false)
  assert.equal(f.leave(),true,'nothing unsaved, nothing asked')
  assert.deepEqual(f.asked,[])
  const page = new AbortController()
  trackUnstored(() => 1,page.signal)
  assert.equal(f.leave(),false,'sets this browser refused to store still count')
  assert.match(f.asked[0],/1 set not saved yet.*lose it/)
  page.abort()
  assert.equal(f.leave(),true)
})
