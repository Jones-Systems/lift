import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import test from 'node:test'
import { openAccountDeletion } from '../../../../services/api/src/lifecycle/deletion-composition.ts'
import { createServer } from '../../../../services/api/src/server.ts'
import { prepareDev } from '../../live/dev.mjs'
import { seedSampleData } from '../../live/sample-data.mjs'
import { createSession } from '../../live/browser/session.mjs'
import { createTransport } from '../../live/browser/transport.mjs'
import { totals } from '../../live/browser/training/pieces.mjs'
import { report } from '../../live/browser/training/reports.mjs'
import { setCommand } from '../../live/browser/training/workouts.mjs'

const { serve } = createRequire(new URL('../../../../services/api/package.json',import.meta.url))('@hono/node-server')
const zone = 'America/New_York'

async function sample(run) {
  const fixture = await prepareDev({source:true})
  const { env,email,password } = fixture
  let server, listener, deletion
  try {
    const { plan } = await seedSampleData(fixture)
    const dbPath = env.FORM_DATABASE_PATH
    deletion = openAccountDeletion(JSON.parse(env.FORM_ACCOUNT_DELETION),dbPath)
    listener = serve({ hostname:env.FORM_HOST,port:0,fetch:(request,context) =>
      server ? server.handleRequest(request,context.incoming.socket.remoteAddress) : new Response(null,{status:503}) })
    await once(listener,'listening')
    const baseURL = 'http://'+env.FORM_HOST+':'+listener.address().port
    server = await createServer({ ...deletion.server,dbPath,baseURL,secret:env.BETTER_AUTH_SECRET,
      registration:JSON.parse(env.FORM_REGISTRATION),publicStagedLifecycleEnabled:true,promos:JSON.parse(env.FORM_PROMOS) })
    const jar = new Map()
    const api = createTransport({fetchImpl:async (path,init) => {
      const headers = new Headers(init.headers)
      headers.set('origin',baseURL)
      headers.set('cookie',[...jar.values()].join('; '))
      const result = await fetch(baseURL+path,{...init,headers})
      for (const cookie of result.headers.getSetCookie()) {
        const pair = cookie.split(';')[0]
        jar.set(pair.split('=')[0],pair)
      }
      return result
    }})
    await createSession(api).email({email,password})
    await run(api,plan)
  } finally {
    try {
      if (listener?.listening) await new Promise(resolve => listener.close(resolve))
      await server?.close()
    } finally {
      try { deletion?.close() } finally { await fixture.cleanup() }
    }
  }
}

// Use civil dates independently of the chart's date helpers, including at DST changes.
const formatter = new Intl.DateTimeFormat('sv-SE',{timeZone:zone})
const local = instant => formatter.format(new Date(instant))
function monday(instant) {
  const d = new Date(local(instant))
  d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7)
  return d.toISOString().slice(0,10)
}

function count(sets) {
  const reps = sets.map(set => set.reps ?? set.performance?.reps)
  return { confirmedSets:sets.length,
    repetitions:reps.every(Number.isFinite) ? reps.reduce((a,b) => a+b,0) : null,
    volumeKg:sets.every(set => Number.isFinite(set.weightKg) && Number.isFinite(set.reps)) ?
      sets.reduce((total,set) => total+set.reps*set.weightKg,0) : null }
}

function estimate(sets) {
  const eligible = sets.filter(s => s.weightKg > 0 && s.reps >= 1 && s.reps <= 12)
  if (!eligible.length) return null
  const max = Math.max(...eligible.map(s => s.reps === 1 ? s.weightKg : s.weightKg*(1+s.reps/30)))
  return Math.round(100*max)/100
}

const confirmed = item => item.sets.filter(s => s.status === 'confirmed')
const fields = ['completedSessions','confirmedSets','repetitions','volumeKg']
const metrics = ['workouts_completed','confirmed_sets','repetitions','volume']
const number = value => value.toLocaleString('en-US',{maximumFractionDigits:2})
const cells = html => [...html.matchAll(/<td>([^<]+)<\/td>/g)].map(match => match[1])

async function rendered(api,type,range='weekly',viewMode='chart') {
  const article = {clientWidth:720}
  const ctx = {zone,unit:'kg',get:api.get,load:(_,fn) => fn(),names:new Map()}
  await report({querySelectorAll:() => [article]},ctx,{reportTypes:[type],viewMode,range})
  return article.innerHTML
}

test('unknown loads, bodyweight, single reps and the estimate cap stay distinct',() => {
  assert.equal(estimate([{reps:1,weightKg:25}]),25)
  assert.equal(estimate([{reps:12,weightKg:25}]),35)
  assert.equal(estimate([{reps:13,weightKg:25},{reps:3,weightKg:0},{reps:2}]),null)
  assert.deepEqual(count([{performance:{reps:4}}]),{confirmedSets:1,repetitions:4,volumeKg:null})
})

