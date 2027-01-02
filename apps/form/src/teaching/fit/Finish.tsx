// The app's own finish, with one line for what you looked for. The end of a workout. A ring closes around the person one set at a time while they go back through everything you did, and the
// numbers count up to what this workout really came to.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { longDay, monday, TODAY, weekOf } from '../../whole/core/dates';
import { countSets, heaviest, lastTime, lifted, nameOf, nextWorkout, plural, saySet, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Session, SetGoal } from '../../whole/core/types';
import { Button, Buttons, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import { useRounds } from '../../daylight/shared/person/useRounds';
import { Days } from '../../daylight/open/Days';
import { Leads, Part } from '../../daylight/open/Leads';
import { Picks, SetDots, useStage } from '../../daylight/open/parts';
import { Looked } from './Lessons';
import { k, SAFE, sizes } from '../../daylight/open/tokens';

const feels = [{ id: 'easy', label: 'Easy' }, { id: 'right', label: 'Just right' }, { id: 'hard', label: 'Hard' }] as const;
/** From 0 to 1 once, when the page opens. */
function useFill(calm: boolean) {
  const [at, setAt] = useState(calm ? 1 : 0);
  useEffect(() => { if (calm) { setAt(1); return undefined; } const from = Date.now() + 250, timer = setInterval(() => { const t = Math.max(0, Math.min(1, (Date.now() - from) / k.count)); setAt(1 - (1 - t) ** 3); if (t >= 1) clearInterval(timer); }, 32); return () => clearInterval(timer); }, [calm]);
  return at;
}
/** One true thing worth hearing: more than last time, or the heaviest set. */
function better(s: Parameters<typeof lastTime>[0] & { profile: { units: 'lb' | 'kg' } }, done: Session): string {
  const before = { sessions: s.sessions.filter((x) => x.id !== done.id) }, top = (sets: readonly SetGoal[]) => Math.max(...sets.map((x) => x.load ?? 0)), all = (sets: readonly SetGoal[]) => sets.reduce((n, x) => n + (x.reps ?? x.secs ?? 0), 0);
  for (const m of done.moves) { const was = lastTime(before, m.id); if (was && top(m.sets) > top(was.sets)) return `${nameOf(m.id)} went up to ${saySet({ load: top(m.sets), reps: m.sets.find((x) => x.load === top(m.sets))?.reps }, m.id, s.profile.units)}.`; }
  for (const m of done.moves) { const was = lastTime(before, m.id); if (was && top(m.sets) === top(was.sets) && all(m.sets) > all(was.sets)) return `${plural(all(m.sets) - all(was.sets), m.sets[0].secs === undefined ? 'more rep' : 'more second')} of ${nameOf(m.id).toLowerCase()} than last time.`; }
  const best = heaviest(done.moves); return best ? `Your heaviest was ${nameOf(best.id).toLowerCase()}, ${saySet(best.set, best.id, s.profile.units)}.` : '';
}
export function Finish(_: { p: Params }) {
  const { s, set, home, go } = useForm(), styles = useStyles(), { calm, roomy, short } = useLook(), showing = useShowing(), h = useStage(k.finish), done = s.sessions[0], moves = useMemo(() => done?.moves ?? [], [done]), sets = countSets(moves), fill = useFill(calm), [mine, setMine] = useState(false), rounds = useRounds(moves.length, showing && !calm && !mine, { reps: 1 }), m = moves[rounds.at];
  if (!done || !m) return <Leads testID="finish" mat={{ id: 'calf-raise', h, top: SAFE.top, pose: 'stands' }}><Txt role="pageTitle">Nothing to show yet</Txt><Button label="Go to Today" testID="finish-done" onPress={() => home('today')} /></Leads>;
  const total = totalLifted(moves), units = s.profile.units, big = total ? Math.round((units === 'kg' ? total / 2.205 : total) * fill).toLocaleString('en-US') : `${Math.round(sets * fill)}`, week = s.workouts.filter((w) => weekOf(TODAY).includes(w.date)), did = week.filter((w) => w.done).length, next = nextWorkout(s), line = better(s, done), lb = moves.find((x) => x === m)!.sets.reduce((n, y) => n + lifted(y, m.id), 0);
  return <Leads testID="finish" noBack mat={{ id: m.id, h, top: SAFE.top + space.s8, ring: fill, beat: rounds.beat, controls: false, warm: true }} foot={<Buttons><Button fill testID="finish-done" label="Done" onPress={() => home('today')} /><Button fill kind="quiet" icon="share" testID="finish-share" label="Share" onPress={() => go('share', { id: done.id })} /></Buttons>}>
    <View style={styles.first}>
      <Txt role="bodyStrong" tone="action">{`${done.name} is done${s.profile.name ? `, ${s.profile.name}` : ''}`}</Txt>
      <View accessible accessibilityLabel={total ? `${total.toLocaleString('en-US')} ${units} lifted` : plural(sets, 'set')} style={styles.total}><Txt digits maxFontSizeMultiplier={1.2} style={[styles.bigText, short ? sizes.bigShort : sizes.huge]}>{big}</Txt><Txt role="sectionTitle" tone="soft" maxFontSizeMultiplier={1.2}>{total ? `${units} lifted` : 'sets'}</Txt></View>
      <Txt digits>{`${plural(sets, 'set')} of ${plural(moves.length, 'movement')} in ${plural(done.minutes, 'minute')}.${line ? ` ${line}` : ''}`}</Txt>
      <Looked />
    </View>
    <Part title="How did it feel?"><View accessibilityRole="radiogroup" accessibilityLabel="How did it feel?" style={roomy ? styles.stack : styles.feels}>{feels.map((x) => <Tap key={x.id} role="radio" testID={`feel-${x.id}`} chosen={done.feel === x.id} label={x.label} onPress={() => set((f) => ({ ...f, sessions: f.sessions.map((y) => (y.id === done.id ? { ...y, feel: x.id } : y)) }))} style={[styles.feel, done.feel === x.id && styles.feelOn]}><Txt role="bodyStrong" tone={done.feel === x.id ? 'onAction' : 'ink'}>{x.label}</Txt></Tap>)}</View>
      {done.feel ? <Txt tone="soft">{done.feel === 'right' ? 'Good. Next time stays about the same.' : done.feel === 'easy' ? 'Next time can ask for a little more.' : 'Next time can ask for a little less.'}</Txt> : null}</Part>
    <Part title="What you did"><Picks label="What you did" ids={moves.map((x) => x.id)} at={rounds.at} onPick={(i) => { setMine(true); rounds.pick(i); }} /><View style={styles.one}><Txt role="bodyStrong">{nameOf(m.id)}</Txt>{lb ? <Txt role="meta" tone="soft" digits>{`${lb.toLocaleString('en-US')} lb in all`}</Txt> : null}</View><SetDots id={m.id} sets={m.sets} /></Part>
    <Part title={week.length && did >= week.length ? 'Your whole week is done' : `${did} of ${plural(week.length, 'workout')} this week`}><View style={styles.week}><Days from={monday(TODAY)} at="" onDay={() => undefined} testID="week" /></View>{next ? <Txt tone="soft">{`Next is ${next.name} on ${longDay(next.date)}.`}</Txt> : null}</Part>
  </Leads>;
}
const useStyles = makeStyles(({ c }) => ({
  first: { gap: space.s4 }, total: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: space.s8 }, bigText: { ...sizes.bigFont }, stack: { gap: space.s8 }, feels: { flexDirection: 'row', gap: space.s8 }, feel: { flexGrow: 1, minHeight: size.target, ...sizes.glass, width: undefined, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s16 }, feelOn: { backgroundColor: c.action },
  one: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.s8 }, week: { backgroundColor: c.stage, ...sizes.note, paddingVertical: space.s12, paddingHorizontal: space.s8 },
}));
