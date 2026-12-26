import { escape as h } from './charts.mjs'

const custom = '/v1/me/custom-exercises'
export const customPath = sessionId => custom + (sessionId ? '?sessionId=' + encodeURIComponent(sessionId) : '')
export const exerciseName = (id,names) => names?.get(id) ?? (id.startsWith('cx_') ? 'Custom exercise' : id)

export async function frozenNames(ctx,sessionId) {
  try {
    const { items } = await ctx.get(customPath(sessionId))
    return new Map(items.map(x => [x.id,x.name]))
  } catch {
    return new Map()
  }
}

export async function catalog(ctx, sessionId) {
  const [standard, own] = await Promise.all([ctx.get('/v1/exercises'),ctx.get(customPath(sessionId))])
  // The shared catalog also projects custom exercises, without their editable defaults.
  return [...standard.items.filter(item => !item.id.startsWith('cx_')),...own.items]
}

export function customCommand(item, fields, key = crypto.randomUUID()) {
  const path = custom + (item ? '/' + encodeURIComponent(item.id) : '')
  if (!item) return [path,'POST',fields,key]
  return [path + (fields ? '' : '/retire'),fields ? 'PATCH' : 'POST',
    { ...fields, expectedRevision:item.revision },key]
}

export function constraints(exercise) {
  return [...(exercise.requiredConstraints ?? []), ...(exercise.cues ?? []).filter(c => c.required)]
    .map(c => '<p><strong>Required</strong> · '+h(c.text)+'</p>').join('')
    + (exercise.safetyNotes ? '<p><strong>Your safety notes</strong> · '+h(exercise.safetyNotes)+'</p>' : '')
}

export function cuePatch(prefs, rows) {
  const mutable = prefs.availableCues.filter(c => !c.required && !prefs.requiredConstraints.some(x => x.id === c.id))
  const valid = rows.filter(r => mutable.some(c => c.id === r.id))
  const ids = test => valid.filter(test).map(r => r.id)
  const kept = ids(r => r.keep), primary = ids(r => r.keep && r.star)
  if (primary.length > 2) throw new Error('Star up to two visible cues.')
  return { expectedRevision:prefs.revision, kept, order:kept, rejected:ids(r => !r.keep),
    replacementRequested:ids(r => r.replace), primary }
}

export function cueEditor(node, ctx, exercise) {
  const path = '/v1/exercises/' + encodeURIComponent(exercise.id) + '/cue-preferences'
  ctx.load(node, async () => {
    const prefs = await ctx.request(path)
    const ids = [...new Set([...(prefs.primary ?? []),...prefs.order,...prefs.availableCues.map(c => c.id)])]
    const cues = ids.map(id => prefs.availableCues.find(c => c.id===id))
      .filter(c => c && !c.required && !prefs.requiredConstraints.some(x => x.id === c.id))
    node.innerHTML = `<h3>Cues</h3>${cues.filter(c => prefs.kept.includes(c.id)).map(c => prefs.primary?.includes(c.id)
      ? '<p><strong>★ '+h(c.text)+'</strong></p>' : '<p>'+h(c.text)+'</p>').join('')}
      <details><summary>Edit cues</summary><form>${cues.map(c => `<fieldset data-id="${h(c.id)}"><legend>${h(c.text)}</legend>
      <div class="tr-row">${[['keep','Show',prefs.kept],['star','Star',prefs.primary],['replace','Suggest another',prefs.replacementRequested]].map(([name,label,values]) =>
        `<label><input name="${name}" type="checkbox" ${values?.includes(c.id)?'checked':''}> ${label}</label>`).join('')}
      <button type="button" data-up>Move up</button><button type="button" data-down>Move down</button></div></fieldset>`).join('')}
      <button>Save cues</button><p role="alert"></p></form></details>`
    const form = node.querySelector('form')
    form.onclick = e => {
      const row = e.target.closest('fieldset')
      if (e.target.hasAttribute('data-up')) row.previousElementSibling?.before(row)
      if (e.target.hasAttribute('data-down') && row.nextElementSibling?.matches('fieldset')) row.nextElementSibling.after(row)
    }
    form.onsubmit = async e => {
      e.preventDefault()
      try {
        const body = cuePatch(prefs,[...form.querySelectorAll('fieldset')].map(row => ({
          id:row.dataset.id, keep:row.querySelector('[name=keep]').checked, star:row.querySelector('[name=star]').checked,
          replace:row.querySelector('[name=replace]').checked })))
        await ctx.request(path,'PATCH',body)
        cueEditor(node,ctx,exercise)
      } catch (error) { form.querySelector('p').textContent = error.message || 'Couldn’t save. Try again.' }
    }
  })
}

