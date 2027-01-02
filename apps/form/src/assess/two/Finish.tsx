// The end of the first workout. The workout's own moment first, then what was learned, what it set, and when to look again. One idea on each page.
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { clipFor } from '../../movements/figure/clips';
import { Finish as PlainFinish } from '../../whole/areas/workout/Finish';
import { longDay, shortDate } from '../../whole/core/dates';
import { countSets, nameOf, nextWorkout, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Session } from '../../whole/core/types';
import { Arrive, Button, Icon, Row, Segments, Tap, Toggle, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { useLesson } from '../Lesson';
import { addDays, TODAY } from '../../whole/core/dates';
import { AGAIN, BOTH_SIDES, NOT_A_GRADE, ONE_TRY, resultOf } from '../results';
import { goesWith, linesFor, spreadOver, useFlow } from './flow';
import { Ask, Big, Frame, Pair } from './parts';
import { inWeeks } from './Sheets';
import { Lines, sayPlain } from './Sets';
import { k, sizes, soft } from './tokens';

const PAGES = ['done', 'results', 'plan', 'next'] as const;
type PageId = (typeof PAGES)[number];
const feels = [{ id: 'easy', label: 'Easy' }, { id: 'right', label: 'Just right' }, { id: 'hard', label: 'Hard' }] as const;
/** The workout's finish. Only a workout that began with checks gets this one. */
export function Finish({ p }: { p: Params }) { const flow = useFlow(), [ours] = useState(flow.more.running); return ours ? <Gathered p={p} /> : <PlainFinish />; }

export function Gathered({ p }: { p: Params }) {
  const { s, set, go, home } = useForm(), flow = useFlow(), styles = useStyles(), { short, roomy } = useLook(), { showing } = useSpot(), [page, setPage] = useState<PageId>(PAGES.find((x) => x === p.step) ?? 'done'), at = PAGES.indexOf(page), done = s.sessions[0], lesson = useLesson();
  const { finish } = flow, was = flow.finished; useEffect(() => { if (!was) finish(); }, [was, finish]);
  const turn = (by: number) => setPage(PAGES[at + by]), leave = () => { flow.keep({ running: false }); home('today'); }, dots = <View style={styles.dots} accessible accessibilityLabel={`Page ${at + 1} of ${PAGES.length}`}>{PAGES.map((x, i) => <View key={x} style={[styles.dot, i <= at && styles.dotOn]} />)}</View>;
  if (!showing) return <View testID="check-finish" />;
  const lines = linesFor(s, true), open = (id: (typeof flow.mine)[number]['id'], edit: boolean) => flow.open({ id, side: 'left', step: edit ? 'answer' : 'show', edit, from: 'finish' });

  if (page === 'done') { const sets = done ? countSets(done.moves) : 0, checks = flow.mine.filter((c) => flow.said[c.id]?.state === 'done').length;
    return <Frame testID="check-finish" tone="done" tall trail={dots} stage={short || roomy ? undefined : <Parade ids={done?.moves.map((m) => m.id) ?? ['sit-to-stand']} />} foot={<Button label="See where you start" testID="finish-next" onPress={() => turn(1)} />}>
      <Txt role="bodyStrong" tone="action">{`You did it${s.profile.name ? `, ${s.profile.name}` : ''}`}</Txt><Txt role="pageTitle" accessibilityRole="header">Your first workout is done</Txt>
      <Sum sets={sets || checks} word={sets ? (sets === 1 ? 'set' : 'sets') : checks === 1 ? 'check' : 'checks'} />
      <Txt role="button" digits>{[done ? plural(done.minutes, 'minute') : '', sets && checks ? plural(checks, 'check') : ''].filter(Boolean).join(', ')}</Txt>
      {done ? <View style={styles.feel}><Txt role="bodyStrong">How did it feel?</Txt><Segments label="How did it feel?" testID="feel" options={feels} value={(done.feel ?? '') as 'easy'} onChange={(feel: NonNullable<Session['feel']>) => set((f) => ({ ...f, sessions: f.sessions.map((x) => (x.id === done.id ? { ...x, feel } : x)) }))} /></View> : null}
    </Frame>; }

  if (page === 'results') return <Frame testID="check-finish" tone="moving" trail={dots} head={<Ask title="Where you start" onBack={() => turn(-1)}><Txt>{NOT_A_GRADE}</Txt></Ask>} foot={<Button label={roomy ? 'Next' : 'See your plan'} testID="finish-next" onPress={() => turn(1)} />}>
    <View>{flow.mine.map((c, i) => { const said = flow.said[c.id], r = resultOf(c.id, said), known = said?.state === 'done', line = lines.find((x) => x.check === goesWith(c.id)), to = line && line.state !== 'out' ? line : null; return <View key={c.id} testID={`result-${c.id}`} style={[styles.result, i > 0 && styles.hair]}>
      <View style={styles.resultTop}>{roomy ? null : <Pic id={to?.now.id ?? flow.figure(c.id)} box={k.pic} playing={false} />}<View style={styles.grow}>{to ? <><Txt role="sectionTitle">{nameOf(to.now.id)}</Txt><Txt role="bodyStrong" digits>{sayPlain(to.now)}</Txt></> : <Txt role="sectionTitle">{line ? 'Left alone for now' : c.name}</Txt>}</View>{said?.state === 'hurt' ? null : <Tap testID={`fix-${c.id}`} label={known ? `Change your answer, ${c.name}` : `Do it now, ${c.name}`} onPress={() => open(c.id, known)} style={styles.fix}><Icon name={known ? 'pencil' : 'play'} tone="action" box={size.iconSmall} /></Tap>}</View>
      <Txt>{r.words}</Txt>{known && c.sided ? <Pair c={c} said={said!} /> : null}{r.state === 'known' ? <Txt role="meta" tone="soft">{`${c.life} asks the same of you.`}</Txt> : null}</View>; })}</View>
    <View style={styles.sure}><Txt role="bodyStrong">{ONE_TRY}</Txt>{flow.mine.map((c) => resultOf(c.id, flow.said[c.id])).some((r) => r.further === 'left' || r.further === 'right') ? <Txt>{BOTH_SIDES}</Txt> : null}</View>
  </Frame>;

  if (page === 'plan') { const next = nextWorkout(s), n = lines.filter((x) => x.change.check).length, kept = lines.filter((x) => x.state !== 'back' && x.change.check).length;
    return <Frame testID="check-finish" tone="plan" trail={dots} head={<Ask title={flow.applied ? 'Your plan starts where you are' : 'Use these from now on?'} onBack={() => turn(-1)}><Txt>{flow.applied ? 'Every workout to come has these sets.' : `Today’s sets were fitted to you.${next ? ` ${longDay(next.date)} is next.` : ''}`}</Txt></Ask>}
      foot={flow.applied ? <><Button label="Next" testID="finish-next" onPress={() => turn(1)} /></> : <><Button icon="check" label={kept === n ? roomy ? 'Use them' : 'Use them in my plan' : `Use ${kept} of ${n}`} testID="plan-use" disabled={!kept} onPress={flow.takeUp} /></>}
      second={flow.applied ? <Button kind="plain" icon={roomy ? undefined : 'undo-2'} label="Undo, use the old plan" testID="plan-undo" onPress={flow.giveBack} /> : <Button kind="plain" label="Keep my plan as it was" testID="plan-keep" onPress={() => turn(1)} />}>
      <Lines list={lines} plain onPut={flow.applied ? undefined : flow.put} act={['Keep the old one', 'Use the new one']} />
    </Frame>; }

  const again = flow.again ?? addDays(TODAY, AGAIN), compare = flow.mine.filter((c) => flow.known(c.id)).length, spread = spreadOver(s, flow.others)[0];
  return <Frame testID="check-finish" tone="balance" trail={dots} head={<Ask title="Look again in about" onBack={() => turn(-1)}><View style={styles.again}><Txt role="display" digits testID="again-weeks">{inWeeks(again)}</Txt><Button small kind="quiet" label="Change" testID="again-change" onPress={() => go('check-again')} style={roomy ? undefined : styles.light} /></View></Ask>} foot={<Button label="Done" testID="finish-done" onPress={leave} />}>
    <Txt role="button">{`${longDay(again)}, ${shortDate(again)}`}</Txt>
    <Txt>{compare ? `The same checks, at the start of a workout. You’ll see today’s ${plural(compare, 'answer')} beside the new ones.` : 'The same checks, at the start of a workout.'}</Txt>
    <View style={styles.more}><Txt role="sectionTitle" accessibilityRole="header">If you like</Txt>{flow.lessons.map((x) => <Arrive key={x.id}><View style={styles.lesson}><Row testID={`lesson-${x.id}`} icon="book-open" title={x.title} sub={`${x.because} ${x.minutes} minutes.`} onPress={() => lesson(x.id)} /></View></Arrive>)}
      {spread ? <View style={styles.lesson}><Toggle testID="spread" title="One more check each workout" sub={`From ${longDay(spread.w.date)}, before your sets. You don’t need them.`} on={flow.more.spread} onChange={(on) => flow.keep({ spread: on })} /></View> : null}
      <View style={styles.lesson}><Row testID="to-scan" icon="ruler" title="Body lengths, with the camera" sub="Optional. It changes nothing in your plan." onPress={() => go('check-scan')} /></View></View>
  </Frame>;
}
/** What was done, shown once more: each movement in turn. */
function Parade({ ids }: { ids: readonly string[] }) {
  const { calm } = useLook(), [n, setN] = useState(0), id = ids[n % ids.length];
  useEffect(() => { if (calm || ids.length < 2) return undefined; const timer = setTimeout(() => setN((x) => x + 1), clipFor(id).durationMs + 300); return () => clearTimeout(timer); }, [calm, id, ids.length, n]);
  return <Arrive key={id} rise={0} style={{ flex: 1 }}><Big id={id} /></Arrive>;
}
/** The day's number, counting up once, and one mark for each set filling with it. */
function Sum({ sets, word }: { sets: number; word: string }) {
  const { calm, short } = useLook(), styles = useStyles(), [n, setN] = useState(calm ? sets : 0), [at] = useState(() => new Animated.Value(calm ? 1 : 0));
  useEffect(() => { if (calm) { setN(sets); at.setValue(1); return undefined; } const heard = at.addListener(({ value }) => setN(Math.round(value * sets))), run = Animated.timing(at, { toValue: 1, duration: k.fill, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => { at.removeListener(heard); run.stop(); }; }, [at, calm, sets]);
  return <View accessible accessibilityLabel={`${sets} ${word}`}><View style={styles.sum}><Txt role="stat" tone="action" digits maxFontSizeMultiplier={1.1} style={short ? sizes.sumShort : sizes.sum}>{n}</Txt><Txt role="sectionTitle">{word}</Txt></View>
    <View style={styles.marks}>{Array.from({ length: sets }, (_, i) => <View key={i} style={[styles.mark, i < n && styles.markOn]} />)}</View></View>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, dots: { flexDirection: 'row', gap: space.s8, paddingHorizontal: size.gutter, paddingTop: space.s12, paddingBottom: space.s16 }, dot: { flex: 1, backgroundColor: c.stageDeep, ...sizes.reach }, dotOn: { backgroundColor: c.action },
  sum: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s12 }, marks: { flexDirection: 'row', gap: space.s4 }, mark: { flex: 1, backgroundColor: c.quietDown, ...sizes.reach }, markOn: { backgroundColor: c.action }, feel: { gap: space.s8, paddingTop: space.s8 },
  result: { paddingVertical: space.s12, gap: space.s8 }, resultTop: { flexDirection: 'row', gap: space.s12, alignItems: 'center' }, values: { paddingLeft: k.pic + space.s12 }, hair: { borderTopWidth: size.line, borderTopColor: c.line }, fix: { width: size.target, height: size.target, borderRadius: size.target / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet },
  sure: { backgroundColor: soft.changed, padding: space.s16, gap: space.s8, ...sizes.row }, again: { marginTop: space.s8, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s16 }, light: { backgroundColor: c.panel }, more: { paddingTop: space.s12, gap: space.s4 }, lesson: { marginHorizontal: -space.s16 },
}));
