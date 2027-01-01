import { canonicalLoad, displayedLoad, escape as h, formatWeight } from './charts.mjs'
import { counted, historyPath, readSchedule, sessionDetails, setLabel } from './calendar.mjs'
import { catalog, constraints, cueEditor, customPath, exerciseFigure, exerciseName } from './exercises.mjs'
import { movementList, plans, planSummary } from './plans.mjs'
import { activePath, dashboard, visibleBlocks } from './home.mjs'
import { pendingSetsKey, trackUnstored } from './unsaved.mjs'

const base = '/v1/workout-sessions'
const path = session => base+'/'+encodeURIComponent(session.id)
export function computeWorkoutDiff(session) {
  const planned = session.occurrences.reduce((n,o) => n+o.target.setTarget,0)
  const confirmed = session.sets.filter(s => s.status==='confirmed').length
  const remaining = session.occurrences.reduce((n,o) => n + Math.max(0,o.target.setTarget-
    session.sets.filter(s => s.occurrenceId===o.id && s.status==='confirmed').length),0)
  return { planned,confirmed,remaining }
}

export function createRestTimerState(seconds = 90, now = Date.now()) {
  return { endAtMs:now+seconds*1000, duration:seconds, pausedMs:null }
}
export const remainingMs = (state,now = Date.now()) => Math.max(0,state.pausedMs ?? state.endAtMs-now)
export function changeTimer(state, action, now = Date.now()) {
  const left = remainingMs(state,now)
  if (action==='skip') return createRestTimerState(0,now)
  if (action==='pause') return state.pausedMs == null ? {...state,pausedMs:left} : {...state,pausedMs:null,endAtMs:now+left}
  if (action==='extend') return { ...state,duration:state.duration+15,endAtMs:now+left+15000,
    pausedMs:state.pausedMs == null ? null : left+15000 }
  return createRestTimerState(Number(action),now)
}
function restTimer(node,ctx) {
  let state, seconds = ctx.preferences.restSeconds ?? 90
  node.innerHTML = `<div class="tr-row"><div class="tr-ring"><svg viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="45" pathLength="100"/></svg><strong role="timer"></strong></div>
    <div><h3>Rest</h3><span role="status"></span><p data-next></p></div></div>
    <div class="tr-row">${[60,90,120,180].map(n => `<button value="${n}">${n}s</button>`).join('')}</div>
    <div class="tr-row"><button value="extend">+15s</button><button value="pause">Pause rest</button><button value="skip">Skip</button></div>`
  const timer = node.querySelector('strong'), progress = node.querySelector('circle'), status = node.querySelector('span')
  function tick() {
    const s = state ? Math.ceil(remainingMs(state)/1000) : seconds
    timer.textContent = Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
    progress.setAttribute('stroke-dasharray',100*s/(state?.duration || seconds || 1)+' 100')
    node.querySelector('[value=pause]').textContent = state?.pausedMs != null ? 'Resume rest' : 'Pause rest'
    const text = state && !s ? 'Ready when you are' : ''
    if (text !== status.textContent) status.textContent = text
  }
  node.onclick = e => {
    const action = e.target.value
    if (!action) return
    if (+action) seconds = +action
    state = changeTimer(state ?? createRestTimerState(seconds),action)
    tick()
  }
  tick()
  const interval = setInterval(tick,1000)
  document.addEventListener('visibilitychange',tick,{signal:ctx.signal})
  const stop = () => clearInterval(interval)
  ctx.signal.addEventListener('abort',stop,{once:true})
  node.hidden = true
  return {
    start(preview) {
      state = createRestTimerState(seconds)
      node.querySelector('[data-next]').textContent = preview
      node.hidden = false
      tick()
    },
    pause() {
      if (!state || state.pausedMs!=null) return
      state = changeTimer(state,'pause')
      return () => { state = changeTimer(state,'pause'); tick() }
    }, stop
  }
}

export function setCommand(session,occurrenceId,values,shiftKey,existing,id = crypto.randomUUID()) {
  const status = shiftKey ? 'draft' : 'confirmed'
  const url = path(session)+'/sets'
  if (!existing) return [url,'POST',{next:true,id,occurrenceId,...values,status},id]
  const edit = url+'/'+encodeURIComponent(existing.id)
  return values ? [edit,'PATCH',{...values,status,expectedRevision:existing.revision},id] :
    [edit+'/void','POST',{expectedRevision:existing.revision},id]
}

