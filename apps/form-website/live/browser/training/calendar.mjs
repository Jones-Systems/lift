import { escape as h, formatWeight } from './charts.mjs'
import { exerciseName, exerciseNames, frozenNames } from './exercises.mjs'

export const civil = (time, zone) => new Date(time).toLocaleDateString('sv-SE', { timeZone:zone })
const iso = date => date.toISOString().slice(0,10)
const shift = (day, n) => iso(new Date(Date.parse(day) + n * 86400000))
function month(day, n) {
  const d = new Date(day)
  return iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth()+n, 1)))
}

export function buildCalendarGrid(day, mode = 'calendar_month', listDays = 7) {
  if (mode === 'list') return Array.from({ length:[7,14,28].includes(listDays) ? listDays : 7 }, (_, i) => shift(day,i))
  const weekly = mode === 'calendar_week'
  const first = weekly ? day : month(day,0)
  const start = shift(first, -(new Date(first).getUTCDay()+6)%7)
  const weeks = weekly ? 1 : Math.ceil((Date.parse(month(day,1))-Date.parse(start))/604800000)
  return Array.from({ length:weeks*7 }, (_, i) => shift(start,i))
}

export const schedulePath = (from, to, zone) => '/v1/schedule?' + new URLSearchParams({ from, to, zone, include:'sessions' })
export const historyPath = before => '/v1/history?limit=20' + (before ? '&before=' + encodeURIComponent(before) : '')

/**
 * The days `datesFor` picks around today. The member's saved schedule decides which day today is and in which zone;
 * this device only supplies a first guess, so a guess on another date reads the right days again.
 */
export async function readSchedule(ctx, datesFor) {
  const guess = civil(Date.now(),ctx.zone)
  const read = dates => ctx.get(schedulePath(dates[0],dates.at(-1),ctx.zone))
  let dates = datesFor(guess), schedule = await read(dates)
  const today = schedule.today ?? guess
  if (today!==guess) schedule = await read(dates = datesFor(today))
  return { schedule, dates, today, zone:schedule.zone ?? ctx.zone }
}

// A workout belongs to the day it was finished, as in the schedule and the charts.
export const workoutDay = (session, zone) => civil(session.completedAt ?? session.startedAt,zone)

export async function workoutsSince(ctx, from) {
  const found = [], oldest = shift(from,-1)
  let before
  do {
    const page = await ctx.get(historyPath(before))
    found.push(...page.items)
    before = page.nextBefore
  } while (before && civil(found.at(-1).startedAt,ctx.zone) >= oldest)
  return found
}

// The schedule only marks planned workouts as done. Add the ones finished on any other day.
export function withWorkouts(days, sessions, zone) {
  const extra = []
  const used = new Map()
  for (const session of sessions) {
    if (!session.completedAt) continue
    const date = workoutDay(session,zone), planId = session.planId ?? session.planSnapshot.id, key = date+' '+planId
    const planned = days.filter(d => d.status==='done' && d.date===date && d.planId===planId).length
    const count = (used.get(key) ?? 0)+1
    used.set(key,count)
    if (count>planned) extra.push({date,sessionId:'w:'+session.id,planId,planName:session.planSnapshot.name,status:'done'})
  }
  return extra.length ? [...days,...extra] : days
}

export function setLabel(set, unit) {
  const label = `Set ${h(set.setNumber)} · ${h(counted(set.reps,'rep'))} · ${formatWeight(set.weightKg,unit)}`
  return (set.status === 'voided' ? `<s>${label}</s> · Removed` : label + (set.status === 'confirmed' ? ' · Confirmed' : ' · Not confirmed'))
    + (set.revision > 1 ? ` <small>${set.status === 'voided' ? 'Removed' : 'Edited'} ${h(Number.isFinite(Date.parse(set.updatedAt)) ? new Date(set.updatedAt).toLocaleString() : set.updatedAt)}</small>` : '')
}

export async function sessionList(sessions,ctx) {
  const entries = await Promise.all(sessions.map(async session => {
    const frozen = session.occurrences.some(o => o.exerciseId.startsWith('cx_')) ? await frozenNames(ctx,session.id) : null
    return sessionDetails(session,ctx,frozen)
  }))
  return entries.join('')
}

