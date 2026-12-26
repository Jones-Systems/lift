import { escape as h, displayedLoad, canonicalLoad } from './charts.mjs'
import { catalog } from './exercises.mjs'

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

export async function plans(root,ctx) {
  const [{ items },library] = await Promise.all([ctx.get('/v1/plans'),catalog(ctx)])
  const available = library.filter(x => !x.retired)
  const names = new Map(library.map(x => [x.id,x.name]))
  root.innerHTML = '<div class="tr-split"><section class="tr-stack"></section><section class="tr-card">Choose or create a plan.</section></div>'
  const list = root.querySelector('section'), panel = root.querySelector('.tr-card')
  let dirty = false, busy = false
  function menu() {
    list.innerHTML = '<button class="tr-primary">Create plan</button><button data-exercises>Exercises</button>' + [false,true].map(archived =>
      '<h2>'+(archived?'Archived':'Active')+'</h2>'+ (items.map((p,i) => Boolean(p.archived)===archived ?
        `<button data-plan="${i}">${h(p.name)} · ${h(p.minutes)} min</button>` : '').join('') || '<p>No plans</p>')).join('')
  }
  menu()
  list.onclick = e => {
    if (busy || !e.target.matches('button') || (dirty && !confirm('Discard unsaved changes?'))) return
    if (e.target.hasAttribute('data-exercises')) ctx.navigate('exercises')
    else edit(items[e.target.dataset.plan])
  }
  function edit(source, duplicate = false) {
    dirty = false
    const plan = duplicate ? null : source
    const draft = planDraft(source,duplicate)
    if (plan?.archived) {
      panel.innerHTML = `<h2>${h(plan.name)}</h2><p>Archived · This can’t be undone.</p>
        ${plan.items.map(x => '<p>'+h(names.get(x.exerciseId) ?? x.exerciseId)+'</p>').join('')}
        <button>Duplicate into new plan</button>`
      panel.querySelector('button').onclick = () => edit(plan,true)
      return
    }
    const options = available.map(x => `<option value="${h(x.id)}">${h(x.name)}${x.id.startsWith('cx_')?' · Yours':''}</option>`).join('')
    panel.innerHTML = `<form class="tr-stack"><h2>${plan?'Edit':'New'} plan</h2>
      <label>Name<input required maxlength="100" name="name" value="${h(draft.name)}"></label>
      <label>Minutes<input required type="number" name="minutes" min="5" max="180" value="${h(draft.minutes)}"></label>
      <div class="tr-stack" data-items></div>
      <label>Movement<select name="add">${options}</select></label>
      <button type="button" data-add>Add movement</button>
      <div class="tr-row"><button class="tr-primary">Save plan</button><button type="button" data-discard>Discard</button>
      ${plan ? '<button type="button" data-archive>Archive</button>' : ''}</div><p role="alert"></p></form>`
    const form = panel.querySelector('form'), rows = form.querySelector('[data-items]'), alert = form.querySelector('p')
    function draw() {
      rows.innerHTML = draft.items.map((x,i) => `<fieldset data-i="${i}"><legend>${i+1}. ${h(names.get(x.exerciseId) ?? x.exerciseId)}</legend>
        <select required aria-label="Movement ${i+1}" name="exerciseId">${available.some(a => a.id===x.exerciseId)?'':'<option value="">Retired · Swap or remove</option>'}${options}</select>
        <div class="tr-fields">${[['setTarget','Sets',20],['repMin','Min reps',100],['repMax','Max reps',100],['targetKg','Load '+ctx.unit,displayedLoad(500,ctx.unit)]].map(([key,label,max]) =>
          `<label>${label}<input type="number" required name="${key}" min="${key==='targetKg'?0:1}" max="${max}" step="${key==='targetKg'?'any':1}" value="${h(key==='targetKg'?displayedLoad(x[key],ctx.unit):x[key])}"></label>`).join('')}</div>
        <div class="tr-row"><button type="button" data-action="up">Move up</button><button type="button" data-action="down">Move down</button>
        <button type="button" data-action="remove">Remove</button></div></fieldset>`).join('')
      rows.querySelectorAll('select').forEach((select,i) => { select.value = draft.items[i].exerciseId })
    }
    draw()
    form.oninput = e => {
      dirty = true
      const { name,value } = e.target, row = e.target.closest('fieldset')
      if (!row) {
        if (name==='name' || name==='minutes') draft[name] = name==='name' ? value : Number(value)
        return
      }
      const item = draft.items[row.dataset.i]
      if (name==='exerciseId') { item.exerciseId = value; item.id = crypto.randomUUID(); draw() }
      else item[name] = value === '' ? '' : name==='targetKg' ? canonicalLoad(value,ctx.unit) : Number(value)
    }
    rows.onclick = e => {
      const action = e.target.dataset.action
      if (!action) return
      const i = +e.target.closest('fieldset').dataset.i
      if (action==='remove') draft.items.splice(i,1)
      else reorder(draft.items,i,i+(action==='up'?-1:1))
      dirty = true
      draw()
    }
    form.querySelector('[data-add]').onclick = () => {
      const choice = available.find(x => x.id === form.elements.add.value)
      if (!choice || draft.items.length>=50) { alert.textContent = 'Choose an available exercise. Limit 50 movements.'; return }
      draft.items.push(newItem(choice))
      dirty = true
      draw()
    }
    form.querySelector('[data-discard]').onclick = () => edit(plan)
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
        if (plan) items[items.indexOf(plan)] = result
        else items.push(result)
        menu()
        edit(result)
      } catch (error) {
        alert.textContent = error.status === 409 ? 'Plan changed. Review the latest version before saving.' : 'Save unconfirmed. Your edits are still here.'
        if (plan) {
          try {
            const latest = await ctx.request('/v1/plans/'+encodeURIComponent(plan.id))
            if (latest.revision !== plan.revision) {
              items[items.indexOf(plan)] = latest
              menu()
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
