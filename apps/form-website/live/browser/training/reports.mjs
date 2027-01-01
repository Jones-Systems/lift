import { buildSvgBarChart, dayLabel, displayedLoad, escape as h, formatWeight } from './charts.mjs'
import { counted, historyPath, sessionList } from './calendar.mjs'
import { exerciseName, exerciseNames, frozenNames } from './exercises.mjs'
import { defaultUiConfig } from '../studio/schema.mjs'
import { renderBlocks } from './pieces.mjs'

const metrics = {
  volume:['Volume','volumeKg'], confirmed_sets:['Confirmed sets','confirmedSets'],
  repetitions:['Repetitions','repetitions'], workouts_completed:['Workouts','completedSessions'],
  estimated_strength:['Estimated 1RM','e1rmKg']
}
const periods = {
  weekly:['4 weeks','week',4], monthly:['6 months','month',6],
  year:['Year','month',12], all:['All','year',12], '90d':['13 weeks','week',13]
}

export function trendsPath(zone, range, exercise, compare = false) {
  const [,bucket,length] = periods[range] ?? periods.weekly
  const count = compare && range !== 'all' ? length * 2 : length
  return '/v1/stats/trends?' + new URLSearchParams({ zone,bucket,count,...(exercise && { exercise }) })
}

export function reportPoints(data, type, range, unit) {
  const strength = type === 'estimated_strength'
  const source = strength ? data.exercise?.items ?? [] : data.series.items.slice(-periods[range][2])
  return source.map((row,i) => {
    const raw = strength ? row.e1rm?.e1rmKg : row[metrics[type][1]]
    const value = raw == null ? null : strength || type === 'volume' ? displayedLoad(raw,unit) : raw
    return { label:strength ? row.date : row.start, value,
      gap:!strength && row.confirmedSets === 0 && row.completedSessions === 0,
      partial:strength ? row.status === 'active' : i === source.length-1 }
  })
}

function sum(items, key) {
  if (!items.length || items.some(row => !Number.isFinite(row[key]))) return null
  return items.reduce((total,row) => total+row[key],0)
}

const format = (value, unit) => value == null ? (unit ? 'No measured weight' : 'Not shown') :
  [value.toLocaleString('en-US',{ maximumFractionDigits:2 }), unit].filter(Boolean).join(' ')

/**
 * The figure a report card shows for a range: 'weekly' (4 weeks), '90d' (13 weeks), 'monthly' (6 months), 'year' or 'all'.
 * `data` is the reply to `trendsPath(zone, range)`; a reply for a shorter range has no total. Estimated strength is the
 * latest workout's estimate, and streak is in weeks. Records and balance are lists, so they have no single figure.
 */
export function reportTotal(data, type, range = 'weekly', unit = 'kg') {
  if (type === 'streak') {
    const { weeks } = data.series.streak
    return { value:weeks, unit:weeks === 1 ? 'week' : 'weeks', text:counted(weeks,'week') }
  }
  if (!Object.hasOwn(metrics,type)) return null
  const key = metrics[type][1], [,,count] = periods[range]
  const weighed = type === 'estimated_strength' || type === 'volume'
  const items = data.series?.items ?? []
  const total = type === 'estimated_strength' ? data.exercise?.items.at(-1)?.e1rm?.e1rmKg :
    range === 'all' ? data.series.allTime[key] : items.length < count ? null : sum(items.slice(-count),key)
  const value = total == null ? null : weighed ? displayedLoad(total,unit) : total
  // The server estimates from sets up to this many reps, so heavier-rep sets have a weight but no estimate.
  const tooMany = type === 'estimated_strength' && value == null && data.exercise?.items.at(-1)?.heaviest
  return { value, unit:weighed ? unit : '', text:tooMany ? 'Too many reps to estimate' : format(value,weighed ? unit : '') }
}

function summary(title, value, caption = '') {
  return `<h3>${h(title)}</h3><strong class="report-number">${h(value)}</strong>${caption ? `<small>${h(caption)}</small>` : ''}`
}

function miniBars(points) {
  const last = points.slice(-4)
  const max = Math.max(1, ...last.map(p => p.value ?? 0))
  return `<svg class="report-mini" viewBox="0 0 144 48" aria-hidden="true">${last.map((p,i) => {
    const height = (p.value ?? 0) / max * 46
    return `<rect x="${i*36}" y="${48-height}" width="28" height="${height}" rx="4" fill="var(--form-chart)"/>`
  }).join('')}</svg>`
}

