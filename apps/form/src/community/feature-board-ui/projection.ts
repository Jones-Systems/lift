import type { FeatureCategory, FeatureQuery, FeatureStatus, FeatureVisibility } from '../../api/featureBoard';
import type { FeatureBoardSnapshot } from '../../features/feature-board/controller';
import type {
  BoardDetail, BoardDetailView, BoardFilters, BoardListStatus, BoardListView, BoardNotice, BoardRow, FeatureBoardView,
} from './contracts';

export const STATUS_LABELS: Readonly<Record<FeatureStatus, string>> = {
  submitted: 'Submitted', under_consideration: 'Under consideration', planned: 'Planned',
  in_progress: 'In progress', released: 'Released', not_planned: 'Not planned',
};
export const CATEGORY_LABELS: Readonly<Record<FeatureCategory, string>> = {
  general: 'General', workouts: 'Workouts', plans: 'Plans', coaching: 'Coaching',
  accessibility: 'Accessibility', community: 'Community', settings: 'Settings',
};
export const STATUSES = Object.keys(STATUS_LABELS) as readonly FeatureStatus[];
export const CATEGORIES = Object.keys(CATEGORY_LABELS) as readonly FeatureCategory[];
export const NO_FILTERS: BoardFilters = Object.freeze({ status: null, category: null });

const VISIBILITIES: readonly FeatureVisibility[] = ['pending', 'published', 'hidden', 'withdrawn'];
const ID = /^[a-zA-Z0-9_-]{1,128}$/u;
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/u;
const MAX_PAGE = 200, MAX_PAGE_SIZE = 50, MAX_TITLE = 200, MAX_TEXT = 5000, MAX_REASON = 1000, SUMMARY = 140;
const ENDED_TEXT = 'Feature requests are no longer available in this session.';

type ParsedFeature = Readonly<{
  id: string; title: string; description: string; category: FeatureCategory; status: FeatureStatus;
  statusReason: string | null; createdAt: string; visibility: FeatureVisibility; voteCount: number; supported: boolean;
}>;
type ParsedPage = Readonly<{ features: readonly ParsedFeature[]; page: number; pageSize: number; hasMore: boolean }>;
type ParsedDetail = Readonly<{
  feature: ParsedFeature; combined: boolean; original: Readonly<{ title: string; description: string }> | null;
}>;

// The resource hands the controller an unvalidated body, so every field is checked before display.
// Only own data properties are read; a failed check discards the whole value rather than showing part of it.
function own(value: unknown, name: string): unknown {
  if (value === null || typeof value !== 'object') return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, name);
  return descriptor && 'value' in descriptor ? descriptor.value : undefined;
}
const isRecord = (value: unknown): value is object => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value.length > 0 && [...value].length <= max ? value : null;
const integer = (value: unknown, min: number, max: number): number | null =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max ? value : null;
const member = <T extends string>(value: unknown, list: readonly T[]): T | null =>
  typeof value === 'string' && (list as readonly string[]).includes(value) ? value as T : null;
const identifier = (value: unknown): string | null => typeof value === 'string' && ID.test(value) ? value : null;
const timestamp = (value: unknown): string | null =>
  typeof value === 'string' && STAMP.test(value) && Number.isFinite(Date.parse(value)) ? value : null;

function parseFeature(value: unknown): ParsedFeature | null {
  if (!isRecord(value)) return null;
  const id = identifier(own(value, 'id')), title = text(own(value, 'title'), MAX_TITLE);
  const description = text(own(value, 'description'), MAX_TEXT);
  const category = member(own(value, 'category'), CATEGORIES), status = member(own(value, 'status'), STATUSES);
  const rawReason = own(value, 'statusReason');
  const statusReason = rawReason === null ? null : text(rawReason, MAX_REASON);
  const createdAt = timestamp(own(value, 'createdAt')), visibility = member(own(value, 'visibility'), VISIBILITIES);
  const voteCount = integer(own(value, 'voteCount'), 0, Number.MAX_SAFE_INTEGER);
  const supported = own(value, 'supported');
  if (id === null || title === null || description === null || category === null || status === null ||
    rawReason !== null && statusReason === null || createdAt === null || visibility === null ||
    integer(own(value, 'revision'), 1, Number.MAX_SAFE_INTEGER) === null || voteCount === null ||
    typeof supported !== 'boolean' || own(value, 'authorLabel') !== 'Form member') return null;
  return Object.freeze({ id, title, description, category, status, statusReason, createdAt, visibility, voteCount, supported });
}

