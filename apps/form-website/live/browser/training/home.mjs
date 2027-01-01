import { renderBlocks } from './pieces.mjs'
import { dayLabel, escape as h } from './charts.mjs'
import { buildCalendarGrid, calendar, civil, counted, historyPath, schedulePath, withWorkouts } from './calendar.mjs'
import { history, report } from './reports.mjs'
import { catalog, exerciseName, exerciseNames, frozenNames } from './exercises.mjs'
import { defaultUiConfig, webShortcuts } from '../studio/schema.mjs'

const illustration = '<svg width="80" height="56" viewBox="0 0 80 56" aria-hidden="true"><circle cx="41" cy="28" r="26" fill="var(--form-glow-sun)"/><path d="M15 17L38 31L63 16M38 31L42 43H62M42 43L17 48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="5"/><circle cx="38" cy="17" r="6" fill="currentColor"/></svg>'
const homeDefaults = [
  {type:'greeting',settings:{showIllustration:true}},
  {type:'workout',settings:{viewMode:'today_card'}},
  {type:'report',settings:{range:'weekly',viewMode:'cards',reportTypes:['volume','confirmed_sets','estimated_strength','workouts_completed'],maxReports:4}},
  {type:'workout',settings:{viewMode:'calendar_month'}},{type:'recent_workouts',settings:{count:3}},
  {type:'coach_prompt',settings:{style:'banner'}}
]
export function visibleBlocks(config,screen='home') {
  const fallback = screen==='home' ? homeDefaults : [{type:'workout_start'},{type:'workout',settings:{viewMode:'calendar_week'}},{type:'recent_workouts',settings:{count:3}}]
  const visible = (config[screen]?.blocks ?? fallback).filter(b => !b.hidden &&
    ['greeting','workout','report','recent_workouts','plan_summary','coach_prompt','workout_start','shortcuts'].includes(b.type)
    && (b.type!=='shortcuts' || b.settings.items.some(item => Object.hasOwn(webShortcuts,item))))
  return screen==='home' && !visible.length ? [{type:'web_links'}] : visible
}
export function resumeBar(blocks,active) {
  return active && !blocks.some(b => b.type==='workout') ?
    '<button class="tr-resume tr-primary" data-nav="workouts">Workout in progress · Resume</button>' : ''
}
export const activePath = '/v1/workout-sessions/active'
async function startPanel(node,ctx,settings,start) {
  const date = civil(Date.now(),ctx.zone)
  const {session} = await ctx.get(activePath)
  if (session && settings.viewMode!=='summary') {
    node.innerHTML = `<h2>${h(session.planSnapshot.name)}</h2><button class="tr-primary">Resume workout</button>`
    node.querySelector('button').onclick = () => start ? start(session,true) : ctx.navigate('workouts')
    return
  }
  const [plans,schedule] = await Promise.all([ctx.get('/v1/plans'),ctx.get(schedulePath(date,date,ctx.zone)).catch(() => null)])
  const available = plans.items.filter(p => !p.archived)
  const planned = schedule?.days.find(d => d.date===date && d.status==='planned')
  const plan = available.find(p => p.id===planned?.planId) ?? available[0]
  if (!plan) { node.innerHTML = '<button data-nav="plans">Create a plan</button>'; return }
  const summary = settings.viewMode==='summary'
  const moves = settings.showMovements ? await catalog(ctx).catch(() => []) : []
  node.innerHTML = `<small>${summary?'Plan':planned?.planId===plan.id?'Today’s workout':'Available plan'}</small>
    <h2>${h(plan.name)}</h2><p>${h(plan.minutes)} min · ${plan.items.length} movement${plan.items.length===1?'':'s'}</p>
    ${settings.showMovements ? plan.items.map(x => '<p>'+h(moves.find(m => m.id===x.exerciseId)?.name ?? x.exerciseId)+'</p>').join('') : ''}
    ${summary ? '<button data-nav="plans">View plans</button>' :
      '<button class="tr-primary" data-id="'+h(plan.id)+'">See workout</button>' +
      (start && available.length>1 ? '<details><summary>Choose another plan</summary>'+available.filter(p => p!==plan)
        .map(p => `<button data-id="${h(p.id)}">${h(p.name)}</button>`).join('')+'</details>' : '')}`
  for (const button of node.querySelectorAll('[data-id]')) button.onclick = () => start ?
    start(available.find(p => p.id===button.dataset.id),false) : ctx.navigate('workouts')
}

