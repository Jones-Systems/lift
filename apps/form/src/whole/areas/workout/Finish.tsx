// The end of a workout. Every set you did lands as a plate and the number grows with it, then the whole log, with every set.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, View } from 'react-native';
import { haptic } from '../../../features/shared/motion';
import { nameOf, plural, sayAmount, sayLoad } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Session } from '../../core/types';
import { Button, Buttons, Empty, Icon, Rows, Section, Segments, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Person, Pic } from '../../person';
import { useSpot } from '../../place';
import { PartKey, usePartColors } from '../colors/Mark';
import { countParts, partOf, weekOf } from '../colors/keep';
import { sizes as colorSizes } from '../colors/tokens';
import { PartRows } from '../colors/Week';
import { Week } from '../today/Week';
import { FixSets } from './Change';
import { fixDone, resultsOf, type Plate, type Results } from './results';
import { grown, sizes } from './tokens';

const feels = [{ id: 'easy', label: 'Easy' }, { id: 'right', label: 'Just right' }, { id: 'hard', label: 'Hard' }] as const;
/** When the first plate lands, and the time all of them take. */
const BEGIN = 500, FALL = 2200, LAND = 320;

export function Finish() {
  const { s, set, home, go } = useForm(), styles = useStyles(), { top, bottom } = useSpot(), { roomy } = useLook(), colored = usePartColors().on, [which] = useState(() => s.sessions[0]?.id), done = s.sessions.find((x) => x.id === which), [fix, setFix] = useState<{ move: number; i: number } | null>(null);
  if (!done) return <View testID="finish" style={[styles.page, styles.none, { paddingTop: top }]}><Empty title="No workout to show" action="Go to Today" onAction={() => home('today')}>When you finish one, it shows here.</Empty></View>;
  const r = resultsOf(s, done), units = s.profile.units, view = () => { home('progress'); go('session', { id: done.id }); };
  return <View testID="finish" style={styles.page}><View style={[styles.top, { height: top }]} /><ScrollView testID="finish-scroll" contentContainerStyle={styles.scroll}>
    <View style={styles.stage}>
      <Celebrate r={r} done={done} />
      <View style={[styles.facts, roomy && styles.factsTall]}>{([[`${r.sets}`, r.sets === 1 ? 'set' : 'sets'], [`${done.minutes}`, done.minutes === 1 ? 'minute' : 'minutes'], [`${done.moves.length}`, done.moves.length === 1 ? 'movement' : 'movements']] as const).map(([n, word]) => <View key={word} accessible accessibilityLabel={`${n} ${word}`} style={[styles.fact, roomy && styles.factTall]}><Txt role="value" digits>{n}</Txt><Txt role="meta">{word}</Txt></View>)}</View>
      {r.best || r.ups.length ? <View style={styles.lines}>
        {r.best ? <Line icon="weight" title="Heaviest set" words={`${nameOf(r.best.id)}, ${sayAmount(r.best.set)}, ${sayLoad(r.best.set, r.best.id, units)}`} /> : null}
        {r.ups.slice(0, 2).map((x) => <Line key={x.id} icon="trending-up" title={nameOf(x.id)} words={x.words} />)}</View> : null}
      <Buttons><Button fill kind="quiet" testID="finish-view" label="View workout" onPress={view} style={styles.light} /><Button fill kind="quiet" icon="share" testID="finish-share" label="Share" onPress={() => go('share', { id: done.id })} style={styles.light} /></Buttons>
    </View>
    <View style={styles.body}>
      <Section title={done.snack ? 'This week' : r.planned && r.finished >= r.planned ? 'Your whole week is done' : `${r.finished} of ${plural(r.planned, 'workout')} this week`}><Week />{colored ? <PartRows {...weekOf(s)} /> : null}{r.next ? <Txt tone="soft">{r.next}</Txt> : null}</Section>
      {r.found.length ? <Section title="Weights you found today" testID="found"><Txt tone="soft">Next time starts from these. You can change them any time.</Txt><Rows>{r.found.map((x) => <View key={x.id} style={styles.found}><Txt role="bodyStrong" style={styles.grow}>{nameOf(x.id)}</Txt><Txt role="button" digits tone="action">{sayLoad({ load: x.load }, x.id, units)}</Txt></View>)}</Rows></Section> : null}
      <Section title="How did it feel?"><Segments label="How did it feel?" testID="feel" options={feels} value={(done.feel ?? '') as never} onChange={(feel: NonNullable<Session['feel']>) => set((f) => ({ ...f, sessions: f.sessions.map((x) => (x.id === done.id ? { ...x, feel } : x)) }))} />
        {done.feel ? <Txt tone="soft">{done.feel === 'right' ? 'Good. Next time stays about the same.' : `Thanks. Ask Coach for ${done.feel === 'easy' ? 'a little more' : 'a little less'} next time, if you’d like.`}</Txt> : null}</Section>
      <Section title="What you logged" testID="logged"><Rows>{done.moves.map((m, i) => <View key={`${m.id}-${i}`} style={styles.move}><View style={styles.moveHead}><Pic id={m.id} box={sizes.pic} playing={false} /><Txt role="bodyStrong" style={styles.grow}>{nameOf(m.id)}</Txt></View>
        <FixSets id={m.id} sets={m.sets} open={fix?.move === i ? fix.i : null} onOpen={(x) => setFix(x === null ? null : { move: i, i: x })} onChange={(x, next) => set((f) => fixDone(f, done.id, i, x, next))} /></View>)}</Rows></Section>
    </View>
  </ScrollView>
    <View style={[styles.foot, { paddingBottom: bottom }]}><Button testID="finish-done" label="Done" onPress={() => home('today')} /></View>
  </View>;
}
function Line({ icon, title, words }: { icon: 'weight' | 'trending-up'; title: string; words: string }) {
  const styles = useStyles(); return <View accessible accessibilityLabel={`${title}. ${words}`} style={styles.lineRow}><Icon name={icon} tone="action" /><View style={styles.grow}><Txt role="caption">{title}</Txt><Txt role="bodyStrong">{words}</Txt></View></View>;
}

