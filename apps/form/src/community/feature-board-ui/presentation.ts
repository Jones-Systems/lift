import type { FeatureBoardSnapshot } from '../../features/feature-board/controller';
import type {
  BoardFilters, FeatureBoardContext, FeatureBoardPresentation, FeatureBoardReadPort, FeatureBoardView,
} from './contracts';
import { NO_FILTERS, endedBoardView, filterQuery, nextQuery, normalizeFilters, projectBoard, projectDetail, projectList } from './projection';

// Leaf removal preserves the host's page and the filters that produced it, but never permits adoption by a new auth generation.
type ControllerSession = { generation: FeatureBoardContext['sessionGeneration']; ended: boolean; filters: BoardFilters };
const controllerSessions = new WeakMap<FeatureBoardReadPort, ControllerSession>();

export function createFeatureBoardPresentation(context: FeatureBoardContext): FeatureBoardPresentation {
  const { controller, sessionGeneration, isCurrentSession, onClose } = context;
  let session = controllerSessions.get(controller);
  if (!session) { session = { generation: sessionGeneration, ended: false, filters: NO_FILTERS }; controllerSessions.set(controller, session); }
  if (session.generation !== sessionGeneration) session.ended = true;
  const shared = session;
  const attachment = { active: false };
  const local: { selectedId: string | null } = { selectedId: null };
  const reading = { list: false, detail: false };
  let ended = false, attached = false;
  let subscription: (() => void) | null = null;
  const listeners = new Set<() => void>();
  const emit = () => { for (const listener of [...listeners]) { try { listener(); } catch {} } };
  const invalidate = () => { ended = true; attachment.active = false; subscription?.(); subscription = null; };
  const currentSnapshot = (): FeatureBoardSnapshot | null => {
    if (ended || !attachment.active) return null;
    if (shared.ended || !isCurrentSession()) { shared.ended = true; invalidate(); return null; }
    const snapshot = controller.getSnapshot();
    if (ended || !attachment.active) return null;
    if (snapshot.phase === 'ended' || snapshot.sessionGeneration !== sessionGeneration) { shared.ended = true; invalidate(); return null; }
    return snapshot;
  };
  const project = (snapshot: FeatureBoardSnapshot): FeatureBoardView =>
    projectBoard(snapshot, { filters: shared.filters, selectedId: local.selectedId }, reading);
  const getSnapshot = (): FeatureBoardView => {
    const snapshot = currentSnapshot();
    return snapshot ? project(snapshot) : endedBoardView();
  };
  /** Resolves true only when a read was handed to the controller. */
  const readList = async (kind: 'first' | 'next'): Promise<boolean> => {
    const snapshot = currentSnapshot();
    if (!snapshot) { emit(); return false; }
    if (local.selectedId !== null) return false;
    const view = project(snapshot).list;
    if (kind === 'next' ? !view.canNext : !view.canRead) return false;
    const filters = shared.filters, page = view.page;
    reading.list = true; emit();
    let dispatched = false;
    try {
      // A subscriber may synchronously remove the view or start a host read.
      const fresh = currentSnapshot();
      if (!fresh || local.selectedId !== null || shared.filters !== filters) return false;
      const available = projectList(fresh, filters, false);
      if (kind === 'next' ? !available.canNext || available.page !== page : !available.canRead) return false;
      dispatched = true;
      await controller.browse(kind === 'next' ? nextQuery(filters, available.page!, available.pageSize!) : filterQuery(filters));
    } catch {
      // The controller owns the sanitized error state. Reads never retry automatically.
    } finally {
      if (currentSnapshot()) reading.list = false;
      emit();
    }
    return dispatched;
  };
  const readDetail = async (id: string, guard: (snapshot: FeatureBoardSnapshot) => boolean) => {
    reading.detail = true; emit();
    try {
      const fresh = currentSnapshot();
      if (!fresh || !guard(fresh)) return;
      local.selectedId = id;
      await controller.openDetail(id);
    } catch {
      // The controller owns the sanitized error state. Reads never retry automatically.
    } finally {
      if (currentSnapshot()) reading.detail = false;
      emit();
    }
  };
  return {
    getSnapshot,
    subscribe(listener) {
      if (ended) return { remove() {} };
      listeners.add(listener); return { remove() { listeners.delete(listener); } };
    },
    attach() {
      if (attached || ended) return;
      attached = true; attachment.active = true;
      if (!currentSnapshot()) { emit(); return; }
      subscription = controller.subscribe(() => { currentSnapshot(); emit(); });
      emit();
    },
    detach() { invalidate(); listeners.clear(); },
    async load() { await readList('first'); },
    async next() { await readList('next'); },
    async filter(change) {
      const snapshot = currentSnapshot();
      if (!snapshot) { emit(); return; }
      if (local.selectedId !== null) return;
      const before = project(snapshot).list, next = normalizeFilters(change, shared.filters);
      if (!before.canFilter || next === null || next.status === shared.filters.status && next.category === shared.filters.category) return;
      const previous = shared.filters;
      shared.filters = next;
      // Before the first read a filter only chooses what the first read will ask for.
      if (before.status === 'idle') { emit(); return; }
      if (!(await readList('first')) && currentSnapshot()) { shared.filters = previous; emit(); }
    },
    async open(id) {
      const snapshot = currentSnapshot();
      if (!snapshot) { emit(); return; }
      if (local.selectedId !== null) return;
      const list = project(snapshot).list;
      if (!list.canOpen || !list.rows.some(row => row.id === id && row.openable)) return;
      await readDetail(id, fresh => local.selectedId === null && projectList(fresh, shared.filters, false).canOpen);
    },
    async retryDetail() {
      const snapshot = currentSnapshot();
      if (!snapshot) { emit(); return; }
      const id = local.selectedId;
      if (id === null || !projectDetail(snapshot, id, reading.detail).canRetry) return;
      await readDetail(id, () => local.selectedId === id);
    },
    back() {
      if (!currentSnapshot()) { emit(); return; }
      if (local.selectedId === null) return;
      local.selectedId = null; emit();
    },
    close() {
      if (!currentSnapshot()) { emit(); return; }
      if (local.selectedId !== null) return;
      invalidate(); emit(); listeners.clear(); onClose();
    },
  };
}
