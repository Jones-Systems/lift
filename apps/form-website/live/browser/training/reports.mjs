import { buildSvgBarChart, displayedLoad, escape as h, formatWeight } from './charts.mjs'
import { calendar, civil, historyPath, schedulePath, sessionList } from './calendar.mjs'
import { catalog, exerciseName, frozenNames } from './exercises.mjs'
import { drawChart, first, onSight } from '../motion/motion.mjs'

const metrics = {
  volume:['Volume','volumeKg',0],confirmed_sets:['Confirmed sets','confirmedSets',1],
  repetitions:['Repetitions','repetitions',3],workouts_completed:['Workouts','completedSessions',4],
  estimated_strength:['Estimated 1RM','e1rmKg',2]
}
export function trendsPath(zone,range,exercise) {
  const monthly = range === 'monthly'
  return '/v1/stats/trends?' + new URLSearchParams({ zone,bucket:monthly?'month':'week',count:monthly?6:13,...(exercise && { exercise }) })
}
export function reportPoints(data,type,range,unit) {
  const strength = type==='estimated_strength'
  const source = strength ? data.exercise?.items ?? [] : data.series.items.slice(range==='weekly'?-8:-13)
  return source.map((row,i) => {
    const raw = strength ? row.e1rm?.e1rmKg : row[metrics[type][1]]
    const value = raw == null ? null : strength || type==='volume' ? displayedLoad(raw,unit) : raw
    return { label:strength ? row.date : row.start, value, partial:strength ? row.status==='active' : i===source.length-1 }
  })
}
function metric(data,type,settings,ctx,width,records) {
  const { viewMode,range } = settings
  const compact = viewMode==='compact'
  const name = (id,sessionId) => h(exerciseName(id,sessionId && id.startsWith('cx_') ? records.get(sessionId) : ctx.names))
  if (type==='streak') return `<h3>Streak</h3>${h(data.series.streak.weeks)} weeks`
  if (type==='personal_records') return '<h3>Recent personal records</h3>'+ (data.records.items.map(row =>
    `<p>${name(row.exerciseId,row.sessionId)} · ${h(row.date)} · ${row.kind==='weight'?'Heaviest ':'Estimated 1RM '}${formatWeight(row.kind==='weight'?row.weightKg:row.e1rmKg,ctx.unit)}</p>`).join('') || 'No records yet')
  if (type==='movement_balance') {
    const points = data.groups.items.map(row => ({label:row.group,value:row.confirmedSets}))
    return (compact ? '<h3>This week</h3>'+points.map(p => h(p.label)+' '+h(p.value)).join(' · ') :
      buildSvgBarChart(points,{title:'Muscle groups this week',kind:'balance',unit:'sets',width})) +
      '<small>General guidance only. One set can count for several groups.</small>'
  }
  if (!Object.hasOwn(metrics,type)) return ''
  const [title,,hue] = metrics[type], strength = type==='estimated_strength'
  const points = reportPoints(data,type,range,ctx.unit), last = points.at(-1)
  const unit = strength || type==='volume' ? ctx.unit : ''
  const value = !last ? 'No data yet' : last.value == null ? unit ? 'No measured weight' : 'Not shown' : last.value.toLocaleString('en-US')+' '+unit
  const selector = strength && data.exercise ? `<label>Movement<select>${data.exercises.map(x =>
    `<option value="${h(x.exerciseId)}" ${x.exerciseId===data.exercise.exerciseId?'selected':''}>${name(x.exerciseId)}</option>`).join('')}</select></label>` : ''
  const period = strength ? 'Last 12 workouts' : range==='monthly'?'Monthly':range==='90d'?'Last 13 weeks':'Weekly'
  return selector + (compact ? `<p>${title} · ${value}</p>` :
    (viewMode==='cards' ? '<strong>'+value+'</strong>' : '') +
    buildSvgBarChart(points,{title,unit,hue,width,kind:strength?'line':'bar'})) +
    `<small>${period}${last?.partial ? range==='monthly'?' · This month in progress':' · '+(strength?'Workout':'This week')+' in progress':''}
      ${strength?' · An estimate, not a tested lift.':''}</small>`
}

/** A chart draws itself the first time it is seen today. Later visits, and wider or narrower windows, show it as it is. */
function introduce(box,ctx,name) {
  if (first('chart:'+name)) onSight(box,() => drawChart(box),{signal:ctx.signal})
}
async function adherence(node,ctx) {
  const today = civil(Date.now(),ctx.zone)
  const { days } = await ctx.get(schedulePath(today.slice(0,8)+'01',today,ctx.zone))
  const planned = days.filter(d => d.status==='done' || (d.status==='planned' && d.date<today))
  const done = planned.filter(d => d.status==='done').length
  node.innerHTML = planned.length ? buildSvgBarChart([{label:'Done',value:100*done/planned.length}],
    {title:done+' of '+planned.length+' planned workouts this month',kind:'ring',unit:'%',hue:4}) : 'No planned workouts yet this month'
  introduce(node,ctx,'adherence')
}