export function metric(data, type, settings, ctx, width, records = new Map()) {
  const { viewMode, range } = settings
  const chart = viewMode === 'chart'
  const name = (id,sessionId) => h(exerciseName(id,sessionId && id.startsWith('cx_') ? records.get(sessionId) : ctx.names))
  const plot = (points, title, unit, kind, bucket) =>
    buildSvgBarChart(points,{ title, unit, kind, bucket, width, tableLabel:'Show table' })
  if (type === 'streak') return summary('Streak',reportTotal(data,type).text)
  if (type === 'personal_records') return '<h3>Recent personal records</h3>'+ (data.records.items.map(row =>
    `<p>${name(row.exerciseId,row.sessionId)} · ${h(dayLabel(row.date))} · ${row.kind==='weight'?'Heaviest ':'Estimated 1RM '}${formatWeight(row.kind==='weight'?row.weightKg:row.e1rmKg,ctx.unit)}</p>`).join('') || 'No records yet')
  if (type === 'movement_balance') {
    const points = data.groups.items.map(row => ({label:row.group[0].toUpperCase()+row.group.slice(1),value:row.confirmedSets}))
    return (chart ? '<h3>Muscle groups this week</h3>'+plot(points,'Muscle groups this week','sets','balance') :
      '<h3>Sets this week</h3>'+points.map(p => h(p.label)+' '+h(p.value)).join(' · ')) +
      '<small>One set can count for several groups.</small>'
  }
  if (!Object.hasOwn(metrics,type)) return '<p>This report is unavailable.</p>'
  const [title,key] = metrics[type], strength = type === 'estimated_strength'
  const points = reportPoints(data,type,range,ctx.unit)
  const unit = strength || type === 'volume' ? ctx.unit : ''
  const [period,bucket,count] = periods[range]
  const items = data.series.items
  const { value, text:reading } = reportTotal(data,type,range,ctx.unit)
  const current = range === 'year' ? 'Past 12 months · This month in progress' :
    bucket === 'month' ? 'This month in progress' : 'This week in progress'
  const caption = strength && value == null && data.exercise?.items.at(-1)?.heaviest ?
    `Estimates use sets of ${data.exercise.e1rm?.maxReps ?? 12} reps or fewer` : strength ? 'Latest of up to 12 workouts · Estimate only' : range === 'all' ? 'All time' :
    viewMode === 'compact' ? period : chart ? current : period+' · '+current
  const selector = strength && data.exercise ? `<label>Movement<select class="pill" data-exercise>${data.exercises.map(x =>
    `<option value="${h(x.exerciseId)}" ${x.exerciseId===data.exercise.exerciseId?'selected':''}>${name(x.exerciseId)}</option>`).join('')}</select></label>` : ''
  const enough = data.finishedWeeks >= 2 && points.filter(p => !p.gap && p.value != null).length >= 2
  if (!chart) return selector + summary(title,reading,caption) + (viewMode === 'cards' && enough ? miniBars(points) : '')
  const controls = strength ? selector : `<select class="pill" aria-label="${title} period" data-period>${Object.entries(periods)
    .filter(([id]) => id !== '90d' || range === id)
    .map(([id,[label]]) => `<option value="${id}" ${id===range?'selected':''}>${label}</option>`).join('')}</select>`
  const previous = strength ? points.at(-2)?.value : items.length === count*2 ? sum(items.slice(0,count),key) : null
  const prior = unit && !strength && previous != null ? displayedLoad(previous,unit) : previous
  const comparison = prior == null || value == null ? '' :
    ` · ${value>prior?'+':''}${format(value-prior,unit)} vs previous ${strength?'workout':period}`
  const header = `<div class="report-heading"><h3>${title}</h3><strong class="report-number">${reading}</strong>${controls}</div>`
  const note = range === 'all' && !strength && enough ? ' · Latest 12 years in table' : ''
  return header + `<small>${caption+comparison+note}</small>` +
    (enough ? plot(points,title,unit,strength?'line':'bar',strength?'week':bucket) :
      `<p>${data.finishedWeeks < 2 ? 'Your chart will appear after two finished weeks of training.' : 'More readings are needed for this chart.'}</p>`)
}