export function sessionDetails(session, ctx, frozen) {
  const confirmed = session.sets.filter(s => s.status === 'confirmed')
  const volume = confirmed.every(s => Number.isFinite(s.weightKg)) ? confirmed.reduce((sum,s) => sum + s.reps*s.weightKg,0) : null
  return `<details><summary>${h(session.planSnapshot.name)} · ${dateLabel(civil(session.startedAt,ctx.zone),true)} ·
    ${session.completedAt ? Math.round((Date.parse(session.completedAt)-Date.parse(session.startedAt))/60000)+' min' : 'Not finished'}</summary>
    <p>${counted(confirmed.length,'confirmed set')} · Volume ${volume === 0 ? '0 '+ctx.unit : formatWeight(volume,ctx.unit)}</p>
    ${session.occurrences.map(o => `<strong>${h(exerciseName(o.exerciseId,o.exerciseId.startsWith('cx_') ? frozen : ctx.names))}</strong>
    ${session.sets.filter(s => s.occurrenceId === o.id).map(s => `<p>${setLabel(s,ctx.unit)}</p>`).join('') || '<p>No sets logged</p>'}`).join('')}</details>`
}

export const counted = (n,word) => n+' '+word+(n===1?'':'s')
export const dateLabel = (date,year = false) => new Date(date).toLocaleDateString('en-US',
  {weekday:'short',month:'short',day:'numeric',year:year?'numeric':undefined,timeZone:'UTC'})

export function dayStatus(item,today) {
  if (!item) return '– Rest day'
  if (item.status==='skipped') return '– Skipped'
  if (item.status==='done') return '✓ Done'
  if (item.date<today) return '○ Planned, not done'
  return item.movedFrom ? '↗ Moved' : '○ Planned'
}

export function scheduleCommand(schedule,action,key = crypto.randomUUID()) {
  const base = '/v1/schedule/', full = '?include=sessions'
  const {revision:expectedRevision,zone} = schedule
  if (action.kind==='undo') return [base+'changes/'+encodeURIComponent(action.id)+full+'&expectedRevision='+expectedRevision,'DELETE',undefined,key]
  return [base+('template' in action?'template':'changes')+full,'template' in action?'PUT':'POST',
    {expectedRevision,zone,...action},key]
}

const timeName = time => time?.kind==='exact' ? new Date('2000-01-01T'+time.at+'Z').toLocaleTimeString('en-US',
  {hour:'numeric',minute:'2-digit',timeZone:'UTC'}) : ({morning:'Morning',afternoon:'Afternoon',evening:'Evening'})[time?.kind] ?? 'Any time'
function timeFields(time) {
  return `<label>Time<select name="kind">${['any','morning','afternoon','evening','exact'].map(kind =>
    `<option value="${kind}" ${time?.kind===kind?'selected':''}>${kind==='exact'?'Choose a time':timeName({kind})}</option>`).join('')}</select></label>
    <label ${time?.kind==='exact'?'':'hidden'}>Exact time<input type="time" name="at" ${time?.kind==='exact'?'required':''} value="${h(time?.at ?? '09:00')}"></label>`
}
function readTime(row) {
  const kind = row.querySelector('select[name=kind]').value
  return kind==='exact' ? {kind,at:row.querySelector('[name=at]').value} : {kind}
}

function planOptions(items,id) {
  return items.filter(p => !p.archived).map(p =>
    `<option value="${h(p.id)}" ${p.id===id?'selected':''}>${h(p.name)}</option>`).join('')
}

function weeklyForm(schedule,items) {
  const start = schedule.effectiveFrom>schedule.today ? schedule.effectiveFrom : schedule.today
  return `<label>Starting<input type="date" name="start" min="${schedule.today}" max="${shift(schedule.today,366)}" value="${start}" required></label>`+
    ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map((name,i) => {
      const entry = schedule.template.find(t => t.weekday===i+1)
      return `<fieldset><legend>${name}</legend><label>Workout<select name="plan"><option value="">Rest day</option>
        ${planOptions(items,entry?.planId)}</select></label>${timeFields(entry?.time)}</fieldset>`
    }).join('')
}