export function dashboard(root,ctx,screen,start) {
  const blocks = visibleBlocks(ctx.config,screen)
  root.innerHTML = '<div class="tr-stack">'+blocks.map(b => `<section data-block="${h(b.type)}" class="tr-card"></section>`).join('')+'</div>'
  root.addEventListener('click', e => {
    const nav = e.target.closest('[data-nav]')
    if (!nav) return
    if (nav.dataset.nav==='workouts' && start) {
      ctx.get(activePath).then(({session}) => session ? start(session,true) : ctx.navigate('workouts'))
        .catch(() => ctx.navigate('workouts'))
    } else ctx.navigate(nav.dataset.nav)
  },{signal:ctx.signal})
  if (screen==='home') ctx.get(activePath).then(({session}) => {
    root.insertAdjacentHTML('afterbegin',resumeBar(blocks,session))
  }).catch(() => {
    root.insertAdjacentHTML('afterbegin','<button data-nav="workouts">Check active workout</button>')
  })
  const slots = [...root.querySelectorAll('[data-block]')]
  blocks.forEach(({type,settings={}},i) => {
    const node = slots[i]
    ctx.load(node,async () => {
      if (type==='workout' && settings.viewMode!=='today_card') {
        node.innerHTML = '<div></div>'
        calendar(node.firstChild,ctx,settings)
        if (screen==='home' && !blocks.some(b => b.type==='workout' && b.settings.viewMode==='today_card')
          && (await ctx.get(activePath)).session)
          node.insertAdjacentHTML('afterbegin','<button data-nav="workouts">Resume workout</button>')
      } else if (type==='workout' || type==='workout_start' || type==='plan_summary') {
        if (type!=='plan_summary') node.classList.add('tr-mat')
        return startPanel(node,ctx,type==='plan_summary'?{...settings,viewMode:'summary'}:settings,start)
      } else if (type==='recent_workouts') return history(node,{...ctx,names:await exerciseNames(ctx)},settings.count)
      else if (type==='report') return report(node,ctx,settings)
      else if (type==='greeting') {
        const name = ctx.profile?.name ?? ctx.preferences.name ?? ctx.account?.profile?.name
        node.innerHTML = `<div class="tr-row"><h2>Welcome${name?', '+h(name):''}</h2>
          ${settings.showIllustration ? illustration : ''}</div>`
      } else if (type==='coach_prompt') node.innerHTML = (settings.style==='banner'?'<h2>How did training feel?</h2>':'')+'<button data-nav="coach">Ask Coach</button>'
      else if (type==='shortcuts') node.innerHTML = settings.items.filter(id => Object.hasOwn(webShortcuts,id))
        .map(id => `<button data-nav="${id}">${webShortcuts[id]}</button>`).join('')
      else if (type==='web_links') node.innerHTML = `<h2>Today</h2>
        <p>Your selected shortcuts are mobile only. Add web shortcuts in Studio.</p>
        <div class="tr-row"><button class="tr-primary" data-nav="workouts">Workouts</button>
        <button data-nav="plans">Plans</button><button data-nav="studio">Studio</button></div>`
    })
  })
}

const confirmed = session => session.sets.filter(set => set.status === 'confirmed')
const target = item => item.setTarget ?? 1

