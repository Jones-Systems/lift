// Something is sore or hurts: where, what it is like, and what today looks like around it. The body is at the top of every step and
// comes close to the spot once it is known. In a workout it stops the clock first. What is said and done is the shared app's.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { muscles } from '../../movements/data/muscles';
import type { Muscle } from '../../movements/contract';
import { Figure, type Where } from '../../whole/areas/body/Figure';
import { addSpot, keptOf, newSpot, putAway, settleLive } from '../../whole/areas/body/plan';
import { signsFor, strongest } from '../../whole/areas/body/signs';
import { around, Changed, listed } from '../../whole/areas/body/Sore';
import { sizes as body } from '../../whole/areas/body/tokens';
import { FADES, insteadOf, leans, placeName, places, sided, soreSpots, titlePlace, yourPlace, type Place, type Side, type Spot } from '../../whole/core/care';
import { addDays, longDay } from '../../whole/core/dates';
import { countSets, doneMoves, lighterNow, nameOf, pause, plural, resume, skipMove, swapNow, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { Icon, OpenLists, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { Band, Scroll } from './alive';
import { Wide } from './First';
import { Line } from './Lines';
import { gutter, k, sizes } from './tokens';
import { Top } from './Top';
import { Act, Choose, Head, Pad, Round, Title, Word } from './words';

type How = Spot['how'];
/** Muscles go by the library's short names. */
const chipName = (x: Place) => (x in muscles ? muscles[x as Muscle].short : placeName(x));
/** The parts this movement asks most of, for a quick pick in the middle of a set. */
const likely = (id: string): Place[] => places.filter((x) => leans(id, x) === 2).slice(0, 5);

export function Sore({ p }: { p: Params }) {
  const { s, go, back, home, set, change } = useForm(), { finish } = useWorkout(), { short, roomy, calm } = useLook(), styles = useStyles(), scroller = useRef<ScrollView>(null), spotHere = useSpot(), [high, setHigh] = useState<number>(k.slab);
  const during = p.from === 'workout' && !!s.live, id = p.id ?? '', given = p.place && places.includes(p.place as Place) ? { place: p.place as Place, side: (p.side || undefined) as Side | undefined } : null;
  const [where, setWhere] = useState<Where | null>(given), [step, setStep] = useState(given ? 1 : 0), [picked, setPicked] = useState<string[]>(p.sign ? p.sign.split(',') : []), [feel, setFeel] = useState<'sore' | 'hurts' | null>((p.feel as 'sore') ?? null), [how, setHow] = useState<How | null>(null), [list, setList] = useState(false), [act, setAct] = useState<'swap' | 'skip' | 'light' | 'stay' | 'end' | null>(null);
  // The workout's clock stops while someone decides, and goes on when they come back.
  useEffect(() => { if (!during) return undefined; set((f) => pause(f, Date.now())); return () => set((f) => resume(f, Date.now())); }, [during, set]);
  useEffect(() => { scroller.current?.scrollTo({ y: 0, animated: false }); }, [step]);

  const sign = strongest(picked), spot = where && (sign || feel) ? newSpot({ ...where, side: sided(where.place) ? where.side : undefined, feel: sign ? 'wait' : feel!, signs: picked, how: how ?? (sign || feel === 'hurts' ? 'swap' : 'light') }) : null, mine = where ? yourPlace(where) : '', all = sign?.waits === 'all';
  const choose = (next: Where) => { setWhere(next); setPicked([]); setFeel(null); setHow(null); setAct(null); };
  const next = () => {
    if (step === 1 && sign && all) { set((f) => putAway(addSpot(f, spot!), { from: 'sign', items: picked }, Date.now())); back(); home(s.nav.tab); go('get-help', { sign: sign.id, now: '1' }); return; }
    setStep(step + 1);
  };
  const title = step === 0 ? (during ? 'Stop for a moment' : 'Where is it?') : step === 1 ? 'What is it like?' : during ? 'What now?' : `Going easy on ${mine}`;
  const foot = (label: string, onPress: () => void, off = false, kind: 'main' | 'stop' = 'main') => <>{step ? <Round icon="chevron-left" label="Back" testID="sore-back" onPress={() => setStep(step - 1)} /> : null}<Act testID="sore-next" label={roomy ? label.replace(' first', '').replace(/^Next:.*/, 'Next').replace(/^Change today$/, short ? 'Change' : 'Change today') : label} spoken={label} disabled={off} onPress={onPress} style={[styles.grow, kind === 'stop' && styles.stop]} /></>;
  /** On a small phone the warning signs, and then what changes, come before a close look at the spot. The title and the side say where it is. */
  const tall = Math.round(short ? k.soreShort : body.pick), seen = !step || !short;

  let page: ReactNode = null, footer: ReactNode = null, line = '';
  if (step === 0) {
    const quick = during ? likely(id) : [];
    line = during ? 'Put the weight down. Your place is kept.' : 'Tap the spot on the body, or pick it by name.';
    page = quick.length ? <Band id="likely" first><View style={styles.ask}><Head>{`${nameOf(id)} uses these`}</Head></View><Cells label="Likely places">{quick.map((x) => <Cell key={x} testID={`quick-${x}`} label={chipName(x)} on={where?.place === x} onPress={() => choose({ place: x })} />)}</Cells></Band> : null;
    footer = foot(where ? `Next: ${titlePlace(where).toLowerCase()}` : 'Pick a spot first', next, !where);
  } else if (step === 1 && where) {
    const toggle = (x: string) => { setFeel(null); setPicked(picked.includes(x) ? picked.filter((y) => y !== x) : [...picked, x]); };
    page = <>
      <Band id="signs" first tone="sun"><View style={styles.ask}><Head>First, any of these?</Head></View><Cells label="Warning signs">{signsFor(where.place).map((x) => <Cell key={x.id} many testID={`sign-${x.id}`} label={x.name} on={picked.includes(x.id)} onPress={() => toggle(x.id)} />)}</Cells></Band>
      <Band id="none" first><View style={styles.ask}><Head>None of those</Head></View>{([['sore', 'Sore or stiff', 'Like the day after a workout'], ['hurts', 'It hurts when I use it', 'Or it aches and won’t settle']] as const).map(([x, name, sub]) => <Wide key={x} testID={`feel-${x}`} title={name} sub={sub} on={feel === x} onPress={() => { setPicked([]); setFeel(x); setHow(null); setAct(null); }} />)}</Band>
    </>;
    footer = foot(all ? 'Get help' : 'Next', next, !sign && !feel, sign ? 'stop' : 'main');
  } else if (spot && during) {
    const m = s.live!.moves[s.live!.at], swap = m ? insteadOf(addSpot(s, spot), m.id, s.live!.moves.map((x) => x.id)) : null, logged = countSets(doneMoves(s.live!)), name = m ? nameOf(m.id) : '', touches = !!m && leans(m.id, spot.place) > 0, chosen = act ?? (spot.feel === 'sore' ? (m && s.live!.draft.load ? 'light' : 'stay') : swap && !sign ? 'swap' : 'skip');
    const done = () => {
      const words = chosen === 'swap' ? `${nameOf(swap!)} instead of ${name}.` : chosen === 'light' ? `${name} is lighter now.` : chosen === 'stay' ? 'Back to your set.' : `Skipped ${name}.`;
      const save = (f: Facts) => settleLive(addSpot(f, spot)), make = chosen === 'swap' ? (f: Facts) => swapNow(f, swap!) : chosen === 'light' ? (f: Facts) => lighterNow(f) : chosen === 'skip' ? skipMove : (f: Facts) => f;
      if (chosen === 'end') { set((f) => resume(addSpot(f, spot), Date.now())); finish(); return; }
      back(); change(words, (f) => make(save(resume(f, Date.now()))));
    };
    const rows: [typeof chosen, string, string, string | null][] = [...(swap && !sign ? [['swap', `Do ${nameOf(swap).toLowerCase()} instead`, `Leaves ${mine} alone`, swap] as [typeof chosen, string, string, string]] : []), ...(spot.feel === 'sore' ? [...(s.live!.draft.load ? [['light', 'Make it lighter', 'For the sets you have left', null] as [typeof chosen, string, string, null]] : []), ['stay', 'Go back to this set', 'If it eased when you stopped', null] as [typeof chosen, string, string, null]] : []), ['skip', `Skip ${name.toLowerCase()}`, 'Keep the rest of the workout', null], ['end', 'Finish here', logged ? `${plural(logged, 'set')} saved` : 'Nothing logged yet, so nothing is saved', null]];
    if (!sign) line = touches ? `${name} leans on ${mine}. Pain isn’t something to push through.` : `${name} doesn’t ask much of ${mine}, but you know best.`;
    page = <>{sign ? <Steps of={sign.steps} /> : null}<Band id="ways" first>{rows.map(([x, a, b, pic]) => <Wide key={x} testID={`now-${x}`} left={pic ? <Pic id={pic} /> : undefined} title={a} sub={b} on={chosen === x} onPress={() => setAct(x)} />)}</Band></>;
    footer = foot(chosen === 'end' ? 'Finish here' : chosen === 'stay' ? 'Back to the set' : 'Keep going', done);
  } else if (spot) {
    const after = addSpot(s, spot), w = s.live ? undefined : todays(s), now = todays(after), open = w && !w.done && now && !s.profile.onHold ? w : undefined, lines = open ? around(open.moves, now!.moves) : [], touched = lines.filter((x) => x.kind !== 'same'), rest = lines.filter((x) => x.kind === 'same'), later = after.workouts.filter((x) => x.id !== w?.id && keptOf(after).changes.some((c) => c.workout === x.id));
    const done = () => { back(); home('today'); change(open && touched.length ? `Today goes easy on ${mine}.` : `We’ll go easy on ${mine}.`, (f) => addSpot(f, spot)); };
    const ways: { id: How; label: string }[] = [...(spot.feel === 'sore' ? [{ id: 'light' as How, label: 'Lighter' }] : []), { id: 'swap', label: 'Swap' }, { id: 'out', label: 'Take out' }];
    page = <>
      {sign ? <><Steps of={sign.steps} /><Band id="until" first><Pad tight><Txt>{`Until someone has looked at it, we’ll leave ${mine} alone. The rest of your plan stays open.`}</Txt></Pad></Band></> : null}
      {open && touched.length ? <Band id="today" first><View style={styles.ask}><Head>{`Today, ${open.name.toLowerCase()}`}</Head><Choose label="How to change it" testID="how" options={ways} value={spot.how} onChange={setHow} /></View>
        {touched.map((x) => <View key={x.was.key} style={styles.change}><Changed line={x} /></View>)}
        {rest.length ? <View style={styles.ask}><Txt tone="soft">{`${listed(rest.map((x) => nameOf(x.was.id)))} ${rest.length > 1 ? 'stay' : 'stays'} as planned.`}</Txt></View> : null}</Band>
        : <Band id="today" first><Pad tight><Head>{open ? `Nothing today leans on ${mine}` : 'Nothing to change today'}</Head><Txt>{open ? 'Your workout stays as it is.' : `We’ll plan around ${mine} from here.`}</Txt></Pad></Band>}
      <Band id="after" first tone="leaf"><Pad tight><Head>After today</Head>
        {later.length ? <Txt>{later.length > 1 ? `${later.length} workouts after today change too.` : `${longDay(later[0].date)} changes too.`}</Txt> : null}
        <Txt>{spot.feel === 'sore' ? `If you say nothing, this is gone by ${longDay(addDays(spot.since, FADES))}.` : spot.feel === 'hurts' ? `We’ll ask how it feels on ${longDay(spot.ask)}. As it gets better, movements come back a few at a time, lighter first.` : 'When you’ve been seen, tell us what they said. Movements come back from there.'}</Txt></Pad></Band>
    </>;
    footer = foot(open && touched.length ? 'Change today' : 'Save', done);
  }

  return <View testID="sore" style={styles.page}><Scroll testID="sore-scroll" scroller={scroller} foot={high + space.s16}>
    <Band id="where" tone="aqua" first person><Top />{/* With the largest words on a small phone the answers come sooner. */}<View style={styles.words}><Title maxFontSizeMultiplier={roomy ? 1.3 : undefined}>{title}</Title>{line && !(roomy && short && !step && !during) ? <Txt>{line}</Txt> : null}</View>
      {seen ? <View style={styles.figure}><OpenLists.Provider value><Figure testID="figure" tall={tall} near={step ? (short && roomy ? k.soreNear : short ? body.closeShort : body.close) : undefined} picked={where} kept={step ? [] : soreSpots(s)} onPick={step ? undefined : choose} /></OpenLists.Provider></View> : null}
      {step && where && sided(where.place) ? <View style={styles.side}><Choose label="Which side" testID="side" options={SIDES} value={where.side ?? 'both'} onChange={(x) => setWhere({ ...where, side: x === 'both' ? undefined : x })} /></View> : null}</Band>
    {step ? null : <Band id="names" first><View style={styles.names}><Word icon={list ? 'chevron-up' : 'chevron-down'} testID="by-name" label={list ? 'Hide the names' : 'Pick it by name'} onPress={() => { setList(!list); /* The names come up to where they can be read. */ if (!list) setTimeout(() => scroller.current?.scrollTo({ y: tall, animated: !calm }), k.quick); }} /></View>
      {list ? <Cells label="Places on the body">{places.map((x) => <Cell key={x} testID={`place-${x}`} label={chipName(x)} on={where?.place === x} onPress={() => choose({ place: x })} />)}</Cells> : null}</Band>}
    {page}
    <Band id="help" first><View style={styles.names}><Line icon="shield-alert" tone="stop" testID="sore-help" title="Chest pain or feeling faint?" sub="Or trouble breathing. Get help now" onPress={() => go('get-help')} /></View></Band></Scroll>
    <View onLayout={(e) => setHigh(Math.round(e.nativeEvent.layout.height))} style={[styles.foot, { paddingBottom: spotHere.place === 'page' ? spotHere.bottom - size.coach - space.s12 : spotHere.bottom }]}>{footer}</View></View>;
}
const SIDES = [{ id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }, { id: 'both', label: 'Both' }] as const;
/** Answers two to a line, from edge to edge. */
const Cells = ({ label, children }: { label: string; children: ReactNode }) => <View accessibilityLabel={label} style={useStyles().cells}>{children}</View>;
function Cell({ label, on, many, onPress, testID }: { label: string; on: boolean; many?: boolean; onPress: () => void; testID: string }) { const styles = useStyles(); return <Tap role={many ? 'checkbox' : 'radio'} chosen={on} testID={testID} label={label} onPress={onPress} style={[styles.cell, on && styles.on]}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'} style={styles.grow}>{label}</Txt>{on ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : null}</Tap>; }
/** What to do, in order. */
function Steps({ of }: { of: readonly string[] }) { const styles = useStyles(); return <Band id="steps" first style={styles.steps}>{of.map((text, i) => <View key={text} style={styles.step}><Txt role="sectionTitle" tone="stop" digits>{i + 1}</Txt><Txt style={styles.grow}>{text}</Txt></View>)}</Band>; }
const useStyles = makeStyles(({ c, roomy, short }) => ({
  page: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, words: { paddingHorizontal: gutter, paddingBottom: space.s8, gap: space.s4 }, figure: { paddingHorizontal: size.gutter }, side: { paddingHorizontal: gutter, paddingBottom: space.s4, alignItems: 'center' }, names: { paddingHorizontal: gutter }, ask: { paddingHorizontal: gutter, paddingTop: space.s16, paddingBottom: space.s8 },
  cells: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: sizes.hair, borderTopColor: c.line }, cell: { ...(roomy ? sizes.full1 : sizes.half1), minHeight: short ? size.target : sizes.row.minHeight, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: gutter, paddingVertical: space.s8, borderBottomWidth: sizes.hair, borderBottomColor: c.line }, on: { backgroundColor: c.action },
  change: { borderBottomWidth: sizes.hair, borderBottomColor: c.line }, steps: { backgroundColor: c.stopSoft, paddingHorizontal: gutter, paddingVertical: space.s20, gap: space.s16 }, step: { flexDirection: 'row', gap: space.s16, alignItems: 'flex-start' }, stop: { backgroundColor: c.stop },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: gutter, paddingTop: space.s8, backgroundColor: c.panel, borderTopWidth: sizes.hair, borderTopColor: c.line },
}));
