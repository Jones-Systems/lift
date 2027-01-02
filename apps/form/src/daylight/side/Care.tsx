// Something is sore, and when to get help. The body to point at, or what to do, stands on one side and what it means on the other.
// Every word about safety is the shared one. What was planned stands beside what it becomes.
import { useEffect, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import type { Muscle } from '../../movements/contract';
import { muscles } from '../../movements/data/muscles';
import { Figure, type Where } from '../../whole/areas/body/Figure';
import { useAllSigns } from '../../whole/areas/body/Help';
import { addSpot, keptOf, newSpot, putAway, settleLive } from '../../whole/areas/body/plan';
import { signById, signs, signsFor, strongest, urgencyTitle, wholeBody, type Urgency } from '../../whole/areas/body/signs';
import { around, listed, Steps, type Line as Row } from '../../whole/areas/body/Sore';
import { FADES, insteadOf, leans, placeName, places, sided, soreSpots, titlePlace, yourPlace, type Place, type Side, type Spot } from '../../whole/core/care';
import { addDays, longDay } from '../../whole/core/dates';
import { countSets, doneMoves, lighterNow, nameOf, pause, plural, resume, sayMove, skipMove, swapNow, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { Arrive, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { BodyMap } from './Body';
import { Choices, Facing } from './Facing';
import { Flow, Foot, Line, Part, Steady, Top, Word, Words } from './parts';
import { Button } from './Press';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

type How = Spot['how'];
type Act = 'swap' | 'skip' | 'light' | 'stay' | 'end';
const partName = (x: Place) => (x in muscles ? muscles[x as Muscle].short : placeName(x));
/** The parts this movement asks most of, for a quick pick in the middle of a set. */
const likely = (id: string): Place[] => places.filter((x) => leans(id, x) === 2).slice(0, 5);
const feelings = [{ id: 'sore', label: 'Sore or stiff', sub: 'Like the day after a workout' }, { id: 'hurts', label: 'It hurts when I use it', sub: 'Or it aches and won’t settle' }] as const;

/** The way back. In a workout the frame draws none, so the page brings its own. */
export function Way() { const { back } = useForm(), { place } = useSpot(), styles = useStyles(); return <Top>{place === 'cover' ? <Tap testID="back" label="Back" onPress={back} style={styles.way}><Icon name="chevron-left" /><Steady><Txt role="bodyStrong">Back</Txt></Steady></Tap> : null}</Top>; }
export function Title({ children }: { children: string }) { const styles = useStyles(), { edge } = useSeam(), { short, roomy } = useLook(); return <View style={[styles.head, { paddingHorizontal: edge }]}><Steady to={k.words}><Txt role={short || roomy ? 'pageTitle' : 'display'} accessibilityRole="header">{children}</Txt></Steady></View>; }

export function Sore({ p }: { p: Params }) {
  const { s, go, back, home, set, change } = useForm(), { finish } = useWorkout(), styles = useStyles(), { roomy, short } = useLook(), { height } = useWindowDimensions(), { top, bottom } = useSpot(), { edge } = useSeam();
  const during = p.from === 'workout' && !!s.live, id = p.id ?? '', given = p.place && places.includes(p.place as Place) ? { place: p.place as Place, side: (p.side || undefined) as Side | undefined } : null;
  const [where, setWhere] = useState<Where | null>(given), [step, setStep] = useState(given ? 1 : 0), [picked, setPicked] = useState<string[]>(p.sign ? p.sign.split(',') : []), [feel, setFeel] = useState<'sore' | 'hurts' | null>((p.feel as 'sore') ?? null), [how, setHow] = useState<How | null>(null), [list, setList] = useState(false), [act, setAct] = useState<Act | null>(null);
  // The workout's clock stops while someone decides, and goes on when they come back.
  useEffect(() => { if (!during) return undefined; set((f) => pause(f, Date.now())); return () => set((f) => resume(f, Date.now())); }, [during, set]);

  const sign = strongest(picked), spot = where && (sign || feel) ? newSpot({ ...where, side: sided(where.place) ? where.side : undefined, feel: sign ? 'wait' : feel!, signs: picked, how: how ?? (sign || feel === 'hurts' ? 'swap' : 'light') }) : null, mine = where ? yourPlace(where) : '', all = sign?.waits === 'all';
  const choose = (next: Where) => { setWhere(next); setPicked([]); setFeel(null); setHow(null); setAct(null); };
  const next = () => {
    if (step === 1 && sign && all) { set((f) => putAway(addSpot(f, spot!), { from: 'sign', items: picked }, Date.now())); back(); home(s.nav.tab); go('get-help', { sign: sign.id, now: '1' }); return; }
    setStep(step + 1);
  };
  const title = step === 0 ? (during ? 'Stop for a moment' : 'Where is it?') : step === 1 ? 'What is it like?' : during ? 'What now?' : `Going easy on ${mine}`;
  const foot = (label: string, onPress: () => void, off = false, kind: 'main' | 'stop' = 'main') => <Foot>{step ? <Tap testID="sore-back" label="Back one step" onPress={() => setStep(step - 1)} style={styles.step}><Icon name="chevron-left" /></Tap> : null}<View style={styles.grow}><Steady to={k.words}><Button testID="sore-next" kind={kind} label={label} disabled={off} onPress={onPress} /></Steady></View></Foot>;
  const h = roomy ? k.soreRoomy : Math.max(short ? k.soreShort : k.mapShort, Math.min(k.map, height - top - k.row * 2 - bottom - k.foot));

  let body: ReactNode = null, footer: ReactNode = null;
  if (step === 0) {
    const quick = during ? likely(id) : [];
    body = <Beside h={h} figure={<Figure testID="figure" tall={h} picked={where} kept={soreSpots(s)} onPick={choose} />}>
      {where ? <Txt role={short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityLiveRegion="polite">{titlePlace(where)}</Txt> : null}
      {during ? <Txt>Put the weight down. Your place is kept.</Txt> : <Txt tone="soft">Tap the spot on the body, or pick it by name.</Txt>}
      {quick.length ? <View><Txt role="bodyStrong" style={styles.under}>{`${nameOf(id)} uses these`}</Txt><Choices testID="quick" label="Likely places" options={quick.map((x) => ({ id: x, label: partName(x) }))} value={where ? [where.place] : []} onPick={(place) => choose({ place })} /></View> : null}
      <Word icon={list ? 'chevron-up' : 'chevron-down'} testID="by-name" label={list ? 'Hide the names' : 'Pick it by name'} onPress={() => setList(!list)} />
      {list ? <Choices testID="place" label="Places on the body" options={places.map((x) => ({ id: x, label: partName(x) }))} value={where ? [where.place] : []} onPick={(place) => choose({ place })} /> : null}</Beside>;
    footer = foot(where ? `Next: ${titlePlace(where).toLowerCase()}` : roomy ? 'Pick a spot' : 'Pick a spot first', next, !where);
  } else if (step === 1 && where) {
    const toggle = (x: string) => { setFeel(null); setPicked(picked.includes(x) ? picked.filter((y) => y !== x) : [...picked, x]); };
    body = <Beside near h={h} figure={<Figure testID="figure" tall={h} near={h} picked={where} kept={[]} />}>
      <Txt role="sectionTitle">{titlePlace(where)}</Txt>{sided(where.place) ? <Words testID="side" label="Which side" options={[{ id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }, { id: 'both', label: 'Both' }]} value={where.side ?? 'both'} onChange={(x) => setWhere({ ...where, side: x === 'both' ? undefined : x as Side })} /> : null}
      <Txt role="bodyStrong" accessibilityRole="header" style={styles.under}>First, any of these?</Txt><Choices many testID="sign" label="Warning signs" options={signsFor(where.place).map((x) => ({ id: x.id, label: x.name }))} value={picked} onPick={toggle} />
      <Txt role="bodyStrong" accessibilityRole="header" style={styles.under}>None of those</Txt><Choices testID="feel" label="How it feels" options={feelings} value={feel ? [feel] : []} onPick={(x) => { setPicked([]); setFeel(x); setHow(null); setAct(null); }} /></Beside>;
    footer = foot(all ? 'Get help' : 'Next', next, !sign && !feel, sign ? 'stop' : 'main');
  } else if (spot && during) {
    const live = s.live!, m = live.moves[live.at], swap = m ? insteadOf(addSpot(s, spot), m.id, live.moves.map((x) => x.id)) : null, logged = countSets(doneMoves(live)), name = m ? nameOf(m.id) : '', touches = !!m && leans(m.id, spot.place) > 0, chosen: Act = act ?? (spot.feel === 'sore' ? (m && live.draft.load ? 'light' : 'stay') : swap && !sign ? 'swap' : 'skip');
    const done = () => {
      const words = chosen === 'swap' ? `${nameOf(swap!)} instead of ${name}.` : chosen === 'light' ? `${name} is lighter now.` : chosen === 'stay' ? 'Back to your set.' : `Skipped ${name}.`;
      const save = (f: Facts) => settleLive(addSpot(f, spot)), make = chosen === 'swap' ? (f: Facts) => swapNow(f, swap!) : chosen === 'light' ? (f: Facts) => lighterNow(f) : chosen === 'skip' ? skipMove : (f: Facts) => f;
      if (chosen === 'end') { set((f) => resume(addSpot(f, spot), Date.now())); finish(); return; }
      back(); change(words, (f) => make(save(resume(f, Date.now()))));
    };
    const ways: { id: Act; label: string; sub: string }[] = [...(swap && !sign ? [{ id: 'swap' as Act, label: `Do ${nameOf(swap).toLowerCase()} instead`, sub: `Leaves ${mine} alone` }] : []), ...(spot.feel === 'sore' ? [...(live.draft.load ? [{ id: 'light' as Act, label: 'Make it lighter', sub: 'For the sets you have left' }] : []), { id: 'stay' as Act, label: 'Go back to this set', sub: 'If it eased when you stopped' }] : []), { id: 'skip', label: `Skip ${name.toLowerCase()}`, sub: 'Keep the rest of the workout' }, { id: 'end', label: 'Finish here', sub: logged ? `${plural(logged, 'set')} saved` : 'Nothing logged yet, so nothing is saved' }];
    body = <>{sign ? <View style={{ paddingHorizontal: edge }}><Steps of={sign.steps} /></View> : null}<Facing tint={tone.rest} h={k.soreShort} left={<View style={styles.stack}><Txt role={roomy ? 'sectionTitle' : 'exerciseTitle'}>{titlePlace(spot)}</Txt>{sign ? null : <Txt>{touches ? `${name} leans on ${mine}. Pain isn’t something to push through.` : `${name} doesn’t ask much of ${mine}, but you know best.`}</Txt>}{chosen === 'swap' && swap ? <Pic id={swap} box={k.sorePic} plain /> : null}</View>}>
      <Choices testID="now" label="What now" options={ways} value={[chosen]} onPick={setAct} /></Facing></>;
    footer = foot(chosen === 'end' ? 'Finish here' : chosen === 'stay' ? 'Back to the set' : 'Keep going', done);
  } else if (spot) {
    const after = addSpot(s, spot), w = s.live ? undefined : todays(s), now = todays(after), open = w && !w.done && now && !s.profile.onHold ? w : undefined, lines = open ? around(open.moves, now!.moves) : [], touched = lines.filter((x) => x.kind !== 'same'), rest = lines.filter((x) => x.kind === 'same'), later = after.workouts.filter((x) => x.id !== w?.id && keptOf(after).changes.some((c) => c.workout === x.id));
    const done = () => { back(); home('today'); change(open && touched.length ? `Today goes easy on ${mine}.` : `We’ll go easy on ${mine}.`, (f) => addSpot(f, spot)); };
    body = <>
      {sign ? <View style={[styles.stack, { paddingHorizontal: edge }]}><Steps of={sign.steps} /><Txt tone="soft">{`Until someone has looked at it, we’ll leave ${mine} alone. The rest of your plan stays open.`}</Txt></View> : null}
      {open && touched.length ? <View><View style={{ paddingHorizontal: edge }}><Txt role="sectionTitle" accessibilityRole="header">{`Today, ${open.name.toLowerCase()}`}</Txt><Words label="How to change it" testID="how" options={[...(spot.feel === 'sore' ? [{ id: 'light' as How, label: 'Lighter' }] : []), { id: 'swap' as How, label: 'Swap' }, { id: 'out' as How, label: 'Take out' }]} value={spot.how} onChange={setHow} /></View>
        <View style={styles.rows}>{touched.map((x, i) => <WasNow key={x.was.key} line={x} tint={i % 2 ? tone.work : tone.rest} />)}</View>
        {rest.length ? <Txt tone="soft" style={{ paddingHorizontal: edge, paddingTop: space.s12 }}>{`${listed(rest.map((x) => nameOf(x.was.id)))} ${rest.length > 1 ? 'stay' : 'stays'} as planned.`}</Txt> : null}</View>
        : <Facing tint={tone.today} left={<><Icon name="circle-check" tone="action" /><Txt role="sectionTitle">{open ? `Nothing today leans on ${mine}` : 'Nothing to change today'}</Txt></>}><Txt>{open ? 'Your workout stays as it is.' : `We’ll plan around ${mine} from here.`}</Txt></Facing>}
      <Facing tint={tone.more} left={<Txt role="sectionTitle" accessibilityRole="header">After today</Txt>}><View style={styles.stack}>
        {later.length ? <Txt>{later.length > 1 ? `${later.length} workouts after today change too.` : `${longDay(later[0].date)} changes too.`}</Txt> : null}
        <Txt tone="soft">{spot.feel === 'sore' ? `If you say nothing, this is gone by ${longDay(addDays(spot.since, FADES))}.` : spot.feel === 'hurts' ? `We’ll ask how it feels on ${longDay(spot.ask)}. As it gets better, movements come back a few at a time, lighter first.` : 'When you’ve been seen, tell us what they said. Movements come back from there.'}</Txt></View></Facing>
    </>;
    footer = foot(open && touched.length ? 'Change today' : 'Save', done);
  }
  return <View testID="sore" style={styles.page}><Way /><Flow key={step} testID="sore-scroll" foot><Title>{title}</Title><Arrive fast rise={step ? 8 : 0} style={styles.body}>{body}</Arrive>
    <View style={{ paddingHorizontal: edge, paddingTop: space.s16 }}><Line first icon="shield-alert" tone="stop" testID="sore-help" title="Chest pain or feeling faint?" sub="Or trouble breathing. Get help now" onPress={() => go('get-help')} /></View></Flow>{footer}</View>;
}
/** The body on the left and the words on the right. With the largest words the body stands on top. */
function Beside({ h, figure, near, children }: { h: number; figure: ReactNode; /** Close to one place. */ near?: boolean; children: ReactNode }) {
  const styles = useStyles(), { roomy } = useLook(), { gap, edge } = useSeam();
  return <View style={roomy ? undefined : [styles.row, { minHeight: h }]}><BodyMap h={h} near={near}>{figure}</BodyMap><View style={roomy ? { paddingHorizontal: edge } : [styles.grow, { paddingLeft: gap, paddingRight: edge }]}><Steady to={k.words}><View style={styles.words}>{children}</View></Steady></View></View>;
}
/** What was planned in the field, and what it becomes beside it. */
function WasNow({ line: { was, now, kind }, tint }: { line: Row; tint: string }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), name = nameOf(was.id), { units } = s.profile;
  return <View accessible accessibilityLabel={kind === 'out' ? `${name} is left out` : kind === 'swap' ? `${nameOf(now!.id)} instead of ${name}. ${sayMove(now!, units)}` : `${name}, lighter. ${sayMove(now!, units)}, instead of ${sayMove(was, units)}`}>
    <Facing tint={tint} left={<><Txt role="meta">Planned</Txt><Txt role="bodyStrong">{name}</Txt><Txt role="meta">{sayMove(was, units)}</Txt></>}><View style={styles.becomes}>{roomy || kind === 'out' ? null : <Pic id={now!.id} box={sizes.pic} plain />}<View style={styles.grow}>{kind === 'out' ? <Txt role="bodyStrong">Left out for now</Txt> : <><Txt role="meta" tone="action">{kind === 'swap' ? 'Instead' : 'Lighter'}</Txt><Txt role="bodyStrong">{nameOf(now!.id)}</Txt><Txt role="meta">{sayMove(now!, units)}</Txt></>}</View></View></Facing></View>;
}

/* ---------------- when to get help ---------------- */

export function Help({ p }: { p: Params }) { const sign = signById(p.sign); return sign ? <Now sign={sign} done={!!p.now} /> : <Signs />; }
function Call() { const { say } = useForm(), styles = useStyles(); return <Tap testID="call" label="Call 911" onPress={() => say('This sample doesn’t place calls.')} style={styles.call}><Txt role="button" tone="onAction">Call 911</Txt></Tap>; }
/** What to call about first, with the button beside it. Then what can wait a little, by how long. */
function Signs() {
  const { go } = useForm(), styles = useStyles(), { c } = useLook(), { edge } = useSeam(), some = (of: Urgency) => signs.filter((x) => x.urgency === of && !x.only);
  return <View testID="get-help" style={styles.page}><Way /><Flow testID="get-help-scroll" inside={styles.flow}><Title>When to get help</Title>
    <Facing tint={c.stopSoft} left={<View style={styles.stack}><Txt role="exerciseTitle" tone="stop" accessibilityRole="header">Call 911 now for</Txt><Call /></View>}><View style={styles.stack}>{wholeBody.map((x) => <View key={x} style={styles.dot}><Txt tone="stop" aria-hidden>•</Txt><Txt role="bodyStrong" style={styles.grow}>{signById(x)!.name}</Txt></View>)}</View></Facing>
    <View style={[styles.stack, { paddingHorizontal: edge }]}><Button kind="stop" testID="happening" label="This is happening to me" onPress={() => go('get-help', { sign: 'heart' })} /><Txt role="meta">Outside the US, call your local emergency number. Don’t drive yourself.</Txt></View>
    {([['help', 'Get medical help right away', c.stopSoft], ['today', 'See someone today', tone.more], ['soon', 'See someone soon', tone.rest]] as const).filter(([of]) => some(of).length).map(([of, title, tint]) => <Facing key={of} tint={tint} left={<Txt role="sectionTitle" accessibilityRole="header">{title}</Txt>}>{some(of).map((x, i) => <Line key={x.id} first={!i} testID={`help-${x.id}`} title={of === 'help' && x.id === 'severe' ? 'Sudden or severe pain' : x.id === 'sharp' ? 'New, sharp pain' : x.name.replace('Wakes me', 'Pain that wakes you')} onPress={() => go('get-help', { sign: x.id })} />)}</Facing>)}
    <Txt tone="soft" style={{ paddingHorizontal: edge }}>Form can’t tell you what’s wrong. It can leave things out until you know.</Txt></Flow></View>;
}
/** One sign: how soon, and the call, on one side. What to do, in order, on the other. */
function Now({ sign, done }: { sign: NonNullable<ReturnType<typeof signById>>; done: boolean }) {
  const { s, go, set } = useForm(), list = useAllSigns(), styles = useStyles(), { c, roomy, narrow } = useLook(), { edge } = useSeam(), all = sign.waits === 'all', held = s.profile.onHold && (done || all), calls = sign.urgency === 'now' || sign.urgency === 'help';
  return <View testID="help-now" style={styles.page}><Way /><Flow testID="help-now-scroll" inside={styles.flow}>
    <Facing tint={c.stopSoft} h={k.helpHigh} left={<View style={styles.stack}><Steady to={k.words}><Txt role={roomy ? 'pageTitle' : narrow ? 'exerciseTitle' : 'display'} tone="stop" accessibilityRole="header">{urgencyTitle[sign.urgency]}</Txt></Steady>{calls ? <Call /> : null}</View>}><View style={styles.steps}>{sign.steps.map((text, i) => <View key={text} style={styles.dot}><View style={styles.number}><Steady to={1.1}><Txt role="bodyStrong" tone="stop" digits>{i + 1}</Txt></Steady></View><Txt role="bodyStrong" style={styles.grow}>{text}</Txt></View>)}</View></Facing>
    {all ? held ? <Facing tint={c.careSoft} left={<><Icon name="shield-check" tone="care" /><Txt role="sectionTitle" tone="care">Your workouts are put away</Txt></>}><Txt>They stay that way until you tell us you’ve been seen, even if you feel better. Everything you logged is saved.</Txt></Facing>
      : <Part title="Is this you, now?" style={{ paddingHorizontal: edge }}><Txt tone="soft">We’ll save what you’ve logged and put your workouts away until you’ve been seen.</Txt><Button kind="stop" testID="put-away" label="Yes, put my workouts away" onPress={() => set((f) => putAway(f, { from: 'sign', items: [sign.id] }, Date.now()))} /></Part> : sign.id === 'fever' ? null
      : <View style={{ paddingHorizontal: edge }}><Line first icon="heart" testID="help-where" title="Show us where it is" sub="We’ll leave it alone until someone has looked" onPress={() => go('sore')} /></View>}
    <View style={{ paddingHorizontal: edge }}>{held ? <Line first testID="to-hold" icon="clipboard-list" title="What to ask, and what’s still open" onPress={() => go('safety')} /> : <Button kind="quiet" testID="all-signs" label="All the signs" onPress={list} />}</View></Flow></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, head: { paddingBottom: space.s12 }, body: { gap: space.s20 }, flow: { gap: space.s20 }, row: { flexDirection: 'row' }, words: { gap: space.s8, paddingTop: space.s4 }, under: { paddingTop: space.s12 }, stack: { gap: space.s12 }, rows: { gap: space.s8, paddingTop: space.s8 }, becomes: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: k.faceRow },
  way: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.target, marginLeft: -space.s4 }, step: { ...sizes.send, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, call: { minHeight: size.button, borderRadius: size.radius, backgroundColor: c.stop, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s8 },
  dot: { flexDirection: 'row', gap: space.s8, alignItems: 'flex-start' }, steps: { gap: space.s16 }, number: { ...sizes.number, backgroundColor: c.stopSoft, alignItems: 'center', justifyContent: 'center' },
}));
