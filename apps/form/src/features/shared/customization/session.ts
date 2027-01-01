import type { AppMode } from '../../../api/domain';
import type { FormResources } from '../../../api/resources';
import type { UiCustomization, UiCustomizationConfig } from '../../../api/uiCustomization';

/** Reads the account and returns how to show the answer, so showing it can wait for an open workout. */
export type ReadAccount = () => Promise<() => void>;

/** One owner per authenticated mount. Deferred changes never enter persistence or a different session. */
export function customizationSession(resources: Pick<FormResources, 'uiCustomization'>, current: () => boolean,
  publish: (config: UiCustomizationConfig | null) => void, showCues: (visible: boolean) => void,
  readAccount?: ReadAccount) {
  let generation = 0, accountReads = 0, held = false, pending: UiCustomization | undefined, applyAccount: (() => void) | undefined;
  function apply() {
    if (held || !current()) return;
    if (pending) {
      publish(pending.derived ? null : pending.config);
      pending = undefined;
    }
    const account = applyAccount;
    applyAccount = undefined;
    account?.();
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
    /** Basic or Advanced is an account answer, not part of the layout, but it changes the same screens and waits the same way. */
    async refreshAccount() {
      if (!readAccount || !current()) return;
      const mine = ++accountReads;
      try {
        const answer = await readAccount();
        if (mine !== accountReads || !current()) return;
        applyAccount = answer;
      } catch {
        return;
      }
      apply();
    },
    setWorkoutOpen(open: boolean) { held = open; apply(); },
    cancel() { generation++; accountReads++; pending = undefined; applyAccount = undefined; },
  };
}
