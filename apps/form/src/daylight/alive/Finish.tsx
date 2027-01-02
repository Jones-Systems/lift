// The end: the green comes up and stays. What was lifted counts up in white with the person in front of it, then the white page
// below goes through every set.
import { useRef, useState } from 'react';
import { Animated, View, type ScrollView, useWindowDimensions } from 'react-native';
import { fixDone, resultsOf } from '../../whole/areas/workout/results';
import { lifted, nameOf, plural, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Session } from '../../whole/core/types';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import { useRounds } from '../shared/person/useRounds';
import { chart, wash } from '../shared/tokens';
import { Band, Scroll, useGrow } from './alive';
import { useFoot } from './bar';
import { Hero } from './Hero';
import { SetDials } from './Panels';
import { comma, forWhat } from './say';
import { big, gutter, k, sizes } from './tokens';
import { Act, Choose, Count, Head, Pad, Word } from './words';

const feels = [{ id: 'easy', label: 'Easy' }, { id: 'right', label: 'Just right' }, { id: 'hard', label: 'Hard' }] as const;
export function Finish(_: { p: Params }) {
  const { s, home, set, go, coach } = useForm(), styles = useStyles(), { top, bottom } = useSpot(), { calm, short, roomy } = useLook(), { height: H } = useWindowDimensions(), showing = useShowing(), scroller = useRef<ScrollView>(null), pin = useFoot(), done = s.sessions[0], rounds = useRounds(done?.moves.length ?? 0, showing && !calm), [foot, setFoot] = useState<number>(k.slab);
  if (!done) return <View style={[styles.none, { paddingTop: top + space.s32 }]}><Txt role="pageTitle">Nothing logged yet</Txt><Act testID="to-today" label="Go to Today" onPress={() => home('today')} /><Word testID="coach-button" icon="message-circle" label="Ask Coach" onPress={() => coach(true)} /></View>;
  const r = resultsOf(s, done), { units } = s.profile, m = done.moves[rounds.at], feel = (x: NonNullable<Session['feel']>) => set((f) => ({ ...f, sessions: f.sessions.map((y) => (y.id === done.id ? { ...y, feel: x } : y)) }));
  return <View testID="finish" style={styles.page}><Scroll testID="finish-scroll" scroller={scroller} foot={foot + space.s24}>
    <Band id="done" tone="green" first person style={{ paddingTop: top }}>
      <View style={styles.line}><Word testID="finish-share" tone="onAction" icon="share" label="Share" onPress={() => go('share', { id: done.id })} /><Word testID="coach-button" tone="onAction" icon="message-circle" label="Coach" onPress={() => coach(true)} /></View>
      <Hero tone="onAction" title={r.title} above={[done.name, roomy ? '' : forWhat(s, done)].filter(Boolean).join('. ')} number={r.total} say={comma} unit={r.of} size={short ? big.large : big.giant} life={[plural(r.sets, 'set'), plural(done.minutes, 'minute')].join(', ')} fit={short || roomy ? { free: H - top - k.line - foot, under: 0 } : undefined} id={m.id} beat={rounds.beat} />
    </Band>
    {r.ups.length || r.found.length ? <Band id="ups" tone="leaf"><Pad tight><Head>{r.ups.length ? 'Up since last time' : 'Your weights from now on'}</Head>{r.ups.map((x) => <View key={x.id}><Txt role="bodyStrong">{nameOf(x.id)}</Txt><Txt>{x.words}</Txt></View>)}{r.ups.length ? null : r.found.map((x) => <Txt key={x.id}>{`${nameOf(x.id)}, ${x.load} ${units}`}</Txt>)}</Pad></Band> : null}
    <Band id="sets" testID="finish-sets"><Pad><Head>Every set</Head><Sets done={done} at={rounds.at} onPick={(i) => { rounds.pick(i); }} /></Pad></Band>
    <Band id="feel" tone="pale"><Pad><Head>How did it feel?</Head><Choose testID="feel" label="How did it feel?" options={feels} value={(done.feel ?? '') as 'easy'} onChange={feel} /><Txt tone="soft">{!done.feel ? 'Coach uses this to set your next weights.' : done.feel === 'right' ? 'Next time stays about the same.' : done.feel === 'easy' ? 'Coach can suggest a little more next time.' : 'Coach can suggest a little less next time.'}</Txt></Pad></Band>
    {r.planned ? <Band id="week"><Pad><View style={styles.week}><Count to={r.finished} as={big.large} /><Txt role="sectionTitle" style={styles.shrink}>{`of ${plural(r.planned, 'workout')} this week`}</Txt></View>{r.next ? <Txt>{r.next}</Txt> : null}<Word testID="finish-view" label="Open it in Progress" onPress={() => { home('progress'); go('session', { id: done.id }); }} /></Pad></Band> : null}
  </Scroll>
    <View onLayout={(e) => { const h = e.nativeEvent.layout.height; if (h) { setFoot(h); pin(h); } }} style={[styles.foot, { paddingBottom: bottom }]}><Act testID="finish-done" label="Done" onPress={() => { home('today'); /* To Today itself, even when it began on the Workout page. */ go('today'); }} style={styles.grow} /></View>
  </View>;
}
/** One bar for each set, by movement, as wide as what it added. A tap puts a set right. */
function Sets({ done, at, onPick }: { done: Session; at: number; onPick: (i: number) => void }) {
  const { s, change } = useForm(), styles = useStyles(), { units } = s.profile, [fix, setFix] = useState<string | null>(null), size1 = (id: string, x: (typeof done.moves)[number]['sets'][number]) => lifted(x, id) || (x.reps ?? x.secs ?? 0) * 12, most = Math.max(...done.moves.flatMap((m) => m.sets.map((x) => size1(m.id, x))), 1); let n = 0;
  return <View style={styles.moves}>{done.moves.map((m, i) => <View key={`${m.id}-${i}`}><Tap testID={`did-${i}`} label={`${nameOf(m.id)}. ${m.sets.map((x) => saySet(x, m.id, units)).join('. ')}`} chosen={i === at} onPress={() => onPick(i)} style={styles.name}><Txt role="bodyStrong" tone={i === at ? 'action' : 'ink'}>{nameOf(m.id)}</Txt></Tap>
    {m.sets.map((x, j) => { n += 1; const key = `${i}-${j}`; return <View key={key}><Tap testID={`did-set-${key}`} label={`Set ${j + 1}, ${saySet(x, m.id, units)}. Change it`} open={fix === key} onPress={() => setFix(fix === key ? null : key)} style={styles.set}><SetBar share={size1(m.id, x) / most} i={n} on={i === at} /><Txt role="bodyStrong" digits style={styles.setWords}>{saySet(x, m.id, units)}</Txt></Tap>
      {fix === key ? <SetDials id={m.id} set={x} onChange={(next) => change(`Set ${j + 1} is ${saySet(next, m.id, units)}.`, (f) => fixDone(f, done.id, i, j, next))} /> : null}</View>; })}</View>)}</View>;
}
function SetBar({ share, i, on }: { share: number; i: number; on: boolean }) {
  const styles = useStyles(), at = useGrow({ after: i * 45 });
  return <View style={styles.track}><Animated.View style={[styles.bar, { backgroundColor: on ? chart.bar : wash.leafDeep, width: at.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${Math.max(6, share * 100)}%`] }) }]} /></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  page: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1 }, shrink: { flexShrink: 1 }, none: { flex: 1, paddingHorizontal: gutter, gap: space.s20, backgroundColor: c.panel }, line: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: gutter }, week: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'center', paddingHorizontal: gutter, paddingTop: space.s12, backgroundColor: c.panel, borderTopWidth: sizes.hair, borderTopColor: c.line },
  moves: { gap: space.s12 }, name: { minHeight: size.buttonSmall, justifyContent: 'center' }, set: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'stretch' : 'center', gap: roomy ? 0 : space.s12, minHeight: size.buttonSmall, justifyContent: 'center' }, setWords: { width: roomy ? undefined : sizes.parts.maxWidth * 0.78 }, track: { flexGrow: 1, flexShrink: 1, flexBasis: roomy ? sizes.setBar.height : 0, height: sizes.setBar.height }, bar: { height: sizes.setBar.height },
}));
