// The app's own finish, with one line for what you looked for. The end of a workout, on full green: the number counts up to what this workout really came to, and every set drops into place
// above the movement it belongs to. Tap one to see its sets.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { longDay, monday, TODAY, weekOf } from '../../whole/core/dates';
import { countSets, heaviest, lastTime, lifted, nameOf, nextWorkout, plural, saySet, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Session, SetGoal } from '../../whole/core/types';
import { Button, Buttons, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { rich } from '../../daylight/shared/tokens';
import { Days } from '../../daylight/open/Days';
import { For } from '../../daylight/open/For';
import { Part } from '../../daylight/open/Leads';
import { SetDots } from '../../daylight/open/parts';
import { k, sizes } from '../../daylight/open/tokens';
import { On, Top } from '../../daylight/open/Top';
import { Looked } from './Lessons';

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
/** One column for each movement and one block for each set. They fall into place as the number counts up. */
function Blocks({ moves, fill, at, onPick }: { moves: Session['moves']; fill: number; at: number; onPick: (i: number) => void }) {
  const styles = useStyles(), total = countSets(moves), most = Math.max(...moves.map((m) => m.sets.length)); let n = 0;
  return <View accessibilityRole="radiogroup" accessibilityLabel="What you did" style={styles.blocks}>{moves.map((m, i) => { const from = n; n += m.sets.length; return <Tap key={`${m.id}-${i}`} role="radio" testID={`pick-${i}`} chosen={i === at} label={`${nameOf(m.id)}, ${plural(m.sets.length, 'set')}`} onPress={() => onPick(i)} style={styles.column}>
    <View style={[styles.pile, { height: most * k.block }]}>{m.sets.map((_x, j) => <View key={j} style={[styles.block, i === at && styles.blockOn, (from + j + 0.5) / total > fill && styles.blockOff]} />)}</View>
    <View style={[styles.face, i === at && styles.faceOn]}><Pic id={m.id} box={k.spotSmall} plain playing={false} /></View></Tap>; })}</View>;
}
export function Finish(_: { p: Params }) {
  const { s, set, home, go } = useForm(), styles = useStyles(), { calm, roomy, short } = useLook(), done = s.sessions[0], moves = useMemo(() => done?.moves ?? [], [done]), sets = countSets(moves), fill = useFill(calm), [at, setAt] = useState(0), m = moves[at];
  if (!done || !m) return <Top testID="finish" tone="sun" title="Nothing to show yet"><Button label="Go to Today" testID="finish-done" onPress={() => home('today')} /></Top>;
  const total = totalLifted(moves), units = s.profile.units, big = total ? Math.round((units === 'kg' ? total / 2.205 : total) * fill).toLocaleString('en-US') : `${Math.round(sets * fill)}`, week = s.workouts.filter((w) => weekOf(TODAY).includes(w.date)), did = week.filter((w) => w.done).length, next = nextWorkout(s), line = better(s, done), lb = m.sets.reduce((n, y) => n + lifted(y, m.id), 0);
  return <Top testID="finish" noBack tone="deep" foot={<Buttons><Button fill testID="finish-done" label="Done" onPress={() => home('today')} /><Button fill kind="quiet" icon="share" testID="finish-share" label="Share" onPress={() => go('share', { id: done.id })} /></Buttons>}
    head={<><View style={styles.first}><On role="sectionTitle">{`${done.name} is done${s.profile.name ? `, ${s.profile.name}` : ''}`}</On>
      <View accessible accessibilityLabel={total ? `${Math.round(units === 'kg' ? total / 2.205 : total).toLocaleString('en-US')} ${units} lifted` : plural(sets, 'set')} style={styles.total}><Txt digits tone="onAction" maxFontSizeMultiplier={1.2} style={[styles.bigText, short ? sizes.bigShort : sizes.huge]}>{big}</Txt><On role="sectionTitle" quiet maxFontSizeMultiplier={1.2}>{total ? `${units} lifted` : 'sets'}</On></View>
      <On digits>{`${plural(sets, 'set')} of ${plural(moves.length, 'movement')} in ${plural(done.minutes, 'minute')}.${line ? ` ${line}` : ''}`}</On></View>
      <Blocks moves={moves} fill={fill} at={at} onPick={setAt} /></>}>
    <View style={styles.lines}><View style={styles.one}><Txt role="sectionTitle">{nameOf(m.id)}</Txt>{lb ? <Txt role="meta" tone="soft" digits>{`${Math.round(units === 'kg' ? lb / 2.205 : lb).toLocaleString('en-US')} ${units} in all`}</Txt> : null}</View><SetDots id={m.id} sets={m.sets} /></View>
    <Looked />
    <For w={{ ...done, date: done.date }} />
    <Part title="How did it feel?"><View accessibilityRole="radiogroup" accessibilityLabel="How did it feel?" style={roomy ? styles.stack : styles.feels}>{feels.map((x) => <Tap key={x.id} role="radio" testID={`feel-${x.id}`} chosen={done.feel === x.id} label={x.label} onPress={() => set((f) => ({ ...f, sessions: f.sessions.map((y) => (y.id === done.id ? { ...y, feel: x.id } : y)) }))} style={[styles.feel, done.feel === x.id && styles.feelOn]}><Txt role="bodyStrong" tone={done.feel === x.id ? 'onAction' : 'ink'}>{x.label}</Txt></Tap>)}</View>
      {done.feel ? <Txt tone="soft">{done.feel === 'right' ? 'Good. Next time stays about the same.' : done.feel === 'easy' ? 'Next time can ask for a little more.' : 'Next time can ask for a little less.'}</Txt> : null}</Part>
    <Part title={week.length && did >= week.length ? 'Your whole week is done' : `${did} of ${plural(week.length, 'workout')} this week`}><View style={styles.week}><Days from={monday(TODAY)} at="" onDay={() => undefined} testID="week" /></View>{next ? <Txt tone="soft">{`Next is ${next.name} on ${longDay(next.date)}.`}</Txt> : null}</Part>
  </Top>;
}
const useStyles = makeStyles(({ c }) => ({
  first: { gap: space.s4 }, lines: { gap: space.s12 }, blocks: { flexDirection: 'row', justifyContent: 'space-between', gap: space.s8 }, column: { flex: 1, alignItems: 'center', gap: space.s8 }, pile: { alignSelf: 'stretch', flexDirection: 'column-reverse', alignItems: 'center', gap: space.s4 }, block: { height: k.block - space.s4, alignSelf: 'stretch', ...sizes.blockBox, backgroundColor: rich.palette.stageDeep }, blockOn: { backgroundColor: c.onAction }, blockOff: sizes.unseen, face: { ...sizes.launch, backgroundColor: rich.wash.aqua, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, faceOn: { backgroundColor: rich.wash.glow }, total: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: space.s8 }, bigText: { ...sizes.bigFont }, stack: { gap: space.s8 }, feels: { flexDirection: 'row', gap: space.s8 }, feel: { flexGrow: 1, minHeight: size.target, ...sizes.glass, width: undefined, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s16 }, feelOn: { backgroundColor: c.action },
  one: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.s8 }, week: { backgroundColor: c.stage, ...sizes.note, paddingVertical: space.s12, paddingHorizontal: space.s8 },
}));
