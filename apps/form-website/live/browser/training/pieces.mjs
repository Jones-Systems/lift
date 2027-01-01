import { webShortcuts } from '../studio/schema.mjs';
import { chartInteractions, escape as h, formatWeight, dayLabel } from './charts.mjs';
import { exerciseName, exerciseNames } from './exercises.mjs';
import { activePath, dashboard } from './home.mjs';
import { civil } from './calendar.mjs';
import { plans } from './plans.mjs';
import { history, report, trendsPath } from './reports.mjs';

export function createReportDataAdapter(api, { signal, zone = 'UTC' } = {}) {
  const cache = new Map();
  function invalidate(path) {
    if (path === undefined) cache.clear();
    else cache.delete(path);
  }
  async function get(path) {
    signal?.throwIfAborted();
    if (!cache.has(path)) {
      const request = api.get ? api.get(path, { signal }) : api(path, { signal });
      cache.set(path, request);
    }
    const pending = cache.get(path);
    try {
      const result = await pending;
      signal?.throwIfAborted();
      return result;
    } catch (error) {
      if (cache.get(path) === pending) invalidate(path);
      throw error;
    }
  }
  return { get, invalidate, stats: () => get('/v1/stats'),
    trends: (range, exercise) => get(trendsPath(zone, range, exercise)) };
}

export function loadSection(node, task, signal) {
  node.innerHTML = '<p role="status">Loading…</p>';
  return Promise.resolve().then(task).catch(() => {
    if (signal?.aborted) return;
    node.innerHTML = '<p role="alert">Couldn’t load this section.</p><button>Try again</button>';
    node.querySelector('button').onclick = () => loadSection(node, task, signal);
  });
}

async function checks(node, ctx) {
  let text;
  try {
    const { items } = await ctx.get('/v1/movement-assessments');
    if (!Array.isArray(items)) throw new Error('Invalid assessments');
    text = items.length ? items.map(item => {
      const label = item.exerciseLabel || item.exerciseKind?.replaceAll('_', ' ') || 'Form check';
      const reps = item.summary?.totalRepCount ?? item.summary?.repCount;
      const date = item.createdAt ? dayLabel(civil(item.createdAt, ctx.zone)) : '';
      const title = [label, date, reps == null ? '' : reps + (reps === 1 ? ' rep' : ' reps')].filter(Boolean).join(' · ');
      const strengths = (item.critique?.strengths ?? []).map(text => '<p>' + h(text) + '</p>');
      const issues = (item.critique?.issues ?? []).map(issue => '<p><strong>' + h(issue.title) + '</strong> ' + h(issue.cue) + '</p>');
      const results = [...strengths, ...issues].join('');
      return '<li>' + (results ? '<details><summary>' + h(title) + '</summary>' + results + '</details>' : h(title)) + '</li>';
    }).join('') : '';
    text = text ? '<ul class="report-checks">' + text + '</ul>' :
      '<p>No form checks yet. Save one in the app to see it here.</p>';
  } catch (error) {
    if (error.status !== 501) throw error;
    text = '<p>Form checks are unavailable here. Open the mobile app to check your results.</p>';
  }
  node.innerHTML = '<h2>Form checks</h2>' + text;
}

export async function totals(node, ctx, byMovement) {
  const stats = await ctx.get('/v1/stats');
  const count = (n, label) => h(n ?? 'Unknown') + ' ' + label + (n === 1 ? '' : 's');
  const summary = row => [count(row.confirmedSets, 'set'), count(row.repetitions, 'rep'),
    row.volumeKg === 0 ? '0 ' + ctx.unit : formatWeight(row.volumeKg, ctx.unit)].join(' · ');
  if (byMovement) {
    const names = await exerciseNames(ctx);
    node.innerHTML = '<h2>By movement</h2>' + (stats.byExercise.map(row =>
      '<p>' + h(exerciseName(row.exerciseId, names)) + ' · ' + summary(row) + '</p>').join('') || 'No sets yet');
  } else node.innerHTML = '<h2>All time</h2><strong class="report-number">' +
    count(stats.completedSessions, 'workout') + '</strong><p>' + summary(stats) + '</p>';
  // The flag describes the totals in general. Only mention it while a workout is open.
  if (stats.includesActiveConfirmedSets && (await ctx.get(activePath).catch(() => null))?.session)
    node.insertAdjacentHTML('beforeend', '<p>Includes sets from your workout in progress.</p>');
}

function piece(node, block, ctx) {
  const { type, settings = {} } = block;
  switch (type) {
    case 'report': return report(node, ctx, { ...settings, viewMode: node.dataset.size });
    case 'recent_workouts': return exerciseNames(ctx).then(names => history(node, { ...ctx, names }, settings.count));
    case 'form_checks': return checks(node, ctx);
    case 'totals':
    case 'by_movement': return totals(node, ctx, type === 'by_movement');
    case 'trends_link':
      node.innerHTML = '<h2>Trends</h2><p>See how your training changes over time.</p><button>Explore trends</button>';
      node.querySelector('button').onclick = () => {
        node.dataset.size = 'chart';
        report(node, ctx, { range: 'weekly', viewMode: 'chart',
          reportTypes: ['volume', 'estimated_strength', 'movement_balance', 'personal_records'] });
      };
      return;
    case 'plan_list': return plans(node, ctx);
    case 'workout':
    case 'workout_start':
    case 'plan_summary':
    case 'coach_prompt':
    case 'greeting':
    case 'shortcuts':
      if (type === 'shortcuts' && !settings.items.some(item => Object.hasOwn(webShortcuts, item))) {
        node.innerHTML = '<p>Your selected shortcuts are mobile only.</p><div class="tr-row">' +
          '<a href="/app/workouts/">Workouts</a><a href="/app/plans/">Plans</a><a href="/studio/">Studio</a></div>';
        return;
      }
      node.classList.add('report-embedded');
      return dashboard(node, { ...ctx, config: { workouts: { blocks: [block] } } }, 'workouts', ctx.start);
    default: node.textContent = 'This block is unavailable in this build.';
  }
}

export function renderBlocks(container, blocks, context) {
  const { signal = new AbortController().signal, preferences = {} } = context;
  signal?.throwIfAborted();
  const zone = context.zone ?? preferences.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const data = context.reportData ?? createReportDataAdapter(context.api, { signal, zone });
  const ctx = { ...context, signal, zone, preferences, unit: context.unit ?? (preferences.loadUnit === 'lb' ? 'lb' : 'kg'),
    get: context.get ?? data.get, load: context.load ?? ((node, task) => loadSection(node, task, signal)) };
  const stack = document.createElement('div');
  stack.className = 'training report-grid';
  container.replaceChildren(stack);
  if (!context.load) chartInteractions(stack, signal);
  return Promise.all(blocks.filter(block => !block.hidden).map(block => {
    const node = document.createElement('section');
    node.className = 'report-piece';
    node.dataset.block = block.type;
    if (block.id) node.dataset.blockId = block.id;
    const size = block.size ?? block.settings?.viewMode;
    node.dataset.size = ['compact', 'chart'].includes(size) ? size : 'cards';
    stack.append(node);
    return ctx.load(node, () => piece(node, block, ctx));
  }));
}