export function acceptSet(session,receipt) {
  const {set,sessionRevision} = receipt
  if (sessionRevision>session.revision+1) return false
  const old = session.sets.findIndex(x => x.id===set.id)
  if (old<0) session.sets.push(set)
  else if (set.revision>=session.sets[old].revision) session.sets[old] = set
  session.revision = Math.max(sessionRevision,session.revision)
  return true
}

const rejected = error => error?.status>=400 && error.status<500 && error.status!==408 && error.status!==429
const reason = error => ({
  set_limit_reached:'This movement already has 100 sets.',
  stale_revision:'The workout changed on another device.',
  session_completed:'The workout has already ended.',
  session_has_sets:'Sets were saved on another device.',
  invalid_request:'Check the set details.'
})[error.code] ?? 'The server declined this change.'

function targetsSet(session,[url,method,body],id) {
  if (body.next===true) return body.id===id
  const edit = path(session)+'/sets/'+encodeURIComponent(id)
  return (method==='PATCH' && url===edit) || (method==='POST' && url===edit+'/void')
}

function recordedAddition(session,[,,body,key]) {
  return body.next===true && session.sets.some(set => set.id===key)
}

function canRetry(session,command) {
  if (!Array.isArray(command) || command.length!==4) return false
  const [url,method,body,key] = command
  if (!key || typeof key!=='string' || !body) return false
  const sets = path(session)+'/sets'
  if (body.next===true) return url===sets && method==='POST' && body.id===key && !recordedAddition(session,command)
  if (!Number.isInteger(body.expectedRevision)) return false
  return session.sets.some(s => targetsSet(session,command,s.id))
}

export function workoutStarter(root,ctx) {
  let busy = false
  const keys = new Map()
  async function start(plan,resume,ready = false) {
    if (!resume && !ready) return ctx.load(root,() => workouts(root,ctx,plan.id))
    if (busy) return
    busy = true
    try {
      const identity = JSON.stringify([plan.id,plan.revision,plan.itemIds])
      if (!keys.has(identity)) keys.set(identity,crypto.randomUUID())
      const {session,started} = resume ? {session:await ctx.request(path(plan)),started:true} : await ctx.request(base,'POST',
        {planId:plan.id,expectedPlanRevision:plan.revision,ifNoneActive:true,...(plan.itemIds && {itemIds:plan.itemIds})},keys.get(identity))
      keys.delete(identity)
      if (started===false && session.planId!==plan.id) return alreadyOpen(plan,session)
      ctx.load(root,async () => {
        const own = session.occurrences.some(o => o.exerciseId.startsWith('cx_'))
        const global = session.occurrences.some(o => !o.exerciseId.startsWith('cx_'))
        const [standard,frozen] = await Promise.all([global ? ctx.get('/v1/exercises') : {items:[]},
          own ? ctx.get(customPath(session.id)) : {items:[]}])
        const items = [...standard.items.filter(x => !x.id.startsWith('cx_')),...frozen.items]
        const scoped = {...ctx,names:new Map(items.map(x => [x.id,x.name]))}
        logger(root,scoped,session,new Map(items.map(x => [x.id,x])),started===false?'This workout was already in progress, so here it is.':'')
      })
    } catch {
      if (ctx.signal.aborted) return
      root.querySelector('[data-open-error]')?.remove()
      root.insertAdjacentHTML('afterbegin','<p data-open-error role="alert">Couldn’t open workout. Try again or reload to check for changes.</p>')
    } finally { busy = false }
  }
  // Another device opened a different workout first. Opening it as if it were this one would log sets against the wrong plan.
  function alreadyOpen(plan,session) {
    root.innerHTML = `<div class="tr-stack tr-card tr-mat"><h1 class="report-title" tabindex="-1">You already have a workout in progress</h1>
      <p role="status">${h(session.planSnapshot.name)} is open, so ${h(plan.name)} hasn’t started. Finish or discard ${h(session.planSnapshot.name)} first, then start ${h(plan.name)}.</p>
      <div class="tr-row"><button class="tr-primary" data-open>Go to ${h(session.planSnapshot.name)}</button><a href="/app/workouts/">Not now</a></div></div>`
    root.querySelector('[data-open]').onclick = () => start(session,true)
    root.querySelector('h1').focus()
  }
  return start
}

