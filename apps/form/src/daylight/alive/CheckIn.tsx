// How does it feel now? One everyday goal at a time, or one movement after doing it. The person does it at the top, the answer is
// three tall columns, and the steps under them show where it is now. No answer is a bad one.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { Recorder } from '../../whole/areas/learn/Clip';
import { addFelt, answerOf, canTry, checkedIn, dueGoals, feelName, feels, feltOf, keptOf, nextCheckIn, partsOf, placeName, soreNow, thingOf, useLearn, worrying, type Answer, type Feel, type Felt, type Place, type Thing } from '../../whole/areas/learn/data';
import { Say } from '../../whole/areas/learn/Say';
import type { Answer as Said } from '../../whole/core/care';
import { longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, pause, resume } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { wash } from '../shared/tokens';
import { Band, Scroll } from './alive';
import { useFoot } from './bar';
import { Climb } from './Goals';
import { Stand } from './Stand';
import { big, gutter, k, sizes } from './tokens';
import { Act, Count, Head, Pad, Round, Title, Word } from './words';

const heard: Record<Feel, string> = { easier: 'I did it slowly and did not need my hands.', same: 'Much like last time.', harder: 'I slept badly and felt stiff.' };
/** The page under every step: a way out, the words, and what to press at the foot. */
function Moment({ testID, where, children, foot, scroller }: { testID: string; /** "1 of 3" */ where?: string; children: ReactNode; foot?: ReactNode; scroller?: React.Ref<ScrollView> }) {
  const styles = useStyles(), { back, coach } = useForm(), { top, bottom } = useSpot(), pin = useFoot(), [high, setHigh] = useState<number>(k.slab);
  return <View testID={testID} style={styles.page}><Scroll testID={`${testID}-scroll`} scroller={scroller} foot={high + space.s16}>
    <View style={[styles.top, { paddingTop: top }]}><Round on="white" icon="x" label="Close" testID="cover-close" onPress={back} />{where ? <Txt role="sectionTitle" digits>{where}</Txt> : null}<Round on="white" icon="message-circle" label="Coach. Talk or type" testID="coach-button" onPress={() => coach(true)} /></View>{children}</Scroll>
    {foot ? <View onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); if (h) { setHigh(h); pin(h); } }} style={[styles.foot, { paddingBottom: bottom }]}>{foot}</View> : null}</View>;
}

