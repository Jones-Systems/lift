// Progress keeps its range, measure, filter and chosen mark while the app is open, so coming back from History lands
// where the person was. Kept per running app, not across apps or launches.
import type { DemoApp } from '../t3t4-core/app';
import type { AreaFilter, Metric, Range } from '../t3t4-core/model';

export type ProgressView = { range: Range; metric: Metric; area: AreaFilter; /** The mark the person chose; null follows the newest. */ picked: number | null };
const kept = new WeakMap<DemoApp['act'], ProgressView>();
export const progressView = (app: DemoApp['act']): ProgressView => kept.get(app) ?? { range: 'week', metric: 'kg', area: 'all', picked: null };
export function keepProgressView(app: DemoApp['act'], view: Partial<ProgressView>): ProgressView {
  const next = { ...progressView(app), ...view };
  kept.set(app, next);
  return next;
}