export async function workouts(root,ctx,preferred) {
  const {session} = await ctx.get(activePath)
  const start = workoutStarter(root,ctx)
  const [items,library,planned] = session ? [[],[],null] : await Promise.all([
    ctx.get('/v1/plans').then(r => r.items.filter(p => !p.archived)),catalog(ctx),
    readSchedule(ctx,day => [day]).catch(() => null)])
  const suggested = planned?.schedule.days.find(x => x.date===planned.today && x.status==='planned')?.planId
  const blocks = visibleBlocks(ctx.config,'workouts').filter(b => b.type!=='workout_start')
  root.innerHTML = '<div class="tr-stack"><section data-ready></section><div data-more></div></div>'
  const ready = root.querySelector('[data-ready]')
  if (blocks.length) dashboard(root.querySelector('[data-more]'),{...ctx,config:{...ctx.config,workouts:{blocks}}},'workouts',start)
  if (session) {
    ready.innerHTML = `<div class="tr-card tr-mat"><small>In progress</small><h2>${h(session.planSnapshot.name)}</h2>
      <p>${counted(computeWorkoutDiff(session).confirmed,'set')} saved</p><button class="tr-primary">Resume workout</button></div>`
    ready.querySelector('button').onclick = () => start(session,true)
    return
  }
  if (!items.length) {
    ready.innerHTML = '<div class="tr-card tr-mat"><h2>Ready for your first workout?</h2><a href="/app/welcome/">Build my first plan</a></div>'
    return
  }
  function show(plan,selection = plan.items) {
    const preview = {...plan,items:selection}
    ready.innerHTML = `<div class="tr-ready"><div class="tr-card tr-mat"><small>Ready</small>
      <h2>${h(plan.name)}</h2><p>${planSummary(preview)}</p>
      <button class="tr-primary" data-start>Start workout</button><button data-edit-workout>Edit workout</button>
      ${items.length>1?`<label>Choose plan<select>${items.map((p,i) =>
        `<option value="${i}" ${p===plan?'selected':''}>${h(p.name)}</option>`).join('')}</select></label>`:''}</div>
      <div class="tr-card">${movementList(preview,library,ctx.unit)}</div></div>`
    if (items.length>1) ready.querySelector('select').onchange = e => show(items[e.target.value])
    ready.querySelector('[data-start]').onclick = () => start({...plan,itemIds:selection.map(x => x.id)},false,true)
    ready.querySelector('[data-edit-workout]').onclick = () => {
      ready.innerHTML = `<form class="tr-card"><h2>Edit workout</h2><p>Choose exercises for this workout only.</p>
        ${plan.items.map((x,i) => `<label><input type="checkbox" value="${i}" ${selection.includes(x)?'checked':''}>
        ${h(library.find(e => e.id===x.exerciseId)?.name ?? 'Unavailable exercise')}</label>`).join('')}
        <div class="tr-row"><button class="tr-primary">Apply changes</button><button type="button" data-cancel>Cancel</button></div>
        <p role="alert"></p><button type="button" data-plan>Edit plan or add exercises for every workout</button></form>`
      ready.querySelector('form').onsubmit = e => {
        e.preventDefault()
        const chosen = [...ready.querySelectorAll('input:checked')].map(input => plan.items[input.value])
        if (!chosen.length) { ready.querySelector('p[role=alert]').textContent = 'Choose at least one exercise.'; return }
        show(plan,chosen)
      }
      ready.querySelector('[data-cancel]').onclick = () => show(plan,selection)
      ready.querySelector('[data-plan]').onclick = () => ctx.load(root,() => plans(root,ctx,{editPlan:plan,
        onReturn:result => ctx.load(root,() => workouts(root,ctx,result?.id))}))
    }
  }
  show(items.find(p => p.id===(preferred ?? suggested)) ?? items[0])
}

export function lastSet(history,exerciseId,sessionId) {
  for (const previous of history) {
    if (previous.id===sessionId || !previous.completedAt) continue
    const ids = previous.occurrences.filter(o => o.exerciseId===exerciseId).map(o => o.id)
    const set = previous.sets.findLast(s => ids.includes(s.occurrenceId) && s.status==='confirmed')
    if (set) return set
  }
}

function clockText(seconds) {
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}