const fields = [
  ['name','Name'],['loadLabel','Load label'],['movementPattern','Movement pattern'],
  ['muscleGroups','Muscles, comma separated'],['equipment','Equipment, comma separated'],
  ['description','Description'],['safetyNotes','Your safety notes'],['defaultSets','Usual sets',20],
  ['defaultRepMin','Minimum reps',100],['defaultRepMax','Maximum reps',100],['cues','Your cues, one per line']
]
export function exerciseForm(item = {}) {
  const data = { loadLabel:'Weight',defaultSets:3,defaultRepMin:8,defaultRepMax:12,...item }
  return `<form class="tr-stack">${fields.map(([name,label,max]) => {
    const value = data[name]
    const text = h(Array.isArray(value) ? value.map(v => v.text ?? v).join(name==='cues'?'\n':', ') : value)
    return `<label>${label}${['description','safetyNotes','cues'].includes(name) ?
      `<textarea name="${name}">${text}</textarea>` :
      `<input name="${name}" value="${text}" ${max ? `type="number" min="1" max="${max}" required` :
        ['name','loadLabel'].includes(name) ? 'required maxlength="200"' : ''}>`}</label>`
  }).join('')}<button class="tr-primary">Save exercise</button>${item.id ? '<button type="button">Retire exercise</button>' : ''}
  <p role="alert"></p></form>`
}

export function exerciseFields(data) {
  const body = Object.fromEntries(fields.map(([name,,max]) => {
    const raw = data.get(name).trim()
    if (['muscleGroups','equipment','cues'].includes(name))
      return [name,raw.split(name==='cues'?'\n':',').map(s => s.trim()).filter(Boolean)]
    return [name,max ? Number(raw) : name==='movementPattern' && !raw ? null : raw]
  }))
  if (body.defaultRepMin > body.defaultRepMax) throw new Error('Minimum reps must be at most maximum reps.')
  return body
}

export async function exercises(root,ctx) {
  const all = await catalog(ctx)
  root.innerHTML = `<div class="tr-split"><section class="tr-stack"><h2>Exercises</h2>
    <label>Search exercises<input type="search" placeholder="Name, muscle or equipment"></label>
    <button class="tr-primary">Create exercise</button><output></output><div class="tr-stack"></div></section>
    <section class="tr-card">Select an exercise to see its cues.</section></div>`
  const input = root.querySelector('input'), list = root.querySelector('section div'), panel = root.querySelector('.tr-card')
  function search() {
    const q = input.value.trim().toLowerCase()
    const matches = all.filter(x => [x.name,x.equipment,x.muscleGroups,x.movementPattern].join(' ').toLowerCase().includes(q))
    root.querySelector('output').textContent = matches.length ? matches.length+(matches.length===1?' exercise':' exercises') : 'No matching exercises'
    list.innerHTML = matches.map((x,i) => `<button data-index="${i}">${h(x.name)} · ${x.id.startsWith('cx_')?'Yours':'Form'}${x.retired?' · Retired':''}</button>`).join('')
    list.onclick = e => { if (e.target.dataset.index) open(matches[e.target.dataset.index]) }
  }
  function open(item) {
    panel.innerHTML = '<h2 tabindex="-1">'+h(item?.name || 'New exercise')+'</h2>'
    panel.querySelector('h2').focus()
    if (item?.id && !item.id.startsWith('cx_')) {
      panel.insertAdjacentHTML('beforeend',constraints(item)+'<div></div><button>Make my own version</button>')
      panel.querySelector('button').onclick = () => open({ name:item.name,loadLabel:item.loadLabel,cues:item.cues.filter(c => !c.required) })
      cueEditor(panel.querySelector('div'),ctx,item)
      return
    }
    if (item?.retired) { panel.insertAdjacentHTML('beforeend','<p>Retired · Past workouts are preserved.</p>'); return }
    panel.insertAdjacentHTML('beforeend',exerciseForm(item))
    const form = panel.querySelector('form')
    let last, key, saving = false
    async function save(retire) {
      if (saving || (retire && !confirm('Retire this exercise? You can’t add it to new plans. Past workouts stay.'))) return
      saving = true
      try {
        const body = retire ? null : exerciseFields(new FormData(form))
        if (last !== JSON.stringify(body)) { last = JSON.stringify(body); key = crypto.randomUUID() }
        const result = await ctx.request(...customCommand(item?.id ? item : null,body,key))
        const i = all.findIndex(x => x.id===result.id)
        if (i<0) all.push(result)
        else all[i] = result
        search()
        if (panel.contains(form)) open(result)
      } catch (error) { form.querySelector('[role=alert]').textContent = error.message || 'Couldn’t save. Try again.' }
      finally { saving = false }
    }
    form.onsubmit = e => { e.preventDefault(); save(false) }
    const retire = form.querySelector('[type=button]')
    if (retire) retire.onclick = () => save(true)
  }
  root.querySelector('button').onclick = () => open({ name:input.value.trim() })
  input.oninput = search
  search()
}
