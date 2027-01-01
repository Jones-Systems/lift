import { civil, historyPath } from './calendar.mjs'
import { canonicalLoad, dayLabel, displayedLoad, escape as h, formatWeight } from './charts.mjs'
import { catalog, exerciseName, frozenNames } from './exercises.mjs'
import { setCommand } from './workouts.mjs'

const pageSize = 8
const monthLabel = month => dayLabel(month+'-01',{ month:'long', year:'numeric' })
const shortDate = day => dayLabel(day,{ weekday:'short', month:'short', day:'numeric' })
const planKey = item => item.planId ?? item.planSnapshot.id
const reps = set => set.reps ?? set.performance?.reps

export function matches(session, filters, zone) {
  return (!filters.month || civil(session.startedAt,zone).startsWith(filters.month)) &&
    (!filters.plan || planKey(session) === filters.plan) &&
    (!filters.exercise || session.occurrences.some(o => o.exerciseId === filters.exercise))
}

function duration(item) {
  if (!item.completedAt) return 'In progress'
  return Math.round((Date.parse(item.completedAt)-Date.parse(item.startedAt))/60000)+' min'
}

export function historyList(sessions, zone, selected) {
  let month
  return sessions.map(session => {
    const day = civil(session.startedAt,zone)
    const heading = month !== day.slice(0,7)
    month = day.slice(0,7)
    const sets = session.sets.filter(set => set.status === 'confirmed')
    const summary = sets.slice(0,3).map(s => reps(s) ?? 'Practice').join(' · ') || 'No confirmed sets'
    return `${heading ? `<h2>${monthLabel(month)}</h2>` : ''}
      <button data-session="${h(session.id)}" aria-current="${selected === session.id}">
        <span>${shortDate(day)}</span><strong>${h(session.planSnapshot.name)}</strong>
        <span>${duration(session)}</span><span>${h(summary)}${sets.length > 3 ? ' …' : ''}</span></button>`
  }).join('')
}

function loadLabel(set,unit) {
  const load = set.performance?.load
  if (load?.state === 'knownValue') return h(`${load.value} ${load.unit} (${load.basis})`)
  if (load?.state === 'notApplicable') return h(load.reason)
  return formatWeight(set.weightKg,unit)
}

function setRow(set,ctx) {
  const removed = set.status === 'voided'
  const status = removed ? 'Removed' : set.status === 'confirmed' ? 'Confirmed' : 'Draft'
  const edit = set.revision > 1 ? `<small>${removed ? 'Removed' : 'Edited'} ${h(new Date(set.updatedAt).toLocaleString('en-US',
    { timeZone:ctx.zone,dateStyle:'medium',timeStyle:'short' }))} · Revision ${set.revision}</small>` : ''
  const value = reps(set) == null ? 'Practice' : h(reps(set))+' reps'
  const label = `Set ${h(set.setNumber)} · ${value} · ${loadLabel(set,ctx.unit)}`
  return `<li><div>${removed ? '<s>'+label+'</s>' : label} · ${status}${edit}</div>
    ${removed || set.performance ? '' : `<button class="pill" data-edit="${h(set.id)}">Edit set ${h(set.setNumber)}</button>`}</li>`
}

export function detailMarkup(session,ctx,frozen) {
  return `<h2 tabindex="-1">${h(session.planSnapshot.name)}</h2>
    <p>${dayLabel(civil(session.startedAt,ctx.zone))} · ${duration(session)}</p>${session.occurrences.map(o => {
      const name = exerciseName(o.exerciseId,o.exerciseId.startsWith('cx_') ? frozen : ctx.names)
      const rows = session.sets.filter(set => set.occurrenceId === o.id)
      return `<h3>${h(name)}</h3>${rows.length ? '<ul>'+rows.map(set => setRow(set,ctx)).join('')+'</ul>' : '<p>No sets logged</p>'}`
    }).join('')}`
}

function editor(button,session,set,ctx,onSave) {
  const form = document.createElement('form')
  const load = displayedLoad(set.weightKg,ctx.unit)
  form.innerHTML = `<label>Reps<input required name="reps" type="number" min="1" max="100" value="${h(set.reps)}"></label>
    <label>Weight (${ctx.unit})<input required name="weight" type="number" min="0" step="any" value="${h(load)}"></label>
    <button class="tr-primary">Save changes</button><button type="button">Cancel</button><p role="alert"></p>`
  button.hidden = true
  button.after(form)
  const { reps,weight } = form.elements
  reps.focus()
  form.querySelector('[type=button]').onclick = () => { form.remove(); button.hidden = false; button.focus() }
  form.onsubmit = async event => {
    event.preventDefault()
    if (form.ariaBusy === 'true') return
    const weightKg = +weight.value === load ? set.weightKg : canonicalLoad(+weight.value,ctx.unit)
    const values = { reps:+reps.value,weightKg }
    const alert = form.querySelector('[role=alert]')
    if (weightKg > 500) { alert.textContent = 'Choose a load up to 500 kg.'; return }
    const command = setCommand(session,set.occurrenceId,values,set.status === 'draft',set)
    form.ariaBusy = 'true'
    for (const control of form.elements) control.disabled = true
    try {
      const receipt = await ctx.request(...command)
      Object.assign(set,receipt.set)
      session.revision = Math.max(session.revision,receipt.sessionRevision)
      onSave()
    } catch (error) {
      if (ctx.signal.aborted) return
      if (error.status === 422) {
        alert.textContent = 'Check the reps and weight, then save again.'
        form.ariaBusy = 'false'
        for (const control of form.elements) control.disabled = false
        reps.focus()
        return
      }
      alert.textContent = error.status === 409 ? 'This set changed. Reload to review it.' :
        'Save not confirmed. Reload to check the set before editing again.'
      const reload = document.createElement('button')
      reload.type = 'button'
      reload.textContent = 'Reload history'
      reload.onclick = () => ctx.navigate('history')
      form.append(reload)
    }
  }
}

