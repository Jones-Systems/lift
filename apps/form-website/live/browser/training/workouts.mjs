import { canonicalLoad, displayedLoad, escape as h } from './charts.mjs'
import { sessionDetails, setLabel } from './calendar.mjs'
import { constraints, cueEditor, customPath, exerciseName } from './exercises.mjs'
import { dashboard } from './home.mjs'
import { play } from '../motion/motion.mjs'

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
  node.innerHTML = `<h3>Rest</h3><strong role="timer"></strong><progress aria-label="Rest remaining"></progress>
    <div class="tr-row">${[60,90,120,180].map(n => `<button value="${n}">${n}s</button>`).join('')}</div>
    <div class="tr-row"><button value="extend">+15s</button><button value="pause">Pause</button><button value="skip">Skip</button></div><span role="status"></span>`
  const timer = node.querySelector('strong'), progress = node.querySelector('progress'), status = node.querySelector('span')
  function tick() {
    const s = state ? Math.ceil(remainingMs(state)/1000) : seconds
    timer.textContent = Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
    progress.max = state?.duration || seconds
    progress.value = s
    node.querySelector('[value=pause]').textContent = state?.pausedMs != null ? 'Resume' : 'Pause'
    const text = state && !s ? 'Rest is over' : ''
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
  return { start() { state = createRestTimerState(seconds); tick() }, stop }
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
  async function start(plan,resume) {
    if (busy) return
    busy = true
    try {
      if (!keys.has(plan.id)) keys.set(plan.id,crypto.randomUUID())
      const session = resume ? await ctx.request(path(plan)) : (await ctx.request(base,'POST',
        {planId:plan.id,expectedPlanRevision:plan.revision,ifNoneActive:true},keys.get(plan.id))).session
      ctx.load(root,async () => {
        const own = session.occurrences.some(o => o.exerciseId.startsWith('cx_'))
        const global = session.occurrences.some(o => !o.exerciseId.startsWith('cx_'))
        const [standard,frozen] = await Promise.all([global ? ctx.get('/v1/exercises') : {items:[]},
          own ? ctx.get(customPath(session.id)) : {items:[]}])
        const items = [...standard.items.filter(x => !x.id.startsWith('cx_')),...frozen.items]
        const scoped = {...ctx,names:new Map(items.map(x => [x.id,x.name]))}
        logger(root,scoped,session,new Map(items.map(x => [x.id,x])))
      })
    } catch {
      root.querySelector('[role=alert]')?.remove()
      root.insertAdjacentHTML('afterbegin','<p role="alert">Couldn’t open workout. Try again.</p>')
    } finally { busy = false }
  }
  return start
}

export function workouts(root,ctx) {
  dashboard(root,ctx,'workouts',workoutStarter(root,ctx))
}

