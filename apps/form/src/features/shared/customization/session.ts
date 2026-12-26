import type { AppMode } from '../../../api/domain';
import type { FormResources } from '../../../api/resources';
import type { UiCustomization, UiCustomizationConfig } from '../../../api/uiCustomization';

/** One owner per authenticated mount. Deferred changes never enter persistence or a different session. */
export function customizationSession(resources: Pick<FormResources, 'uiCustomization'>, current: () => boolean,
  publish: (config: UiCustomizationConfig | null) => void, showCues: (visible: boolean) => void) {
  let generation = 0, held = false, pending: UiCustomization | undefined;
  function apply() {
    if (!held && pending && current()) {
      publish(pending.derived ? null : pending.config);
      pending = undefined;
    }
  }
  return {
    async refresh(mode: AppMode) {
      if (!current()) return;
      const mine = ++generation;
      let result: UiCustomization;
      try {
        result = await resources.uiCustomization(mode);
      } catch {
        // An old server or offline refresh cannot evict a previously accepted (even deferred) layout.
        return;
      }
      if (mine !== generation || !current()) return;
      // Cue visibility can change in place, even while a restored set keeps the layout on hold.
      showCues(result.derived || result.config.workouts.session.showCues);
      pending = result;
      apply();
    },
    setWorkoutOpen(open: boolean) { held = open; apply(); },
    cancel() { generation++; pending = undefined; },
  };
}
