import { ApiError } from './transport.mjs';
import { defaultUiConfig, destinations, iconIds, screenRules, uiConfigSchemaId, validateUiConfig } from './studio/schema.mjs';

export const v2SchemaId = 'form.ui-customization/v2';
const endpoint = '/v1/me/ui-customization';
const customLimits = { report: 8, totals: 1, by_movement: 1, recent_workouts: 1, trends_link: 1,
  workout: 2, plan_summary: 1, coach_prompt: 1, shortcuts: 1 };
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const segments = new Intl.Segmenter('en');
function title(text, limit) {
  return typeof text === 'string' && text && text === text.trim() &&
    !/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(text) && !/\p{Cf}/u.test(text.replaceAll('\u200d', '')) &&
    [...segments.segment(text)].length <= limit;
}

function validNavigation(items, screens) {
  if (!Array.isArray(items) || items.length < 2 || items.length > 6) return false;
  const targets = new Map(Object.entries(destinations));
  targets.set('history', { kind: 'screen', label: 'History' });
  for (const screen of screens) targets.set('screen:' + screen.id, { kind: 'screen', label: screen.title });
  const used = new Set(), labels = new Set();
  let selectable = 0;
  for (const item of items) {
    if (!exact(item, ['destination', 'label', 'icon'])) return false;
    const target = targets.get(item.destination);
    if (!target || (item.icon !== null && !iconIds.includes(item.icon)) ||
        (item.label !== null && !title(item.label, 10))) return false;
    used.add(item.destination);
    labels.add((item.label ?? target.label).normalize('NFC').toLocaleLowerCase('en'));
    if (target.kind === 'screen') selectable++;
  }
  return used.has('home') && selectable >= 2 && used.size === items.length && labels.size === items.length;
}

// V2 widens stack sizes and report counts. Validate the shared block fields
// through Studio's existing schema, independent of legacy stack limits.
function validStack(blocks, limits) {
  if (!Array.isArray(blocks) || !blocks.length || blocks.length > 16 || !blocks.some(b => b?.hidden === false))
    return false;
  const ids = new Set();
  for (const block of blocks) {
    if (!block || !Object.hasOwn(limits, block.type) || --limits[block.type] < 0 || ids.has(block.id)) return false;
    ids.add(block.id);
    const candidate = defaultUiConfig();
    const screen = Object.keys(screenRules).find(key => Object.hasOwn(screenRules[key].allowed, block.type));
    let normalized = block;
    if (block.type === 'report') {
      const max = block.settings?.maxReports;
      if (!Number.isInteger(max) || max < 1 || max > 8 || max > block.settings.reportTypes?.length) return false;
      normalized = { ...block, settings: { ...block.settings, maxReports: Math.min(4, max) } };
    }
    candidate[screen].blocks = [normalized];
    if (validateUiConfig(candidate).some(issue => issue.message !== 'visible_block_required')) return false;
  }
  return true;
}

export function validUiConfig(config) {
  if (config?.schema === uiConfigSchemaId) return !validateUiConfig(config).length;
  if (config?.schema !== v2SchemaId || new TextEncoder().encode(JSON.stringify(config)).length > 32768) return false;
  const { appearance, screens, navigation, home, reports, ...rest } = config;
  if (!exact(appearance, ['experience', 'figure', 'lettering']) ||
      !['friendly', 'muted', 'clinical'].includes(appearance.experience) ||
      !['illustrated', 'anatomy'].includes(appearance.figure) ||
      !['casual', 'formal'].includes(appearance.lettering) ||
      !Array.isArray(screens) || screens.length > 4 || new Set(screens.map(s => s?.id)).size !== screens.length ||
      !screens.every(s => exact(s, ['id', 'title', 'icon', 'blocks']) && /^s_[a-z0-9]{1,16}$/.test(s.id) &&
        typeof s.id === 'string' && title(s.title, 20) && iconIds.includes(s.icon) && validStack(s.blocks, { ...customLimits })))
    return false;
  const defaults = defaultUiConfig();
  return exact(navigation, ['items']) && validNavigation(navigation.items, screens) &&
    exact(home, ['blocks']) && validStack(home.blocks, { ...screenRules.home.allowed, report: 6 }) &&
    exact(reports, ['blocks']) && validStack(reports.blocks, { ...screenRules.reports.allowed, report: 12 }) &&
    !validateUiConfig({ ...rest, schema: uiConfigSchemaId, navigation: defaults.navigation,
      home: defaults.home, reports: defaults.reports }).length;
}

export function createCustomizationSync(api) {
  let current, legacyEndpoint = false;
  const generation = api.generation();
  async function sync(method, body, options = {}) {
    const path = endpoint + (method === 'post' ? '/reset' : '');
    const check = () => {
      api.assertCurrent(generation);
      options.signal?.throwIfAborted();
    };
    const send = url => method === 'get' ? api.get(url, options) : api[method](url, body, options);
    check();
    let result, fallback = false;
    try {
      result = await send(legacyEndpoint ? path : path + '?version=2');
    } catch (error) {
      if (legacyEndpoint || !(error.status === 404 || (error.status === 422 && error.code === 'unsupported_version')))
        throw error;
      check();
      result = await send(path);
      fallback = true;
    }
    check();
    if (!Number.isSafeInteger(result?.revision) || result.revision < 0 ||
        (result.revision === 0 ? result.derived !== true || result.updatedAt !== null :
          result.derived !== false || typeof result.updatedAt !== 'string' || !Number.isFinite(Date.parse(result.updatedAt))) ||
        (method !== 'get' && result.revision !== body.expectedRevision + 1) ||
        !validUiConfig(result.config)) throw new ApiError(0, 'invalid_customization');
    if (current && result.revision < current.revision) throw new ApiError(409, 'stale_revision');
    if (fallback) legacyEndpoint = true;
    current = result;
    return current;
  }
  return {
    get current() { return current; },
    get serverSupportsV2() { return current?.config.schema === v2SchemaId; },
    load: options => sync('get', undefined, options),
    save: (config, options) => sync('put', { config, expectedRevision: current.revision }, options),
    patch: (sections, options) => sync('patch', { ...sections, expectedRevision: current.revision }, options),
    reset: options => sync('post', { expectedRevision: current.revision }, options),
  };
}

export function saveAppMode(api, appMode, expectedRevision, options) {
  if (!['basic', 'advanced'].includes(appMode)) throw new TypeError('Invalid app mode');
  return api.patch('/v1/me/preferences', { appMode, expectedRevision }, options);
}
