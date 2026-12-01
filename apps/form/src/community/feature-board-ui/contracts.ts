import type { FeatureCategory, FeatureStatus } from '../../api/featureBoard';
import type { FeatureSlotContext } from '../../features/contract';
import type { FeatureBoardController } from '../../features/feature-board/controller';

/**
 * The only controller surface this leaf may touch: a local subscription plus the two read paths.
 * Narrowing the type makes every write method (support, withdraw, submit, report, correct) unreachable.
 */
export type FeatureBoardReadPort = Pick<FeatureBoardController, 'getSnapshot' | 'subscribe' | 'browse' | 'openDetail'>;

/** The host owns the controller and supplies a fresh one for each auth generation. */
export type FeatureBoardContext = Readonly<{
  controller: FeatureBoardReadPort;
  sessionGeneration: FeatureSlotContext['sessionGeneration'];
  isCurrentSession: FeatureSlotContext['isCurrentSession'];
  onClose: () => void;
}>;

export type BoardFilters = Readonly<{ status: FeatureStatus | null; category: FeatureCategory | null }>;
export type BoardNotice = Readonly<{ kind: 'info' | 'warning' | 'error'; text: string }>;
export type BoardListStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'stale' | 'unavailable' | 'error';
export type BoardDetailStatus = 'loading' | 'ready' | 'stale' | 'unavailable' | 'error' | 'restricted';

export type BoardRow = Readonly<{
  id: string;
  /** Only published rows expose content and can be opened; every other state is redacted to a generic label. */
  openable: boolean;
  label: string;
  notice: string | null;
  summary: string | null;
  meta: readonly string[];
  createdAt: string | null;
}>;
export type BoardListView = Readonly<{
  status: BoardListStatus;
  rows: readonly BoardRow[];
  page: number | null;
  pageSize: number | null;
  hasMore: boolean;
  busy: boolean;
  canRead: boolean;
  canNext: boolean;
  canOpen: boolean;
  canFilter: boolean;
  filters: BoardFilters;
  notice: BoardNotice;
}>;

export type BoardDetail = Readonly<{
  title: string;
  description: string;
  meta: readonly string[];
  statusReason: string | null;
  createdAt: string;
  authorLabel: 'Form member';
  combined: boolean;
  original: Readonly<{ title: string; description: string }> | null;
}>;
export type BoardDetailView = Readonly<{
  id: string;
  status: BoardDetailStatus;
  detail: BoardDetail | null;
  busy: boolean;
  canRetry: boolean;
  notice: BoardNotice | null;
}>;

export type FeatureBoardView = Readonly<{
  screen: 'list' | 'detail' | 'ended';
  list: BoardListView;
  detail: BoardDetailView | null;
  canClose: boolean;
  endedNotice: BoardNotice | null;
}>;

export interface FeatureBoardPresentation {
  getSnapshot(): FeatureBoardView;
  subscribe(listener: () => void): { remove(): void };
  attach(): void;
  detach(): void;
  /** Reads the first page for the selected filters: the initial load, a refresh, or a retry of a failed read. */
  load(): Promise<void>;
  next(): Promise<void>;
  filter(change: Partial<BoardFilters>): Promise<void>;
  open(id: string): Promise<void>;
  retryDetail(): Promise<void>;
  back(): void;
  close(): void;
}
export type FeatureBoardRendererProps = Readonly<{ context: FeatureBoardContext }>;