function parsePage(value: unknown): ParsedPage | null {
  if (!isRecord(value)) return null;
  const rows = own(value, 'features'), page = integer(own(value, 'page'), 1, MAX_PAGE);
  const pageSize = integer(own(value, 'pageSize'), 1, MAX_PAGE_SIZE), hasMore = own(value, 'hasMore');
  if (!Array.isArray(rows) || page === null || pageSize === null || typeof hasMore !== 'boolean' || rows.length > pageSize) return null;
  const features: ParsedFeature[] = [], seen = new Set<string>();
  for (let index = 0; index < rows.length; index++) {
    const feature = parseFeature(rows[index]);
    if (feature === null || seen.has(feature.id)) return null;
    seen.add(feature.id); features.push(feature);
  }
  return Object.freeze({ features: Object.freeze(features), page, pageSize, hasMore });
}

function parseDetail(value: unknown, requestedId: string): ParsedDetail | null {
  if (!isRecord(value)) return null;
  const requested = identifier(own(value, 'requestedId')), canonical = identifier(own(value, 'canonicalId'));
  const combined = own(value, 'combined'), feature = parseFeature(own(value, 'feature')), original = own(value, 'original');
  if (requested === null || canonical === null || typeof combined !== 'boolean' || feature === null) return null;
  // The detail must answer the request that was opened, resolve to its own canonical record, and be marked combined exactly when aliased.
  if (requested !== requestedId || feature.id !== canonical || combined !== (requested !== canonical)) return null;
  if (original === undefined) return Object.freeze({ feature, combined, original: null });
  if (!combined || !isRecord(original)) return null;
  const title = text(own(original, 'title'), MAX_TITLE), description = text(own(original, 'description'), MAX_TEXT);
  if (title === null || description === null) return null;
  return Object.freeze({ feature, combined, original: Object.freeze({ title, description }) });
}

const clip = (value: string): string => {
  const characters = [...value];
  return characters.length <= SUMMARY ? value : `${characters.slice(0, SUMMARY).join('').trimEnd()}…`;
};
const supportLabel = (count: number): string => count === 1 ? '1 person supports this' : `${count} people support this`;
const meta = (feature: ParsedFeature): readonly string[] => [STATUS_LABELS[feature.status], CATEGORY_LABELS[feature.category],
  supportLabel(feature.voteCount), ...(feature.supported ? ['You support this'] : [])];
const REDACTED: Readonly<Record<Exclude<FeatureVisibility, 'published'>, { label: string; notice: string }>> = {
  pending: { label: 'Pending request', notice: 'This request is pending. Publication is not confirmed.' },
  hidden: { label: 'Hidden request', notice: 'This request is hidden. Its content is not displayed.' },
  withdrawn: { label: 'Withdrawn request', notice: 'This request was withdrawn. Its content is not displayed.' },
};

function row(feature: ParsedFeature): BoardRow {
  if (feature.visibility !== 'published') {
    return { id: feature.id, openable: false, ...REDACTED[feature.visibility], summary: null, meta: [], createdAt: null };
  }
  return { id: feature.id, openable: true, label: feature.title, notice: null, summary: clip(feature.description),
    meta: meta(feature), createdAt: feature.createdAt };
}

export function normalizeFilters(change: unknown, current: BoardFilters): BoardFilters | null {
  if (!isRecord(change)) return null;
  let { status, category } = current;
  for (const name of Reflect.ownKeys(change)) {
    if (name !== 'status' && name !== 'category') return null;
    const value = own(change, name);
    if (name === 'status') {
      if (value !== null && member(value, STATUSES) === null) return null;
      status = value as FeatureStatus | null;
    } else {
      if (value !== null && member(value, CATEGORIES) === null) return null;
      category = value as FeatureCategory | null;
    }
  }
  return Object.freeze({ status, category });
}

/** Read-only browse parameters. Omitting `page` asks for the first page, and `mine` is never sent. */
export function filterQuery(filters: BoardFilters): FeatureQuery {
  return { ...(filters.status === null ? {} : { status: filters.status }),
    ...(filters.category === null ? {} : { category: filters.category }) };
}
export function nextQuery(filters: BoardFilters, page: number, pageSize: number): FeatureQuery {
  // The controller's cursor is the returned page: ask for exactly the following page at the returned size.
  return { ...filterQuery(filters), page: page + 1, pageSize };
}

type ReadingFlags = Readonly<{ list: boolean; detail: boolean }>;
export type BoardLocalState = Readonly<{ filters: BoardFilters; selectedId: string | null }>;

const LIST_NOTICES: Readonly<Record<'idle' | 'loading' | 'stale' | 'unavailable' | 'error', string>> = {
  idle: 'Load feature requests to read the current page.',
  loading: 'Loading feature requests…',
  stale: 'This list changed. Refresh to read it again.',
  unavailable: 'Feature requests are not available right now. You can try again.',
  error: 'Feature requests could not be loaded. You can try again.',
};

