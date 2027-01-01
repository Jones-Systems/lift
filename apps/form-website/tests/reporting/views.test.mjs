import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { mountHistoryView, mountScreenView, renderBlocks } from '../../live/browser/training/index.mjs'
import { home, todayPanel, todayState } from '../../live/browser/training/home.mjs'
import { detailMarkup, historyList, historyView, matches } from '../../live/browser/training/history.mjs'
import { reports, metric, reportTotal, trendsPath } from '../../live/browser/training/reports.mjs'
import { screenView } from '../../live/browser/training/screen.mjs'
import { calendar, civil, readSchedule, withWorkouts, workoutsSince } from '../../live/browser/training/calendar.mjs'
import { mountHomeView } from '../../live/browser/training/index.mjs'
import { buildSvgBarChart, chartInteractions } from '../../live/browser/training/charts.mjs'
import { contrast, resolveUiTheme, themePresets } from '../../live/browser/studio/theme.mjs'

function element() {
  const nodes = new Map()
  return {
    dataset:{}, children:[], classList:{add() {},toggle() {}}, addEventListener() {},
    querySelector(selector) {
      if (!nodes.has(selector)) nodes.set(selector,element())
      return nodes.get(selector)
    },
    querySelectorAll() { return [] },
    replaceChildren(child) { this.children = [child] },
    append(child) { this.children.push(child) },
    insertAdjacentHTML(_,html) { this.innerHTML += html },
    focus() {}
  }
}

const todayCard = {type:'workout',settings:{viewMode:'today_card'}}
// Today draws one slot for its card and one for each run of other blocks, in saved order.
function todayRoot() {
  const root = element(), find = root.querySelector, slots = []
  root.querySelectorAll = () => [...root.innerHTML.matchAll(/<div (data-today|data-saved)>/g)].map(([,name],i) =>
    slots[i] ??= name === 'data-today' ? find('[data-today]') : element())
  root.querySelector = selector => selector === '[data-resume]' && !root.innerHTML.includes('data-resume') ? null : find(selector)
  return root
}

function context(t) {
  globalThis.document = {createElement:element}
  t.after(() => { delete globalThis.document })
  return {signal:new AbortController().signal,zone:'UTC',unit:'kg',preferences:{},load:(_,task) => task()}
}

const plan = { id:'p1',name:'Upper body',minutes:35,items:[{exerciseId:'press',setTarget:3}] }
const workout = { id:'log',planId:plan.id,planSnapshot:plan,startedAt:'2026-01-06T11:00:00Z',completedAt:'2026-01-06T11:30:00Z',
  occurrences:[{id:'o',exerciseId:'press',target:plan.items[0]}],
  sets:[10,10,8].map((reps,i) => ({id:String(i),occurrenceId:'o',setNumber:i+1,reps,weightKg:20,status:'confirmed',revision:1})) }

test('Today resolves the six states and only offers a quiet workout link on rest days',() => {
  const input = {today:'2026-01-06',zone:'UTC',plans:[plan],recent:[],days:[{date:'2026-01-06',status:'planned',planId:plan.id}]}
  const active = {...workout,completedAt:null,sets:workout.sets.slice(0,1)}
  const cases = [
    [{},'training',/Upper body.*See workout/s],
    [{days:[{date:'2026-01-07',status:'planned',planName:'Core'}]},'rest',/Rest day\. Next: Core, Wednesday.*Choose a workout/s],
    [{session:active,recent:[workout]},'active',/Set 2 of 3, Press.*Continue/s],
    [{recent:[workout]},'finished',/3 sets.*28 reps.*See this workout/s],
    [{plans:[]},'new',/Your first plan takes about 3 minutes.*\/app\/welcome\/.*Build my plan/s],
    [{recent:[{...workout,completedAt:'2025-12-09T12:00:00Z'}]},'returning',/Good to see you\. Pick up where you left off, or start lighter\..*See workout/s]
  ]
  for (const [patch,kind,pattern] of cases) {
    const state = todayState({...input,...patch})
    assert.equal(state.kind,kind)
    const output = todayPanel(state,new Map([['press','Press']]))
    assert.match(output,pattern)
    assert.doesNotMatch(output,/Start workout/)
    if (kind === 'rest') assert.doesNotMatch(output,/tr-primary/)
  }
})

