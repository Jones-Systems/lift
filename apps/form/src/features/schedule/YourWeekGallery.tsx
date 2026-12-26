// Gallery page for Your week (web: ?gallery=1&page=your-week). Invented plans on fixed dates; changes are not stored.
import { ApiError } from '../../api/transport';
import type { Schedule } from '../../api/domain';
import type { ScheduleStore } from '../../api/schedule';
import { YourWeekScreen } from './YourWeekScreen';

const plans = [{ id: 'upper', name: 'Upper body' }, { id: 'lower', name: 'Lower body' }, { id: 'mobility', name: 'Mobility' }].map(plan => ({ ...plan, archived: false }));
const loadPlans = async () => ({ items: plans });
const week: Schedule = {
  revision: 5, derived: false, zone: 'America/New_York', today: '2027-03-03', effectiveFrom: '2027-03-08',
  template: [{ weekday: 1, planId: 'upper' }, { weekday: 3, planId: 'lower' }, { weekday: 5, planId: 'upper' }],
  changes: [
    { id: 'move', createdAt: '2027-03-02T12:00:00.000Z', kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-06', sessionId: 't:2027-03-05:upper' },
    { id: 'add', createdAt: '2027-03-02T12:01:00.000Z', kind: 'add', toDate: '2027-03-06', planId: 'mobility' },
    { id: 'skip', createdAt: '2027-03-02T12:02:00.000Z', kind: 'skip', fromDate: '2027-03-10', sessionId: 't:2027-03-10:lower' },
  ],
  days: [
    { date: '2027-03-01', sessionId: 't:2027-03-01:upper', planId: 'upper', planName: 'Upper body', status: 'done' },
    { date: '2027-03-03', sessionId: 't:2027-03-03:lower', planId: 'lower', planName: 'Lower body', status: 'planned', time: { kind: 'evening' } },
    { date: '2027-03-06', sessionId: 't:2027-03-05:upper', planId: 'upper', planName: 'Upper body', status: 'planned', movedFrom: '2027-03-05', changeId: 'move' },
    { date: '2027-03-06', sessionId: 'a:add', planId: 'mobility', planName: 'Mobility', status: 'planned', changeId: 'add', added: true },
    { date: '2027-03-08', sessionId: 't:2027-03-08:upper', planId: 'upper', planName: 'Upper body', status: 'planned' },
    { date: '2027-03-10', sessionId: 't:2027-03-10:lower', planId: 'lower', planName: 'Lower body', status: 'skipped', changeId: 'skip' },
    { date: '2027-03-12', sessionId: 't:2027-03-12:upper', planId: 'upper', planName: 'Upper body', status: 'planned' },
  ],
};
const refuse = async (): Promise<never> => { throw new ApiError(422, 'gallery', 'Changes are not saved in the gallery.'); };
const store: ScheduleStore = { read: async () => week, undo: refuse, saveWeekly: async (_current, template, effectiveFrom) =>
  ({ revision: 6, zone: week.zone, template, effectiveFrom }),
  change: async (_current, change) => ({ revision: 6, change: { ...change, id: 'gallery', createdAt: '2027-03-03T12:00:00.000Z', fromDate: week.today } as Schedule['changes'][number] }) };
const nothing = () => {};

export function YourWeekGallery() {
  return <YourWeekScreen store={store} loadPlans={loadPlans} backLabel="Settings" onBack={nothing} onUnauthenticated={nothing} />;
}
