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

// Display names for every exercise this member can see.
export async function exerciseNames(ctx) {
  const items = ctx.exercises ?? await catalog(ctx).catch(() => [])
  return new Map(items.map(item => [item.id,item.name]))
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

// The landing page figure is a build-time asset, outside the served browser modules.
const squat = `<svg viewBox="0 0 320 168" aria-hidden="true" focusable="false"><path fill="var(--form-art-mat)" d="M24 146C19 132 62 121 150 119C226 117 296 112 305 122C313 133 291 149 216 155C142 161 30 159 24 146Z"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-trousers)" stroke-width="23" d="M151 94L127 114"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-trousers)" stroke-width="18" d="M127 114L135 139"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-trousers)" stroke-width="23" d="M156 94L198 116"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-trousers)" stroke-width="18" d="M198 116L204 139"/><path stroke-linecap="round" stroke-linejoin="round" fill="var(--form-art-trousers)" d="M136 92C136 84 146 80 158 81C168 82 172 88 170 96C168 104 158 107 149 106C140 105 136 100 136 92Z"/><rect stroke-linecap="round" stroke-linejoin="round" x="119" y="138" width="32" height="10" rx="5" fill="var(--form-art-shoe)"/><rect stroke-linecap="round" stroke-linejoin="round" x="192" y="138" width="32" height="10" rx="5" fill="var(--form-art-shoe)"/><path stroke-linecap="round" stroke-linejoin="round" fill="var(--form-art-shirt)" stroke="var(--form-art-shirt)" stroke-width="6" d="M161 49C171 44 183 45 190 51L183 89C171 95 153 96 140 91Z"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-skin)" stroke-width="9" d="M181 40L178 48"/><circle stroke-linecap="round" stroke-linejoin="round" cx="184" cy="31" r="14" fill="var(--form-art-skin)"/><path stroke-linecap="round" stroke-linejoin="round" fill="var(--form-art-shoe)" d="M170 30C170 21 177 16 186 17C193 18 197 22 198 27C191 25 184 26 178 30C176 34 175 38 173 40C171 37 170 34 170 30Z"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-shirt)" stroke-width="14" d="M176 57L188 77"/><path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="var(--form-art-skin)" stroke-width="11" d="M189 79L199 66"/><rect stroke-linecap="round" stroke-linejoin="round" x="190" y="57" width="7" height="14" rx="2" fill="var(--form-art-shoe)"/><rect stroke-linecap="round" stroke-linejoin="round" x="207" y="57" width="7" height="14" rx="2" fill="var(--form-art-shoe)"/><rect stroke-linecap="round" stroke-linejoin="round" x="196" y="62" width="12" height="4" fill="var(--form-art-shoe)"/><circle stroke-linecap="round" stroke-linejoin="round" cx="202" cy="65" r="5.5" fill="var(--form-art-skin)"/></svg>`

export function exerciseTags(item) {
  if (item.id.startsWith('cx_')) return {pattern:item.movementPattern ?? '',equipment:item.equipment ?? []}
  const groups = [
    ['Squat',/squat|leg-press/],['Hinge',/hinge|deadlift|bridge/],['Pull',/row|pull/],
    ['Push',/press|push-up|overhead/],['Core',/bird-dog|dead-bug/],['Balance',/march/]
  ]
  const label = item.loadLabel ?? ''
  const equipment = /dumbbell/i.test(label)?'Dumbbell':/whole bar/i.test(label)?'Barbell':label.split(';')[0].replace(' setting','')
  return {pattern:groups.find(([,match]) => match.test(item.id))?.[0] ?? 'Isolation',equipment:[equipment].filter(Boolean)}
}

// Decorative movement symbols. Custom movements use a neutral standing figure.
export function exerciseFigure(item) {
  const pattern = item && !item.id.startsWith('cx_') && exerciseTags(item).pattern
  const pose = item?.id==='floor-press' ? 'floor' : pattern==='Hinge' || pattern==='Pull' ? 'hinge' :
    pattern==='Push' ? 'reach' : pattern==='Core' ? 'balance' : 'stand'
  const [head,torso,arms,legs] = {
    floor:[[77,119],'M112 115L160 115','M112 98V56M134 101V56','M173 119L209 83L235 133M166 119L199 88L216 133'],
    stand:[[160,25],'M160 52V87','M137 59L130 90M183 59L190 90','M151 94L140 138M169 94L180 138'],
    reach:[[160,36],'M160 62V92','M138 63L125 45L133 20M182 63L195 45L187 20','M151 94L140 138M169 94L180 138'],
    hinge:[[202,55],'M178 66L146 86','M176 70L180 106M192 69L202 98','M145 92L130 113L127 138M151 92L176 111L175 138'],
    balance:[[157,25],'M157 52V87','M134 56L96 47M180 56L218 47','M151 94L140 138M166 94L196 98L198 127']
  }[pose]
  const [x,y] = head
  const svg = pattern==='Squat' ? squat : `<svg viewBox="0 0 320 168" aria-hidden="true">
    <ellipse cx="160" cy="141" rx="134" ry="18" fill="var(--form-art-mat)"/>
    <g stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="${legs}" stroke="var(--form-art-trousers)" stroke-width="20"/>
      <path d="${arms}" stroke="var(--form-art-skin)" stroke-width="12"/>
      <path d="${torso}" stroke="var(--form-art-shirt)" stroke-width="40"/>
      ${pose==='floor'?'<path d="M98 54H148" stroke="var(--form-art-shoe)" stroke-width="9"/>':''}
      <circle cx="${x}" cy="${y}" r="15" fill="var(--form-art-skin)"/>
      <path d="M${x-14} ${y+4}q-4 -23 16 -20q10 0 14 10q-23 -4 -30 10" fill="var(--form-art-shoe)"/>
    </g></svg>`
  return '<div class="tr-figure" aria-hidden="true">'+svg+'</div>'
}

export function exerciseEditor(panel,ctx,item,onSaved) {
  panel.innerHTML = exerciseForm(item)
  const form = panel.querySelector('form')
  let last, key, saving = false
  async function save(retire) {
    if (saving || (retire && !confirm('Retire this exercise? You can’t add it to new plans. Past workouts stay.'))) return
    saving = form.inert = true
    const dialog = panel.closest('dialog')
    if (dialog) { dialog.oncancel = e => e.preventDefault(); dialog.querySelector(':scope > button').disabled = true }
    try {
      const body = retire ? null : exerciseFields(new FormData(form))
      if (last!==JSON.stringify(body)) { last = JSON.stringify(body); key = crypto.randomUUID() }
      const result = await ctx.request(...customCommand(item?.id?item:null,body,key))
      onSaved(result)
    } catch (error) {
      form.querySelector('[role=alert]').textContent = error.status===409?'Exercise changed. Reload to review it.':
        error.message==='invalid_request'?'Check your defaults, tags and cues.':error.message || 'Couldn’t save. Try again.'
    } finally {
      saving = form.inert = false
      if (dialog) { dialog.oncancel = null; dialog.querySelector(':scope > button').disabled = false }
    }
  }
  form.onsubmit = e => { e.preventDefault(); save(false) }
  const retire = form.querySelector('[type=button]')
  if (retire) retire.onclick = () => save(true)
}

export async function exercises(root,ctx) {
  const all = await catalog(ctx)
  root.innerHTML = `<div class="tr-stack"><div class="tr-row tr-between"><h2>Exercises</h2>
    <button class="tr-primary" data-create>Create exercise</button></div>
    <label>Search exercises<input type="search" placeholder="Name, muscle or equipment"></label>
    <div class="tr-row tr-filters"><select class="pill" aria-label="Movement pattern"></select>
      <select class="pill" aria-label="Equipment"></select><button class="pill" aria-pressed="false">Custom only</button>
      <button data-clear>Clear filters</button><output aria-live="polite"></output></div>
    <div class="tr-split"><section class="tr-stack tr-results"></section>
    <section class="tr-card tr-exercise"></section></div></div>`
  const input = root.querySelector('input'), list = root.querySelector('section'), panel = root.querySelector('.tr-exercise')
  const [pattern,equipment,customOnly] = root.querySelectorAll('.pill')
  let current
  function filters() {
    const tags = all.map(exerciseTags)
    for (const [select,label,values] of [[pattern,'Movement pattern',tags.map(x => x.pattern)],[equipment,'Equipment',tags.flatMap(x => x.equipment)]]) {
      const value = select.value
      select.innerHTML = `<option value="">${label}</option>`+[...new Set(values.filter(Boolean))].sort().map(x =>
        `<option ${x===value?'selected':''}>${h(x)}</option>`).join('')
    }
  }
  function search() {
    const q = input.value.trim().toLowerCase()
    const matches = all.filter(x => {
      const tags = exerciseTags(x)
      return (customOnly.getAttribute('aria-pressed')!=='true' || x.id.startsWith('cx_')) &&
        (!pattern.value || pattern.value===tags.pattern) && (!equipment.value || tags.equipment.includes(equipment.value)) &&
        [x.name,tags.equipment,x.muscleGroups,tags.pattern].join(' ').toLowerCase().includes(q)
    })
    root.querySelector('output').textContent = matches.length+(matches.length===1?' exercise':' exercises')
    list.innerHTML = matches.map((x,i) => `<button data-id="${h(x.id)}" data-index="${i}" aria-pressed="${current===x}">
      ${h(x.name)}<small>${h([exerciseTags(x).equipment.join(', '),x.id.startsWith('cx_') && 'Yours',x.retired && 'Retired'].filter(Boolean).join(' · '))}</small></button>`).join('') ||
      '<p>No matching exercises. Try a different name or clear the filters.</p>'
    if (!panel.querySelector('form.tr-stack') && !matches.includes(current)) open(matches[0],false)
    list.onclick = e => {
      const button = e.target.closest('button')
      if (button) open(matches[button.dataset.index])
    }
  }
  function open(item,focus = true) {
    current = item
    list.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.id===item?.id)))
    if (!item) { panel.textContent = 'Select an exercise to see its cues.'; return }
    panel.innerHTML = '<h2 tabindex="-1">'+h(item.name || 'New exercise')+'</h2>'
    if (focus) panel.querySelector('h2').focus()
    if (item.id) panel.insertAdjacentHTML('beforeend',exerciseFigure(item)+constraints(item))
    if (item.id && !item.id.startsWith('cx_')) {
      panel.insertAdjacentHTML('beforeend','<div data-cues></div><button>Make my own version</button>')
      panel.querySelector('button').onclick = () => open({ name:item.name,loadLabel:item.loadLabel,cues:item.cues.filter(c => !c.required) })
      cueEditor(panel.querySelector('[data-cues]'),ctx,item)
      return
    }
    if (item.id) {
      panel.insertAdjacentHTML('beforeend',`<p>${h(item.description)}</p>${item.cues.map(c => '<p>'+h(c)+'</p>').join('')}`)
      if (item.retired) { panel.insertAdjacentHTML('beforeend','<p>Retired · Past workouts are preserved.</p>'); return }
      panel.insertAdjacentHTML('beforeend','<button>Edit exercise</button><a href="/app/plans/">Use in a plan</a>')
      panel.querySelector('button').onclick = () => edit(item)
    } else edit(item)
  }
  function edit(item) {
    panel.innerHTML = '<h2 tabindex="-1">'+(item.id?'Edit exercise':'New exercise')+'</h2><div></div><button>Cancel</button>'
    panel.querySelector('button').onclick = () => { panel.replaceChildren(); open(item.id?item:undefined); search() }
    exerciseEditor(panel.querySelector('div'),ctx,item,result => {
      const i = all.findIndex(x => x.id===result.id)
      if (i<0) all.push(result)
      else all[i] = result
      filters()
      clear()
      open(result)
    })
    panel.querySelector('input').focus()
  }
  function clear() {
    input.value = pattern.value = equipment.value = ''
    customOnly.setAttribute('aria-pressed','false')
    search()
  }
  root.querySelector('[data-create]').onclick = () => open({name:input.value.trim()})
  root.querySelector('[data-clear]').onclick = clear
  customOnly.onclick = () => { customOnly.setAttribute('aria-pressed',String(customOnly.getAttribute('aria-pressed')!=='true')); search() }
  pattern.onchange = equipment.onchange = input.oninput = search
  filters()
  search()
}
