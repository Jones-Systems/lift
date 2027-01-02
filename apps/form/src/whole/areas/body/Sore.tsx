// Something is sore or hurts: where, what it is like, and what today looks like around it. In a workout it stops the clock first.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { countSets, doneMoves, lighterNow, nameOf, pause, plural, resume, sayMove, skipMove, swapNow, todays } from '../../core/facts';
import { addDays, longDay } from '../../core/dates';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import type { Facts, Params, PlannedMove } from '../../core/types';
import { FADES, insteadOf, leans, placeName, places, sided, soreSpots, titlePlace, yourPlace, type Place, type Side, type Spot } from '../../core/care';
import { Arrive, Button, Chip, Chips, Icon, IconButton, Note, Page, Row, Rows, Section, Segments, Stack, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import type { Muscle } from '../../../movements/contract';
import { muscles } from '../../../movements/data/muscles';
import { Figure, type Where } from './Figure';
import { addSpot, keptOf, newSpot, putAway, settleLive } from './plan';
import { signsFor, strongest } from './signs';
import { sizes } from './tokens';

type How = Spot['how'];
const say = (text: string) => text[0].toUpperCase() + text.slice(1);
/** Muscles go by the library's short names. */
const chipName = (x: Place) => (x in muscles ? muscles[x as Muscle].short : placeName(x));
/** The parts this movement asks most of, for a quick pick in the middle of a set. */
const likely = (id: string): Place[] => places.filter((x) => leans(id, x) === 2).slice(0, 5);

export function Sore({ p }: { p: Params }) {
  const { s, go, back, home, set, change } = useForm(), { finish } = useWorkout(), { roomy, short } = useLook(), styles = useStyles(), scroller = useRef<ScrollView>(null);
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
  const foot = (label: string, onPress: () => void, off = false, kind: 'main' | 'stop' = 'main') => <View style={styles.foot}>{!step ? null : roomy ? <IconButton icon="chevron-left" label="Back" testID="sore-back" onPress={() => setStep(step - 1)} /> : <Button kind="quiet" label="Back" testID="sore-back" onPress={() => setStep(step - 1)} style={styles.backing} />}<Button fill testID="sore-next" kind={kind} label={label} disabled={off} onPress={onPress} /></View>;
  const tall = Math.round(short ? sizes.pickShort : sizes.pick);

  // With large text on a small phone, the body comes before the words about it, and the button waits until there is something to go on with.
  const tight = short && roomy, hint = <Txt tone="soft">Tap the spot on the body, or pick it by name.</Txt>;
  let body, footer;
  if (step === 0) {
    const quick = during ? likely(id) : [];
    body = <>
      {during ? <Txt>Put the weight down. Your place is kept.</Txt> : tight ? null : hint}
      {quick.length ? <Section title={`${nameOf(id)} uses these`}><Chips label="Likely places">{quick.map((x) => <Chip key={x} role="radio" testID={`quick-${x}`} label={chipName(x)} on={where?.place === x} onPress={() => choose({ place: x })} />)}</Chips></Section> : null}
    </>;
    footer = tight && !where ? undefined : foot(where ? `Next: ${titlePlace(where).toLowerCase()}` : 'Pick a spot first', next, !where);
  } else if (step === 1 && where) {
    const toggle = (x: string) => { setFeel(null); setPicked(picked.includes(x) ? picked.filter((y) => y !== x) : [...picked, x]); };
    body = <>
      <Section title="First, any of these?"><Chips label="Warning signs">{signsFor(where.place).map((x) => <Chip key={x.id} role="checkbox" testID={`sign-${x.id}`} label={x.name} on={picked.includes(x.id)} onPress={() => toggle(x.id)} />)}</Chips></Section>
      <Section title="None of those"><Rows>{([['sore', 'Sore or stiff', 'Like the day after a workout'], ['hurts', 'It hurts when I use it', 'Or it aches and won’t settle']] as const).map(([x, name, sub]) => <Row key={x} role="radio" testID={`feel-${x}`} title={name} sub={sub} chosen={feel === x} onPress={() => { setPicked([]); setFeel(x); setHow(null); setAct(null); }} />)}</Rows></Section>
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
    body = <>{sign ? <Steps of={sign.steps} /> : <Txt tone="soft">{touches ? `${name} leans on ${mine}. Pain isn’t something to push through.` : `${name} doesn’t ask much of ${mine}, but you know best.`}</Txt>}
      <Rows>{rows.map(([x, a, b, pic]) => <Row key={x} role="radio" testID={`now-${x}`} left={pic ? <Pic id={pic} /> : undefined} title={a} sub={b} chosen={chosen === x} onPress={() => setAct(x)} />)}</Rows></>;
    footer = foot(chosen === 'end' ? 'Finish here' : chosen === 'stay' ? 'Back to the set' : 'Keep going', done);
  } else if (spot) {
    const after = addSpot(s, spot), w = s.live ? undefined : todays(s), now = todays(after), open = w && !w.done && now && !s.profile.onHold ? w : undefined, lines = open ? around(open.moves, now!.moves) : [], touched = lines.filter((x) => x.kind !== 'same'), rest = lines.filter((x) => x.kind === 'same'), later = after.workouts.filter((x) => x.id !== w?.id && keptOf(after).changes.some((c) => c.workout === x.id));
    const done = () => { back(); home('today'); change(open && touched.length ? `Today goes easy on ${mine}.` : `We’ll go easy on ${mine}.`, (f) => addSpot(f, spot)); };
    const ways: { id: How; label: string }[] = [...(spot.feel === 'sore' ? [{ id: 'light' as How, label: 'Lighter' }] : []), { id: 'swap', label: 'Swap' }, { id: 'out', label: 'Take out' }];
    body = <>
      {sign ? <><Steps of={sign.steps} /><Txt tone="soft">{`Until someone has looked at it, we’ll leave ${mine} alone. The rest of your plan stays open.`}</Txt></> : null}
      {open && touched.length ? <Section title={`Today, ${open.name.toLowerCase()}`}><Segments label="How to change it" testID="how" options={ways} value={spot.how} onChange={setHow} />
        <Rows>{touched.map((x) => <Changed key={x.was.key} line={x} />)}</Rows>
        {rest.length ? <Txt tone="soft">{`${listed(rest.map((x) => nameOf(x.was.id)))} ${rest.length > 1 ? 'stay' : 'stays'} as planned.`}</Txt> : null}</Section>
        : <Note icon="circle-check" title={open ? `Nothing today leans on ${mine}` : 'Nothing to change today'}>{open ? 'Your workout stays as it is.' : `We’ll plan around ${mine} from here.`}</Note>}
      <Section title="After today"><Stack gap="s8">
        {later.length ? <Txt>{later.length > 1 ? `${later.length} workouts after today change too.` : `${longDay(later[0].date)} changes too.`}</Txt> : null}
        <Txt tone="soft">{spot.feel === 'sore' ? `If you say nothing, this is gone by ${longDay(addDays(spot.since, FADES))}.` : spot.feel === 'hurts' ? `We’ll ask how it feels on ${longDay(spot.ask)}. As it gets better, movements come back a few at a time, lighter first.` : 'When you’ve been seen, tell us what they said. Movements come back from there.'}</Txt></Stack></Section>
    </>;
    footer = foot(open && touched.length ? 'Change today' : 'Save', done);
  }

  return <Page testID="sore" title={title} scroller={scroller} footer={footer}>
    <Stack gap="s24">
      {step === 0 ? body : null}
      <Stack gap="s12"><Figure testID="figure" tall={tall} near={step ? (short ? sizes.closeShort : sizes.close) : undefined} picked={where} kept={step ? [] : soreSpots(s)} onPick={step ? undefined : choose} />
        {step === 0 && tight && !during ? hint : null}
        {step === 0 ? <Names where={where} open={list} onOpen={() => setList(!list)} onPick={choose} /> : where && sided(where.place) ? <Which where={where} onPick={setWhere} /> : null}</Stack>
      {step === 0 ? null : body ? <Arrive key={step} style={styles.body}>{body}</Arrive> : null}
      <Rows><Row icon="shield-alert" tone="stop" testID="sore-help" title="Chest pain or feeling faint?" sub="Or trouble breathing. Get help now" onPress={() => go('get-help')} /></Rows>
    </Stack>
  </Page>;
}
export const listed = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

/** Left or right, once a place is known. */
function Which({ where, onPick }: { where: Where; onPick: (x: Where) => void }) {
  return <Segments label="Which side" testID="side" options={[{ id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }, { id: 'both', label: 'Both' }]} value={where.side ?? 'both'} onChange={(x) => onPick({ ...where, side: x === 'both' ? undefined : x as Side })} />;
}
/** Every place by name, for anyone who would rather read than point. */
function Names({ where, open, onOpen, onPick }: { where: Where | null; open: boolean; onOpen: () => void; onPick: (x: Where) => void }) {
  const styles = useStyles();
  return <View style={styles.names}><Button small kind="plain" icon={open ? 'chevron-up' : 'chevron-down'} testID="by-name" label={open ? 'Hide the names' : 'Pick it by name'} onPress={onOpen} />
    {open ? <Chips label="Places on the body">{places.map((x) => <Chip key={x} role="radio" testID={`place-${x}`} label={chipName(x)} on={where?.place === x} onPress={() => onPick({ place: x })} />)}</Chips> : null}</View>;
}
/** What to do, in order. */
export function Steps({ of }: { of: readonly string[] }) {
  const styles = useStyles();
  return <View style={styles.steps}>{of.map((text, i) => <View key={text} style={styles.step}><View style={styles.number}><Txt role="bodyStrong" tone="stop" digits>{i + 1}</Txt></View><Txt style={styles.grow}>{text}</Txt></View>)}</View>;
}

export type Line = { was: PlannedMove; now: PlannedMove | null; kind: 'same' | 'light' | 'swap' | 'out' };
/** What was planned beside what it becomes. */
export const around = (was: readonly PlannedMove[], now: readonly PlannedMove[]): Line[] => was.map((m) => { const x = now.find((y) => y.key === m.key) ?? null; return { was: m, now: x, kind: !x ? 'out' : x.id !== m.id ? 'swap' : JSON.stringify(x.sets) === JSON.stringify(m.sets) ? 'same' : 'light' }; });
/** One movement that changes: what was planned on top, what it becomes under it. */
export function Changed({ line: { was, now, kind } }: { line: Line }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), name = nameOf(was.id), units = s.profile.units;
  return <View accessible accessibilityLabel={kind === 'out' ? `${name} is left out` : kind === 'swap' ? `${nameOf(now!.id)} instead of ${name}. ${sayMove(now!, units)}` : `${name}, lighter. ${sayMove(now!, units)}, instead of ${sayMove(was, units)}`} style={styles.changed}>
    {roomy ? null : <Pic id={now?.id ?? was.id} playing={kind !== 'out'} />}
    <View style={styles.grow}>{kind === 'light' ? <><Txt role="bodyStrong">{name}</Txt><Txt role="meta">{say(sayMove(now!, units))}</Txt><Txt role="meta" tone="soft" style={styles.gone}>{sayMove(was, units)}</Txt></>
      : kind === 'swap' ? <><Txt role="meta" tone="soft" style={styles.gone}>{name}</Txt><Txt role="bodyStrong">{nameOf(now!.id)}</Txt><Txt role="meta" tone="soft">{sayMove(now!, units)}</Txt></>
      : <><Txt role="bodyStrong" tone="soft" style={styles.gone}>{name}</Txt><Txt role="meta" tone="soft">Left out for now</Txt></>}</View>
    <Icon name={kind === 'swap' ? 'repeat' : kind === 'light' ? 'trending-down' : 'minus'} tone="care" box={size.iconSmall} /></View>;
}
const useStyles = makeStyles(({ c }) => ({
  body: { gap: space.s24 }, foot: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, backing: { paddingHorizontal: space.s24 }, names: { gap: space.s8, alignItems: 'flex-start' }, grow: { flex: 1, minWidth: 0 },
  steps: { gap: space.s16, padding: space.s20, borderRadius: size.card, backgroundColor: c.stopSoft }, step: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, number: { ...sizes.number, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  changed: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s16, paddingVertical: space.s12 }, gone: { textDecorationLine: 'line-through' },
}));