function filter(name,label,choices) {
  return `<select class="pill" name="${name}" aria-label="${label}"><option value="">${label}</option>${
    [...choices].map(([key,value]) => `<option value="${h(key)}">${h(value)}</option>`).join('')
  }</select>`
}

export async function historyView(root,ctx) {
  const library = ctx.exercises ?? await catalog(ctx).catch(() => [])
  const names = new Map(library.map(item => [item.id,item.name]))
  const sessions = [], months = new Map(), plans = new Map(), exercises = new Map()
  const cursors = new Set()
  let before
  // Index every page so counts and combined filters also cover older workouts.
  do {
    const page = await ctx.get(historyPath(before))
    for (const session of page.items) {
      sessions.push(session)
      const month = civil(session.startedAt,ctx.zone).slice(0,7)
      months.set(month,monthLabel(month))
      const id = planKey(session)
      if (!plans.has(id)) plans.set(id,session.planSnapshot.name)
      for (const o of session.occurrences) exercises.set(o.exerciseId,exerciseName(o.exerciseId,names))
    }
    before = page.nextBefore
    if (before && cursors.has(before)) throw new Error('Repeated history cursor')
    cursors.add(before)
  } while (before)
  root.innerHTML = `<div class="report-heading"><h1 class="report-title">History</h1><a href="/app/reports/">Progress</a></div>
    <div class="history-browser"><div class="history-index">
      <form class="tr-row">${filter('month','Month',months)}${filter('exercise','Exercise',exercises)}${filter('plan','Plan',plans)}
        <button class="pill" type="reset">Clear filters</button><span role="status"></span></form>
      <div class="history-split"><div><div class="history-list"></div><button class="pill" data-more>Load more</button></div>
        <section class="history-detail"><button class="pill" data-back>Back to history</button><div data-detail></div></section>
      </div></div></div>`
  const find = selector => root.querySelector(selector)
  const form = find('form'), list = find('.history-list'), more = find('[data-more]')
  const split = find('.history-browser'), detail = find('[data-detail]')
  let limit = pageSize, filtered = sessions, selected
  function drawList() {
    find('[role=status]').textContent = filtered.length+' workout'+(filtered.length === 1 ? '' : 's')
    list.innerHTML = historyList(filtered.slice(0,limit),ctx.zone,selected?.id) ||
      (sessions.length ? 'No workouts match these filters.' : 'Your workouts will appear here.')
    more.hidden = limit >= filtered.length
    find('.history-detail').hidden = !selected
  }
  function select(session,open) {
    selected = session
    split.classList.toggle('is-open',!!open)
    drawList()
    if (!session) return
    const body = document.createElement('div')
    detail.replaceChildren(body)
    ctx.load(body,async () => {
      const frozen = session.occurrences.some(o => o.exerciseId.startsWith('cx_')) ? await frozenNames(ctx,session.id) : null
      body.innerHTML = detailMarkup(session,{...ctx,names},frozen)
      if (open && selected === session) body.querySelector('h2').focus()
      body.onclick = event => {
        const button = event.target.closest('[data-edit]')
        if (!button) return
        const existing = body.querySelector('form')
        if (existing) {
          existing.querySelector('input:enabled,button:enabled')?.focus()
          return
        }
        const set = session.sets.find(item => item.id === button.dataset.edit)
        editor(button,session,set,ctx,() => {
          if (selected === session && body.isConnected) select(session,true)
          else drawList()
        })
      }
    })
  }
  function apply(filters) {
    limit = pageSize
    filtered = sessions.filter(session => matches(session,filters,ctx.zone))
    select(filtered[0],false)
  }
  form.onchange = () => apply(Object.fromEntries(new FormData(form)))
  form.onreset = () => apply({})
  list.onclick = event => {
    const button = event.target.closest('[data-session]')
    if (button) select(filtered.find(item => item.id === button.dataset.session),true)
  }
  more.onclick = () => {
    const first = limit
    limit += pageSize
    drawList()
    list.querySelectorAll('button')[first]?.focus()
  }
  find('[data-back]').onclick = () => {
    split.classList.remove('is-open')
    list.querySelector('[aria-current=true]')?.focus()
  }
  const index = sessions.findIndex(item => '#'+encodeURIComponent(item.id) === globalThis.location?.hash)
  if (index >= 0) limit = pageSize * (1+Math.floor(index/pageSize))
  select(sessions[Math.max(0,index)],index >= 0)
}
