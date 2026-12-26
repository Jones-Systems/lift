const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => entities[char])
export const displayedLoad = (kg, unit) => unit === 'lb' ? Math.round(kg / .45359237 * 2) / 2 : kg
export const canonicalLoad = (value, unit) => unit === 'lb' ? Math.round(value * .45359237 * 1000) / 1000 : Number(value)
export function formatWeight(kg, unit = 'kg') {
  if (!Number.isFinite(kg)) return 'No measured weight'
  return kg === 0 ? 'Body weight' : displayedLoad(kg, unit).toLocaleString('en-US') + ' ' + (unit === 'lb' ? 'lb' : 'kg')
}

const hues = ['#12876f', '#c58612', '#2f74b5', '#cf5f45', '#7a63b3']
export function buildSvgBarChart(points, { title = 'Volume', unit = 'kg', hue = 0, kind = 'bar', width = 480 } = {}) {
  const color = Number.isInteger(hue) ? hues[hue] ?? hues[0] : hues[0]
  points = points.map(p => ({ label:String(p.label), value:Number.isFinite(p.value) ? p.value : null, partial:p.partial }))
  const horizontal = kind === 'balance', ring = kind === 'ring'
  const height = ring ? 112 : horizontal ? points.length * 32 + 16 : 232
  const w = ring ? 112 : Math.max(200, width)
  const max = Math.max(horizontal ? 20 : 1, ...points.map(p => p.value ?? 0))
  const step = (w - 44) / points.length
  const rows = points.map(({ label, value, partial }, i) => {
    const missing = !Number.isFinite(value)
    const reading = missing ? (['kg','lb'].includes(unit) ? 'No measured weight' : 'Not shown')
      : value.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' ' + unit
    const period = escape(label + (partial ? ' · in progress' : ''))
    const info = period + ' · ' + escape(reading)
    const x = 34 + step * (i + .5), y = missing ? 196 : 196 - value / max * 166
    const bar = Math.min(24, step * .68)
    let mark
    if (missing && (ring || horizontal)) {
      mark = `<text x="${w/2}" y="${32*i+20}">Not shown</text>`
    } else if (ring) {
      mark = `<circle cx="56" cy="56" r="46" stroke="#e3e8e6" fill="none" stroke-width="12"/>
        <circle data-ring="${value} 100" cx="56" cy="56" r="46" pathLength="100" stroke="${color}" stroke-dasharray="${value} 100" transform="rotate(-90 56 56)" stroke-width="12" fill="none"/>
        <text data-count="${Math.round(value)}" x="56" y="61">${Math.round(value)}%</text>`
    } else if (horizontal) {
      const scale = (w - 118) / max, top = 32 * i + 8
      mark = `<text text-anchor="start" x="0" y="${top + 14}">${period}</text>
        <rect data-unroll x="${94 + 10 * scale}" y="${top}" width="${10 * scale}" height="20" fill="#e3e8e6"/>
        <rect data-grow="x" x="94" y="${top + 5}" width="${value * scale}" height="10" fill="${color}"/>
        <text x="${w - 10}" y="${top + 14}">${value}</text>`
    } else {
      const prev = points[i - 1]?.value
      const dash = partial ? 'stroke-dasharray="4 3"' : ''
      const tick = partial || i % Math.ceil(65 / step) === 0 && (points.length - i - 1) * step > 55
      mark = missing ? `<text x="${x}" y="190">–</text>`
        : kind === 'line' ? `${Number.isFinite(prev) ? `<path d="M${x-step} ${196-prev/max*166} L${x} ${y}" fill="none" stroke="${color}" stroke-width="3" ${dash}/>` : ''}
          <circle cx="${x}" cy="${y}" r="5" fill="${color}"/>`
        : `<rect data-grow="y" x="${x-bar/2}" y="${y}" width="${bar}" height="${Math.max(1,196-y)}" rx="4" fill="${color}" fill-opacity="${partial ? .18 : 1}" stroke="${color}" ${dash}/>`
      if (tick) mark += `<text x="${x}" y="218">${escape(partial ? 'Now' : label.slice(5) || label)}</text>`
      if (!missing && (kind === 'line' ? i === points.length - 1 : points.findIndex(p => p.value === max) === i))
        mark += `<text data-ride x="${Math.min(w-24,x)}" y="${y-10}">${Math.round(value)}</text>`
    }
    return { svg: `<g role="img" data-point tabindex="${i ? -1 : 0}" aria-label="${info}"><title>${info}</title>${mark}</g>`,
      tr: `<tr><th scope="row">${period}</th><td>${escape(reading)}</td></tr>` }
  })
  const grid = horizontal || ring ? '' : [0,.5,1].map(n =>
    `<path d="M32 ${196-n*166} H${w}" stroke="#e3e8e6"/><text x="12" y="${200-n*166}">${+(n*max).toPrecision(2)}</text>`).join('')
  return `<figure class="tr-chart"><figcaption>${escape(title)}</figcaption>
    ${points.length ? `<svg viewBox="0 0 ${w} ${height}" role="group" aria-label="${escape(title)}" text-anchor="middle">${grid}<g${kind==='line'?' data-wipe':''}>${rows.map(r => r.svg).join('')}</g></svg>` : 'No data yet'}
    <output></output><details><summary>Table</summary><table><caption>${escape(title)}</caption><tbody>${rows.map(r => r.tr).join('')}</tbody></table></details></figure>`
}

export function chartInteractions(root, signal) {
  function reveal(event) {
    const point = event.target.closest('[data-point]')
    if (!point) return
    const figure = point.closest('figure')
    figure.querySelector('output').textContent = point.getAttribute('aria-label')
    if (event.type !== 'keydown') return
    const all = [...figure.querySelectorAll('[data-point]')], i = all.indexOf(point)
    const next = { ArrowLeft:i-1, ArrowRight:i+1, ArrowUp:i-1, ArrowDown:i+1, Home:0, End:all.length-1 }[event.key]
    if (event.key === 'Escape') figure.querySelector('output').textContent = ''
    if (!Number.isInteger(next)) return
    event.preventDefault()
    point.tabIndex = -1
    const target = all[Math.max(0, Math.min(next, all.length-1))]
    target.tabIndex = 0
    target.focus()
  }
  for (const name of ['focusin', 'pointerover', 'keydown']) root.addEventListener(name, reveal, { signal })
}
