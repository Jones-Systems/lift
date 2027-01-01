// Owns one bug intake flow for the mounted view. The flow returns a fresh state object on every read, so it is observed
// through its own subscription (which delivers the current state at once) rather than useSyncExternalStore.
import { useEffect, useState } from 'react';
import { useOwned } from '../../community/ui/hooks';
import { createBugIntakeFlow, type BugIntakeFlow, type BugIntakeFlowBinding, type BugIntakeFlowState } from './flow';
import { createBugOutcomeConsumer, type BugOutcomeConsumer, type BugOutcomeConsumerState, type BugReporterOutcomePort } from './outcome';

/** undefined while mounting; null when the session had already ended. */
export function useBugIntakeFlow(binding: BugIntakeFlowBinding, keyFactory: () => string): BugIntakeFlow | null | undefined {
  return useOwned(() => createBugIntakeFlow(binding, keyFactory), [binding.resources, binding.sessionGeneration]);
}

export function useFlowState(flow: BugIntakeFlow | null | undefined): BugIntakeFlowState | null {
  const [state, setState] = useState<BugIntakeFlowState | null>(null);
  useEffect(() => {
    if (!flow) { setState(null); return undefined; }
    const subscription = flow.subscribe(setState);
    return () => subscription.remove();
  }, [flow]);
  return state;
}

/** The reporter-safe outcome reader, only when the root supplies a permission-bound port. */
export function useBugOutcome(binding: BugIntakeFlowBinding, port: BugReporterOutcomePort | undefined): {
  consumer: BugOutcomeConsumer | null; state: BugOutcomeConsumerState | null;
} {
  const consumer = useOwned(() => (port ? createBugOutcomeConsumer(binding, port) : { dispose: () => undefined, none: true as const }),
    [binding.resources, binding.sessionGeneration, port]);
  const real = consumer && !('none' in consumer) ? consumer : null;
  const [state, setState] = useState<BugOutcomeConsumerState | null>(null);
  useEffect(() => {
    if (!real) { setState(null); return undefined; }
    const subscription = real.subscribe(setState);
    return () => subscription.remove();
  }, [real]);
  return { consumer: real, state };
}