/** The number and the plates run on one clock, so each set is seen to add its own weight. */
function Celebrate({ r, done }: { r: Results; done: Session }) {
  const { calm, roomy, short } = useLook(), styles = useStyles(), [clock] = useState(() => new Animated.Value(calm ? 1 : 0)), [n, setN] = useState(calm ? r.total : 0), colored = usePartColors().on, [ended, setEnded] = useState(calm), played = useRef(calm), count = r.plates.length, plates = useRef(r.plates); plates.current = r.plates;
  useEffect(() => {
    // The wish for less motion can arrive a moment after the page does.
    if (calm || played.current) { played.current = true; clock.setValue(1); setN(r.total); setEnded(true); return undefined; }
    const begun = Date.now(), each = FALL / Math.max(1, count), run = Animated.timing(clock, { toValue: 1, duration: BEGIN + FALL + LAND, easing: Easing.linear, useNativeDriver: false }); run.start();
    const timer = setInterval(() => { const now = Date.now() - begun - BEGIN, sum = plates.current.reduce((total, p, i) => total + p.adds * Math.min(1, Math.max(0, (now - i * each) / Math.max(each, LAND))), 0), over = now >= FALL + LAND; setN(over ? r.total : Math.min(r.total, Math.round(sum))); if (over) { clearInterval(timer); played.current = true; setEnded(true); haptic('success'); } }, 32);
    return () => { clearInterval(timer); run.stop(); };
  }, [calm, clock, count, r.total]);
  const star = r.best?.id ?? done.moves[0].id;
  return <View>
    {roomy ? null : <View style={[styles.person, short && styles.personShort]}><Person id={star} /></View>}
    <View style={[styles.words, roomy && styles.wide]}><Txt role="bodyStrong">{done.name}</Txt><Txt role={short ? 'sectionTitle' : 'pageTitle'} accessibilityRole="header">{r.title}</Txt></View>
    <View style={styles.sum} accessible accessibilityLabel={`${r.total.toLocaleString('en-US')} ${r.of}`}>{calm || roomy ? null : <Sparks on={ended} />}<Txt role="stat" digits testID="finish-total" tone="action" numberOfLines={1} style={grown(short || roomy ? sizes.clock : sizes.total, 1)}>{n.toLocaleString('en-US')}</Txt><Txt role="button">{r.of}</Txt></View>
    <Plates plates={r.plates} done={done} clock={clock} />
    {colored ? <View style={styles.partKey}><PartKey counts={countParts(done.moves)} /></View> : null}
  </View>;
}
/** One plate for each set, stacked on its movement in the order they were done. The heaviest is the dark one. */
function Plates({ plates, done, clock }: { plates: Plate[]; done: Session; clock: Animated.Value }) {
  const styles = useStyles(), { narrow } = useLook(), color = usePartColors(), span = BEGIN + FALL + LAND, each = FALL / Math.max(1, plates.length);
  return <View accessible accessibilityLabel={done.moves.map((m) => `${nameOf(m.id)}, ${plural(m.sets.length, 'set')}`).join('. ')} style={styles.stacks}>{done.moves.map((m, move) => <View key={`${m.id}-${move}`} style={styles.stack}>
    <View style={styles.pile}>{plates.map((p, i) => ({ p, i })).filter((x) => x.p.move === move).map(({ p, i }) => { const from = (BEGIN + i * each) / span, to = Math.min(1, from + LAND / span), fall = clock.interpolate({ inputRange: [0, from, to, 1], outputRange: [-sizes.drop, -sizes.drop, 0, 0], extrapolate: 'clamp' });
      return <Animated.View key={i} style={[styles.plate, p.best && styles.plateBest, color.on && { backgroundColor: color.of(partOf(m.id)).strong, borderColor: color.of(partOf(m.id)).edge, borderWidth: colorSizes.plateEdge }, color.on && p.best && styles.partBest, { opacity: clock.interpolate({ inputRange: [0, from, (from + to) / 2, 1], outputRange: [0, 0, 1, 1], extrapolate: 'clamp' }), transform: [{ translateY: fall }] }]} />; })}</View>
    {done.moves.length > (narrow ? 5 : 7) ? null : <Pic id={m.id} box={sizes.pic} plain />}</View>)}</View>;
}
/** One quiet burst behind the number, when the last plate has landed. */
function Sparks({ on }: { on: boolean }) {
  const { c } = useLook(), styles = useStyles(), [at] = useState(() => new Animated.Value(0));
  useEffect(() => { if (!on) return undefined; const run = Animated.timing(at, { toValue: 1, duration: 1300, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, on]);
  return <View pointerEvents="none" aria-hidden style={styles.sparks}>{Array.from({ length: 20 }, (_, i) => <Animated.View key={i} style={[styles.spark, { height: i % 2 ? space.s8 : space.s16, backgroundColor: i % 3 === 0 ? c.action : c.panel, opacity: at.interpolate({ inputRange: [0, 0.1, 0.6, 1], outputRange: [0, 1, 0.8, 0] }), transform: [{ rotate: `${i * 18}deg` }, { translateY: at.interpolate({ inputRange: [0, 1], outputRange: [-space.s32, -(130 + (i % 3) * 22)] }) }] }]} />)}</View>;
}
const useStyles = makeStyles(({ c, roomy, short }) => ({
  page: { flex: 1, backgroundColor: c.page }, none: { paddingHorizontal: size.gutter }, scroll: { paddingBottom: space.s24 }, grow: { flex: 1, minWidth: 0 },
  top: { backgroundColor: c.stage }, stage: { backgroundColor: c.stage, paddingTop: space.s8, paddingHorizontal: size.gutter, paddingBottom: space.s20, borderBottomLeftRadius: size.radius, borderBottomRightRadius: size.radius, overflow: 'hidden', gap: short ? space.s16 : space.s20 }, light: { backgroundColor: c.panel },
  person: { position: 'absolute', ...sizes.person }, personShort: sizes.personShort, words: { ...sizes.words, gap: space.s4, ...(short ? sizes.wordsShort : sizes.wordsTall) }, wide: { width: '100%', minHeight: 0 }, sum: { marginTop: space.s8 },
  partBest: { borderWidth: colorSizes.plateBest, borderColor: c.ink }, partKey: { marginTop: space.s16 },
  stacks: { flexDirection: 'row', justifyContent: 'space-between', gap: space.s8, marginTop: space.s24 }, stack: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: space.s8 }, pile: { alignSelf: 'stretch', flexDirection: 'column-reverse', ...sizes.plates }, plate: { ...sizes.plate, backgroundColor: c.stageDeep }, plateBest: { backgroundColor: c.action },
  sparks: { position: 'absolute', ...sizes.sparks, width: 0, height: 0 }, spark: { position: 'absolute', ...sizes.spark },
  facts: { flexDirection: 'row', gap: space.s8 }, factsTall: { flexDirection: 'column', gap: space.s4 }, fact: { flex: 1, alignItems: 'flex-start' as const }, factTall: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s8 },
  lines: { gap: space.s12 }, lineRow: { flexDirection: 'row', gap: space.s12, alignItems: 'center' }, body: { paddingHorizontal: size.gutter, paddingTop: space.s24, gap: space.s32 }, found: { flexDirection: roomy ? 'column' : 'row', padding: space.s16, gap: space.s12 }, move: { padding: space.s16, gap: space.s8 }, moveHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  foot: { paddingHorizontal: size.gutter, paddingTop: space.s12, borderTopWidth: size.line, borderTopColor: c.line, backgroundColor: c.page },
}));
