import { escape as h, formatWeight } from './charts.mjs'
import { exerciseName, frozenNames } from './exercises.mjs'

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

export const schedulePath = (from, to, zone) => '/v1/schedule?' + new URLSearchParams({ from, to, zone })
export const historyPath = before => '/v1/history?limit=20' + (before ? '&before=' + encodeURIComponent(before) : '')

export function setLabel(set, unit) {
  const label = `Set ${h(set.setNumber)} · ${h(set.reps)} reps · ${formatWeight(set.weightKg,unit)}`
  return (set.status === 'voided' ? `<s>${label}</s> · Removed` : label + (set.status === 'confirmed' ? ' · Confirmed' : ' · Not confirmed'))
    + (set.revision > 1 ? ` <small>${set.status === 'voided' ? 'Removed' : 'Edited'} ${h(set.updatedAt)}</small>` : '')
}

export async function sessionList(sessions,ctx) {
  const entries = await Promise.all(sessions.map(async session => {
    const names = session.occurrences.some(o => o.exerciseId.startsWith('cx_')) ? await frozenNames(ctx,session.id) : null
    return sessionDetails(session,ctx,names)
  }))
  return entries.join('')
}

export function sessionDetails(session, ctx, frozen) {
  const confirmed = session.sets.filter(s => s.status === 'confirmed')
  const volume = confirmed.every(s => Number.isFinite(s.weightKg)) ? confirmed.reduce((sum,s) => sum + s.reps*s.weightKg,0) : null
  return `<details><summary>${h(session.planSnapshot.name)} · ${civil(session.startedAt,ctx.zone)} ·
    ${session.completedAt ? Math.round((Date.parse(session.completedAt)-Date.parse(session.startedAt))/60000)+' min' : 'Not finished'}</summary>
    <p>${confirmed.length} confirmed sets · Volume ${volume === 0 ? '0 '+ctx.unit : formatWeight(volume,ctx.unit)}</p>
    ${session.occurrences.map(o => `<strong>${h(exerciseName(o.exerciseId,o.exerciseId.startsWith('cx_') ? frozen : ctx.names))}</strong>
    ${session.sets.filter(s => s.occurrenceId === o.id).map(s => `<p>${setLabel(s,ctx.unit)}</p>`).join('') || '<p>No sets logged</p>'}`).join('')}</details>`
}

export function calendar(node, ctx, settings = {}) {
  let mode = settings.viewMode ?? 'calendar_month', count = settings.listDays ?? 7
  let day = civil(Date.now(),ctx.zone), selected = day, generation = 0
  function refresh(focus = false) {
    const ticket = ++generation
    node.onclick = node.onchange = node.onkeydown = null
    const dates = buildCalendarGrid(day,mode,count)
    ctx.load(node, async () => {
      const schedule = await ctx.get(schedulePath(dates[0], dates.at(-1), ctx.zone))
      if (generation !== ticket) return
      const entries = new Map(schedule.days.map(d => [d.date,d]))
      const list = mode === 'list'
      node.innerHTML = `<div class="tr-row"><button data-step="-1" aria-label="Previous period">‹</button>
        <strong>${new Date(day).toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})}</strong>
        <button data-step="1" aria-label="Next period">›</button>
        ${[['calendar_month','Month'],['calendar_week','Week'],['list','List']].map(([key,label]) =>
          `<button data-mode="${key}" aria-pressed="${mode === key}">${label}</button>`).join('')}
        ${list ? `<select aria-label="List length">${[7,14,28].map(n => `<option value="${n}" ${n===count?'selected':''}>${n} days</option>`).join('')}</select>` : ''}</div>
        <div class="${list ? 'tr-stack' : 'tr-days'}">${list ? '' : [...'MTWTFSS'].map(d => '<b>'+d+'</b>').join('')}
        ${dates.map(date => {
          const item = entries.get(date)
          const status = item?.status === 'planned' && date < schedule.today ? 'planned, not done' : item?.status ?? ''
          const mark = { done:'●✓', planned:'○', skipped:'⊘', 'planned, not done':'–' }[status] ?? ''
          return `<button data-date="${date}" aria-label="${date} ${status} ${h(item?.planName)}" aria-pressed="${selected===date}"
            ${date===schedule.today?'aria-current="date"':''}>${list ? date+' '+h(item?.planName) : Number(date.slice(-2))}<small>${mark}</small></button>`
        }).join('')}</div><small>●✓ Done · ○ Planned · – Planned, not done · ⊘ Skipped</small><section></section>`
      const details = node.querySelector('section')
      function choose(date) {
        selected = date
        for (const b of node.querySelectorAll('[data-date]')) b.setAttribute('aria-pressed',String(b.dataset.date === date))
        const item = entries.get(date)
        details.innerHTML = `<h3>${date}</h3><p>${item ? h(item.planName)+' · '+h(item.status) : 'Nothing scheduled'}</p>
          <button>${item ? 'Open workouts' : 'View plans'}</button><div></div>`
        details.querySelector('button').onclick = () => ctx.navigate(item ? 'workouts' : 'plans')
        const history = details.querySelector('div')
        async function page(before) {
          const more = history.querySelector('button')
          if (more) more.disabled = true
          const result = await ctx.get(historyPath(before))
          const matches = result.items.filter(s => civil(s.startedAt,schedule.zone ?? ctx.zone) === date)
          const html = await sessionList(matches,ctx)
          history.querySelector('button')?.remove()
          history.insertAdjacentHTML('beforeend',html)
          if (result.nextBefore) {
            history.insertAdjacentHTML('beforeend','<button>Check older workouts</button>')
            history.querySelector('button').onclick = () => page(result.nextBefore).catch(() => {
              history.querySelector('button').disabled = false
              history.querySelector('button').textContent = 'Couldn’t load older workouts. Retry'
            })
          } else if (!history.querySelector('details')) history.textContent = 'No logged workouts'
        }
        page().catch(() => { history.textContent = 'Workout details unavailable' })
      }
      node.onclick = e => {
        const b = e.target.closest('button')?.dataset
        if (!b) return
        if (b.date) return choose(b.date)
        if (b.mode) { mode = b.mode; day = selected }
        else if (b.step) day = mode === 'calendar_month' ? month(day,+b.step) : shift(day,+b.step*(list ? count : 7))
        else return
        selected = day
        refresh(true)
      }
      node.onchange = e => { count = +e.target.value; refresh(true) }
      node.onkeydown = e => {
        const date = e.target.dataset.date
        if (!date) return
        const delta = { ArrowRight:1,ArrowLeft:-1,ArrowUp:list?-1:-7,ArrowDown:list?1:7 }[e.key]
        if (!delta && !['PageUp','PageDown'].includes(e.key)) return
        e.preventDefault()
        const next = delta ? shift(date,delta) : month(date,e.key==='PageUp'?-1:1)
        if (dates.includes(next)) node.querySelector('[data-date="'+next+'"]').focus()
        else { selected = day = next; refresh(true) }
      }
      if (focus) node.querySelector('[aria-pressed="true"][data-date]')?.focus()
    })
  }
  refresh()
}