export function todayState({ today, zone, session, plans, days, recent }) {
  if (session) {
    const sets = confirmed(session)
    const remaining = o => Math.max(0,target(o.target)-sets.filter(s => s.occurrenceId === o.id).length)
    const next = session.occurrences.find(remaining)
    const total = session.occurrences.reduce((sum,o) => sum+remaining(o),sets.length)
    return { kind:'active', session, next, total, number:Math.min(total,sets.length+1) }
  }
  const last = recent.filter(item => item.completedAt).sort((a,b) => Date.parse(b.completedAt)-Date.parse(a.completedAt))[0]
  const available = plans.filter(item => !item.archived)
  const planned = days.find(d => d.status === 'planned' && d.date === today)
  const plan = available.find(item => item.id === planned?.planId)
  if (last && civil(last.completedAt,zone) === today) return { kind:'finished', session:last, plan }
  if (!available.length) return { kind:'new' }
  if (last && Date.parse(today)-Date.parse(civil(last.completedAt,zone)) >= 14*86400000)
    return { kind:'returning', plan:plan ?? available.find(p => p.id === last.planId) ?? available[0] }
  if (!plan) return { kind:'rest', next:days.find(d => d.status === 'planned' && d.date > today) }
  return { kind:'training', plan }
}

function weekStrip(today, dates, days) {
  return `<ol class="today-week" aria-label="This week">${dates.map(date => {
    const entries = days.filter(item => item.date === date)
    const status = entries.some(d => d.status === 'done') ? 'Done' : entries.some(d => d.status === 'planned') ? 'Planned' : ''
    return `<li ${date === today ? 'aria-current="date"' : ''}><span>${dayLabel(date,{weekday:'short'})}</span>
      <strong>${Number(date.slice(-2))}</strong><span ${status ? `role="img" aria-label="${status}"` : ''}>${status === 'Done' ? '✓' : status ? '○' : ''}</span></li>`
  }).join('')}</ol>`
}

export function todayPanel(state, names) {
  const { kind, plan, session, next } = state
  if (kind === 'new') return '<h2>Your first plan takes about 3 minutes</h2><a class="tr-primary pill" href="/app/welcome/">Build my plan</a>'
  if (kind === 'rest') return `<h2>Rest day.${next ? ' Next: '+h(next.planName)+', '+dayLabel(next.date,{weekday:'long'}) : ''}</h2>
    <a href="/app/workouts/">Choose a workout</a>`
  if (kind === 'active') return `<h2>${h(session.planSnapshot.name)}</h2>
    <p>${next ? `Set ${state.number} of ${state.total}, ${h(exerciseName(next.exerciseId,names))}` : 'All planned sets logged'}</p>
    <button class="tr-primary" data-continue>Continue</button>`
  if (kind === 'finished') {
    const sets = confirmed(session)
    const reps = sets.map(set => set.reps ?? set.performance?.reps)
    return `<h2>${h(session.planSnapshot.name)} · Finished</h2><div class="tr-row"><strong>${counted(sets.length,'set')}</strong>
      ${reps.every(Number.isFinite) ? `<strong>${counted(reps.reduce((a,b) => a+b,0),'rep')}</strong>` : ''}</div>
      <a class="tr-primary pill" href="/app/history/#${encodeURIComponent(session.id)}">See this workout</a>
      ${plan ? `<p>Also planned today: ${h(plan.name)}</p><button data-ready>See workout</button>` : ''}`
  }
  return `${kind === 'returning' ? '<p>Good to see you. Pick up where you left off, or start lighter.</p>' : ''}
    <h2>${h(plan.name)}</h2><button class="pill" data-fact aria-live="polite" title="Show next workout fact"></button>
    <button class="tr-primary" data-ready>See workout</button>`
}

function workoutReady(root, plan, names, start) {
  root.innerHTML = `<div class="tr-stack"><a href="/app/">Back to Today</a>
    <h1 class="report-title" tabindex="-1">Workout ready</h1><h2>${h(plan.name)}</h2>
    <ol>${plan.items.map(item => `<li>${h(exerciseName(item.exerciseId,names))} · ${counted(target(item),'set')}</li>`).join('')}</ol>
    <button class="tr-primary">Start workout</button></div>`
  root.querySelector('h1').focus()
  root.querySelector('button').onclick = () => start(plan,false)
}