export function projectList(snapshot: FeatureBoardSnapshot, filters: BoardFilters, reading: boolean): BoardListView {
  const load = snapshot.browse;
  let status: BoardListStatus, page: ParsedPage | null = null;
  switch (load.status) {
    case 'idle': status = 'idle'; break;
    case 'loading': status = 'loading'; break;
    case 'stale': status = 'stale'; break;
    case 'unavailable': status = load.error?.code === 'board_unavailable' ? 'unavailable' : 'error'; break;
    case 'ready':
      page = parsePage(load.value);
      status = page === null ? 'error' : page.features.length === 0 ? 'empty' : 'ready';
      break;
    default: status = 'error';
  }
  const busy = reading || status === 'loading', filtered = filters.status !== null || filters.category !== null;
  const hasMore = page?.hasMore ?? false;
  const canNext = !busy && page !== null && hasMore && page.page < MAX_PAGE;
  const notice: BoardNotice = status === 'ready' ? { kind: 'info', text: `Showing page ${page!.page} of feature requests.` }
    : status === 'empty' ? { kind: 'info', text: hasMore ? 'No requests on this page. You can read the next page.'
      : filtered ? 'No feature requests match the selected filters.' : 'There are no feature requests to show yet.' }
      : { kind: status === 'error' || status === 'unavailable' ? 'error' : status === 'stale' ? 'warning' : 'info', text: LIST_NOTICES[status] };
  return { status, rows: page ? page.features.map(row) : [], page: page?.page ?? null, pageSize: page?.pageSize ?? null,
    hasMore, busy, canRead: !busy, canNext, canOpen: status === 'ready' && !busy, canFilter: !busy, filters, notice };
}

const DETAIL_NOTICES: Readonly<Record<'loading' | 'stale' | 'unavailable' | 'error' | 'restricted', BoardNotice>> = {
  loading: { kind: 'info', text: 'Loading this request…' },
  stale: { kind: 'warning', text: 'This request changed. Refresh to read it again.' },
  unavailable: { kind: 'error', text: 'This request is not available right now. You can try again.' },
  error: { kind: 'error', text: 'This request could not be loaded. You can try again.' },
  restricted: { kind: 'info', text: 'This request is not available to display.' },
};

export function projectDetail(snapshot: FeatureBoardSnapshot, id: string, reading: boolean): BoardDetailView {
  const load = snapshot.detail;
  const answered = snapshot.selectedId === id;
  let status: BoardDetailView['status'], parsed: ParsedDetail | null = null;
  if (!answered) status = reading ? 'loading' : 'stale';
  else switch (load.status) {
    case 'idle': case 'loading': status = 'loading'; break;
    case 'stale': status = 'stale'; break;
    case 'unavailable': status = load.error?.code === 'board_unavailable' ? 'unavailable' : 'error'; break;
    case 'ready':
      parsed = parseDetail(load.value, id);
      status = parsed === null ? 'error' : parsed.feature.visibility === 'published' ? 'ready' : 'restricted';
      break;
    default: status = 'error';
  }
  const busy = reading || answered && load.status === 'loading';
  const feature = status === 'ready' ? parsed!.feature : null;
  const detail: BoardDetail | null = feature === null ? null : { title: feature.title, description: feature.description,
    meta: meta(feature), statusReason: feature.statusReason, createdAt: feature.createdAt, authorLabel: 'Form member',
    combined: parsed!.combined, original: parsed!.original };
  return { id, status, detail, busy, canRetry: !busy && (status === 'stale' || status === 'unavailable' || status === 'error'),
    notice: status === 'ready' ? null : DETAIL_NOTICES[status] };
}

export function endedBoardView(): FeatureBoardView {
  const notice: BoardNotice = { kind: 'info', text: ENDED_TEXT };
  return { screen: 'ended', detail: null, canClose: false, endedNotice: notice,
    list: { status: 'idle', rows: [], page: null, pageSize: null, hasMore: false, busy: false, canRead: false, canNext: false,
      canOpen: false, canFilter: false, filters: NO_FILTERS, notice } };
}

export function projectBoard(snapshot: FeatureBoardSnapshot, state: BoardLocalState, reading: ReadingFlags): FeatureBoardView {
  const list = projectList(snapshot, state.filters, reading.list);
  return { screen: state.selectedId === null ? 'list' : 'detail', list, canClose: true, endedNotice: null,
    detail: state.selectedId === null ? null : projectDetail(snapshot, state.selectedId, reading.detail) };
}
