// Two quick changes to a workout that has not begun: how long it takes, said with the time you would be done, and another movement
// for the same part of the body.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { clock, modeOf, setMode } from '../../whole/areas/today/changes';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { lengthsFor, setLength, swapNext } from '../../whole/core/tune';
import type { PlannedMove, Workout } from '../../whole/core/types';
import { Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { Steady, Words } from './parts';

/** "10:16": when this many minutes are over, for someone who begins now. */
export const doneBy = (minutes: number, now = new Date()) => clock((now.getHours() * 60 + now.getMinutes() + minutes) % 1440).split(' ')[0];
/** A short one, its own length and a long one, on a line. It changes at once. */
export function Length({ w, now }: { w: Workout; /** Said for someone about to begin. */ now?: boolean }) {
  const { s, set, hush } = useForm(), styles = useStyles(), [, tick] = useState(0);
  useEffect(() => { if (!now) return undefined; const timer = setInterval(() => tick((n) => n + 1), 20_000); return () => clearInterval(timer); }, [now]);
  const to = (n: number) => { if (n === w.minutes) return; hush(); set((f) => setLength(modeOf(f, w.id) === 'short' ? setMode(f, w.id, 'plan') : f, w.id, n)); };
  return <View style={styles.row}><Words broad serif tight label="How long, in minutes" testID="length" options={lengthsFor(s, w).map((n) => ({ id: `${n}`, label: `${n}` }))} value={`${w.minutes}`} onChange={(n) => to(Number(n))} /><Steady to={1.3}><Txt digits testID="done-by" accessibilityLiveRegion="polite" style={styles.words}>{now ? `minutes, done by ${doneBy(w.minutes)}` : 'minutes'}</Txt></Steady></View>;
}
/** Another movement for the same part of the body, in one tap. Never the one just left. */
export function useSwap() {
  const { s, change, say } = useForm();
  return (w: Workout, m: PlannedMove) => { const next = swapNext(s, w.id, m.key); if (next) change(`${nameOf(next.to)} instead of ${nameOf(m.id).toLowerCase()}.`, (f) => swapNext(f, w.id, m.key)?.f ?? f); else say('Nothing else here works the same muscles and suits you.'); };
}
const useStyles = makeStyles(() => ({ row: { flexDirection: 'row', alignItems: 'center', columnGap: space.s12 }, words: { flexShrink: 1 } }));