export function report(node,ctx,settings) {
  const types = settings.reportTypes.slice(0,settings.maxReports ?? settings.reportTypes.length)
  node.innerHTML = '<div class="report-metrics tr-'+h(settings.viewMode)+'">'+types.map(() => '<article></article>').join('')+'</div>'
  return Promise.all([...node.querySelectorAll('article')].map((box,i) => {
    const type = types[i], strength = type === 'estimated_strength'
    const records = new Map()
    let current, width = box.clientWidth || 480
    let range = settings.range ?? 'weekly'
    function draw() {
      if (!current) return
      const open = box.querySelector?.('details')?.open
      box.innerHTML = metric(current,type,{...settings,range},ctx,width,records)
      if (open && box.querySelector('details')) box.querySelector('details').open = true
    }
    function load(exercise,focus) {
      current = null
      return ctx.load(box,async () => {
        const compare = settings.viewMode === 'chart' && !strength && Object.hasOwn(metrics,type)
        const data = await ctx.get(trendsPath(ctx.zone,range,exercise,compare))
        if (type === 'personal_records') {
          const ids = new Set(data.records.items.filter(row => row.exerciseId.startsWith('cx_')).map(row => row.sessionId))
          await Promise.all([...ids].map(async id => records.set(id,await frozenNames(ctx,id))))
        }
        if ((strength || type === 'personal_records') && !ctx.names)
          ctx.names = await exerciseNames(ctx)
        let finishedWeeks = 0
        if (Object.hasOwn(metrics,type) && settings.viewMode !== 'compact' &&
            (strength || data.series.items.filter(row => row.completedSessions > 0).length >= 2)) {
          // Two separate completed months (or years) can still straddle the same week.
          const weekly = periods[range][1] === 'week' && !strength ? data :
            await ctx.get('/v1/stats/trends?' + new URLSearchParams({ zone:ctx.zone,bucket:'week',count:104 }))
          finishedWeeks = weekly.series.items.slice(0,-1).filter(row => row.completedSessions > 0).length
        }
        current = {...data,finishedWeeks}
        draw()
        if (focus) box.querySelector('select')?.focus()
      })
    }
    box.onchange = e => {
      if (e.target.matches('[data-period]')) range = e.target.value
      return load(strength ? e.target.value : undefined,true)
    }
    if (settings.viewMode === 'chart' && typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(([entry]) => {
        const next = Math.round(entry.contentRect.width)
        if (width === next || next <= 0) return
        width = next
        requestAnimationFrame(() => {
          if (!ctx.signal.aborted && width === next && box.isConnected) draw()
        })
      })
      observer.observe(box)
      ctx.signal.addEventListener('abort',() => observer.disconnect(),{once:true})
    }
    return load()
  }))
}

export function reports(root,ctx) {
  const blocks = ctx.config.reports?.blocks ?? defaultUiConfig(ctx.preferences?.appMode).reports.blocks
  root.innerHTML = '<div class="report-heading"><h1 class="report-title">Progress</h1><a class="pill" href="/app/history/">History</a></div><div data-reports></div>'
  return renderBlocks(root.querySelector('[data-reports]'),blocks,ctx)
}

export async function history(node,ctx,count) {
  const first = await ctx.get(historyPath())
  node.innerHTML = `<h2>${count?'Recent workouts':'Workout history'}</h2><div></div><button>Load more</button>`
  const list = node.querySelector('div'), more = node.querySelector('button')
  async function append(page) {
    const start = list.children.length
    list.insertAdjacentHTML('beforeend',await sessionList(page.items.slice(0,count ?? page.items.length),ctx))
    if (!list.children.length) list.textContent = 'No workouts yet'
    if (start) list.children[start]?.querySelector('summary')?.focus()
    more.hidden = !!count || !page.nextBefore
    more.disabled = false
    more.textContent = 'Load more'
    more.onclick = async () => {
      more.disabled = true
      try { await append(await ctx.get(historyPath(page.nextBefore))) }
      catch { more.disabled = false; more.textContent = 'Couldn’t load more. Retry' }
    }
  }
  await append(first)
}
