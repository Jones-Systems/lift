// The gallery page: opens the flow at `&state=<name>` (see STATES in model.ts).
import { Platform } from 'react-native';
import { Flow } from './Flow';

export function FlowRe2() {
  const state = Platform.OS === 'web' ? new URLSearchParams(window.location.search).get('state') : null;
  return <Flow initial={state ?? undefined} />;
}
