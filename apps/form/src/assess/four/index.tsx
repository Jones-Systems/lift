// Version 4. Left beside right, with your own camera or without it: you look, and you say what you see.
import { wearLetters } from '../../daylight/shared/lettering/tokens';
import type { Screens } from '../../whole/core/screen';
import { moments } from '../moments';
import { keptOf } from '../useCheck';
import type { CheckVersion } from '../version';
import { Again, Next, PlanChange, Scan, Then } from './After';
import { Before } from './Before';
import { Camera, Clips, Way } from './Camera';
import { Do } from './Do';
import { OnPlan, OnProgress, OnToday } from './Home';
import { One, Seen } from './Seen';
import { Start } from './Start';
import { quiet } from './tokens';

const cover = { place: 'cover', tab: 'today' } as const;
const screens: Screens = {
  'check-start': { title: 'How would you like to start?', Component: Start, ...cover }, 'check-before': { title: 'Before you start', Component: Before, ...cover }, 'check-way': { title: 'With the camera or without it', Component: Way, ...cover }, 'check-camera': { title: 'Stand your phone up once', Component: Camera, ...cover },
  'check-do': { title: 'A check', Component: Do, ...cover }, 'check-seen': { title: 'Left beside right', Component: Seen, ...cover }, 'check-one': { title: 'One check', Component: One, ...cover },
  'check-plan': { title: 'What it changes', Component: PlanChange, ...cover }, 'check-next': { title: 'What’s next', Component: Next, ...cover }, 'check-again': { title: 'See yourself again', Component: Again, ...cover }, 'check-then': { title: 'Then and now', Component: Then, ...cover },
  'check-scan': { title: 'Body scan', Component: Scan, ...cover }, 'check-clips': { title: 'Your clips', Component: Clips, ...cover },
};
export const four: CheckVersion = { name: 'See yourself', line: 'You see your left beside your right, and you say what you see.', entry: 'check-start', screens, extras: { today: OnToday, plan: OnPlan, progress: OnProgress }, before: () => wearLetters(quiet),
  moments: { /** Every check done with the camera on. */ filmed: (f) => { const x = moments.done(f), k = keptOf(x); return { ...x, areas: { ...x.areas, check: { ...k, camera: true, more: { placed: true }, said: Object.fromEntries(Object.entries(k.said).map(([id, said]) => [id, { ...said, camera: true }])) } } }; }, /** First launch heard about a pain that has to be looked at first. */ hold: (f) => { const x = moments.start(f); return { ...x, profile: { ...x.profile, onHold: true } }; } } };