export function validDrop(source,date,targets,today) {
  return source?.status==='planned' && source.date>=today && date>=today && date!==source.date &&
    date<=shift(today,366) && date>=shift(source.date,-62) && date<=shift(source.date,62) &&
    !targets.some(t => t.status==='done')
}

function editor(dialog,ctx,schedule,done) {
  let busy = false, attempt, serial = 0
  const { today,zone } = schedule
  function show(title,contents,submit,label='Save') {
    ++serial
    dialog.innerHTML = `<form class="tr-stack"><h2>${h(title)}</h2>${contents}
      <p role="alert"></p><div class="tr-row">${submit?`<button class="tr-primary">${label}</button>`:''}
      <button type="button" data-close>Cancel</button></div></form>`
    dialog.setAttribute('aria-label',title)
    const form = dialog.querySelector('form')
    form.querySelector('[data-close]').onclick = () => dialog.close()
    form.onchange = e => {
      if (e.target.name==='kind') {
        const exact = e.target.closest('fieldset,form').querySelector('[name=at]')
        exact.parentElement.hidden = e.target.value!=='exact'
        exact.required = !exact.parentElement.hidden
      }
    }
    form.onsubmit = e => {
      e.preventDefault()
      if (!busy && submit) submit(form,e.submitter?.value)
    }
    if (!dialog.open) dialog.showModal()
    else form.querySelector('input,select,button')?.focus()
    return form
  }
  dialog.oncancel = e => { if (busy) e.preventDefault() }
  async function save(action,focusDate) {
    if (busy) return
    const form = dialog.querySelector('form'), alert = form.querySelector('[role=alert]')
    busy = form.inert = true
    alert.textContent = 'Saving…'
    const identity = JSON.stringify(action)
    if (attempt?.identity!==identity) attempt = {identity,command:scheduleCommand(schedule,action)}
    try {
      const result = await ctx.request(...attempt.command)
      dialog.close()
      done(focusDate,result)
    } catch (error) {
      const message = {schedule_undo_not_latest:'A weekly save or newer change prevents undo.',
        stale_revision:'Your schedule changed. Refresh before editing.',schedule_date_in_past:'This day has passed.',
        schedule_move_too_far:'Choose a date within 62 days.',schedule_date_occupied:'This date is now occupied.',
        put_back_conflict:'This session has changed or already started.'}[error.code]
      alert.textContent = message ?? (error.status>=400 && error.status<500 ? 'Couldn’t make that change. Check the date and workout.' : 'Save unconfirmed. Retry or refresh to check.')
      const reload = document.createElement('button')
      reload.type = 'button'
      reload.textContent = 'Refresh calendar'
      reload.onclick = () => { dialog.close(); ctx.invalidateCache?.(); done() }
      alert.append(' ',reload)
    } finally { busy = form.inert = false }
  }
  async function move(item,toDate) {
    const {date:fromDate,sessionId} = item
    const form = show('Move '+item.planName,'<p>Checking date…</p>')
    const ticket = serial
    try {
      const target = await ctx.request(schedulePath(toDate,shift(toDate,13),zone))
      if (ticket!==serial || !dialog.open) return
      if (target.revision!==schedule.revision) throw new Error()
      const onDay = target.days.filter(x => x.date===toDate)
      if (!validDrop(item,toDate,onDay,target.today)) {
        form.querySelector('p').textContent = 'Choose another day. Past or finished days can’t receive workouts.'
        return
      }
      const action = {kind:'move',fromDate,toDate,sessionId}
      const occupants = onDay.filter(x => x.status==='planned')
      const text = `<p>${h(item.planName)} · ${dateLabel(fromDate)} → ${dateLabel(toDate)}</p>`
      if (!occupants.length) return show('Move workout',text,() => save(action,toDate),'Move workout')
      const affected = target.days.filter(x => x.status==='planned' && x.sessionId!==sessionId)
      show('This day already has a workout',text+
        `<label><input type="radio" name="conflict" value="swap" required> Swap the two days</label>
        <p>${occupants.map(x => h(x.planName)).join(', ')} → ${dateLabel(fromDate)}</p>
        <label><input type="radio" name="conflict" value="shift"> Move this and all later workouts</label>
        <p>Starting ${dateLabel(toDate)}, each other workout moves one day later. Next two weeks:</p>
        <ul>${affected.map(x => `<li>${h(x.planName)} · ${dateLabel(x.date)} → ${dateLabel(shift(x.date,1))}</li>`).join('')}</ul>`,
        f => save({...action,onConflict:f.elements.conflict.value},toDate),'Move workout')
    } catch { form.querySelector('p').textContent = 'Couldn’t verify this date. Refresh the calendar and try again.' }
  }
  async function open(kind,date,item) {
    const source = item && {fromDate:date,sessionId:item.sessionId}
    if (kind==='move') return show('Move '+item.planName,`<label>New day<input type="date" name="day" required
      min="${[today,shift(date,-62)].sort().at(-1)}" max="${[shift(today,366),shift(date,62)].sort()[0]}"></label>`,
      f => move(item,f.elements.day.value),'Check date')
    if (kind==='skip') return show('Skip '+item.planName+'?',`<p>Only this workout on ${dateLabel(date)} will be skipped.</p>`,
      () => save({kind,...source}),'Skip workout')
    if (kind==='time') return show('Change time',timeFields(item.time),f => save({kind,...source,time:readTime(f)}))
    if (kind==='shift') return show('Shift workouts',`<p>Move every workout from ${dateLabel(date)} onward.</p>
      <label>Days later<input type="number" required min="1" max="7" value="1" name="days"></label>`,
      f => save({kind,fromDate:date,days:+f.elements.days.value}),'Shift workouts')
    if (kind==='putBack') return show('Put back',`<p>${item.status==='skipped'?'Restore':'Remove the extra workout'} · ${h(item.planName)} on ${dateLabel(date)}?</p>`,
      () => save({kind,sessionId:item.sessionId}),'Put back')
    if (kind==='undo') {
      show('Undo latest change','<p>Restoring schedule…</p>')
      return save({kind,id:schedule.changes.at(-1).id})
    }
    const loading = show('Loading plans','<p>Loading…</p>'), ticket = serial
    try {
      const {items} = await ctx.get('/v1/plans')
      if (ticket!==serial || !dialog.open) return
      if (kind==='weekly') show('Edit weekly schedule',weeklyForm(schedule,items),form => {
        const template = [...form.querySelectorAll('fieldset')].flatMap((row,i) => {
          const planId = row.querySelector('[name=plan]').value
          return planId ? [{weekday:i+1,planId,time:readTime(row)}] : []
        })
        save({template,effectiveFrom:form.elements.start.value})
      },'Save weekly schedule')
      else if (items.some(p => !p.archived)) show('Add workout · '+dateLabel(date),
        `<label>Workout<select name="plan">${planOptions(items)}</select></label>`,
        f => save({kind:'add',toDate:date,planId:f.elements.plan.value}),'Add workout')
      else show('No active plans','<a href="/app/welcome/">Build my first plan</a>')
    } catch { loading.querySelector('p').textContent = 'Couldn’t load plans. Please try again.' }
  }
  return {open,move}
}

