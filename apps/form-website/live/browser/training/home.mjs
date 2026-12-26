import { escape as h } from './charts.mjs'
import { calendar, civil, schedulePath } from './calendar.mjs'
import { history, report } from './reports.mjs'
import { catalog } from './exercises.mjs'
import { webShortcuts } from '../studio/schema.mjs'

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
      '<button class="tr-primary" data-id="'+h(plan.id)+'">Start workout</button>' +
      (start && available.length>1 ? '<details><summary>Start another plan</summary>'+available.filter(p => p!==plan)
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
      } else if (type==='recent_workouts') return history(node,ctx,settings.count)
      else if (type==='report') return report(node,ctx,settings)
      else if (type==='greeting') {
        const name = ctx.profile?.name ?? ctx.preferences.name ?? ctx.account?.profile?.name
        node.innerHTML = `<div class="tr-row"><h2>Welcome${name?', '+h(name):''}</h2>
          ${settings.showIllustration ? '<svg width="80" height="56" viewBox="0 0 80 56" aria-hidden="true"><circle cx="41" cy="28" r="26" fill="var(--form-glow-sun)"/><path d="M15 17L38 31L63 16M38 31L42 43H62M42 43L17 48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="5"/><circle cx="38" cy="17" r="6" fill="currentColor"/></svg>':''}</div>`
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
export const home = (root,ctx,start) => dashboard(root,ctx,'home',start)