function logger(root,ctx,session,library) {
  const settings = ctx.config.workouts?.session ?? {}
  const pending = new Map(), rejections = new Map()
  let requiredRevision = 0, refreshTicket = 0
  let index = 0, editing, unit = ctx.unit, completionKey
  root.innerHTML = `<h2>${h(session.planSnapshot.name)}</h2><div class="tr-session">
    <nav aria-label="Movements"></nav><section class="tr-card"><div data-heading></div>
    <div data-sets></div><div data-entry></div>
    <small>Enter confirms · Shift+Enter saves a draft · Only confirmed sets count toward your stats.</small>
    <div data-pending></div><p role="alert" id="workout-status"></p><button data-finish aria-describedby="workout-status">Finish workout</button></section>
    <aside class="tr-stack"><div class="tr-card tr-rest"></div><div class="tr-card" data-cues></div></aside></div>`
  const find = selector => root.querySelector(selector)
  const rest = find('.tr-rest'), cues = find('[data-cues]'), entry = find('[data-entry]')
  let alert = find('[role=alert]')
  rest.hidden = settings.showRestTimer===false
  cues.hidden = settings.showCues===false
  const timer = rest.hidden || session.status==='completed' ? null : restTimer(rest,ctx)
  const selected = () => session.occurrences[index]
  const sets = () => session.sets.filter(s => s.occurrenceId===selected().id).sort((a,b) => a.setNumber-b.setNumber)
  const name = o => h(exerciseName(o.exerciseId,ctx.names))
  function select(i) {
    index = i
    editing = null
    const o = selected(), exercise = library.get(o.exerciseId)
    find('nav').innerHTML = session.occurrences.map((x,n) =>
      `<button data-index="${n}" aria-current="${n===i}">${n+1}. ${name(x)}</button>`).join('')
    find('[data-heading]').innerHTML = `<h3>${name(o)}</h3><p>${h(o.target.setTarget)} sets · ${h(o.target.repMin)}–${h(o.target.repMax)} reps · ${h(exercise?.loadLabel)}</p>
      ${exercise ? constraints(exercise) : '<p>Movement unavailable. Check safety notes before logging.</p>'}`
    if (!cues.hidden) {
      cues.replaceChildren()
      const panel = document.createElement('div')
      cues.append(panel)
      if (exercise?.id.startsWith('cx_')) panel.innerHTML = '<h3>Your cues</h3>'+exercise.cues.map(c => '<p>'+h(c)+'</p>').join('')
      else if (exercise) cueEditor(panel,ctx,exercise)
    }
    drawRows()
    drawEntry()
  }
  find('nav').onclick = e => { if (e.target.dataset.index) select(+e.target.dataset.index) }

  function pendingRows() {
    const check = session.status==='completed' && !requiredRevision ? ' <button data-check>Check save</button>' : ''
    return [...pending].map(([key,{command,failed}]) => {
      const status = failed ? `Save unconfirmed. <button data-retry="${h(key)}">Retry save</button>` : 'Saving…'+check
      return `<p>${h(command[2].reps ?? 'Remove')} · ${status}</p>`
    }).join('') +
      [...rejections].map(([key,reason]) => `<p role="alert">${h(reason)} <button data-discard="${h(key)}">Discard</button></p>`).join('')
  }
  function summary() {
    root.innerHTML = '<p role="alert"></p><div data-pending>'+pendingRows()+'</div>'+
      '<section class="tr-card"><h2>Workout finished</h2>'+sessionDetails(session,ctx,ctx.names)+
      '<button data-nav="home">Done</button><button data-nav="reports">See progress</button></section>'
    find('details').open = true
    find('[data-pending]').onclick = onPending
    alert = find('[role=alert]')
  }
  function drawRows(fresh) {
    if (session.status==='completed') {
      if (!requiredRevision) return summary()
    } else {
      find('[data-sets]').innerHTML = requiredRevision ? '' : sets().map(s => `<div class="tr-row"${s.id===fresh?' data-fresh':''}>${setLabel(s,unit)}
        ${s.status==='voided' ? '' : `<button data-edit="${h(s.id)}">Edit</button><button data-void="${h(s.id)}">Remove</button>`}</div>`).join('')
      // A set you confirm comes up out of the form you typed it in. It is already saved, and can be edited while it moves.
      if (fresh) play(find('[data-fresh]'),[{transform:'translateY(100%)',opacity:.3},{transform:'none',opacity:1}],{ms:280,keep:true})
    }
    find('[data-pending]').innerHTML = pendingRows()
  }
  find('[data-sets]').onclick = e => {
    const {edit,void:id} = e.target.dataset
    const s = sets().find(x => x.id===(edit || id))
    if (!s || [...pending.values()].some(p => targetsSet(session,p.command,s.id))) return
    if (edit) { editing = s; drawEntry() }
    else if (confirm('Remove set '+s.setNumber+'? It won’t count toward your totals. This can’t be undone.')) {
      if (editing===s) { editing = null; drawEntry() }
      send(setCommand(session,s.occurrenceId,null,false,s))
    }
  }
  // The session-specific key keeps retries separate across accounts and tabs.
  const account = ctx.account?.accountId
  const storageKey = account && 'form.pending.'+account+'.'+session.id
  function persist() {
    if (!storageKey) return
    try {
      if (pending.size) sessionStorage.setItem(storageKey,JSON.stringify([...pending.values()].map(p => p.command)))
      else sessionStorage.removeItem(storageKey)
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
  if (account) document.querySelector('#exit')?.addEventListener('click',() => {
    try { sessionStorage.removeItem(storageKey) }
    catch { alert.textContent = 'Storage unavailable.' }
  },{ capture:true,signal:ctx.signal })
  window.addEventListener('beforeunload',e => { if (pending.size) { e.preventDefault(); e.returnValue = true } },{signal:ctx.signal})
  if (session.status==='completed') return summary()
  function lockEntry(locked) {
    for (const area of [entry,find('nav'),find('[data-sets]')]) area.inert = locked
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
    } catch {
      if (ticket!==refreshTicket || ctx.signal.aborted) return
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
    drawRows()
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
      return drawRows()
    }
    if (ctx.signal.aborted) return
    pending.delete(key)
    persist()
    if (session.status!=='completed' && command[2].status==='confirmed') timer?.start()
    if (requiredRevision || !acceptSet(session,receipt)) return refresh(receipt.sessionRevision)
    if (!pending.size) alert.textContent = ''
    drawRows(command[2].status==='confirmed' && receipt.set.id)
  }
  function onPending(e) {
    if ('check' in e.target.dataset) return refresh()
    if (rejections.delete(e.target.dataset.discard)) return drawRows()
    const saved = pending.get(e.target.dataset.retry)
    if (saved?.failed) send(saved.command)
  }
  find('[data-pending]').onclick = onPending

  function drawEntry(seed) {
    const o = selected(), prior = seed ?? editing ?? sets().filter(s => s.status!=='voided').at(-1)
    const number = editing?.setNumber ?? (sets().at(-1)?.setNumber ?? 0)+1+
      [...pending.values()].filter(p => p.command[2].occurrenceId===o.id).length
    if (!library.has(o.exerciseId) || number>100) { entry.textContent = 'No further sets available.'; return }
    let kg = prior ? prior.weightKg : o.target.targetKg
    entry.innerHTML = `<form class="tr-entry"><strong>${editing?'Edit set':'Set'} ${h(number)}${number>o.target.setTarget?' · Extra':''}</strong>
      <label>Reps<input required type="number" name="reps" min="${editing?1:0}" max="100" value="${h(prior?.reps ?? o.target.repMax)}"></label>
      <label>Weight (<span>${unit}</span>)<input required type="number" name="weight" min="0" step="any" value="${kg==null?'':h(displayedLoad(kg,unit))}"></label>
      <button class="tr-primary">Confirm set</button><button type="button" data-draft>Save draft</button>
      <button type="button" data-unit>Use ${unit==='kg'?'lb':'kg'}</button>${editing?'<button type="button" data-cancel>Cancel</button>':''}</form>`
    const form = entry.firstChild, {reps,weight} = form.elements
    function save(draft) {
      if (requiredRevision || !form.reportValidity()) return
      if ((!draft && +reps.value<1) || kg==null || kg>500 || kg<0) {
        alert.textContent = 'Confirm 1–100 reps with a load of 0–500 kg.'
        ;(+reps.value<1 ? reps : weight).focus()
        return
      }
      alert.textContent = ''
      const values = { reps:+reps.value,weightKg:kg }
      send(setCommand(session,o.id,values,draft,editing))
      const next = editing ? undefined : values
      editing = null
      drawEntry(next)
    }
    weight.oninput = () => { kg = weight.value==='' ? null : canonicalLoad(weight.value,unit) }
    form.onsubmit = e => { e.preventDefault(); save(false) }
    form.querySelector('[data-draft]').onclick = () => save(true)
    form.querySelector('[data-unit]').onclick = e => {
      e.target.textContent = 'Use '+unit
      unit = unit==='kg'?'lb':'kg'
      form.querySelector('span').textContent = unit
      weight.value = kg==null ? '' : displayedLoad(kg,unit)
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
    reps.focus()
  }
  find('[data-finish]').onclick = async e => {
    if (requiredRevision || e.target.disabled) return
    if (pending.size) { alert.textContent = 'Save all pending sets before finishing.'; return }
    const diff = computeWorkoutDiff(session)
    if (!completionKey && !confirm('Finish workout? '+diff.confirmed+' confirmed sets. '+diff.remaining+' planned sets remain unlogged.')) return
    completionKey ??= crypto.randomUUID()
    e.target.disabled = true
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
      e.target.disabled = false
    }
  }
  select(0)
}
