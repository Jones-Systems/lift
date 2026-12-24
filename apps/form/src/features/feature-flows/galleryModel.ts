// Gallery selection for the feature-flows page: which flow, which screen of it, which text size, and
// whether the gallery bar is shown. It reads and writes the query string only; nothing here draws.
//
//   ?gallery=1&page=feature-flows                       the list of flows
//   &flow=margin-note-membership&state=membership-unknown&size=ax2&chrome=0

export const FLOW_IDS = ['body-form-review', 'voice-coach-v3', 'community-v7', 'margin-note-membership'] as const;
export type FlowId = (typeof FLOW_IDS)[number];

export const SIZE_IDS = ['system', 'ax2', 'large'] as const;
export type SizeId = (typeof SIZE_IDS)[number];

export type Selection = Readonly<{
  /** `null` shows the list of flows. */
  flow: FlowId | null;
  /** A screen id of the chosen flow, or `null` for the flow's first. */
  state: string | null;
  size: SizeId;
  /** The gallery bar above the flow. Off for clean captures. */
  chrome: boolean;
}>;

export const LIST: Selection = { flow: null, state: null, size: 'system', chrome: true };

export const isFlowId = (value: unknown): value is FlowId => typeof value === 'string' && (FLOW_IDS as readonly string[]).includes(value);
export const isSizeId = (value: unknown): value is SizeId => typeof value === 'string' && (SIZE_IDS as readonly string[]).includes(value);

const OFF = new Set(['0', 'false', 'off', 'no']);

/** Reads a selection from a `?query` string. Unknown values fall back to the list, the first screen or the system text size. */
export function parseSelection(search: string | null | undefined): Selection {
  if (!search) return LIST;
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const flowParam = (params.get('flow') ?? '').trim().toLowerCase();
  const sizeParam = (params.get('size') ?? '').trim().toLowerCase();
  const chromeParam = (params.get('chrome') ?? '').trim().toLowerCase();
  return {
    flow: isFlowId(flowParam) ? flowParam : null,
    state: params.get('state')?.trim().toLowerCase() || null,
    size: isSizeId(sizeParam) ? sizeParam : 'system',
    chrome: !OFF.has(chromeParam),
  };
}

/** The query string for a selection, always opening this page. Defaults are left out so links stay short. */
export function selectionQuery(selection: Selection): string {
  const parts = ['gallery=1', 'page=feature-flows'];
  if (selection.flow) {
    parts.push(`flow=${selection.flow}`);
    if (selection.state) parts.push(`state=${encodeURIComponent(selection.state)}`);
    if (selection.size !== 'system') parts.push(`size=${selection.size}`);
    if (!selection.chrome) parts.push('chrome=0');
  }
  return `?${parts.join('&')}`;
}

const OWNED = ['flow', 'state', 'size', 'chrome'] as const;

/** The current query with this page's own keys replaced, so unrelated keys (such as `capture`) survive. */
export function mergeQuery(current: string, selection: Selection): string {
  const params = new URLSearchParams(current.startsWith('?') ? current.slice(1) : current);
  for (const key of OWNED) params.delete(key);
  params.set('gallery', '1');
  params.set('page', 'feature-flows');
  const own = new URLSearchParams(selectionQuery(selection).slice(1));
  for (const key of OWNED) {
    const value = own.get(key);
    if (value !== null) params.set(key, value);
  }
  return `?${params.toString()}`;
}

/** A screen id that exists in the flow, else the flow's first. */
export function resolveState(states: readonly { id: string }[], wanted: string | null): string {
  return states.find((item) => item.id === wanted)?.id ?? states[0].id;
}
