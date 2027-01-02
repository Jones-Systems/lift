// Ready-made moments of live coaching for a link, such as `at=workout&state=live-always`. They hold still to be looked at, and
// carry on as soon as someone touches the coach.
import { beginWorkout, cuesFor, endRest, logSet, todays } from '../../../whole/core/facts';
import type { Facts } from '../../../whole/core/types';
import { walkFor } from './scripts';
import { END, hello, LIMIT, type Session } from './session';
import { liveAs } from './useLiveCoach';

const now = () => Date.now(), seen = (f: Facts): Facts => (f.live ? { ...f, live: { ...f.live, seen: f.live.moves.map((m) => m.key) } } : f);
const open = (f: Facts) => seen(f.live || !todays(f) ? f : beginWorkout(f, todays(f)!, now() - 4 * 60_000)), later = (f: Facts) => endRest(logSet(open(f), now()));
const LONG = 3_600_000, said = (words: string): Partial<Session> => ({ line: words, lines: [{ who: 'coach', words }] });
const saying = (words: string): Partial<Session> => ({ ...said(words), speaking: { words, until: now() + LONG } });
const at = (patch: Partial<Session>, from: (f: Facts) => Facts = later, still = true) => (f: Facts) => liveAs({ ...patch, still })(from(f));
const walk = (i: number) => (f: Facts): Facts => { const x = open(f), id = x.live?.moves[x.live.at]?.id, steps = id ? walkFor(x, id) : null; return id && steps ? liveAs({ ...saying(steps[i].words), walk: { id, steps, i, said: true, paused: false }, still: true })(x) : liveAs(said(`The cues for this one are on your screen. There are ${cuesFor(x, id ?? '').length}.`))(x); };

export const liveStates: Record<string, (f: Facts) => Facts> = {
  'live-guide': (f) => liveAs({ greeted: false }, false)(open(f)),
  /** Runs by itself, as it would for a person. */ live: (f) => liveAs({ greeted: false })(later(f)),
  'live-talking': at(saying(hello('hold'))), 'live-hold': at({ ...said(hello('hold')), held: true, words: 'This feels heavy, can we go' }),
  'live-always': at({ ...said(hello('always')), mic: 'always' }), 'live-muted': at({ ...said(hello('always')), mic: 'always', muted: true }), 'live-mic-off': at({ ...said(hello('off')), mic: 'off' }),
  'live-ask': at({ ...said(hello('always')), mic: 'always', ask: 'I heard “Can you turn it down?”. Was that for me?' }),
  'live-hold-wait': at(said(hello('hold'))), 'live-always-rest': at({ ...said('Take your rest. I’m still listening.'), mic: 'always' }, (f) => logSet(open(f), now())),
  'live-rest': at(said('Take your rest. I’ll still hear you if you hold to talk.'), (f) => logSet(open(f), now())),
  'live-call': at({ mic: 'always', muted: true, interrupted: true, line: 'Something else used the microphone, so I muted it. Unmute when you’re ready.' }),
  'live-time': at({ ...saying('We have about five minutes left together.'), used: LIMIT - 290, told: [300] }), 'live-over': at({ on: false, used: LIMIT, ended: 'time', line: END.time }),
  'live-refused': at({ ...said(hello('hold')), refused: true }), 'live-offline': at({ on: false, ended: 'offline', line: END.offline }), 'live-walk': walk(2),
};