test('sample history through loopback independently proves all-time, weekly and estimated strength readings',async () => {
  await sample(async (api,plan) => {
    const {session} = await api.post('/v1/workout-sessions',{planId:plan.id,expectedPlanRevision:plan.revision,ifNoneActive:true})
    async function put(values,draft=false,existing) {
      const [path,method,body,idempotencyKey] = setCommand(session,session.occurrences[0].id,values,draft,existing)
      return (await api(path,{method,body,idempotencyKey})).set
    }
    await put({reps:1,weightKg:38})
    await put({reps:12,weightKg:30})
    await put({reps:13,weightKg:100})
    await put({reps:8,weightKg:120},true)
    await put(null,false,await put({reps:9,weightKg:130}))

    const sessions = []
    let cursor, pages = 0
    do {
      const page = await api.get('/v1/history?limit=8'+(cursor ? '&before='+encodeURIComponent(cursor) : ''))
      sessions.push(...page.items)
      cursor = page.nextBefore
      pages++
    } while (cursor)
    assert.equal(pages,4)
    assert.equal(new Set(sessions.map(s => s.id)).size,31)
    assert.deepEqual(sessions[0].sets.map(s => s.status).sort(),['confirmed','confirmed','confirmed','draft','voided'])
    const sets = sessions.flatMap(confirmed)
    const finished = sessions.filter(item => item.status === 'completed')
    const expected = {completedSessions:finished.length,...count(sets)}
    assert.equal(expected.confirmedSets,295)
    assert.equal(expected.completedSessions,30)
    const stats = await api.get('/v1/stats')
    const trends = await api.get('/v1/stats/trends?zone='+encodeURIComponent(zone)+'&bucket=week&count=20')
    for (const key of fields) {
      assert.equal(stats[key],expected[key])
      assert.equal(trends.series.allTime[key],expected[key])
    }
    const output = {insertAdjacentHTML(_,text) { this.innerHTML += text }}
    await totals(output,{get:api.get,unit:'kg'},false)
    assert.deepEqual(output.innerHTML.match(/[\d,.]+(?= (?:workout|set|rep|kg))/g),
      [String(finished.length),String(sets.length),String(expected.repetitions),number(expected.volumeKg)])
    const breakdown = {...output}
    await totals(breakdown,{get:api.get,unit:'kg',exercises:[]},true)
    const details = [...breakdown.innerHTML.matchAll(/(\d+) sets? · (\d+) reps? · ([\d,.]+) kg/g)]
    assert.equal(details.length,stats.byExercise.length)
    for (const [index,row] of stats.byExercise.entries()) {
      const scoped = sessions.flatMap(session => confirmed(session).filter(s =>
        session.occurrences.find(o => o.id === s.occurrenceId).exerciseId === row.exerciseId))
      const perMovement = count(scoped)
      for (const [key,value] of Object.entries(perMovement)) assert.equal(row[key],value)
      assert.deepEqual(details[index].slice(1),[String(perMovement.confirmedSets),String(perMovement.repetitions),number(perMovement.volumeKg)])
      const movement = await api.get('/v1/stats/trends?zone='+encodeURIComponent(zone)+'&exercise='+encodeURIComponent(row.exerciseId))
      for (const point of movement.exercise.items) {
        const observed = sessions.find(item => item.id === point.sessionId)
        const group = confirmed(observed).filter(set => observed.occurrences.some(o =>
          o.id === set.occurrenceId && o.exerciseId === row.exerciseId))
        assert.equal(point.e1rm?.e1rmKg ?? null,estimate(group))
      }
    }

    const weeks = trends.series.items.map(row => {
      assert.equal(new Date(row.start).getUTCDay(),1)
      const computed = {completedSessions:finished.filter(w => monday(w.completedAt) === row.start).length,
        ...count(sets.filter(s => monday(s.createdAt) === row.start))}
      for (const key of fields) assert.equal(row[key],computed[key])
      return computed
    })
    for (const key of fields) assert.equal(weeks.reduce((n,row) => n+row[key],0),expected[key])
    for (const [i,key] of fields.entries()) {
      const suffix = key === 'volumeKg' ? ' kg' : ''
      const value = rows => rows.reduce((n,row) => n+row[key],0)
      const current = value(weeks.slice(-4)), previous = value(weeks.slice(-8,-4))
      for (const mode of ['compact','cards','chart']) {
        const html = await rendered(api,metrics[i],'weekly',mode)
        assert.ok(html.includes('class="report-number">'+number(current)+suffix+'</strong>'))
        if (mode !== 'chart') continue
        assert.ok(html.includes(number(current-previous)+suffix+' vs previous 4 weeks'))
        assert.deepEqual(cells(html),weeks.slice(-4).map(w => w.confirmedSets || w.completedSessions ? number(w[key])+suffix : 'No activity'))
      }
      for (const range of ['monthly','year']) {
        const length = range === 'monthly' ? 6 : 12
        const html = await rendered(api,metrics[i],range)
        const end = new Date(trends.today.slice(0,7)+'-01')
        const months = Array.from({length},(_,index) => {
          const date = new Date(end)
          date.setUTCMonth(end.getUTCMonth()+index+1-length)
          const month = date.toISOString().slice(0,7)
          return {completedSessions:finished.filter(w => local(w.completedAt).startsWith(month)).length,
            ...count(sets.filter(s => local(s.createdAt).startsWith(month)))}
        })
        assert.ok(html.includes('class="report-number">'+number(value(months))+suffix+'</strong>'))
        assert.deepEqual(cells(html),months.map(m => m.confirmedSets || m.completedSessions ? number(m[key])+suffix : 'No activity'))
      }
      const all = await rendered(api,metrics[i],'all')
      assert.ok(all.includes('class="report-number">'+number(expected[key])+suffix+'</strong>'))
    }
    const strength = trends.exercise
    const estimates = sessions.map(session => confirmed(session).filter(set =>
      session.occurrences.some(o => o.id === set.occurrenceId && o.exerciseId === strength.exerciseId)))
      .filter(group => group.length).slice(0,12).reverse().map(estimate)
    assert.deepEqual(strength.items.map(item => item.e1rm?.e1rmKg ?? null),estimates)
    const html = await rendered(api,'estimated_strength')
    assert.deepEqual(cells(html),estimates.map(n => n == null ? 'No measured weight' : number(n)+' kg'))
    assert.ok(html.includes('class="report-number">'+number(estimates.at(-1))+' kg</strong>'))
  })
})
