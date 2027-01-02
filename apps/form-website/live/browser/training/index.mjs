import { chartInteractions } from './charts.mjs'
import { home } from './home.mjs'
import { workouts, workoutStarter } from './workouts.mjs'
import { reports } from './reports.mjs'
import { historyView } from './history.mjs'
import { screenView } from './screen.mjs'
import { createReportDataAdapter, loadSection, renderBlocks } from './pieces.mjs'
import { calendar } from './calendar.mjs'
import { exercises } from './exercises.mjs'
import { plans } from './plans.mjs'

export { createReportDataAdapter, renderBlocks }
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
    async function request(path, method = 'GET', body, key) {
      signal.throwIfAborted()
      const init = { method, body, signal, ...(key && { idempotencyKey:key, headers:{ 'Idempotency-Key':key } }) }
      const result = await (typeof transport === 'function' ? transport(path, init) : transport.request(path, init))
      signal.throwIfAborted()
      if (method !== 'GET') data.invalidate()
      return result
    }
    const data = options.reportData ?? createReportDataAdapter({ get:path => request(path) }, { signal })
    const get = data.get
    const load = (node, task) => loadSection(node, task, signal)
    // The shell hands non-Coach views empty placeholder lists, so these views read their own plans and exercises.
    const context = { ...options, plans:undefined, exercises:undefined, preferences, config:uiConfig.config ?? uiConfig, signal, get, request, load,
      zone:preferences.zone || Intl.DateTimeFormat().resolvedOptions().timeZone, unit:preferences.loadUnit === 'lb' ? 'lb' : 'kg' }
    chartInteractions(root, signal)
    load(root, () => view(root, context))
    return { destroy() { controller.abort(); root.remove() } }
  }
}

export const mountHomeView = mount((root,ctx) => {
  // Today shows its own preview first, so its Start button really starts.
  const start = workoutStarter(root,ctx)
  return home(root,ctx,(plan,resume) => start(plan,resume,true))
})
export const mountWorkoutsView = mount(workouts)
export const mountReportsView = mount(reports)
export const mountHistoryView = mount(historyView)
export const mountScreenView = mount(screenView)
export const mountCalendarView = mount(calendar)
export const mountExercisesView = mount(exercises)
export const mountPlansView = mount(plans)
