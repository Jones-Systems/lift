import { isDeepStrictEqual as same } from 'node:util';
import { DomainError } from '../errors.js';
import { destinations, screenRules, uiConfigMaxBytes, uiConfigSchemaId, uiCustomizationConfig, v2Config, v2SchemaId,
  type StoredConfig, type UiConfigV2, type UiCustomizationConfig } from './schemas.js';

type LegacyItem = UiCustomizationConfig['navigation']['items'][number];
type Item = UiConfigV2['navigation']['items'][number];
type Block = UiConfigV2['home']['blocks'][number];
const legacy = (item: Item): item is LegacyItem => Object.hasOwn(destinations, item.destination);
const normalize = (s: string) => s.normalize('NFC').toLocaleLowerCase('en');

export function upgrade(config: StoredConfig): UiConfigV2 {
  return config.schema === v2SchemaId ? config : { ...config, schema: v2SchemaId, screens: [],
    appearance: { experience: 'friendly', figure: 'illustrated', lettering: 'casual' } };
}

function legacyItems(source: Item[]) {
  const items = source.filter(legacy);
  for (const destination of ['home', 'workouts', 'reports', 'coach'] as const) {
    if (items.some(i => i.destination === 'home') && items.filter(i => destinations[i.destination].kind === 'screen').length >= 2) break;
    if (items.some(i => i.destination === destination)) continue;
    const used = new Set(items.map(i => normalize(i.label ?? destinations[i.destination].label)));
    let label: string | null = null;
    for (let n = 1; used.has(normalize(label ?? destinations[destination].label)); n++) label = 'Tab ' + n;
    items.push({ destination, label, icon: null });
  }
  return items;
}

function legacyBlocks(blocks: Block[], limit: number) {
  const reports = blocks.filter(b => b.type === 'report').slice(0, limit);
  // When all of the early blocks are hidden, reserve a slot for the first visible report.
  if (blocks.every(b => b.hidden || (b.type === 'report' && !reports.includes(b)))) {
    const visible = blocks.find(b => !b.hidden);
    if (visible?.type === 'report') reports[limit - 1] = visible;
  }
  return blocks.filter(b => b.type !== 'report' || reports.includes(b)).slice(0, 10).map(b =>
    b.type === 'report' && b.settings.maxReports > 4 ? { ...b, settings: { ...b.settings, maxReports: 4 } } : b);
}

export function projectV2ToV1(config: StoredConfig): UiCustomizationConfig {
  if (config.schema === uiConfigSchemaId) return config;
  const { appearance, screens, ...shared } = config;
  const projected = { ...shared, schema: uiConfigSchemaId, navigation: { items: legacyItems(config.navigation.items) },
    home: { blocks: legacyBlocks(config.home.blocks, screenRules.home.allowed.report!) },
    reports: { blocks: legacyBlocks(config.reports.blocks, screenRules.reports.allowed.report!) } };
  // Only navigation labels can contain unbounded combining sequences in the shared sections.
  if (Buffer.byteLength(JSON.stringify(projected)) > uiConfigMaxBytes) {
    projected.navigation.items = projected.navigation.items.map(item => ({ ...item, label: null }));
  }
  return uiCustomizationConfig.parse(projected);
}

function incompatible(): never {
  throw new DomainError(422, 'invalid_request', 'This edit conflicts with a newer layout.');
}

// Put unrepresented entries back in their original slots, retaining their relative order.
function restore<T>(edits: T[], original: T[], omitted: (entry: T) => boolean) {
  const result = [...edits];
  original.forEach((entry, index) => { if (omitted(entry)) result.splice(index, 0, entry); });
  return result;
}

export function overlayLegacy(stored: StoredConfig, next: UiCustomizationConfig): StoredConfig {
  if (stored.schema === uiConfigSchemaId) return next;
  const base = projectV2ToV1(stored);
  const merged = { ...upgrade(next), appearance: stored.appearance, screens: stored.screens };
  const original = stored.navigation.items;
  if (same(base.navigation, next.navigation)) merged.navigation = stored.navigation;
  else {
    const edits = next.navigation.items.flatMap(item => {
      const old = original.find(i => i.destination === item.destination);
      const before = base.navigation.items.find(i => i.destination === item.destination);
      if (!old && same(item, before)) return []; // Synthetic padding is not a saved tab.
      return [old && item.label === before?.label ? { ...item, label: old.label } : item];
    });
    merged.navigation = { items: restore<Item>(edits, original, i => !legacy(i)) };
  }
  for (const page of ['home', 'reports'] as const) {
    const represented = base[page].blocks;
    if (same(represented, next[page].blocks)) {
      merged[page] = stored[page];
      continue;
    }
    const visibleIds = new Set(represented.map(b => b.id));
    const edits = next[page].blocks.map(block => {
      const old = stored[page].blocks.find(b => b.id === block.id);
      if (old?.type !== 'report' || old.settings.maxReports <= 4) return block;
      if (block.type !== 'report' || block.settings.maxReports !== 4) incompatible();
      return { ...block, settings: { ...block.settings, maxReports: old.settings.maxReports } };
    });
    // Moving an exposed report past overflow would make a different report visible to v1.
    const omitted = (block: Block) => !visibleIds.has(block.id);
    const restored = restore(edits, stored[page].blocks, omitted);
    const limit = screenRules[page].allowed.report!;
    merged[page] = { blocks: same(legacyBlocks(restored, limit), next[page].blocks)
      ? restored : [...edits, ...stored[page].blocks.filter(omitted)] };
  }
  const result = v2Config.safeParse(merged);
  if (!result.success || !same(projectV2ToV1(result.data), next)) incompatible();
  return result.data;
}
