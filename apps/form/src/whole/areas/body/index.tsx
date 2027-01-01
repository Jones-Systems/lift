// Body and health: sore spots, unwell days, health numbers, safety questions, and when to get help.
import { addDays, TODAY } from '../../core/dates';
import { beginWorkout, endRest, logSet, markSeen, todays } from '../../core/facts';
import { spotAt, type Spot } from '../../core/care';
import type { Screens } from '../../core/screen';
import type { Facts } from '../../core/types';
import { Body, BodyNow } from './Body';
import { Health, Reads, Weigh } from './Health';
import { Help } from './Help';
import { addSpot, goAway, keep, newSpot, putAway, settle } from './plan';
import { Limits, Safety, Seen } from './Safety';
import { Sore } from './Sore';
import { SpotPage } from './Spot';
import { sizes } from './tokens';
import { Unwell } from './Unwell';

export { BodyNow };
const knee = (f: Facts, more: Partial<Spot> = {}) => addSpot(f, newSpot({ id: 'sample-knee', place: 'knee', side: 'left', feel: 'hurts', since: addDays(TODAY, -3), ask: TODAY, log: [{ date: addDays(TODAY, -3), word: 'Hurts when used' }], ...more }));
const live = (f: Facts) => { const now = Date.now(), open = beginWorkout(f, todays(f)!, now - 6 * 60_000); return open.live ? endRest(logSet(markSeen(open, open.live.moves[0].key), now)) : open; };
const careful = (f: Facts): Facts => keep(f, { sore: [{ ...spotAt('lower-back', 'careful'), id: 'sample-knee' }] }), hard = (f: Facts): Facts => settle({ ...f, profile: { ...f.profile, limits: ['floor'], helped: ['balance'], rather: ['bend'] } }, ['bend']);
const hold = (f: Facts) => putAway(keep(f, { answers: ['heart'], answered: TODAY }), { from: 'answers', items: ['heart'] }, Date.now());
const gone = (f: Facts, days: number, ill = true): Facts => { const away = goAway(f, ill ? 'sick' : 'rest', ill); return keep(away, { away: { since: addDays(TODAY, -days), ill, why: ill ? 'sick' : 'rest' } }); };
const quiet = (f: Facts, days: number): Facts => ({ ...f, sessions: f.sessions.filter((x) => x.date <= addDays(TODAY, -days)), workouts: f.workouts.filter((w) => !w.done) });
const linked = (f: Facts) => keep({ ...f, areas: { ...f.areas, account: { health: true } } }, { reads: ['sleep', 'pulse', 'steps'] });
const bare = (f: Facts): Facts => ({ ...f, sessions: [], workouts: f.workouts.filter((w) => !w.done) });
const page = { place: 'page', tab: 'more' } as const, pinned = { ...page, lift: sizes.lift } as const;
export const screens: Screens = {
  body: { title: 'Body and health', Component: Body, ...page, states: { knee, other: (f) => keep(f, { other: true, avoid: 'No twisting' }), hold, away: (f) => gone(f, 4), first: bare } },
  sore: { title: 'Sore', Component: Sore, ...pinned, under: 'body', states: { workout: live, two: (f) => addSpot(knee(f), newSpot({ place: 'shoulders', side: 'right', feel: 'sore' })), floor: (f) => ({ ...f, profile: { ...f.profile, limits: ['floor'] } }) } },
  spot: { title: 'Sore spot', Component: SpotPage, ...pinned, under: 'body', sample: { spot: 'sample-knee' }, states: { start: knee, careful, back: (f) => knee(f, { stage: 1, log: [{ date: addDays(TODAY, -4), word: 'Better' }, { date: addDays(TODAY, -8), word: 'Hurts when used' }], since: addDays(TODAY, -8) }), wait: (f) => knee(f, { feel: 'wait', signs: ['swollen'], log: [{ date: addDays(TODAY, -3), word: 'Waiting to be looked at' }] }), long: (f) => knee(f, { since: addDays(TODAY, -16), log: [{ date: addDays(TODAY, -4), word: 'About the same' }, { date: addDays(TODAY, -16), word: 'Hurts when used' }] }) } },
  unwell: { title: 'Not feeling well', Component: Unwell, ...pinned, under: 'body', states: { workout: live, away: (f) => gone(f, 4), quiet: (f) => quiet(f, 16) } },
  health: { title: 'Health numbers', Component: Health, ...page, under: 'body', states: { linked, first: bare } },
  weigh: { title: 'Add your weight', Component: Weigh, place: 'sheet', tab: 'progress', under: 'body-weight' },
  reads: { title: 'What Form can read', Component: Reads, place: 'sheet', tab: 'more', under: 'health' },
  safety: { title: 'Safety questions', Component: Safety, ...pinned, under: 'body', states: { hold } },
  seen: { title: 'What did they say?', Component: Seen, place: 'sheet', tab: 'more', under: 'safety', states: { start: hold } },
  limits: { title: 'What’s hard for you', Component: Limits, place: 'sheet', tab: 'more', under: 'body', states: { hard } },
  'get-help': { title: 'When to get help', Component: Help, ...page, under: 'body' },
};