async function todayHero(node,root,ctx,start,greeting) {
  const today = civil(Date.now(),ctx.zone)
  const dates = buildCalendarGrid(today,'calendar_week')
  const [active,plans,schedule,recent] = await Promise.all([
    ctx.get(activePath), ctx.plans ?? ctx.get('/v1/plans').then(data => data.items),
    ctx.get(schedulePath(dates[0],buildCalendarGrid(today,'list',28).at(-1),ctx.zone)),
    ctx.get(historyPath())
  ])
  const days = withWorkouts(schedule.days,recent.items,schedule.zone ?? ctx.zone)
  const state = todayState({ today,zone:ctx.zone,session:active.session,plans,days:schedule.days,recent:recent.items })
  const names = await exerciseNames(ctx)
  if (state.next?.exerciseId?.startsWith('cx_')) {
    names.delete(state.next.exerciseId)
    for (const [id,name] of await frozenNames(ctx,state.session.id)) names.set(id,name)
  }
  const name = ctx.profile?.name ?? ctx.preferences.name ?? ctx.account?.profile?.name
  node.innerHTML = `<div class="report-welcome">
    <div class="report-heading"><h1 class="report-title">${greeting && name ? 'Welcome, '+h(name) : 'Today'}</h1>
      ${greeting?.settings?.showIllustration ? illustration : ''}</div>
    ${weekStrip(today,dates,days)}</div>
    <section class="today-split"><div class="today-action">${todayPanel(state,names)}</div>
    <aside><h3>${dayLabel(today,{weekday:'long',month:'long',day:'numeric'})}</h3>
      ${days.filter(d => d.date === today).map(d => `<p>${h(d.planName)} · ${h(d.status)}</p>`).join('')}
      <a href="/app/calendar/">See calendar</a></aside></section>`
  if (state.kind === 'active') node.querySelector('[data-continue]').onclick = () => start(state.session,true)
  const button = node.querySelector('[data-ready]')
  if (!button) return
  const { plan } = state
  button.onclick = () => workoutReady(root,plan,names,start)
  const fact = node.querySelector('[data-fact]')
  if (!fact) return
  const facts = [plan.minutes && plan.minutes+' min',counted(plan.items.reduce((n,item) => n+target(item),0),'set'),
    plan.items.length+' exercises'].filter(Boolean)
  let index = 0
  fact.textContent = facts[0]
  fact.onclick = () => { fact.textContent = facts[++index % facts.length] }
}

export function home(root,ctx,start) {
  // Standalone layout previews have no workout controller.
  if (!start) return dashboard(root,ctx,'home')
  const blocks = (ctx.config.home?.blocks ?? defaultUiConfig(ctx.preferences.appMode).home.blocks).filter(b => !b.hidden)
  const greeting = blocks.find(b => b.type === 'greeting')
  const today = blocks.find(b => b.type === 'workout' && b.settings.viewMode === 'today_card')
  // A shortcuts piece with only mobile destinations has nothing to open here.
  const saved = blocks.filter(b => b !== greeting && b !== today &&
    (b.type !== 'shortcuts' || b.settings.items.some(item => Object.hasOwn(webShortcuts,item))))
  root.innerHTML = '<div class="tr-stack"><div data-today></div><div data-saved></div></div>'
  root.addEventListener('click', event => {
    const nav = event.target.closest('[data-nav]')
    if (nav && !nav.closest('[data-saved]')) ctx.navigate(nav.dataset.nav)
  },{ signal:ctx.signal })
  return Promise.all([
    ctx.load(root.querySelector('[data-today]'),() => todayHero(root.querySelector('[data-today]'),root,ctx,start,greeting)),
    renderBlocks(root.querySelector('[data-saved]'),saved,ctx)
  ])
}
