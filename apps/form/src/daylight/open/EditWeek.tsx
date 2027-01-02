// Changing the week, on a panel that rises from below. The two weeks behind it change as you do, and one tap puts it all back.
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { clock } from '../../whole/areas/today/changes';
import { dayIds } from '../../whole/core/dates';
import { setTime } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { DayId, Facts, Params, State } from '../../whole/core/types';
import { Button, Buttons, SheetBody, Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { coming, dayName, heavyDays, minutesAt, sayDays, setDays, setHeavy, setUsualMinutes, trainingDays, usualMinutes } from '../words/facts';
import { sizes } from './tokens';

const factsOf = ({ profile, prefs, workouts, sessions, live, favorites, cues, areas }: State): Facts => ({ profile, prefs, workouts, sessions, live, favorites, cues, areas });
type Want = { days: DayId[]; minutes: number | null; heavy: DayId[]; time: number | null };
/** The whole week made new from how it was, so changing your mind leaves nothing behind. */
function made(was: Facts, want: Want, first: Want): Facts {
  let f = was; if (want.days.join() !== first.days.join()) f = setDays(f, want.days); if (want.minutes !== null) f = setUsualMinutes(f, want.minutes);
  const heavy = want.heavy.filter((d) => want.days.includes(d)); if (heavy.join() !== heavyDays(f).join()) f = setHeavy(f, heavy);
  if (want.time !== null) for (const w of coming(f)) f = setTime(f, w.id, clock(want.time)); return f;
}
export function EditWeek(_: { p: Params }) {
  const { s, set, change, back } = useForm(), styles = useStyles(), { narrow } = useLook(), was = useRef(factsOf(s)).current, first = useRef<Want>({ days: trainingDays(s), minutes: null, heavy: heavyDays(s), time: null }).current, [want, setWant] = useState(first), edited = want !== first, minutes = want.minutes ?? usualMinutes(was), time = want.time ?? minutesAt(coming(was).find((w) => w.time)?.time), timed = want.time !== null || coming(was).some((w) => w.time);
  const go = (patch: Partial<Want>) => { const next = { ...want, ...patch }; setWant(next); set(() => made(was, next, first)); }, sorted = (list: DayId[]) => dayIds.filter((d) => list.includes(d)), flip = (list: DayId[], d: DayId) => sorted(list.includes(d) ? list.filter((x) => x !== d) : [...list, d]), heavy = want.heavy.filter((d) => want.days.includes(d));
  const done = () => { const next = made(was, want, first); if (edited) { set(() => was); change(`Your week: ${sayDays(want.days)}, about ${usualMinutes(next)} min.`, () => next); } back(); };
  const row = (label: string, list: DayId[], of: readonly DayId[], onDay: (d: DayId) => void, id: string) => <View accessibilityLabel={label} style={styles.days}>{of.map((d) => { const on = list.includes(d); return <Tap key={d} role="checkbox" testID={`${id}-${d}`} chosen={on} label={dayName(d)} onPress={() => onDay(d)} style={[styles.day, narrow && sizes.dayNarrow, on && styles.dayOn]}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.1}>{dayName(d).slice(0, d === 'thu' || d === 'sun' || d === 'sat' || d === 'tue' ? 2 : 1)}</Txt></Tap>; })}</View>;
  return <SheetBody testID="edit-week-body" footer={<Buttons>{edited ? <Button fill kind="quiet" testID="put-back" label="Put it back" onPress={() => { setWant(first); set(() => was); }} /> : null}<Button fill testID="week-done" label="Done" onPress={done} /></Buttons>}>
    <View style={styles.part}><Txt role="bodyStrong">{want.days.length === 7 ? 'Every day' : sayDays(want.days)}</Txt>{row('Days you train', want.days, dayIds, (d) => { const next = flip(want.days, d); if (next.length) go({ days: next }); }, 'train')}{want.days.length > 5 ? <Txt role="meta" tone="soft">Muscles get stronger on the days between. Most people do well with two days off.</Txt> : null}</View>
    <View style={styles.part}><Txt role="bodyStrong" digits>{`About ${minutes} minutes each`}</Txt><Slide testID="minutes" label="Minutes for each workout" value={minutes} min={15} max={75} step={5} say={(n) => `${n} minutes`} onChange={(n) => go({ minutes: n })} /></View>
    <View style={styles.part}><Txt role="bodyStrong" digits>{timed ? `Usually at ${clock(time)}` : 'Any time of day'}</Txt><Slide testID="time" label="Time of day" value={time} min={300} max={1260} step={15} say={clock} onChange={(n) => go({ time: n })} /></View>
    <View style={styles.part}><Txt role="bodyStrong">{heavy.length ? `Heavier on ${sayDays(heavy)}` : 'The same weight every day'}</Txt><Txt role="meta" tone="soft">On a heavier day you lift a little more, for fewer reps.</Txt>{row('Heavier days', heavy, want.days, (d) => go({ heavy: flip(heavy, d) }), 'heavy')}</View>
  </SheetBody>;
}
const useStyles = makeStyles(({ c, narrow }) => ({ part: { gap: space.s8 }, days: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', gap: narrow ? space.s4 : space.s8 }, day: { ...sizes.day, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, dayOn: { backgroundColor: c.action }, line: { minHeight: size.target } }));
