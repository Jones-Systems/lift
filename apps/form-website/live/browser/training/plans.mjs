import { escape as h, displayedLoad, canonicalLoad } from './charts.mjs'
import { buildCalendarGrid, civil, dateLabel, dayStatus, schedulePath, withWorkouts, workoutsSince } from './calendar.mjs'
import { catalog, exerciseEditor, exerciseFigure } from './exercises.mjs'

export function newItem(exercise) {
  return { id:crypto.randomUUID(), exerciseId:exercise.id, setTarget:exercise.defaultSets ?? 3,
    repMin:exercise.defaultRepMin ?? 8, repMax:exercise.defaultRepMax ?? 12, targetKg:0 }
}
export function planDraft(plan, duplicate = false) {
  if (!plan) return { name:'',minutes:30,items:[] }
  return { name:duplicate ? (plan.name+' copy').slice(0,100) : plan.name, minutes:plan.minutes,
    items:plan.items.map(({id,exerciseId,setTarget,repMin,repMax,targetKg}) =>
      ({ id:duplicate ? crypto.randomUUID() : id, exerciseId,setTarget,repMin,repMax,targetKg })) }
}
export function reorder(items, from, to) {
  if (to >= 0 && to < items.length && from >= 0 && from < items.length) items.splice(to,0,...items.splice(from,1))
}
export function planCommand(plan, draft, key = crypto.randomUUID()) {
  if (!plan) return ['/v1/plans','POST',draft,key]
  const path = '/v1/plans/' + encodeURIComponent(plan.id)
  return [path + (draft ? '' : '/archive'),draft ? 'PATCH' : 'POST',{ ...draft,expectedRevision:plan.revision },key]
}

export function planSummary(plan) {
  const sets = plan.items.reduce((sum,x) => sum+x.setTarget,0)
  return plan.minutes+' min, '+plan.items.length+(plan.items.length===1?' exercise, ':' exercises, ')+sets+(sets===1?' set':' sets')
}

export function movementList(plan,library,unit) {
  return plan.items.map(x => {
    const item = library.find(e => e.id===x.exerciseId)
    const load = x.targetKg ? displayedLoad(x.targetKg,unit)+' '+unit : 'Body weight'
    return `<article class="tr-movement">${exerciseFigure(item)}<div><h3>${h(item?.name ?? 'Unavailable exercise')}</h3>
      <p>${x.setTarget} × ${x.repMin}–${x.repMax} reps · ${load}</p></div></article>`
  }).join('')
}

// An unsaved plan stays in this tab, so leaving to check an exercise or the calendar never loses it.
export function draftStore(accountId, storage = globalThis.sessionStorage) {
  const key = accountId && 'form.plan-draft.'+accountId
  const attempt = task => { try { return task() } catch { return null } }
  return {
    read:() => attempt(() => {
      const saved = key && JSON.parse(storage.getItem(key))
      return Array.isArray(saved?.draft?.items) ? saved : null
    }),
    keep:(plan,draft) => key && attempt(() => storage.setItem(key,JSON.stringify({planId:plan?.id ?? null,revision:plan?.revision,draft}))),
    clear:() => key && attempt(() => storage.removeItem(key))
  }
}

