// Four ways to teach inside the whole app. `v` names one: show, find, fit or path. `at`, `state`, `hard`, `sore` and `text` work as in the
// shared app; `lesson` names a lesson. `v=poses` draws the lesson movements for checking.
import { useMemo } from 'react';
import { Platform } from 'react-native';
import { startOf } from '../daylight';
import { Host } from '../daylight/shared/Host';
import { wearDaylight } from '../daylight/shared/skin';
import type { Version } from '../daylight/shared/version';
import { screens } from '../whole/areas';
import { wearCalm } from '../daylight/shared/person/wear';
import { find } from './find';
import { fit } from './fit';
import { path } from './path';
import { PoseSheet } from './PoseSheet';
import { show } from './show';

export const teaching: Readonly<Record<string, Version>> = { show, find, fit, path };
export function TeachingPage() {
  const ready = useMemo(() => {
    const query = new URLSearchParams(Platform.OS === 'web' ? window.location.search : ''), v = query.get('v') ?? 'show'; const version = teaching[v] ?? show; wearDaylight(version.rich); if (v === 'poses') { wearCalm(); return null; }
    version.before?.(); Object.assign(screens, version.screens); return { version, start: startOf(query) };
  }, []);
  return ready ? <Host version={ready.version} start={ready.start} /> : <PoseSheet />;
}
