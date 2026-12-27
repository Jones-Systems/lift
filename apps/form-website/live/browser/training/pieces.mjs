import { webShortcuts } from '../studio/schema.mjs';
import { chartInteractions, escape as h, formatWeight } from './charts.mjs';
import { catalog, exerciseName } from './exercises.mjs';
import { dashboard } from './home.mjs';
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
  const path = '/v1/movement-assessments';
  const read = async () => {
    try { return await ctx.get(`${path}?include=unscored`); }
    catch (error) {
      if (error.status !== 422 || error.code !== 'movement_assessment_invalid_input') throw error;
      return ctx.get(path);
    }
  };
  let text;
  try {
    const { items } = await read();
    if (!Array.isArray(items)) throw new Error('Invalid assessments');
    text = items.length ? 'Recent form checks · ' + items.length : 'No form checks yet.';
  } catch (error) {
    if (error.status !== 501) throw error;
    text = 'Form checks are unavailable on this server.';
  }
  node.innerHTML = '<h2>Form checks</h2><p>' + text + '</p>';
}

async function totals(node, ctx, byMovement) {
  const stats = await ctx.get('/v1/stats');
  const count = (n, label) => h(n ?? 'Unknown') + ' ' + label + (n === 1 ? '' : 's');
  const summary = row => [count(row.confirmedSets, 'set'), count(row.repetitions, 'rep'),
    row.volumeKg === 0 ? '0 ' + ctx.unit : formatWeight(row.volumeKg, ctx.unit)].join(' · ');
  if (byMovement) {
    const names = new Map((await catalog(ctx).catch(() => [])).map(item => [item.id, item.name]));
    node.innerHTML = '<h2>By movement</h2>' + (stats.byExercise.map(row =>
      '<p>' + h(exerciseName(row.exerciseId, names)) + ' · ' + summary(row) + '</p>').join('') || 'No sets yet');
  } else node.innerHTML = '<h2>All time</h2>' + count(stats.completedSessions, 'workout') + ' · ' + summary(stats);
  if (stats.includesActiveConfirmedSets)
    node.insertAdjacentHTML('beforeend', '<p>Includes confirmed sets from active workouts.</p>');
}

function piece(node, block, ctx) {
  const { type, settings = {} } = block;
  switch (type) {
    case 'report': return report(node, ctx, { ...settings, viewMode: node.dataset.size });
    case 'recent_workouts': return history(node, ctx, settings.count);
    case 'form_checks': return checks(node, ctx);
    case 'totals':
    case 'by_movement': return totals(node, ctx, type === 'by_movement');
    case 'trends_link':
      node.innerHTML = '<button>Explore trends</button>';
      node.querySelector('button').onclick = () => report(node, ctx, { range: 'weekly', viewMode: 'chart',
        reportTypes: ['volume', 'estimated_strength', 'movement_balance', 'personal_records'] });
      return;
    case 'plan_list': return plans(node, ctx);
    case 'workout':
    case 'workout_start':
    case 'plan_summary':
    case 'coach_prompt':
    case 'greeting':
    case 'shortcuts':
      if (type === 'shortcuts' && !settings.items.some(item => Object.hasOwn(webShortcuts, item))) {
        node.textContent = 'Your selected shortcuts are mobile only.';
        return;
      }
      node.className = '';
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
  stack.className = 'training tr-stack';
  container.replaceChildren(stack);
  if (!context.load) chartInteractions(stack, signal);
  return Promise.all(blocks.filter(block => !block.hidden).map(block => {
    const node = document.createElement('section');
    node.className = 'tr-card';
    node.dataset.block = block.type;
    const size = block.size ?? block.settings?.viewMode;
    node.dataset.size = ['compact', 'chart'].includes(size) ? size : 'cards';
    stack.append(node);
    return ctx.load(node, () => piece(node, block, ctx));
  }));
}
