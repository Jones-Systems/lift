import { chartInteractions } from './charts.mjs'
import { home } from './home.mjs'
import { workouts, workoutStarter } from './workouts.mjs'
import { reports } from './reports.mjs'
import { calendar } from './calendar.mjs'
import { exercises } from './exercises.mjs'
import { plans } from './plans.mjs'

export { formatWeight, buildSvgBarChart } from './charts.mjs'
export { computeWorkoutDiff, createRestTimerState } from './workouts.mjs'
export { buildCalendarGrid } from './calendar.mjs'

function mount(view) {
  return (container, options) => {
    const controller = new AbortController()
    const { signal } = controller
    options.signal?.addEventListener('abort', () => controller.abort(), { once:true, signal })
    const { transport, preferences = {}, uiConfig = {} } = options
    const root = document.createElement('div')
    root.className = 'training'
    container.replaceChildren(root)
    const cache = new Map()
    async function request(path, method = 'GET', body, key) {
      signal.throwIfAborted()
      const init = { method, body, signal, ...(key && { idempotencyKey:key, headers:{ 'Idempotency-Key':key } }) }
      const result = await (typeof transport === 'function' ? transport(path, init) : transport.request(path, init))
      signal.throwIfAborted()
      return result
    }
    function get(path) {
      if (!cache.has(path)) cache.set(path, request(path).catch(error => { cache.delete(path); throw error }))
      return cache.get(path)
    }
    function load(node, task) {
      node.innerHTML = '<p role="status">Loading…</p>'
      Promise.resolve().then(task).catch(() => {
        if (signal.aborted) return
        node.innerHTML = '<p role="alert">Couldn’t load this section.</p><button>Try again</button>'
        node.querySelector('button').onclick = () => load(node, task)
      })
    }
    const context = { ...options, preferences, config:uiConfig.config ?? uiConfig, signal, get, request, load,
      zone:preferences.zone || Intl.DateTimeFormat().resolvedOptions().timeZone, unit:preferences.loadUnit === 'lb' ? 'lb' : 'kg' }
    chartInteractions(root, signal)
    load(root, () => view(root, context))
    return { destroy() { controller.abort(); root.remove() } }
  }
}

export const mountHomeView = mount((root,ctx) => home(root,ctx,workoutStarter(root,ctx)))
export const mountWorkoutsView = mount(workouts)
export const mountReportsView = mount(reports)
export const mountCalendarView = mount(calendar)
export const mountExercisesView = mount(exercises)
export const mountPlansView = mount(plans)