function logger(root,ctx,session,library,note = '') {
  const settings = ctx.config.workouts?.session ?? {}
  const pending = new Map(), rejections = new Map()
  let requiredRevision = 0, refreshTicket = 0
  let index = 0, editing, unit = ctx.unit, completionKey
  root.innerHTML = `<div class="tr-stack">
    <div class="tr-focus-bar"><button data-back>Back</button><strong data-elapsed role="timer"></strong><button data-pause>Pause</button></div>
    <nav class="tr-progress" aria-label="Movements"></nav>
    <div class="tr-session"><section class="tr-card tr-stage"><div data-heading class="tr-stack"></div><div data-cues></div></section>
    <section class="tr-card tr-logger"><h3>${h(session.planSnapshot.name)}</h3>
      <p role="status" aria-live="polite" data-feedback></p><div data-pending aria-live="polite"></div>
      <p role="alert" id="workout-status"></p><div data-entry></div>
      <div class="tr-row tr-between"><button data-prev>Previous set</button><button data-forward>Next set</button></div>
      <div class="tr-card tr-rest"></div><div data-sets></div>
      <small>Enter confirms · Shift+Enter saves a draft · Only confirmed sets count toward your stats.</small>
      <button data-finish aria-describedby="workout-status">Finish workout</button>
      <button data-abandon hidden>Discard workout</button></section>
      <button class="tr-primary tr-mobile-save" form="tr-active-entry">Confirm set</button></div>
      <dialog class="tr-dialog"></dialog></div>`
  const find = selector => root.querySelector(selector)
  const rest = find('.tr-rest'), cues = find('[data-cues]'), entry = find('[data-entry]')
  let alert = find('[role=alert]')
  rest.hidden = settings.showRestTimer===false
  cues.hidden = settings.showCues===false
  const timer = rest.hidden || session.status==='completed' ? null : restTimer(rest,ctx)
  const selected = () => session.occurrences[index]
  const sets = () => session.sets.filter(s => s.occurrenceId===selected().id).sort((a,b) => a.setNumber-b.setNumber)
  const name = o => h(exerciseName(o.exerciseId,ctx.names))
  let history = [], pausedAt, pausedTime = 0, clock
  const dialog = find('dialog')
  function tick() {
    const seconds = Math.max(0,Math.floor(((pausedAt ?? Date.now())-Date.parse(session.startedAt)-pausedTime)/1000))
    find('[data-elapsed]').textContent = clockText(seconds)
  }
  function stop() { timer?.stop(); clearInterval(clock) }
  function ask(title,message,action,confirmAction,offerDiscard = false) {
    dialog.innerHTML = `<div class="tr-stack"><h2>${title}</h2><p>${message}</p>
      <button data-keep autofocus>Keep logging</button>${offerDiscard?'<button data-drop>Discard workout</button>':''}
      <button data-confirm>${action}</button></div>`
    dialog.setAttribute('aria-label',title)
    dialog.querySelector('[data-keep]').onclick = () => dialog.close()
    dialog.querySelector('[data-confirm]').onclick = () => { dialog.close(); return confirmAction() }
    if (offerDiscard) dialog.querySelector('[data-drop]').onclick = () => { dialog.close(); return discard() }
    dialog.showModal()
  }
  find('[data-back]').onclick = () => {
    if (pending.size) { alert.textContent = 'Save all pending sets before leaving.'; return }
    ctx.navigate('workouts')
  }
  find('[data-pause]').onclick = () => {
    pausedAt = Date.now()
    const resume = timer?.pause()
    dialog.innerHTML = `<div class="tr-stack"><h2>Paused</h2><p>Your saved sets are here when you return.</p>
      <button data-break>Take a break</button><button data-stop>I'm not feeling well</button>
      <button data-coach>This workout isn't working for me</button><button data-resume class="tr-primary">Resume</button></div>`
    dialog.setAttribute('aria-label','Paused')
    dialog.querySelector('[data-break]').onclick = () => { dialog.querySelector('p').textContent = 'Take your time. Resume when you’re ready.' }
    dialog.querySelector('[data-stop]').onclick = () => {
      if (pending.size) { dialog.querySelector('p').textContent = 'Your workout can wait. Resume to retry any pending sets.'; return }
      dialog.close()
      find('[data-finish]').onclick()
    }
    dialog.querySelector('[data-coach]').onclick = () => {
      if (pending.size) { dialog.querySelector('p').textContent = 'Resume and save pending sets before opening Coach.'; return }
      ctx.navigate('coach')
    }
    dialog.querySelector('[data-resume]').onclick = () => dialog.close()
    dialog.onclose = () => {
      pausedTime += Date.now()-pausedAt
      pausedAt = null
      resume?.()
      dialog.onclose = null
    }
    dialog.showModal()
  }
  function progress() {
    find('nav').innerHTML = session.occurrences.map((x,n) => {
      const count = session.sets.filter(s => s.occurrenceId===x.id && s.status==='confirmed').length
      return `<button data-index="${n}" aria-current="${n===index}" aria-label="${name(x)}, ${count} of ${x.target.setTarget} sets">
        <b>${count>=x.target.setTarget?'✓':n+1}</b>${Array.from({length:x.target.setTarget},(_,j) =>
          `<i class="${j<count?'tr-filled':''}"></i>`).join('')}</button>`
    }).join('')
  }
  function select(i) {
    index = i
    editing = null
    const o = selected(), exercise = library.get(o.exerciseId)
    find('[data-heading]').innerHTML = `<h2>${name(o)}</h2><p>${h(counted(o.target.setTarget,'set'))} · ${h(o.target.repMin)}–${h(o.target.repMax)} reps · ${h(exercise?.loadLabel)}</p>
      ${exerciseFigure(exercise)}${exercise ? constraints(exercise) : '<p>Movement unavailable. Check safety notes before logging.</p>'}`
    if (!cues.hidden) {
      cues.replaceChildren()
      const panel = document.createElement('div')
      cues.append(panel)
      if (exercise?.id.startsWith('cx_')) panel.innerHTML = '<h3>Your cues</h3>'+(exercise.cues ?? []).map(c => '<p>'+h(c.text ?? c)+'</p>').join('')
      else if (exercise) cueEditor(panel,ctx,exercise)
    }
    drawRows()
    drawEntry()
  }
  find('nav').onclick = e => {
    const button = e.target.closest('button')
    if (button) select(+button.dataset.index)
  }
  function browse(delta) {
    if (requiredRevision || completionKey) return
    const rows = sets().filter(s => s.status!=='voided')
    const next = (editing?rows.indexOf(editing):rows.length)+delta
    if (next>=0 && next<=rows.length) {
      editing = rows[next]
      drawEntry()
    } else if (session.occurrences[index+delta]) {
      select(index+delta)
      if (delta<0) { editing = sets().findLast(s => s.status!=='voided'); drawEntry() }
    } else alert.textContent = delta<0?'This is your first set.':'This is your last exercise.'
  }
  find('[data-prev]').onclick = () => browse(-1)
  find('[data-forward]').onclick = () => browse(1)

  function pendingRows() {
    const check = session.status==='completed' && !requiredRevision ? ' <button data-check>Check save</button>' : ''
    return [...pending].map(([key,{command,failed}]) => {
      const status = failed ? `Not saved yet. Try again. <button data-retry="${h(key)}">Retry save</button>` : 'Saving...'+check
      return `<p>${h(command[2].reps ?? 'Remove')} · ${status}</p>`
    }).join('') +
      [...rejections].map(([key,reason]) => `<p role="alert">${h(reason)} <button data-discard="${h(key)}">Discard</button></p>`).join('')
  }
  function summary() {
    stop()
    const diff = computeWorkoutDiff(session)
    root.innerHTML = `<p role="alert"></p><div data-pending>${pendingRows()}</div>
      <section class="tr-card tr-summary"><h2 tabindex="-1">Workout finished</h2><h3>${h(session.planSnapshot.name)}</h3>
      <div class="tr-row"><strong>${diff.confirmed} saved</strong><strong>${diff.planned} planned</strong><strong>${diff.remaining} remaining</strong></div>
      ${sessionDetails(session,ctx,ctx.names)}
      <div class="tr-row"><button data-review>See this workout</button><a href="/app/reports/">See progress</a><a href="/app/home/">Done</a></div></section>`
    find('[data-review]').onclick = () => { find('details').open = true; find('summary').focus() }
    find('[data-pending]').onclick = onPending
    alert = find('[role=alert]')
    find('h2').focus?.()
  }
  // Any set, even a removed one, keeps the workout: the server refuses to discard it.
  const untouched = () => !session.sets.length && !pending.size && !requiredRevision && !completionKey
  function drawRows() {
    if (session.status==='completed') {
      if (!requiredRevision) return summary()
    } else {
      progress()
      find('[data-sets]').innerHTML = requiredRevision ? '' : sets().map(s => `<div class="tr-row">${setLabel(s,unit)}
        ${s.status==='voided' ? '' : `<button data-edit="${h(s.id)}">Edit</button><button data-void="${h(s.id)}">Remove</button>`}</div>`).join('')
    }
    find('[data-pending]').innerHTML = pendingRows()
    if (session.status!=='completed') find('[data-abandon]').hidden = !untouched()
  }
  find('[data-sets]').onclick = e => {
    const {edit,void:id} = e.target.dataset
    const s = sets().find(x => x.id===(edit || id))
    if (!s || [...pending.values()].some(p => targetsSet(session,p.command,s.id))) return
    if (edit) { editing = s; drawEntry() }
    else ask('Remove set '+s.setNumber+'?', 'It won’t count toward your totals. This can’t be undone.', 'Remove set',() => {
      if (editing===s) { editing = null; drawEntry() }
      return send(setCommand(session,s.occurrenceId,null,false,s))
    })
  }
  // The session-specific key keeps retries separate across accounts and tabs.
  const account = ctx.account?.accountId
  const storageKey = account && pendingSetsKey(account,session.id)
  let stored = true
  function persist() {
    if (!storageKey) return
    try {
      stored = false
      if (pending.size) sessionStorage.setItem(storageKey,JSON.stringify([...pending.values()].map(p => p.command)))
      else sessionStorage.removeItem(storageKey)
      stored = true
    } catch { alert.textContent = 'Keep this tab open until all sets save.' }
  }
  if (storageKey) {
    try {
      for (const command of JSON.parse(sessionStorage.getItem(storageKey) ?? '[]')) {
        if (canRetry(session,command)) pending.set(command[3],{command,failed:true})
      }
      persist()
    } catch { alert.textContent = 'Couldn’t recover pending sets.' }
  }
  trackUnstored(() => stored ? 0 : pending.size,ctx.signal)
  window.addEventListener('beforeunload',e => { if (pending.size) { e.preventDefault(); e.returnValue = true } },{signal:ctx.signal})
  if (session.status==='completed') return summary()
  function lockEntry(locked) {
    for (const area of [entry,find('nav'),find('[data-sets]'),find('.tr-mobile-save')]) area.inert = locked
  }
  async function refresh(minimum = session.revision) {
    const ticket = ++refreshTicket
    requiredRevision = Math.max(requiredRevision,minimum)
    if (session.status!=='completed') {
      lockEntry(true)
      find('[data-finish]').disabled = true
    }
    alert.textContent = 'Refreshing workout before you can continue…'
    drawRows()
    try {
      const current = await ctx.request(path(session))
      if (ticket!==refreshTicket || ctx.signal.aborted) return
      if (current.id!==session.id || !Array.isArray(current.sets) || !(current.revision>=requiredRevision))
        throw new Error('Stale workout')
      Object.assign(session,current)
    } catch (error) {
      if (ticket!==refreshTicket || ctx.signal.aborted) return
      if (error?.status===404) {
        stop()
        alert.innerHTML = 'This workout was discarded on another device. <a href="/app/workouts/">Back to workouts</a>'
        return
      }
      alert.innerHTML = 'Couldn’t refresh workout. <button>Retry refresh</button>'
      alert.querySelector('button').onclick = () => refresh()
      return
    }
    for (const [key,{command}] of pending) if (recordedAddition(session,command)) pending.delete(key)
    persist()
    requiredRevision = 0
    alert.textContent = ''
    if (session.status==='completed') {
      timer?.stop()
      return summary()
    }
    lockEntry(false)
    find('[data-finish]').disabled = false
    select(index)
  }
  async function send(command) {
    const key = command[3]
    if (requiredRevision || pending.get(key)?.failed===false) return
    pending.set(key,{command,failed:false})
    persist()
    if (session.status!=='completed') find('[data-feedback]').textContent = ''
    drawRows()
    if (session.status!=='completed' && command[2].next && command[2].occurrenceId===selected().id) drawEntry()
    let receipt
    try {
      receipt = await ctx.request(...command)
      if (!receipt?.set?.id || !targetsSet(session,command,receipt.set.id) ||
          !Number.isInteger(receipt.set.revision) || !Number.isInteger(receipt.sessionRevision)) throw new Error('Invalid set receipt')
    } catch (error) {
      if (ctx.signal.aborted || !pending.has(key)) return
      const definitive = session.status==='completed'
        ? error?.status===409 && ['session_completed','stale_revision'].includes(error.code)
        : rejected(error)
      if (definitive) {
        pending.delete(key)
        rejections.set(key,`Set change rejected. ${reason(error)} (${error.code ?? error.status})`)
        persist()
        return refresh()
      }
      pending.set(key,{command,failed:true})
      if (session.status!=='completed' && !editing && command[2].occurrenceId===selected().id) drawEntry()
      return drawRows()
    }
    if (ctx.signal.aborted) return
    pending.delete(key)
    persist()
    if (requiredRevision || !acceptSet(session,receipt)) return refresh(receipt.sessionRevision)
    if (!pending.size) alert.textContent = ''
    drawRows()
    const {set} = receipt
    if (session.status!=='completed' && command[2].next && !editing && set.occurrenceId===selected().id) drawEntry()
    if (session.status==='completed' || set.status!=='confirmed' ||
        !session.sets.some(x => x.id===set.id && x.revision===set.revision && x.status==='confirmed')) return
    find('[data-feedback]').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l5 5 11-11" pathLength="1"/></svg>Set ${h(set.setNumber)} saved`
    if (!command[2].next || set.occurrenceId!==selected().id) return
    const count = sets().filter(x => x.status==='confirmed').length
    const next = count<selected().target.setTarget ? selected() : session.occurrences[index+1]
    const nextNumber = next && Math.max(0,...session.sets.filter(x => x.occurrenceId===next.id).map(x => x.setNumber))+1
    timer?.start(next ? 'Next: '+exerciseName(next.exerciseId,ctx.names)+' · Set '+nextNumber : 'Review your sets or finish.')
  }
  function onPending(e) {
    if ('check' in e.target.dataset) return refresh()
    if (rejections.delete(e.target.dataset.discard)) return drawRows()
    const saved = pending.get(e.target.dataset.retry)
    if (saved?.failed) send(saved.command)
  }
  find('[data-pending]').onclick = onPending

  function drawEntry() {
    const o = selected(), prior = editing ?? sets().filter(s => s.status!=='voided').at(-1)
    const waiting = editing ? null : [...pending.values()].find(p => p.command[2].occurrenceId===o.id)
    const number = editing?.setNumber ?? (sets().at(-1)?.setNumber ?? 0)+1
    const mobile = find('.tr-mobile-save')
    mobile.hidden = !library.has(o.exerciseId) || number>100
    if (mobile.hidden) { entry.textContent = 'No further sets available.'; return }
    mobile.disabled = Boolean(waiting)
    mobile.textContent = waiting ? (waiting.failed?'Retry pending set above':'Saving...') : editing?'Save changes':'Confirm set'
    let kg = waiting ? waiting.command[2].weightKg : prior ? prior.weightKg : o.target.targetKg
    function stepper(key,label,field) {
      return `<div class="tr-stepper"><label for="tr-${key}">${label}</label>
        <button type="button" data-step="-1" aria-label="Decrease ${key}">−</button>
        <input id="tr-${key}" required type="number" name="${key}" ${field}>
        <button type="button" data-step="1" aria-label="Increase ${key}">+</button></div>`
    }
    entry.innerHTML = `<form id="tr-active-entry" class="tr-entry"><strong>${editing?'Edit set':'Set'} ${h(number)}${number>o.target.setTarget?' · Extra':''}</strong>
      <p data-last></p>
      ${stepper('reps','Reps',`min="${editing?1:0}" max="100" value="${h(waiting?.command[2].reps ?? prior?.reps ?? o.target.repMax)}"`)}
      ${stepper('weight','Weight (<span>'+unit+'</span>)',`min="0" step="any" value="${kg==null?'':h(displayedLoad(kg,unit))}"`)}
      <small data-load-note></small>
      <div class="tr-row"><button type="button" data-draft>Save draft</button>
      <button type="button" data-unit>Use ${unit==='kg'?'lb':'kg'}</button>${editing?'<button type="button" data-cancel>Cancel</button>':''}</div>
      <button class="tr-primary">${editing?'Save changes':'Confirm set'}</button></form>`
    const form = entry.firstChild, {reps,weight} = form.elements
    form.inert = Boolean(waiting)
    form.onclick = e => {
      const {step} = e.target.dataset
      if (!step) return
      const input = e.target.parentElement.querySelector('input')
      const increment = input===weight && unit==='kg' ? .5 : 1
      input.value = Math.min(+input.max || Infinity,Math.max(input===reps?1:0,+input.value+increment*step))
      if (input===weight) weight.oninput()
    }
    function save(draft) {
      if (requiredRevision || completionKey || !form.reportValidity()) return
      if ([...pending.values()].some(({command}) => editing?targetsSet(session,command,editing.id):command[2].occurrenceId===o.id)) {
        alert.textContent = 'Wait for the pending set or retry it before logging another.'
        return
      }
      if ((!draft && +reps.value<1) || kg==null || kg>500 || kg<0) {
        alert.textContent = 'Confirm 1–100 reps with a load of 0–500 kg.'
        ;(+reps.value<1 ? reps : weight).focus()
        return
      }
      alert.textContent = ''
      const values = { reps:+reps.value,weightKg:kg }
      send(setCommand(session,o.id,values,draft,editing))
      if (editing) { editing = null; drawEntry() }
    }
    const note = () => { form.querySelector('[data-load-note]').textContent = kg===0?'Body weight · enter added weight if needed':'' }
    weight.oninput = () => { kg = weight.value==='' ? null : canonicalLoad(weight.value,unit); note() }
    note()
    showLast()
    form.onsubmit = e => { e.preventDefault(); save(false) }
    form.querySelector('[data-draft]').onclick = () => save(true)
    form.querySelector('[data-unit]').onclick = e => {
      e.target.textContent = 'Use '+unit
      unit = unit==='kg'?'lb':'kg'
      form.querySelector('span').textContent = unit
      weight.value = kg==null ? '' : displayedLoad(kg,unit)
      showLast()
      drawRows()
    }
    const cancel = () => { editing = null; drawEntry() }
    if (editing) form.querySelector('[data-cancel]').onclick = cancel
    form.onfocusin = e => e.target.select?.()
    form.onkeydown = e => {
      if (e.isComposing) return
      if (e.key==='Escape' && editing) cancel()
      if (e.key==='Enter' && e.target.matches('input,.tr-primary')) {
        e.preventDefault()
        if (!e.repeat) save(e.shiftKey)
      }
      if (['ArrowDown','ArrowUp'].includes(e.key)) {
        const delta = e.key==='ArrowDown'?1:-1
        if (e.altKey) { e.preventDefault(); if (session.occurrences[index+delta]) select(index+delta) }
        else if (e.target===weight) {
          e.preventDefault()
          weight.value = Math.max(0,+weight.value-delta*(unit==='kg'?.5:1))
          weight.oninput()
        }
      }
    }
    if (editing) reps.focus()
  }
  function showLast() {
    const prior = lastSet(history,selected().exerciseId,session.id)
    if (prior) find('[data-last]').textContent = 'Last time: '+prior.reps+' × '+formatWeight(prior.weightKg,unit)
  }
  const finish = find('[data-finish]')
  finish.onclick = () => {
    if (requiredRevision || finish.disabled) return
    if (pending.size) { alert.textContent = 'Save all pending sets before finishing.'; return }
    if (completionKey) return complete()
    const diff = computeWorkoutDiff(session)
    ask(diff.confirmed?'Finish workout?':'No sets confirmed',
      diff.confirmed ? counted(diff.confirmed,'confirmed set')+'. '+(diff.remaining ? counted(diff.remaining,'planned set')+' still unlogged.' : 'Everything planned is logged.') :
        (untouched()?'Started by accident? Discard it and nothing is saved. Or save':'This will save')+
        ' an empty workout in your history. Draft and removed sets won’t count.',
      diff.confirmed?'Finish workout':'Save empty workout',complete,untouched())
  }
  const abandon = find('[data-abandon]')
  let discardKey
  abandon.onclick = () => discardKey ? discard() :
    ask('Discard this workout?','Nothing has been logged. It won’t appear in your history, and you can start again any time.','Discard workout',discard)
  async function discard() {
    if (!untouched() || abandon.disabled) return
    discardKey ??= crypto.randomUUID()
    abandon.disabled = finish.disabled = true
    lockEntry(true)
    try {
      await ctx.request(path(session)+'/discard','POST',{},discardKey)
      stop()
      ctx.navigate('workouts')
    } catch (error) {
      if (ctx.signal.aborted) return
      abandon.disabled = false
      if (rejected(error)) {
        rejections.set(discardKey,`Workout not discarded. ${reason(error)} (${error.code ?? error.status})`)
        discardKey = undefined
        return refresh()
      }
      // It may be gone already, so nothing can be logged until the answer is known.
      alert.textContent = 'Discard unconfirmed. Choose Discard workout again to confirm.'
    }
  }
  async function complete() {
    if (requiredRevision || pending.size || finish.disabled) return
    completionKey ??= crypto.randomUUID()
    finish.disabled = true
    abandon.hidden = true
    lockEntry(true)
    try {
      const result = await ctx.request(path(session)+'/complete','POST',{expectedRevision:session.revision},completionKey)
      timer?.stop()
      Object.assign(session,result)
      summary()
    } catch (error) {
      if (ctx.signal.aborted) return
      if (rejected(error)) {
        rejections.set(completionKey,`Finish rejected. ${reason(error)} (${error.code ?? error.status})`)
        completionKey = undefined
        return refresh()
      }
      alert.textContent = 'Finish unconfirmed. Retry to confirm, or reload to check for changes.'
      finish.disabled = false
    }
  }
  tick()
  clock = setInterval(tick,1000)
  ctx.signal.addEventListener('abort',stop,{once:true})
  const incomplete = session.occurrences.findIndex(o =>
    session.sets.filter(s => s.occurrenceId===o.id && s.status==='confirmed').length<o.target.setTarget)
  const recovery = session.occurrences.findIndex(o => [...pending.values()].some(({command}) =>
    command[2].occurrenceId===o.id || session.sets.some(s => s.occurrenceId===o.id && targetsSet(session,command,s.id))))
  select(recovery<0?Math.max(0,incomplete):recovery)
  if (note) find('[data-feedback]').textContent = note
  ctx.get(historyPath()).then(result => {
    if (ctx.signal.aborted || session.status==='completed') return
    history = result.items
    showLast()
  }).catch(() => {})
}