test('Today cycles plan facts and See workout previews before the explicit start',async t => {
  const root = todayRoot(), calls = []
  const ctx = {...context(t),plans:[plan],exercises:[],config:{home:{blocks:[todayCard]}},get:async path => {
    if (path.startsWith('/v1/schedule?')) return {days:[{status:'planned',planId:plan.id,date:new Date().toISOString().slice(0,10)}]}
    if (path.startsWith('/v1/history?')) return {items:[]}
    assert.equal(path,'/v1/workout-sessions/active')
    return {session:null}
  }}
  await home(root,ctx,(...args) => calls.push(args))
  const hero = root.querySelector('[data-today]')
  assert.match(hero.innerHTML,/report-title.*today-week/s)
  const fact = hero.querySelector('[data-fact]')
  assert.equal(fact.textContent,'35 min')
  fact.onclick()
  assert.equal(fact.textContent,'3 sets')
  hero.querySelector('[data-ready]').onclick()
  assert.deepEqual(calls,[])
  assert.match(root.innerHTML,/Workout ready.*Start workout/s)
  root.querySelector('button').onclick()
  assert.deepEqual(calls,[[plan,false]])
})

test('Progress and custom screens preserve visible block order and sizes across saved layouts',async t => {
  assert.equal(typeof mountHistoryView,'function')
  assert.equal(typeof mountScreenView,'function')
  const blocks = ['chart','compact','cards'].map((viewMode,i) => ({id:'m'+i,type:'report',settings:{
    viewMode,range:'weekly',reportTypes:['workouts_completed']}}))
  blocks.splice(1,0,{type:'recent_workouts',hidden:true},{id:'checks',type:'form_checks'})
  const ctx = {...context(t),get:async path => {
    assert.equal(path,'/v1/movement-assessments')
    return {items:[{exerciseLabel:'<squat>',summary:{repCount:7},critique:{strengths:['<stable>'],issues:[{title:'Tempo',cue:'Slow down'}]},createdAt:'2026-01-06T01:00:00Z'}]}
  }}
  const progress = element(), custom = element()
  await reports(progress,{...ctx,config:{reports:{blocks}}})
  assert.match(progress.innerHTML,/href="\/app\/history\/"/)
  assert.doesNotMatch(progress.innerHTML,/data-ring|data-calendar|data-history/)
  await screenView(custom,{...ctx,uiConfig:{screens:[{id:'s_1',title:'<Weekly>',blocks}]},screenId:'s_1'})
  assert.match(custom.innerHTML,/&lt;Weekly&gt;/)
  for (const target of [progress.querySelector('[data-reports]'),custom.querySelector('div')]) {
    const slots = target.children[0].children
    assert.deepEqual(slots.map(x => x.dataset.blockId),['m0','checks','m1','m2'])
    assert.deepEqual(slots.map(x => x.dataset.size),['chart','cards','compact','cards'])
    assert.match(slots[1].innerHTML,/&lt;squat&gt;.*Jan 6, 2026.*7 reps.*&lt;stable&gt;.*Tempo.*Slow down/)
  }
  await reports(progress,{...ctx,config:{reports:{blocks:[]}}})
  assert.equal(progress.querySelector('[data-reports]').children[0].children.length,0)
  await screenView(custom,{...ctx,config:{screens:[]},screenId:'s_missing'})
  assert.match(custom.innerHTML,/Screen not found/)
  assert.match(custom.querySelector('div').innerHTML,/href="\/studio\/"/)
})

test('empty and native-only form checks stay visible and distinct',async t => {
  const ctx = context(t)
  for (const status of [200,501]) {
    const target = element()
    await renderBlocks(target,[{type:'form_checks'}],{...ctx,get:async () => {
      if (status === 501) throw Object.assign(new Error(),{status})
      return {items:[]}
    }})
    assert.match(target.children[0].children[0].innerHTML,status === 501 ? /unavailable/ : /No form checks yet/)
  }
})