async function dayHistory(node,ctx,sessions) {
  try {
    const names = ctx.names ?? (sessions.length ? await exerciseNames(ctx) : null)
    node.insertAdjacentHTML('beforeend',await sessionList(sessions,{...ctx,names}))
  }
  catch { node.textContent = 'Workout details unavailable' }
}

function dayCard(item,items,today) {
  const editable = item.date>=today && item.status!=='done'
  const planned = item.status==='planned'
  const resting = items.every(x => x.status==='skipped')
  return `<article class="tr-stack" data-session="${h(item.sessionId)}">
    <h3>${h(item.planName)}</h3><p>${resting?'– Rest day · Skipped':dayStatus(item,today)} · ${timeName(item.time)}
    ${item.movedFrom?' · From '+dateLabel(item.movedFrom):''}${item.added?' · One-off':''}</p>
    ${editable?`<div class="tr-row">${planned?`<button data-action="move">Move</button>
      <button data-action="time">Change time</button>
      <button data-action="skip">${items.filter(x => x.status!=='skipped').length>1?'Skip this workout':'Make this a rest day'}</button>`:''}
      ${item.added || !planned?'<button data-action="putBack">Put back</button>':''}</div>`:''}</article>`
}

export function calendar(node,ctx,settings = {}) {
  const compact = globalThis.matchMedia?.('(max-width: 42rem)')
  let mode = settings.viewMode ?? 'calendar_month', count = settings.listDays ?? 7
  let day = civil(Date.now(),ctx.zone), selected = day, opened = false, generation = 0, notice = '', weeklyRevision
  function refresh(focus = false) {
    const ticket = ++generation
    node.onclick = node.onchange = node.onkeydown = null
    const view = compact?.matches && mode==='calendar_month' ? 'calendar_week' : mode
    const list = view==='list', dates = buildCalendarGrid(day,view,count)
    ctx.load(node,async () => {
      const [schedule,sessions] = await Promise.all([ctx.get(schedulePath(dates[0],dates.at(-1),ctx.zone)),
        workoutsSince(ctx,dates[0]).catch(() => null)])
      if (generation!==ticket) return
      const {today,days,changes=[]} = schedule
      if (!opened && today && today!==day) { opened = true; selected = day = today; return refresh() }
      opened = true
      const zone = schedule.zone ?? ctx.zone, shown = withWorkouts(days,sessions ?? [],zone)
      const onDay = date => shown.filter(x => x.date===date)
      const targets = date => days.filter(x => x.date===date)
      const latest = changes.at(-1)
      const undo = latest && weeklyRevision!==schedule.revision && [latest.fromDate,latest.toDate].every(d => !d || d>=today)
      function tile(date) {
        const items = onDay(date)
        const labels = items.length ? items.map(x => x.planName+' · '+dayStatus(x,today)).join(', ') : dayStatus(null,today)
        const marks = (items.length ? items : [null]).map(item =>
          `<small ${item?.status==='planned' && date>=today?`draggable="true" data-drag="${h(item.sessionId)}"`:''}>
            ${dayStatus(item,today).slice(0,1)}<span>${dayStatus(item,today).slice(1)}</span>${item?`<span>${h(item.planName)}</span>`:''}</small>`).join('')
        return `<button data-date="${date}" aria-label="${dateLabel(date,true)} · ${h(labels)}"
          aria-pressed="${date===selected}" ${date===today?'aria-current="date"':''}>
          ${list?dateLabel(date):Number(date.slice(-2))}${marks}</button>`
      }
      node.innerHTML = `<div class="tr-stack"><div class="tr-row tr-period"><button data-step="-1" aria-label="Previous period">‹</button>
        <h2>${new Date(day).toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})}</h2>
        <button data-step="1" aria-label="Next period">›</button><button data-today>Today</button>
        <div class="tr-row">${[['calendar_month','Month'],['calendar_week','Week'],['list','List']].filter(([key]) => !compact?.matches || key!=='calendar_month').map(([key,label]) =>
          `<button data-mode="${key}" aria-pressed="${view===key}">${label}</button>`).join('')}
        ${list?`<select data-count aria-label="List length">${[7,14,28].map(n => `<option value="${n}" ${n===count?'selected':''}>${n} days</option>`).join('')}</select>`:''}</div></div>
        <div class="tr-row"><span role="status">${h(notice)}</span>${undo?`<button data-action="undo">Undo latest change · ${dateLabel(latest.fromDate ?? latest.toDate)}</button>`:''}</div>
        <div class="tr-calendar"><div class="tr-stack"><div class="${list?'tr-stack tr-list':'tr-days'}">
        ${list?'':[...'MTWTFSS'].map(d => '<b>'+d+'</b>').join('')}${dates.map(tile).join('')}</div>
          <small class="tr-key">✓ Done · ○ Planned · ↗ Moved · – Rest day</small></div>
        <section class="tr-card tr-day-panel" aria-label="Selected day"></section></div><dialog class="tr-dialog"></dialog></div>`
      const details = node.querySelector('section')
      const edit = editor(node.querySelector('dialog'),ctx,schedule,(date,result) => {
        if (result?.template) weeklyRevision = result.revision
        notice = result?.effectiveFrom ? 'Weekly schedule saved from '+dateLabel(result.effectiveFrom) : result?'Schedule updated.':''
        if (date) selected = day = date
        refresh(true)
      })
      const buttons = node.querySelectorAll('[data-date]')
      function choose(date) {
        selected = date
        for (const button of buttons) button.setAttribute('aria-pressed',String(button.dataset.date===date))
        const items = onDay(date)
        details.innerHTML = `<h2 aria-live="polite">${dateLabel(date)}</h2>
          ${items.map(x => dayCard(x,items,today)).join('') || '<p>– Rest day</p>'}
          ${date>=today && date<=shift(today,366)?`<div class="tr-row"><button data-action="add">Add workout</button>
          ${items.some(x => x.status==='planned')?'<button data-action="shift">Shift workouts</button>':''}</div>`:''}
          <button data-action="weekly">Edit weekly schedule</button>
          <button data-open="${items.length?'workouts':'plans'}">${items.length?'Open workouts':'View plans'}</button>
          <div class="tr-stack" data-history></div>`
        dayHistory(details.querySelector('[data-history]'),{...ctx,zone},sessions?.filter(s => workoutDay(s,zone)===date))
      }
      let dragging
      node.ondragstart = e => {
        dragging = days.find(x => x.sessionId===e.target.dataset.drag)
        if (!dragging) return
        e.dataTransfer.setData('text/plain',dragging.planName)
        e.dataTransfer.effectAllowed = 'move'
        for (const tile of buttons) {
          const {date} = tile.dataset
          if (validDrop(dragging,date,targets(date),today)) tile.dataset.drop = ''
        }
      }
      node.ondragend = () => { dragging = null; for (const tile of buttons) delete tile.dataset.drop }
      node.ondragover = e => { if (dragging && e.target.closest('[data-drop]')) e.preventDefault() }
      node.ondrop = e => {
        if (!dragging) return
        e.preventDefault()
        const tile = e.target.closest('[data-drop]')
        if (tile) edit.move(dragging,tile.dataset.date)
        node.ondragend()
      }
      node.onclick = e => {
        const button = e.target.closest('button'), b = button?.dataset
        if (!b) return
        if (b.date) return choose(b.date)
        if (b.open) return ctx.navigate(b.open)
        if (b.action) {
          const id = button.closest('[data-session]')?.dataset.session
          return edit.open(b.action,selected,days.find(x => x.sessionId===id))
        }
        if ('today' in b) day = today
        else if (b.mode) { mode = b.mode; day = selected }
        else if (b.step) day = view==='calendar_month'?month(day,+b.step):shift(day,+b.step*(list?count:7))
        else return
        selected = day
        refresh(true)
      }
      node.onchange = e => { if (e.target.matches('[data-count]')) { count = +e.target.value; refresh(true) } }
      node.onkeydown = e => {
        const date = e.target.dataset.date
        if (!date) return
        const delta = {ArrowRight:1,ArrowLeft:-1,ArrowUp:list?-1:-7,ArrowDown:list?1:7}[e.key]
        if (!delta && !['PageUp','PageDown'].includes(e.key)) return
        e.preventDefault()
        const next = delta ? shift(date,delta) : month(date,e.key==='PageUp'?-1:1)
        if (dates.includes(next)) node.querySelector('[data-date="'+next+'"]').focus()
        else { selected = day = next; refresh(true) }
      }
      choose(selected)
      if (focus) node.querySelector('[aria-pressed="true"][data-date]')?.focus()
    })
  }
  compact?.addEventListener('change',() => {
    const dialog = node.querySelector('dialog')
    const resize = () => { day = selected; refresh() }
    if (dialog?.open) dialog.addEventListener('close',resize,{once:true})
    else resize()
  },{signal:ctx.signal})
  refresh()
}