export async function plans(root,ctx,{editPlan,onReturn} = {}) {
  const today = civil(Date.now(),ctx.zone), week = buildCalendarGrid(today,'calendar_week')
  const [{items},library,schedule,workouts] = await Promise.all([ctx.get('/v1/plans'),catalog(ctx),
    ctx.get(schedulePath(week[0],week.at(-1),ctx.zone)).catch(() => null),workoutsSince(ctx,week[0]).catch(() => [])])
  const days = schedule && withWorkouts(schedule.days,workouts,schedule.zone ?? ctx.zone)
  const available = library.filter(x => !x.retired)
  const names = new Map(library.map(x => [x.id,x.name]))
  const next = schedule?.days.find(x => x.date>=today && x.status==='planned')
  const first = items.find(p => !p.archived && p.id===next?.planId) ?? items.find(p => !p.archived)
  root.innerHTML = '<div class="tr-stack"><section class="tr-stack" data-week></section><div class="tr-split"><section class="tr-stack" data-menu></section><section class="tr-card" data-plan-panel></section></div></div>'
  const list = root.querySelector('[data-menu]'), panel = root.querySelector('[data-plan-panel]'), header = root.querySelector('[data-week]')
  let dirty = false, busy = false
  const store = draftStore(ctx.account?.accountId)
  if (ctx.account) globalThis.document?.querySelector('#exit')?.addEventListener('click',store.clear,{capture:true,signal:ctx.signal})
  function unsaved() {
    const saved = store.read()
    if (!saved) return
    const source = items.find(p => p.id===saved.planId && !p.archived)
    const current = source?.revision===saved.revision ? source : null
    const note = document.createElement('div')
    note.className = 'tr-card tr-mat'
    note.dataset.unsaved = ''
    note.innerHTML = `<h3>You have unsaved changes to “${h(saved.draft.name || 'New plan')}”</h3>
      ${saved.planId && !current ? '<p>The saved plan has changed since, so this will open as a new plan.</p>' : ''}
      <div class="tr-row"><button class="tr-primary" data-keep>Keep editing</button><button data-drop>Discard changes</button></div>`
    note.querySelector('[data-keep]').onclick = () => edit(current,false,saved.draft)
    note.querySelector('[data-drop]').onclick = () => { store.clear(); note.remove(); panel.querySelector('h2')?.focus() }
    header.before(note)
  }
  function overview(plan) {
    dirty = false
    header.hidden = false
    header.innerHTML = `<div class="tr-row tr-between"><h2>This week</h2><a href="/app/calendar/">Open calendar</a></div>`+
      (schedule?`<div class="tr-week">${week.map(date => {
        const sessions = days.filter(x => x.date===date)
        return `<div ${date===today?'aria-current="date"':''}><strong>${dateLabel(date)}</strong>
          ${sessions.map(x => `<p>${h(x.planName)}</p><small>${dayStatus(x,today)}</small>`).join('') || '<small>– Rest day</small>'}</div>`
      }).join('')}</div>`:'<p>Weekly schedule unavailable. Open the calendar to try again.</p>')
    list.innerHTML = '<div class="tr-row"><button data-new>Create plan</button><button data-exercises>Exercises</button></div>'+
      [false,true].map(archived => {
        const buttons = items.map((p,i) => Boolean(p.archived)===archived ?
          `<button data-plan="${i}" aria-pressed="${p===plan}">${h(p.name)} · ${p.minutes} min</button>`:'').join('')
        return buttons?'<h3>'+(archived?'Archived':'Your plans')+'</h3>'+buttons:''
      }).join('')
    if (!plan) {
      panel.innerHTML = '<div class="tr-mat tr-card"><h2>Make room for your first workout</h2><p>Choose your days, time and equipment to build a week that fits.</p><a href="/app/welcome/">Build my first plan</a></div>'
      header.hidden = true
      return
    }
    panel.innerHTML = `<div class="tr-mat tr-card"><small>${plan.archived?'Archived':plan===first?'Current plan':'Plan'}</small>
      <h2 tabindex="-1">${h(plan.name)}</h2><p>${planSummary(plan)}</p>
      <button class="tr-primary">${plan.archived?'Duplicate into new plan':'Edit plan'}</button>
      ${plan.archived || plan===first ? '' : '<a href="/app/calendar/">Choose its days in the calendar</a>'}</div>
      ${movementList(plan,library,ctx.unit)}`
    panel.querySelector('button').onclick = () => edit(plan,plan.archived)
  }
  list.onclick = e => {
    if (busy || !e.target.matches('button') || (dirty && !confirm('Discard unsaved changes?'))) return
    if (e.target.hasAttribute('data-exercises')) ctx.navigate('exercises')
    else if (e.target.hasAttribute('data-new')) { store.clear(); edit() }
    else { store.clear(); root.querySelector('[data-unsaved]')?.remove(); overview(items[e.target.dataset.plan]); panel.querySelector('h2').focus() }
  }
  if (editPlan) { list.hidden = true; panel.parentElement.classList.remove('tr-split'); edit(editPlan) }
  else { overview(first); unsaved() }
  function edit(source, duplicate = false, restored) {
    dirty = Boolean(restored)
    root.querySelector('[data-unsaved]')?.remove()
    const plan = duplicate ? null : source
    const draft = restored ?? planDraft(source,duplicate)
    const changed = () => { dirty = true; store.keep(plan,draft) }
    header.hidden = true
    function options() {
      return available.map(x => `<option value="${h(x.id)}">${h(x.name)}${x.id.startsWith('cx_')?' · Yours':''}</option>`).join('')
    }
    panel.innerHTML = `<form class="tr-stack"><h2>${plan?'Edit':'New'} plan</h2>
      <label>Name<input required maxlength="100" name="name" value="${h(draft.name)}"></label>
      <label>Minutes<input required type="number" name="minutes" min="5" max="180" value="${h(draft.minutes)}"></label>
      <div class="tr-stack" data-items></div>
      <label>Movement<select name="add">${options()}</select></label>
      <div class="tr-row"><button type="button" data-add>Add movement</button>
      <button type="button" data-custom>Create custom exercise</button></div>
      <div class="tr-row"><button class="tr-primary">Save plan</button><button type="button" data-discard>Discard</button>
      ${plan ? '<button type="button" data-archive>Archive</button>' : ''}</div><p role="alert"></p></form>
      <dialog class="tr-dialog" aria-label="Create custom exercise"><h2>Create custom exercise</h2><div></div><button>Cancel</button></dialog>`
    const form = panel.querySelector('form'), rows = form.querySelector('[data-items]'), alert = form.querySelector('p')
    function draw() {
      rows.innerHTML = draft.items.map((x,i) => `<fieldset data-i="${i}"><legend>${i+1}. ${h(names.get(x.exerciseId) ?? x.exerciseId)}</legend>
        <select required aria-label="Movement ${i+1}" name="exerciseId">${available.some(a => a.id===x.exerciseId)?'':'<option value="">Retired · Swap or remove</option>'}${options()}</select>
        <div class="tr-fields">${[['setTarget','Sets',20],['repMin','Min reps',100],['repMax','Max reps',100],['targetKg','Load '+ctx.unit,displayedLoad(500,ctx.unit)]].map(([key,label,max]) =>
          `<label>${label}<input type="number" required name="${key}" min="${key==='targetKg'?0:1}" max="${max}" step="${key==='targetKg'?'any':1}" value="${h(key==='targetKg'?displayedLoad(x[key],ctx.unit):x[key])}"></label>`).join('')}</div>
        <div class="tr-row"><button type="button" data-action="up">Move up</button><button type="button" data-action="down">Move down</button>
        <button type="button" data-action="remove">Remove</button></div></fieldset>`).join('')
      rows.querySelectorAll('select').forEach((select,i) => { select.value = draft.items[i].exerciseId })
    }
    // Redrawing replaces the rows, so put keyboard focus back on the same control of the moved row.
    const focusRow = (i,selector) => (rows.children[i]?.querySelector(selector) ?? form.elements.add).focus()
    draw()
    form.oninput = e => {
      const { name,value } = e.target, row = e.target.closest('fieldset')
      if (!row) {
        if (name==='name' || name==='minutes') { draft[name] = name==='name' ? value : Number(value); changed() }
        return
      }
      const item = draft.items[row.dataset.i]
      if (name==='exerciseId') { item.exerciseId = value; item.id = crypto.randomUUID(); draw(); focusRow(row.dataset.i,'select') }
      else item[name] = value === '' ? '' : name==='targetKg' ? canonicalLoad(value,ctx.unit) : Number(value)
      changed()
    }
    rows.onclick = e => {
      const action = e.target.dataset.action
      if (!action) return
      const i = +e.target.closest('fieldset').dataset.i
      const to = action==='remove' ? i : i+(action==='up'?-1:1)
      if (action==='remove') draft.items.splice(i,1)
      else reorder(draft.items,i,to)
      changed()
      draw()
      focusRow(Math.max(0,Math.min(to,draft.items.length-1)),'[data-action='+action+']')
    }
    form.querySelector('[data-add]').onclick = () => {
      const choice = available.find(x => x.id === form.elements.add.value)
      if (!choice || draft.items.length>=50) { alert.textContent = 'Choose an available exercise. Limit 50 movements.'; return }
      draft.items.push(newItem(choice))
      changed()
      draw()
    }
    const dialog = panel.querySelector('dialog')
    dialog.querySelector('button').onclick = () => dialog.close()
    form.querySelector('[data-custom]').onclick = () => {
      if (draft.items.length>=50) { alert.textContent = 'Limit 50 movements.'; return }
      exerciseEditor(dialog.querySelector('div'),ctx,{},result => {
        library.push(result)
        available.push(result)
        names.set(result.id,result.name)
        form.elements.add.innerHTML = options()
        form.elements.add.value = result.id
        draft.items.push(newItem(result))
        changed()
        draw()
        dialog.close()
        rows.lastElementChild.querySelector('select').focus()
      })
      dialog.showModal()
    }
    form.querySelector('[data-discard]').onclick = () => { store.clear(); onReturn?onReturn(plan):overview(plan ?? first) }
    form.elements.namedItem('name').focus()
    let previous, key
    async function save(archive) {
      if (busy) return
      if (archive && !confirm('Archive this plan? This can’t be undone. You can duplicate it later.')) return
      if (!archive && (!draft.items.length || draft.items.some(x => x.repMin > x.repMax))) {
        alert.textContent = 'Add a movement and check each rep range.'
        return
      }
      const data = archive ? null : structuredClone(draft)
      if (previous !== JSON.stringify(data)) { previous = JSON.stringify(data); key = crypto.randomUUID() }
      busy = form.inert = true
      try {
        const result = await ctx.request(...planCommand(plan,data,key))
        store.clear()
        if (plan) items[items.indexOf(plan)] = result
        else items.push(result)
        if (onReturn) onReturn(result)
        else ctx.load(root,() => plans(root,ctx))
      } catch (error) {
        alert.textContent = error.status === 409 ? 'Plan changed. Review the latest version before saving.' : 'Save unconfirmed. Your edits are still here.'
        if (plan) {
          try {
            const latest = await ctx.request('/v1/plans/'+encodeURIComponent(plan.id))
            if (latest.revision !== plan.revision) {
              items[items.indexOf(plan)] = latest
              list.querySelector('[data-plan="'+items.indexOf(latest)+'"]')?.replaceChildren(latest.name)
              alert.textContent += ' Reopen the plan to see the saved version.'
            }
          } catch { alert.textContent += ' Couldn’t check the saved version.' }
        }
      } finally { busy = form.inert = false }
    }
    form.onsubmit = e => { e.preventDefault(); save(false) }
    if (plan) form.querySelector('[data-archive]').onclick = () => save(true)
  }
}
