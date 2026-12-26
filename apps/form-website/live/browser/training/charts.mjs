const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => entities[char])
export const displayedLoad = (kg, unit) => unit === 'lb' ? Math.round(kg / .45359237 * 2) / 2 : kg
export const canonicalLoad = (value, unit) => unit === 'lb' ? Math.round(value * .45359237 * 1000) / 1000 : Number(value)
export function formatWeight(kg, unit = 'kg') {
  if (!Number.isFinite(kg)) return 'No measured weight'
  return kg === 0 ? 'Body weight' : displayedLoad(kg, unit).toLocaleString('en-US') + ' ' + (unit === 'lb' ? 'lb' : 'kg')
}

export function dayLabel(day, options = { month:'short', day:'numeric', year:'numeric' }) {
  const date = new Date(day)
  return Number.isFinite(+date) ? date.toLocaleDateString('en-US', { ...options, timeZone:'UTC' }) : String(day)
}

const number = value => value.toLocaleString('en-US', { maximumFractionDigits:2 })
const ink = 'var(--form-ink)'
const chart = 'var(--form-chart)'

export function buildSvgBarChart(points, {
  title = 'Volume', unit = 'kg', kind = 'bar', width = 480, tableLabel, bucket = 'week'
} = {}) {
  const balance = kind === 'balance', ring = kind === 'ring'
  const w = ring ? 112 : Math.max(200, width)
  const rows = points.map(({ label, value, partial, gap }) => {
    const date = /^\d{4}-\d\d-\d\d$/.test(label)
    const options = bucket === 'year' ? { year:'numeric' } : bucket === 'month' ? { month:'short', year:'numeric' } : undefined
    const period = (date ? dayLabel(label, options) : label) + (partial ? ' · in progress' : '')
    const tick = !date ? label : bucket === 'year' ? label.slice(0,4) :
      dayLabel(label, bucket === 'month' ? { month:'short' } : { month:'numeric', day:'numeric' })
    const reading = gap ? 'No activity' : Number.isFinite(value) ? [number(value), unit].filter(Boolean).join(' ') :
      ['kg','lb'].includes(unit) ? 'No measured weight' : 'Not shown'
    return { value:gap || !Number.isFinite(value) ? null : value, period, reading, partial, tick }
  })
  const visible = balance || ring ? rows : rows.slice(w < 420 ? -4 : -Math.min(12, Math.floor(w / 52)))
  const height = ring ? 112 : balance ? visible.length * 40 + 8 : 164
  const max = Math.max(1, ...visible.map(row => row.value ?? 0))
  const step = w / Math.max(1,visible.length)
  const marks = visible.map(({ tick, period, reading, value, partial }, i) => {
    const info = escape(period + ' · ' + reading)
    const x = step * (i + .5), y = 136 - (value ?? 0) / max * 111
    const bar = Math.min(76, step * .66)
    const fill = `fill="${chart}" class="report-mark"`
    let mark
    if (ring) {
      mark = `<circle cx="56" cy="56" r="46" pathLength="100" stroke="${chart}" stroke-dasharray="${value ?? 0} 100"
        transform="rotate(-90 56 56)" stroke-width="12" fill="none"/><text x="56" y="61">${value == null ? '–' : Math.round(value)+'%'}</text>`
    } else if (balance) {
      const top = 40*i
      mark = `<rect y="${top}" width="${w}" height="40" opacity="0"/>
        <text text-anchor="start" x="0" y="${top+16}">${escape(tick)}</text>
        <text text-anchor="end" x="${w}" y="${top+16}">${value ?? '–'}</text>
        <rect y="${top+23}" width="${w*(value ?? 0)/max}" height="10" rx="5" ${fill}/>`
    } else {
      const dash = partial ? 'stroke-dasharray="4 3"' : ''
      const prior = visible[i-1]?.value
      const short = value == null ? '–' : number(value)
      const shrink = short.length * 8 > step-4 ? `textLength="${step-4}" lengthAdjust="spacingAndGlyphs"` : ''
      mark = `<rect x="${i*step}" width="${step}" height="${height}" opacity="0"/>`
      if (value != null) mark += kind === 'line'
        ? `${prior == null ? '' : `<path d="M${x-step} ${136-prior/max*111} L${x} ${y}" fill="none" stroke="${chart}" stroke-width="3" ${dash}/>`}
          <circle cx="${x}" cy="${y}" r="5" ${fill}/>`
        : `<rect x="${x-bar/2}" y="${y}" width="${bar}" height="${136-y}" rx="5" ${fill}
            stroke="${chart}" ${partial ? 'fill-opacity="0.1"' : ''} ${dash}/>`
      mark += `<text x="${x}" y="${y-10}" ${shrink}>${short}</text>
        <text x="${x}" y="156">${escape(partial ? 'Now' : tick)}</text>`
    }
    const selected = i === visible.length-1
    return `<g role="img" data-point tabindex="${selected ? 0 : -1}" data-selected="${selected}" aria-label="${info}">${mark}</g>`
  })
  const baseline = balance || ring ? '' : `<path d="M0 136 H${w}" stroke="${ink}"/>`
  const last = visible.at(-1)
  const table = rows.map(row => `<tr><th scope="row">${escape(row.period)}</th><td>${escape(row.reading)}</td></tr>`).join('')
  return `<figure class="tr-chart report-plot"><figcaption>${escape(title)}</figcaption>
    ${last ? `<svg viewBox="0 0 ${w} ${height}" role="group" aria-label="${escape(title)}" text-anchor="middle">${baseline}${marks.join('')}</svg>
      <output>${escape(last.period+' · '+last.reading)}</output>` : 'No data yet'}
    <details>${tableLabel ? `<summary class="pill">${escape(tableLabel)}</summary>` : '<summary>Table</summary>'}<table><caption>${escape(title)}</caption><tbody>${table}</tbody></table></details></figure>`
}

export function chartInteractions(root, signal) {
  function reveal(event) {
    const point = event.target.closest('[data-point]')
    if (!point) return
    const figure = point.closest('figure')
    const all = [...figure.querySelectorAll('[data-point]')], i = all.indexOf(point)
    const next = { ArrowLeft:i-1, ArrowRight:i+1, ArrowUp:i-1, ArrowDown:i+1, Home:0, End:all.length-1 }[event.key]
    if (event.type === 'keydown' && !Number.isInteger(next)) return
    const target = Number.isInteger(next) ? all[Math.max(0, Math.min(next, all.length-1))] : point
    for (const item of all) {
      item.dataset.selected = String(item === target)
      if (event.type !== 'pointerover') item.tabIndex = item === target ? 0 : -1
    }
    figure.querySelector('output').textContent = target.getAttribute('aria-label')
    if (event.type === 'keydown') {
      event.preventDefault()
      target.focus()
    }
  }
  for (const name of ['focusin','pointerover','click','keydown']) root.addEventListener(name, reveal, { signal })
}
