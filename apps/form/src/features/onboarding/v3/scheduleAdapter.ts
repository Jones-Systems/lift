// The schedule port the commit uses, over the schedule resources. The zone seeds a schedule that does not exist
// yet; an existing schedule keeps its own zone. Nothing is sent until the commit's schedule stage runs.
import type { FormResources } from '../../../api/resources';
import { localDate } from '../draft';
import type { ScheduleTemplatePort } from '../commit';

type ScheduleResources = Pick<FormResources, 'schedule' | 'saveScheduleTemplate'>;

/** The device's IANA time zone, or UTC where `Intl` cannot say. */
export function deviceZone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}

export function createScheduleAdapter(
  resources: ScheduleResources,
  options: { now?: () => Date; zone?: () => string } = {},
): ScheduleTemplatePort {
  const now = options.now ?? (() => new Date());
  const zone = options.zone ?? deviceZone;
  return {
    async current() {
      const day = localDate(now());
      const schedule = await resources.schedule(day, day, zone());
      return { revision: schedule.revision, zone: schedule.zone };
    },
    saveTemplate: (current, template) => resources.saveScheduleTemplate(current, template),
  };
}