function Question({ testID, title, hint, beside, move, was, place, where, next, onNext, onSkip, onHurts }: {
  testID: string; title: string; hint: string; /** What helps, or why it is up to them. */ beside?: Said; move: string; was?: Felt; /** Where a goal is now. Missing for a movement. */ place?: Place; where?: string; next: string; onNext: (a: Answer) => void; onSkip?: () => void; onHurts: () => void;
}) {
  const { go } = useForm(), styles = useStyles(), { short, roomy } = useLook(), { width } = useWindowDimensions(), scroller = useRef<ScrollView>(null), [feel, setFeel] = useState<Feel | undefined>(), [at, setAt] = useState<Place | undefined>(was ? place : undefined), [words, setWords] = useState(''), [noting, setNoting] = useState(false), [clip, setClip] = useState<number | undefined>(), [filming, setFilming] = useState(false);
  if (filming) return <Recorder testID="clip-step" move={move} onBack={() => setFilming(false)} onKeep={(secs) => { setClip(secs); setFilming(false); }} />;
  const first = !was, ready = first ? (place ? !!at : !!(words.trim() || clip)) : !!feel, help = beside?.is === 'help' ? beside.help : beside?.is === 'rather' ? `${beside.why}. This one is up to you.` : null, tall = short ? k.askShort : place ? k.ask : k.felt, hurts = <Word testID="ask-hurts" label="It hurts" onPress={onHurts} />, act = <Act testID="ask-next" label={next} disabled={!ready} onPress={() => onNext({ feel, place: place ? at : undefined, words, clip })} style={roomy ? undefined : styles.grow} />;
  return <Moment testID={testID} where={where} scroller={scroller} foot={<View style={roomy ? null : styles.line}>{roomy ? act : null}<View style={roomy ? styles.low : null}>{onSkip ? <Word testID="ask-skip" label="Skip" spoken="Skip this one" onPress={onSkip} /> : null}{roomy ? hurts : null}</View>{roomy ? null : <>{act}{hurts}</>}</View>}>
    <Band id="who" tone="sun" first person><View style={styles.words}><Title maxFontSizeMultiplier={roomy ? 1.2 : undefined}>{title}</Title>{help ? <Txt role="bodyStrong" tone="care">{help}</Txt> : null}<Txt>{hint}</Txt></View>{roomy && short ? null : <Stand id={move} w={width} h={tall} plain />}</Band>
    {was ? <Band id="feel" first><View style={styles.ask}>{short && !roomy ? <Txt role="bodyStrong" accessibilityRole="header">How does it feel next to last time?</Txt> : <Head>How does it feel next to last time?</Head>}<Txt tone="soft">{`Last time, ${shortDate(was.date)}: ${(was.feel ? feelName(was.feel) : was.place ? placeName(was.place) : 'Noted').toLowerCase()}`}</Txt>{was.words && !short ? <Txt tone="soft">{was.words}</Txt> : null}</View>
      <View accessibilityRole="radiogroup" accessibilityLabel="How it feels" style={roomy ? null : styles.feels}>{feels.map((x, i) => { const on = feel === x.id; return <Tap key={x.id} role="radio" chosen={on} testID={`feel-${x.id}`} label={x.label} onPress={() => setFeel(x.id)} style={[styles.feel, i === 0 ? styles.easier : i === 1 ? styles.same : styles.harder, on && styles.on]}><Icon name={on ? 'check' : x.id === 'easier' ? 'trending-up' : x.id === 'same' ? 'minus' : 'trending-down'} tone={on ? 'onAction' : 'ink'} /><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'} style={roomy ? null : styles.center}>{x.label}</Txt></Tap>; })}</View></Band> : null}
    {place ? <Band id="place" first tone="pale"><View style={styles.ask}><Head>{first ? 'How is this for you now?' : 'Where is it now?'}</Head></View><Climb testID="place" value={at} onPick={setAt} /></Band> : null}
    <Band id="extras" first><Pad tight>{noting ? <Say testID="ask-words" label="In your own words" value={words} onChange={setWords} sample={heard[feel ?? 'easier']} /> : null}
      {worrying(words) ? <View style={styles.worry}><Txt role="bodyStrong" tone="care">Pain is worth a closer look</Txt><Txt tone="care">Leave this one alone until you know more. Form can't tell what is behind it.</Txt><Word label="When to get help" onPress={() => go('get-help')} /></View> : null}
      <View style={styles.low}>{noting ? null : <Word icon="square-pen" testID="ask-note" label="Add a note" onPress={() => { setNoting(true); setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), k.quick); }} />}{clip ? <Word icon="x" testID="ask-clip-drop" label={`Clip, ${clip} sec`} spoken={`Clip, ${clip} seconds. Delete it`} onPress={() => setClip(undefined)} /> : <Word icon="camera" testID="ask-clip" label="Add a clip" onPress={() => setFilming(true)} />}</View></Pad></Band>
  </Moment>;
}

/** The goals whose turn it is. `from: workout` keeps to the body parts trained today and holds the workout's clock. */
export function CheckIn({ p }: { p: Params }) {
  const { s, set, go, back } = useForm(), [kept, keep] = useLearn(), during = p.from === 'workout', moves = s.live?.moves ?? s.workouts.find((w) => w.date === TODAY)?.moves ?? [];
  const [list] = useState<Thing[]>(() => { const now = keptOf(s), due = dueGoals(s, during ? partsOf(moves) : undefined); return p.id ? [thingOf(now, p.id)].filter((t): t is Thing => !!t && canTry(s, t)) : due.length ? due : during || s.profile.onHold ? [] : now.goals.flatMap((id) => { const t = thingOf(now, id); return t && canTry(s, t) ? [t] : []; }); });
  const [at, setAt] = useState(0), [said, setSaid] = useState<{ thing: Thing; was?: Felt; a: Answer }[]>([]), held = useRef(false);
  // The workout waits while someone is here, and goes on when they leave.
  useEffect(() => { if (during && s.live && s.live.pausedAt === null) { held.current = true; set((f) => pause(f, Date.now())); } return () => { if (held.current) set((f) => resume(f, Date.now())); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const t = list[at], answer = t ? answerOf(s, t) : { is: 'yes' as const };
  if (!list.length) return <Moment testID="check-in" foot={<Act label="Close" onPress={back} />}><Band id="none" tone="sun" first><Pad><Title>{s.profile.onHold ? 'On hold for now' : 'Nothing to check today'}</Title><Txt>{s.profile.onHold ? 'Check with a doctor first. Your goals wait here.' : soreNow(s) ? `${soreNow(s)}: sore right now. Your goals wait, and keep their place.` : 'What is hard for you to do is left out.'}</Txt></Pad></Band></Moment>;
  if (t) return <Question key={t.id} testID="check-in" title={t.name} hint={answer.is === 'rather' ? 'Think of the last time you did it. No need to try it now.' : t.ask} beside={answer} move={t.move} was={feltOf(kept, t.id)[0]} place={kept.where[t.id] ?? 'effort'} where={list.length > 1 ? `${at + 1} of ${list.length}` : undefined} next={at < list.length - 1 ? 'Next' : 'Save'}
    onNext={(a) => { const was = feltOf(kept, t.id)[0]; keep(checkedIn(kept, t.id, a)); setSaid([...said, { thing: t, was, a }]); setAt(at + 1); }} onSkip={() => (at === list.length - 1 && !said.length ? back() : setAt(at + 1))} onHurts={() => { setAt(at + 1); go('sore'); }} />;
  return <Told said={said} out={during && s.live ? 'Start the workout' : 'Done'} onDone={back} />;
}
/** What was said, each one on its own steps. */
function Told({ said, out, onDone }: { said: { thing: Thing; was?: Felt; a: Answer }[]; out: string; onDone: () => void }) {
  const { s } = useForm(), styles = useStyles(), { short } = useLook(), [kept] = useLearn(), next = nextCheckIn(s, kept), won = said.filter((x) => x.a.place === 'easy');
  return <Moment testID="check-in" foot={<Act testID="check-in-done" label={out} onPress={onDone} />}>
    <Band id="top" tone="sun" first><View style={styles.words}><Title>{won.length ? 'You can do this now' : said.length ? 'Thanks. It’s noted.' : 'Another time, then'}</Title>{said.length ? <View style={styles.count}><Count to={won.length || said.length} as={short ? big.large : big.hero} cap={1} /><Txt role="sectionTitle" style={styles.grow}>{won.length ? `${won.length === 1 ? 'thing' : 'things'} now easy` : `${said.length === 1 ? 'goal' : 'goals'} checked`}</Txt></View> : null}
      {won.length ? <Txt>Checked off your list. Pick something new when you feel like it.</Txt> : null}{said.some((x) => x.a.feel === 'harder') ? <Txt>Some days feel harder. Sleep, stress and a busy week all do that. Your plan stays as it is.</Txt> : null}{next && !s.live ? <Txt>{`Next check-in: ${next <= TODAY ? 'when you like' : `${longDay(next)}, ${shortDate(next)}`}.`}</Txt> : null}</View></Band>
    {said.map(({ thing, was, a }, i) => <Band key={thing.id} id={thing.id} first={i < 2} tone={i % 2 ? 'aqua' : 'leaf'}><View style={styles.ask}><Txt role="sectionTitle">{thing.name}</Txt><Txt>{[was && a.feel ? `${feelName(a.feel)}${a.feel === 'same' ? '' : ' than last time'}` : '', a.words].filter(Boolean).join('. ') || 'First check. Next time you can compare.'}</Txt></View>{a.place ? <Climb testID={`told-${thing.id}`} value={a.place} /> : null}</Band>)}
  </Moment>;
}
/** After doing a movement: how it felt this time. */
export function FeltPage({ p }: { p: Params }) {
  const { s, go, back, say } = useForm(), [kept, keep] = useLearn(), was = feltOf(kept, p.id)[0];
  if (!movementById[p.id]) return <Moment testID="felt" foot={<Act label="Close" onPress={back} />}><Band id="none" tone="sun" first><Pad><Title>This movement isn't in the library</Title></Pad></Band></Moment>;
  // A note belongs to the day it was done, so it shows beside those sets.
  const day = s.live?.moves.some((m) => m.id === p.id) ? TODAY : p.date ?? s.sessions.find((x) => x.moves.some((m) => m.id === p.id))?.date ?? TODAY, when = sayDay(day);
  return <Question testID="felt" title="How did it feel?" hint={`${nameOf(p.id)}, ${when.startsWith('T') || when === 'Yesterday' ? when.toLowerCase() : when}`} move={p.id} was={was?.date === day ? feltOf(kept, p.id)[1] : was} next="Save" onHurts={() => { back(); go('sore'); }}
    onNext={(a) => { const add = addFelt(kept, p.id, a), [now, ...rest] = add.felt!; keep({ felt: [{ ...now, date: day }, ...rest.filter((x) => !(x.of === p.id && x.date === day))] }); back(); say('Saved.'); }} />;
}
const useStyles = makeStyles(({ c, roomy, short }) => ({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, page: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' }, top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.s16, backgroundColor: wash.sun }, words: { paddingHorizontal: gutter, paddingTop: space.s8, paddingBottom: short ? space.s8 : space.s16, gap: space.s4 }, ask: { paddingHorizontal: gutter, paddingTop: space.s16, paddingBottom: space.s12 }, count: { flexDirection: 'row', alignItems: 'baseline', gap: space.s12 },
  feels: { flexDirection: 'row' }, feel: { flex: roomy ? undefined : 1, flexDirection: roomy ? 'row' : 'column', minHeight: short ? sizes.answer.minHeight : size.target * 2, alignItems: 'center', justifyContent: roomy ? 'flex-start' : 'center', gap: space.s4, paddingHorizontal: roomy ? gutter : space.s4, paddingVertical: space.s8 }, easier: { backgroundColor: wash.leafDeep }, same: { backgroundColor: wash.aqua }, harder: { backgroundColor: wash.glow }, on: { backgroundColor: c.action },
  worry: { backgroundColor: c.careSoft, marginHorizontal: -gutter, paddingHorizontal: gutter, paddingVertical: space.s12 }, low: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.s32 }, foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: gutter, paddingTop: space.s8, backgroundColor: c.panel, borderTopWidth: sizes.hair, borderTopColor: c.line },
}));
