import { useEffect, useState } from 'react';
import { camera } from '../../movements/figure/athlete/space';
import { loadBody, type Loaded } from '../../movements/figure/body/load.web';
import { createSolver } from '../../movements/figure/body/pose';
import { compile, fit, type Track } from '../../movements/figure/body/track';
import { clipIdOf, clipOf, type Show } from './clips';

const tracks = new Map<string, Track>();
let body: Loaded['body'] | null = null;
function sizeOf(show: Show, aspect: number): number {
  if (!body || !(aspect > 0)) return 1; const id = clipIdOf(show), clip = clipOf(show); let track = tracks.get(id); if (!track) tracks.set(id, track = compile(body, clip, createSolver(body, id)));
  return fit(track, body.names, camera(clip, aspect), aspect);
}
/** How much smaller the person is drawn than the movement's own camera asks, so that nobody's head or hand is cut off. Marks need the same. */
export function useSize(show: Show, aspect: number, wanted = true): number {
  const [ready, setReady] = useState(!!body);
  useEffect(() => { if (body || !wanted) return undefined; let on = true; loadBody().then((x) => { body = x.body; if (on) setReady(true); }, () => undefined); return () => { on = false; }; }, [wanted]);
  return wanted && (ready || body) ? sizeOf(show, aspect) : 1;
}