export function report(node,ctx,settings) {
  const types = settings.reportTypes.slice(0,settings.maxReports ?? 4)
  node.innerHTML = '<div class="tr-metrics tr-'+h(settings.viewMode)+'">'+types.map(() => '<article></article>').join('')+'</div>'
  node.querySelectorAll('article').forEach((box,i) => {
    const type = types[i]
    if (type==='adherence') return ctx.load(box,() => adherence(box,ctx))
    let current, width = 0
    const records = new Map()
    function draw() {
      if (current) box.innerHTML = metric(current,type,settings,ctx,width || 480,records)
    }
    function load(exercise) {
      ctx.load(box,async () => {
        const data = await ctx.get(trendsPath(ctx.zone,settings.range,exercise))
        if (type==='personal_records') {
          const ids = new Set(data.records.items.filter(row => row.exerciseId.startsWith('cx_')).map(row => row.sessionId))
          await Promise.all([...ids].map(async id => records.set(id,await frozenNames(ctx,id))))
        }
        if (type==='estimated_strength' && !ctx.names) {
          const library = await catalog(ctx).catch(() => [])
          ctx.names = new Map(library.map(x => [x.id,x.name]))
        }
        current = data
        draw()
        if (exercise) {
          drawChart(box)
          box.querySelector('select')?.focus()
        } else introduce(box,ctx,type)
      })
    }
    box.onchange = e => load(e.target.value)
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(([entry]) => {
        const next = Math.round(entry.contentRect.width)
        if (width===next) return
        width = next
        // Cards often settle to their final width just after a chart starts drawing. Then it starts again at the new size.
        const drawing = box.getAnimations?.({subtree:true}).length
        draw()
        if (drawing) drawChart(box)
      })
      observer.observe(box)
      ctx.signal.addEventListener('abort',() => observer.disconnect(),{once:true})
    }
    load()
  })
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

const defaults = [{type:'report',settings:{viewMode:'chart',range:'weekly',
  reportTypes:['volume','estimated_strength','movement_balance','personal_records']}}]
export function reports(root,ctx) {
  const blocks = (ctx.config.reports?.blocks ?? defaults).filter(b => !b.hidden && ['report','totals','by_movement','recent_workouts','trends_link'].includes(b.type))
  root.innerHTML = '<div class="tr-stack">'+blocks.map(() => '<section class="tr-card"></section>').join('')+
    '<section data-ring class="tr-card"></section><section data-calendar class="tr-card"></section><section data-history class="tr-card"></section></div>'
  const names = catalog(ctx).then(items => { ctx.names = new Map(items.map(x => [x.id,x.name])) }).catch(() => {})
  blocks.forEach(({type,settings},i) => {
    const node = root.firstElementChild.children[i]
    ctx.load(node,async () => {
      await names
      if (type==='report') return report(node,ctx,settings)
      if (type==='recent_workouts') return history(node,ctx,settings.count)
      if (type==='trends_link') {
        node.innerHTML = '<button>Explore trends</button>'
        node.querySelector('button').onclick = () => report(node,ctx,defaults[0].settings)
        return
      }
      const stats = await ctx.get('/v1/stats')
      const count = (n,label) => h(n ?? 'Unknown')+' '+label+(n===1?'':'s')
      const summary = s => count(s.confirmedSets,'set')+' · '+count(s.repetitions,'rep')+' · '+(s.volumeKg===0?'0 '+ctx.unit:formatWeight(s.volumeKg,ctx.unit))
      node.innerHTML = type==='totals' ? `<h2>All time</h2>${count(stats.completedSessions,'workout')} · ${summary(stats)}` :
        '<h2>By movement</h2>'+ (stats.byExercise.map(x => '<p>'+h(exerciseName(x.exerciseId,ctx.names))+' · '+summary(x)+'</p>').join('') || 'No sets yet')
      if (stats.includesActiveConfirmedSets) node.insertAdjacentHTML('beforeend','<p>Includes confirmed sets from active workouts.</p>')
    })
  })
  const ring = root.querySelector('[data-ring]'), log = root.querySelector('[data-history]')
  ctx.load(ring,() => adherence(ring,ctx))
  calendar(root.querySelector('[data-calendar]'),ctx)
  ctx.load(log,async () => { await names; await history(log,ctx) })
}