test('History intersects month, exercise and plan and shows human dates, revisions and every set',() => {
  const filters = {month:'2026-01',exercise:'press',plan:'p1'}
  assert.ok(matches(workout,filters,'UTC'))
  for (const field of Object.keys(filters)) assert.equal(matches(workout,{...filters,[field]:'other'},'UTC'),false)
  const list = historyList([workout,{...workout,id:'log2'}],'UTC','log')
  assert.equal(list.match(/January 2026/g).length,1)
  assert.match(list,/Tue, Jan 6.*Upper body.*30 min.*10 · 10 · 8/s)
  assert.doesNotMatch(list,/2026-01-06/)
  const sets = workout.sets.map((set,i) => ({...set,status:['draft','confirmed','voided'][i],revision:2,updatedAt:workout.completedAt}))
  const html = detailMarkup({...workout,sets},{unit:'kg',zone:'UTC'})
  assert.match(html,/Draft.*Edited.*Revision 2.*Confirmed.*Removed/s)
  assert.equal(html.match(/data-edit=/g).length,2)
  assert.doesNotMatch(html,/2026-01-06/)
})

test('chart windows, gaps, contrast, totals for sparse data and accessible table',() => {
  for (const preset of Object.keys(themePresets)) {
    const theme = resolveUiTheme({preset})
    assert.ok(contrast(theme.chart,theme.surface) >= 3)
    assert.ok(contrast(theme.chartSelected,theme.surface) >= 3)
    assert.ok(contrast(theme.ink,theme.surface) >= 4.5)
  }
  const css = readFileSync(new URL('../../live/browser/styles/app-look.css',import.meta.url),'utf8')
  const surface = resolveUiTheme().surface
  for (const experience of ['muted','clinical']) {
    const rule = css.split('[data-experience="'+experience+'"] {')[1].split('}')[0]
    const token = name => rule.split('--form-'+name+': ')[1].split(';')[0]
    assert.ok(contrast(token('chart'),surface) >= 3)
    assert.ok(contrast(token('chart-selected'),surface) >= 3)
    assert.ok(contrast(token('ink'),surface) >= 4.5)
  }
  assert.match(trendsPath('UTC','year'),/bucket=month&count=12/)
  assert.match(trendsPath('UTC','all'),/bucket=year/)
  const items = Array.from({length:12},(_,i) => ({start:`2026-${String(i+1).padStart(2,'0')}-01`,
    completedSessions:i === 9 ? 0 : 1,confirmedSets:i === 9 ? 0 : 4}))
  const draw = (width,finishedWeeks) => metric({series:{items},finishedWeeks},'confirmed_sets',
    {range:'year',viewMode:'chart'},{unit:'kg'},width)
  for (const [width,count] of [[320,4],[720,12]]) {
    const html = draw(width,10)
    assert.equal(html.match(/data-point tabindex/g).length,count)
    assert.equal(html.match(/<tr>/g).length,12)
    assert.match(html,/No activity/)
    assert.match(html,/class="pill">Show table/)
    assert.doesNotMatch(html,/#[a-f0-9]{6}/i)
  }
  for (const weeks of [0,1]) {
    assert.match(draw(320,weeks),/>44<\/strong>/)
    assert.doesNotMatch(draw(320,weeks),/<svg/)
  }
  assert.match(buildSvgBarChart([]),/No data yet/)
})

test('hover, tap and keyboard update the shared callout and keyboard target',() => {
  const events = {},output = {}
  const figure = {querySelectorAll:() => points,querySelector:() => output}
  const points = ['A','B','C'].map(label => ({dataset:{},getAttribute:() => label,focus() { this.focused = true },
    closest(selector) { return selector === 'figure' ? figure : this }}))
  chartInteractions({addEventListener(name,fn) { events[name] = fn }},new AbortController().signal)
  events.pointerover({target:points[2]})
  assert.equal(output.textContent,'C')
  events.click({target:points[0]})
  assert.equal(output.textContent,'A')
  events.keydown({type:'keydown',target:points[0],key:'ArrowRight',preventDefault() {}})
  assert.equal(output.textContent,'B')
  assert.equal(points[1].tabIndex,0)
  assert.ok(points[1].focused)
})

test('History indexes older pages, reveals eight rows and restores the list after clearing filters',async t => {
  const root = element(),ctx = context(t)
  const entries = Array.from({length:21},(_,i) => ({...workout,id:'log'+i,planId:i === 20 ? 'older' : 'recent'}))
  const requests = []
  const previous = globalThis.FormData
  globalThis.FormData = class extends Map {
    constructor(form) { super([['plan',form.plan]]) }
  }
  t.after(() => { globalThis.FormData = previous })
  await historyView(root,{...ctx,exercises:[],get:async path => {
    requests.push(path)
    return requests.length === 1 ? {items:entries.slice(0,20),nextBefore:'older+'} : {items:entries.slice(20)}
  }})
  assert.deepEqual(requests,['/v1/history?limit=20','/v1/history?limit=20&before=older%2B'])
  const list = root.querySelector('.history-list')
  const count = () => list.innerHTML.match(/data-session=/g).length
  assert.equal(count(),8)
  root.querySelector('[data-more]').onclick()
  assert.equal(count(),16)
  const form = root.querySelector('form')
  form.plan = 'older'
  form.onchange()
  assert.equal(count(),1)
  assert.match(list.innerHTML,/data-session="log20"/)
  assert.equal(root.querySelector('[role=status]').textContent,'1 workout')
  assert.equal(root.querySelector('[data-more]').hidden,true)
  form.onreset()
  assert.equal(count(),8)
  assert.equal(root.querySelector('[role=status]').textContent,'21 workouts')
})

test('Today ignores the empty placeholder lists the shell passes and loads the member’s own plan',async t => {
  const container = element(), ctx = context(t), today = new Date().toISOString().slice(0,10), paths = []
  globalThis.document.createElement = () => root
  const root = todayRoot()
  mountHomeView(container,{...ctx,plans:[],exercises:[],preferences:{zone:'UTC'},uiConfig:{config:{home:{blocks:[todayCard]}}},
    transport:async path => {
      paths.push(path)
      if (path === '/v1/plans') return {items:[plan]}
      if (path.startsWith('/v1/schedule?')) return {today,days:[{status:'planned',planId:plan.id,planName:plan.name,date:today}]}
      if (path === '/v1/workout-sessions/active') return {session:null}
      return {items:[]}
    }})
  await new Promise(resolve => setTimeout(resolve,20))
  assert.ok(paths.includes('/v1/plans') && paths.includes('/v1/exercises'))
  assert.match(root.querySelector('[data-today]').innerHTML,/Upper body.*See workout/s)
  assert.doesNotMatch(root.querySelector('[data-today]').innerHTML,/first plan/)
})

test('workouts finished off plan are marked on the day they ended, once each',async () => {
  const off = {...workout,id:'off',startedAt:'2026-01-07T04:50:00Z',completedAt:'2026-01-07T05:20:00Z'}
  const days = [{date:'2026-01-06',planId:plan.id,status:'done',sessionId:'t'},{date:'2026-01-08',planId:plan.id,status:'planned',sessionId:'u'}]
  const zone = 'America/New_York'
  const extra = withWorkouts(days,[off,workout,{...workout,id:'again'},{...workout,id:'open',completedAt:null}],zone).slice(2)
  assert.deepEqual(extra.map(d => [d.date,d.sessionId,d.status]),[['2026-01-07','w:off','done'],['2026-01-06','w:again','done']])
  assert.equal(withWorkouts(days,[workout],zone),days)
  const pages = [{items:[off],nextBefore:'a'},{items:[{...workout,id:'older',startedAt:'2025-12-30T12:00:00Z'}],nextBefore:'b'}]
  const found = await workoutsSince({zone,get:async () => pages.shift() ?? assert.fail('Read past the period')},'2026-01-07')
  assert.deepEqual(found.map(s => s.id),['off','older'])
})

test('a second workout planned today stays reachable after the first is finished',() => {
  const state = todayState({today:'2026-01-06',zone:'UTC',plans:[plan,{...plan,id:'p2',name:'Core'}],recent:[workout],
    days:[{date:'2026-01-06',status:'done',planId:'p1'},{date:'2026-01-06',status:'planned',planId:'p2'}]})
  assert.match(todayPanel(state),/Finished.*Also planned today: Core.*See workout/s)
})

test('one exported total gives each range the figure its report card shows',() => {
  const rows = n => Array.from({length:n},(_,i) => ({start:'2026-01-05',completedSessions:1,confirmedSets:i+1,repetitions:10,volumeKg:100,
    ...(i === 0 && {volumeKg:n === 13 ? null : 100})}))
  const data = n => ({finishedWeeks:0,series:{items:rows(n),streak:{weeks:1},allTime:{completedSessions:40,confirmedSets:90,repetitions:900,volumeKg:5000}},
    exercise:{exercises:[],items:[{e1rm:{e1rmKg:40}},{e1rm:{e1rmKg:50}}]},exercises:[]})
  // Twice the periods are read for a comparison. Only the newest ones count.
  for (const [range,count,sets] of [['weekly',4,10],['weekly',8,26],['monthly',6,21],['90d',13,91],['year',12,78]]) {
    assert.deepEqual(reportTotal(data(count),'confirmed_sets',range),{value:sets,unit:'',text:String(sets)})
    assert.match(metric(data(count),'confirmed_sets',{range,viewMode:'cards'},{unit:'kg'},320),new RegExp(`>${sets}</strong>`))
  }
  assert.equal(reportTotal(data(4),'volume').text,'400 kg')
  assert.equal(reportTotal(data(4),'volume','weekly','lb').unit,'lb')
  assert.equal(reportTotal(data(4),'workouts_completed','all').value,40)
  assert.equal(reportTotal(data(13),'volume','90d').value,null,'an unmeasured week leaves no total')
  assert.equal(reportTotal(data(4),'confirmed_sets','90d').value,null,'four weeks are never passed off as thirteen')
  assert.equal(reportTotal(data(4),'estimated_strength').text,'50 kg')
  assert.deepEqual(reportTotal(data(4),'streak'),{value:1,unit:'week',text:'1 week'})
  assert.equal(reportTotal(data(4),'personal_records'),null)
})

const quiet = active => async path => path === '/v1/workout-sessions/active' ? {session:active}
  : path.startsWith('/v1/schedule?') ? {today:'2026-01-06',zone:'UTC',days:[{date:'2026-01-06',status:'planned',planId:plan.id,planName:plan.name}]} : path === '/v1/stats' ? {completedSessions:0} : {items:[]}

test('Today follows the saved layout, including where its card sits and whether it is hidden',async t => {
  const ctx = {...context(t),profile:{name:'Sam'},load:(node,task) => node && task()}
  const greeting = {type:'greeting',settings:{}}, totals = {type:'totals',id:'all'}
  async function draw(blocks,active = null,start = () => {}) {
    const root = todayRoot()
    await home(root,{...ctx,plans:[plan],config:{home:{blocks}},get:quiet(active)},start)
    const order = [...root.innerHTML.matchAll(/<(?:div data-(today|saved)|h1)/g)].map(m => m[1] ?? 'heading')
    return {root,order,hero:root.querySelector('[data-today]').innerHTML}
  }
  let page = await draw([greeting,todayCard,totals])
  assert.deepEqual(page.order,['today','saved'])
  assert.match(page.hero,/<h1[^>]*>Welcome, Sam.*today-week/s)
  page = await draw([totals,todayCard,greeting])
  assert.deepEqual(page.order,['heading','saved','today','saved'])
  assert.match(page.root.innerHTML,/<h1[^>]*>Today</)
  assert.match(page.hero,/today-week/)
  assert.doesNotMatch(page.hero,/<h1/,'one page heading')
  page = await draw([greeting,{...todayCard,hidden:true},totals])
  assert.deepEqual(page.order,['heading','saved'])
  assert.match(page.root.innerHTML,/Welcome, Sam/)
  const resumed = []
  page = await draw([totals],workout,(...args) => resumed.push(args))
  assert.match(page.root.querySelector('[data-resume]').innerHTML,/Resume/)
  page.root.querySelector('[data-resume]').querySelector('button').onclick()
  assert.deepEqual(resumed,[[workout,true]])
  page = await draw([{...todayCard,hidden:true}])
  assert.match(page.root.innerHTML,/Today.*Studio.*data-nav="workouts"/s,'an emptied page still leads somewhere')
})

test('mobile-only shortcuts leave no empty piece on Today or a custom screen',async t => {
  const ctx = context(t), mobile = {id:'m',type:'shortcuts',settings:{items:['activity','community','body']}}
  const root = todayRoot()
  await home(root,{...ctx,plans:[plan],config:{home:{blocks:[todayCard,mobile]}},get:quiet(null)},() => {})
  assert.doesNotMatch(root.innerHTML,/data-saved|mobile only/)
  const target = element()
  await renderBlocks(target,[mobile],ctx)
  assert.equal(target.children[0].children.length,0)
  const custom = element()
  screenView(custom,{...ctx,config:{screens:[{id:'s_1',title:'Mine',blocks:[mobile]}]},screenId:'s_1'})
  assert.match(custom.querySelector('div').innerHTML,/href="\/studio\/"/)
})

test('the saved schedule decides which day today is, not this device',async t => {
  const guess = civil(Date.now(),'UTC'), tomorrow = civil(Date.now()+86400000,'UTC'), zone = 'Pacific/Kiritimati', asked = []
  const get = async path => {
    if (path.startsWith('/v1/schedule?')) {
      asked.push(new URL(path,'https://test.invalid').searchParams.get('from'))
      return {today:tomorrow,zone,days:[{date:tomorrow,status:'planned',planId:plan.id,planName:plan.name}]}
    }
    return path === '/v1/workout-sessions/active' ? {session:null} : {items:[]}
  }
  const read = await readSchedule({zone:'UTC',get},day => [day])
  assert.deepEqual([read.today,read.zone,read.dates],[tomorrow,zone,[tomorrow]])
  assert.deepEqual(asked,[guess,tomorrow])
  const root = todayRoot()
  await home(root,{...context(t),plans:[plan],config:{home:{blocks:[todayCard]}},get},() => {})
  const hero = root.querySelector('[data-today]').innerHTML
  assert.equal(hero.match(/aria-current="date">.*?<strong>(\d+)</s)[1],String(Number(tomorrow.slice(-2))))
  assert.match(hero,/Upper body.*See workout/s)
})

test('a workout that crosses midnight keeps its details on the day the calendar marks',async () => {
  const late = {...workout,startedAt:'2026-01-07T04:40:00Z',completedAt:'2026-01-07T05:20:00Z'}
  const list = element(), details = element(), node = element()
  const settle = () => new Promise(resolve => setTimeout(resolve,20))
  list.innerHTML = ''
  details.querySelector = () => list
  node.querySelector = selector => selector === 'section' ? details : element()
  calendar(node,{zone:'UTC',unit:'kg',names:new Map([['press','Press']]),load:(_,task) => task(),
    get:async path => path.startsWith('/v1/schedule?')
      ? {today:'2026-01-07',zone:'America/New_York',days:[{date:'2026-01-07',sessionId:'t',planId:plan.id,planName:plan.name,status:'done'}]}
      : {items:[late]}})
  await settle()
  assert.match(details.innerHTML,/Upper body.*Done/s)
  assert.match(list.innerHTML,/Jan 6, 2026.*3 confirmed sets/s,'its start is shown in the schedule’s zone')
  list.innerHTML = ''
  node.onclick({target:{closest:() => ({dataset:{date:'2026-01-06'}})}})
  await settle()
  assert.doesNotMatch(list.innerHTML,/confirmed set/,'not on the day it started')
})

test('estimated strength says when sets were too long to estimate, and only then',() => {
  const data = heaviest => ({finishedWeeks:0,series:{items:[]},exercises:[],
    exercise:{exercises:[],e1rm:{maxReps:12},items:[{e1rm:null,heaviest}]}})
  const long = data({weightKg:40,reps:20})
  assert.equal(reportTotal(long,'estimated_strength').text,'Too many reps to estimate')
  assert.match(metric(long,'estimated_strength',{range:'weekly',viewMode:'cards'},{unit:'kg'},320),/Too many reps to estimate.*12 reps or fewer/s)
  assert.match(reportTotal(data(null),'estimated_strength').text,/No measured/)
})
