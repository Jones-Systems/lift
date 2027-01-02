// The body, in sentences: what is sore, what is hard, how today feels, and when to get help. What each answer does to the plan shows under it.
// The rules are the shared ones in areas/body. Form never says what is wrong, and never clears anyone.
import { useLiveCoach } from '../../whole/areas/people/live';
import { hurtAt } from './talk';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Figure, type Where } from '../../whole/areas/body/Figure';
import { useAllSigns } from '../../whole/areas/body/Help';
import { readIds, reads, usual } from '../../whole/areas/body/numbers';
import { addSpot, answerSpot, answerWord, comeBack, daysOff, dropSpot, due, easeLive, feelWord, goAway, keep, keptOf, letGo, lighten, long, newSpot, putAway, settleLive, tomorrow, type Answer, type Pace } from '../../whole/areas/body/plan';
import { signById, signs, signsFor, strongest, urgencyTitle, wholeBody } from '../../whole/areas/body/signs';
import { insteadOf, leans, leftOutBy, limitIds, limits, limitWord, placeName, places, sayPlace, sided, soreSpots, titlePlace, yourPlace, type LimitId, type Place, type Side } from '../../whole/core/care';
import { addDays, daysBetween, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { doneMoves, finishWorkout, lighterNow, nameOf, pause, plural, resume, sayMove, skipMove, swapNow, todays, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Params, PlannedMove } from '../../whole/core/types';
import { inUnits, keepsWeight, putWeights, sayBody, weightsOf } from '../../whole/core/weights';
import { Arrive, Button, Icon, SetLines, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { muscles } from '../../movements/data/muscles';
import { chart, round, wash } from '../shared/tokens';
import { Bank } from './controls';
import { Line, Page, Part } from './page';
import { capital, low, sayList, Sentence, type Bit } from './say';
import { k } from './tokens';

const nothing = () => {};
const shortName = (x: Place) => (x in muscles ? muscles[x as keyof typeof muscles].short : placeName(x)).toLowerCase();
export const HARD: Record<LimitId, string> = { floor: 'getting down to the floor', kneel: 'kneeling', lie: 'lying down', overhead: 'reaching overhead', bend: 'bending forward', grip: 'holding weights', stand: 'standing for long', balance: 'balancing on one foot' };
const useTall = () => { const { short, roomy } = useLook(); return short ? k.personShort : roomy ? k.figure - space.s40 : k.figure; };
/** Always within reach on these pages, in words nobody can miss. */
export function HelpLine() { const { go } = useForm(), styles = useStyles(); return <Tap testID="sore-help" label="Get help now for chest pain, trouble breathing or feeling faint" onPress={() => go('get-help')} style={styles.help}><Icon name="shield-alert" tone="stop" /><Txt role="bodyStrong" tone="stop" style={styles.grow}>Get help now for chest pain, trouble breathing or feeling faint</Txt></Tap>; }
/** What to do, in order. */
function Steps({ of }: { of: readonly string[] }) { const styles = useStyles(); return <View style={styles.steps}>{of.map((x, i) => <View key={x} style={styles.step}><Txt role="sectionTitle" tone="stop" digits>{`${i + 1}`}</Txt><Txt role="sectionTitle" style={styles.grow}>{x}</Txt></View>)}</View>; }

/* ---------------- my body ---------------- */

export function Body() {
  const { s, go } = useForm(), kept = keptOf(s), spots = soreSpots(s), tall = useTall(), hard = limitIds.filter((x) => limitWord(s, x)), weight = keepsWeight(s) ? weightsOf(s)[0] : undefined, asking = spots.find(due), { units } = s.profile;
  const sore: Bit[] = spots.length ? ['I’m going easy on my', ...spots.flatMap((x, i): Bit[] => [...(i ? [i === spots.length - 1 ? 'and my' : ', my'] : []), { id: `spot-${x.place}`, text: sayPlace(x), hint: 'How it is, and what it changes', onPress: () => go('spot', { spot: x.id }) }]), '.'] : ['Nothing is', { id: 'sore', text: 'sore', hint: 'Say what is sore', onPress: () => go('sore') }, 'today.'];
  return <Page testID="body" title="My body">
    <Sentence bits={s.profile.onHold ? ['My workouts', { id: 'hold', text: 'are waiting', hint: 'What to do', onPress: () => go('safety') }, 'until someone has seen me.'] : sore} />
    <Figure testID="figure" tall={tall} kept={spots} picked={null} onPick={(x) => { const old = spots.find((y) => y.place === x.place && y.side === x.side); if (old) go('spot', { spot: old.id }); else go('sore', { place: x.place, ...(x.side ? { side: x.side } : null) }); }} />
    <Txt tone="soft">Something sore? Point at it.</Txt>
    {asking ? <Line first testID="ask-spot" title={`How is ${yourPlace(asking)} today?`} sub={`Day ${daysBetween(asking.since, TODAY) + 1}. Your answer changes your plan`} onPress={() => go('spot', { spot: asking.id })} /> : null}
    <Part><Sentence role="sectionTitle" testID="say-today" bits={kept.away ? ['I’ve been resting since', { id: 'away', text: daysBetween(kept.away.since, TODAY) ? shortDate(kept.away.since) : 'today', hint: 'Come back from your break', onPress: () => go('unwell') }, '.'] : ['Today I feel', { id: 'feel', text: 'fine', hint: 'Say if you don’t', onPress: () => go('unwell') }, '.']} />
      <Sentence role="sectionTitle" testID="say-hard" bits={hard.length ? [...hard.flatMap((x, i): Bit[] => [...(i ? [i === hard.length - 1 ? 'and' : ','] : []), { id: `hard-${x}`, text: i ? HARD[x] : capital(HARD[x]), onPress: () => go('limits') }]), hard.length > 1 ? 'are hard for me.' : 'is hard for me.'] : [{ id: 'hard', text: 'Nothing', hint: 'Say what is hard for you', onPress: () => go('limits') }, 'is hard for me.']} />
      {kept.avoid ? <Txt>{`I was told to avoid: ${kept.avoid}`}</Txt> : null}
      <Sentence role="sectionTitle" testID="say-weight" bits={['I weigh', { id: 'weight', text: weight ? sayBody(weight.lb, units) : 'something I keep to myself', onPress: () => go('body-weight') }, '.']} />
      <Sentence role="sectionTitle" testID="say-reads" bits={['My phone shares', { id: 'reads', text: kept.reads.length ? sayList(kept.reads.map((x) => reads[x as 'sleep'].name.toLowerCase())) : 'nothing', onPress: () => go('health') }, 'with Form.']} />
      <Sentence role="sectionTitle" testID="say-safety" bits={kept.answers?.some((x) => x !== 'joint') ? ['A doctor said', { id: 'safety', text: 'it’s fine to train', onPress: () => go('safety') }, '.'] : [{ id: 'safety', text: 'None', hint: 'The safety questions', onPress: () => go('safety') }, 'of the safety questions apply to me.']} /></Part>
    <HelpLine />
  </Page>;
}

/* ---------------- something is sore ---------------- */

type Change = { was: PlannedMove; now: PlannedMove | null };
const changes = (was: readonly PlannedMove[], now: readonly PlannedMove[]): Change[] => was.map((m) => ({ was: m, now: now.find((x) => x.key === m.key) ?? null })).filter(({ was: a, now: b }) => !b || b.id !== a.id || JSON.stringify(a.sets) !== JSON.stringify(b.sets));
/** What was planned, and what it becomes, in one line each. */
function Becomes({ list }: { list: readonly Change[] }) {
  const { s } = useForm(), units = s.profile.units;
  return <View>{list.map(({ was, now }, i) => <Line key={was.key} first={!i} pic={now?.id ?? was.id} title={!now ? `${nameOf(was.id)} is out for now` : now.id === was.id ? `${nameOf(was.id)}, lighter` : `${nameOf(now.id)} instead of ${low(nameOf(was.id))}`} sub={now ? capital(sayMove(now, units)) : undefined} />)}</View>;
}
type Act = 'swap' | 'light' | 'stay' | 'skip' | 'end';
export function Sore({ p }: { p: Params }) {
  const { s, go, back, home, set, change } = useForm(), { finish } = useWorkout(), styles = useStyles(), tall = useTall(), { short, roomy } = useLook(), during = p.from === 'workout' && !!s.live, id = p.id ?? '', given = places.includes(p.place as Place) ? { place: p.place as Place, side: (p.side || undefined) as Side | undefined } : null;
  const [where, setWhere] = useState<Where | null>(given), [picked, setPicked] = useState<string[]>([]), [feel, setFeel] = useState<'sore' | 'hurts' | null>(p.feel === 'sore' || p.feel === 'hurts' ? p.feel : null), [how, setHow] = useState<'light' | 'swap' | 'out' | null>(null), [act, setAct] = useState<Act | null>(null), [names, setNames] = useState(false);
  // The workout's clock stops while someone decides, and goes on when they come back.
  useEffect(() => { if (!during) return undefined; set((f) => pause(f, Date.now())); return () => set((f) => resume(f, Date.now())); }, [during, set]);
  const pick = (x: Where) => { setWhere(x); setPicked([]); setFeel(null); setHow(null); setAct(null); }, sign = strongest(picked), spot = where && (sign || feel) ? newSpot({ ...where, side: sided(where.place) ? where.side : undefined, feel: sign ? 'wait' : feel!, signs: picked, how: how ?? (sign || feel === 'hurts' ? 'swap' : 'light') }) : null, mine = where ? yourPlace(where) : '', all = sign?.waits === 'all';
  const live = s.live, m = live?.moves[live.at], to = spot && m && !sign ? insteadOf(addSpot(s, spot), m.id, live!.moves.map((x) => x.id)) : null, chosen: Act = act ?? (spot?.feel === 'sore' ? (live?.draft.load ? 'light' : 'stay') : to ? 'swap' : 'skip');
  const acts: { id: Act; text: string }[] = m ? [...(to ? [{ id: 'swap' as Act, text: `do ${low(nameOf(to))} instead` }] : []), ...(spot?.feel === 'sore' ? [...(live?.draft.load ? [{ id: 'light' as Act, text: 'make it lighter' }] : []), { id: 'stay' as Act, text: 'go back to this set' }] : []), { id: 'skip', text: `skip ${low(nameOf(m.id))}` }, { id: 'end', text: 'finish here' }] : [];
  const w = !live ? todays(s) : undefined, after = spot && !live ? addSpot(s, spot) : null, open = w && !w.done && !s.profile.onHold ? w : undefined, touched = open && after ? changes(open.moves, todays(after)!.moves) : [];
  const save = () => {
    if (!spot) return;
    if (sign && all) { set((f) => putAway(addSpot(f, spot), { from: 'sign', items: picked }, Date.now())); back(); home(s.nav.tab); go('get-help', { sign: sign.id, now: '1' }); return; }
    if (!during || !m) { back(); home('today'); change(touched.length ? `Today goes easy on ${mine}.` : `We’ll go easy on ${mine}.`, (f) => addSpot(f, spot)); return; }
    if (chosen === 'end') { set((f) => resume(addSpot(f, spot), Date.now())); finish(); return; }
    const words = chosen === 'swap' ? `${nameOf(to!)} instead of ${low(nameOf(m.id))}.` : chosen === 'light' ? `${nameOf(m.id)} is lighter now.` : chosen === 'stay' ? 'Back to your set.' : `Skipped ${low(nameOf(m.id))}.`, make = chosen === 'swap' ? (f: Facts) => swapNow(f, to!) : chosen === 'light' ? (f: Facts) => lighterNow(f) : chosen === 'skip' ? skipMove : (f: Facts) => f;
    back(); change(words, (f) => make(settleLive(addSpot(resume(f, Date.now()), spot))));
  };
  const likely = during ? places.filter((x) => leans(id, x) === 2).slice(0, 5) : [], feelSaid = sign ? sign.name.toLowerCase() : feel === 'sore' ? 'is sore or stiff' : feel === 'hurts' ? 'hurts when I use it' : 'is how?';
  const bits: Bit[] = where ? ['My', { id: 'where', text: sayPlace(where).replace('your ', ''), hint: 'Point somewhere else', onPress: () => setWhere(null) }, ...(sign ? [':', { id: 'feel', text: feelSaid, on: true, onPress: () => setPicked([]) } as Bit, '.'] : [{ id: 'feel', text: feelSaid, on: !!feel, onPress: () => setFeel(null) } as Bit, '.'])] : [{ id: 'where', text: 'Where', hint: 'Point at the body', onPress: () => setNames(true) }, 'does it hurt?'];
  return <Page testID="sore" title={during ? 'Your workout is paused' : 'Something is sore'} still root={false} action={!spot && short && roomy ? undefined : <Button testID="sore-next" kind={sign ? 'stop' : 'main'} disabled={!spot} label={!where ? 'Point at it first' : !spot ? 'Say how it is' : all ? 'Get help' : during ? (chosen === 'end' ? 'Finish here' : chosen === 'stay' ? 'Back to my set' : 'Do that') : touched.length ? 'Change today' : 'Keep this'} onPress={save} />}>
    {p.said ? <View testID="sore-first" style={styles.group}><Txt role="sectionTitle">{during ? 'Stop, and put the weight down. Leave it alone for now.' : 'Leave it alone for now.'}</Txt><HelpLine /></View> : null}
    <Sentence bits={bits} />
    {during && !where && !p.said ? <Txt>Put the weight down. Your place is kept.</Txt> : null}
    {!where && likely.length ? <View style={styles.group}><Txt tone="soft">{`${nameOf(id)} uses these most:`}</Txt><Bank small one label="Likely places" testID="quick" list={likely.map((x) => ({ id: x, text: shortName(x) }))} onPick={(x) => pick({ place: x as Place })} /></View> : null}
    <Figure testID="figure" tall={tall} near={where ? k.personShort - space.s40 : undefined} picked={where} kept={where ? [] : soreSpots(s)} onPick={where ? undefined : pick} />
    {where && sided(where.place) ? <Bank small one label="Which side" testID="side" list={(['left', 'right', 'both'] as const).map((x) => ({ id: x, text: x === 'both' ? 'both sides' : `the ${x} one`, on: (where.side ?? 'both') === x }))} onPick={(x) => setWhere({ ...where, side: x === 'both' ? undefined : x as Side })} /> : null}
    {!where ? names ? <Bank small one label="Places on the body" testID="place" list={places.map((x) => ({ id: x, text: shortName(x) }))} onPick={(x) => pick({ place: x as Place })} /> : <Button small kind="plain" testID="by-name" label="Choose it by name" onPress={() => setNames(true)} style={styles.left} /> : <>
      <View style={styles.group}><Txt role="sectionTitle">How is it?</Txt><Bank one label="How it is" testID="feel" list={[{ id: 'sore', text: 'sore or stiff', on: feel === 'sore' }, { id: 'hurts', text: 'hurts when I use it', on: feel === 'hurts' }]} onPick={(x) => { setPicked([]); setFeel(x as 'sore'); setHow(null); setAct(null); }} /></View>
      <View style={styles.group}><Txt role="sectionTitle">Or is it any of these?</Txt><Bank small label="Warning signs" testID="sign" list={signsFor(where.place).map((x) => ({ id: x.id, text: low(x.name), on: picked.includes(x.id) }))} onPick={(x) => { setFeel(null); setPicked(picked.includes(x) ? picked.filter((y) => y !== x) : [...picked, x]); }} /></View></>}
    {spot ? <Arrive key={`${spot.feel}-${sign?.id}`} rise={16} style={styles.then}>
      {sign ? <><Txt role="sectionTitle" tone="stop">{urgencyTitle[sign.urgency]}</Txt><Steps of={sign.steps} />{all ? null : <Txt>{`Until someone has looked at it, we leave ${mine} alone. The rest of your plan stays open.`}</Txt>}</> : null}
      {during && m && !all ? <><Txt role="sectionTitle">What now?</Txt><Bank one label="What now" testID="now" list={acts.map((x) => ({ ...x, on: chosen === x.id }))} onPick={(x) => setAct(x as Act)} />{chosen === 'swap' && to ? <Line first pic={to} title={nameOf(to)} sub={`It leaves ${mine} alone`} /> : null}</> : null}
      {!during && !all ? <>{touched.length ? <><Sentence role="sectionTitle" bits={['So today goes like this:']} />{spot.feel === 'sore' ? <Bank small one label="How to change it" testID="how" list={([['light', 'lighter'], ['swap', 'something else'], ['out', 'leave it out']] as const).map(([x, text]) => ({ id: x, text, on: spot.how === x }))} onPick={(x) => setHow(x as 'light')} /> : null}<Becomes list={touched} /></> : <Txt role="sectionTitle">{open ? `Nothing in today’s workout leans on ${mine}, so it stays as it is.` : `We plan around ${mine} from here.`}</Txt>}
        <Txt>{spot.feel === 'sore' ? 'If you say nothing, we take it as gone in three days.' : sign ? 'When you’ve been seen, tell us what they said. Movements come back from there.' : `We ask how it is on ${longDay(spot.ask)}. As it gets better, movements come back a few at a time, lighter first.`}</Txt></> : null}</Arrive> : null}
    {p.said ? null : <HelpLine />}
  </Page>;
}

/* ---------------- one spot, over the days ---------------- */

const SAID: Record<Answer, string> = { gone: 'gone', better: 'better', same: 'about the same', worse: 'worse', again: 'hurting again' };
export function Spot({ p }: { p: Params }) {
  const { s, go, back, change } = useForm(), styles = useStyles(), [said, setSaid] = useState<Answer | null>(null), kept = keptOf(s), spot = kept.sore.find((x) => x.id === p.spot);
  if (!spot) return <Page testID="spot" title="My body"><Sentence bits={['This one has settled.']} /><Button kind="quiet" label="Back to my body" onPress={back} /></Page>;
  const mine = yourPlace(spot), day = daysBetween(spot.since, TODAY) + 1, list = kept.changes.filter((c) => leftOutBy(spot, c.was.id) || c.now?.why?.includes(mine)).filter((c, i, every) => every.findIndex((x) => x.was.id === c.was.id) === i), sign = strongest(spot.signs ?? []), wait = spot.feel === 'wait';
  const save = () => { if (!said) return; const over = (said === 'gone' || said === 'better') && (spot.feel === 'sore' || spot.feel === 'careful' || (spot.stage === 2 && said === 'gone')); if (over) back(); setSaid(null); change(over ? `Good. Everything for ${mine} is back.` : said === 'worse' || said === 'again' ? `We’ll leave ${mine} alone.` : said === 'same' ? `Noted. We’ll ask again on ${longDay(addDays(TODAY, 3))}.` : 'Good. A few movements are back, lighter.', (f) => answerSpot(f, spot, said)); };
  const then = said === 'gone' ? 'Movements come back.' : said === 'better' ? 'A few movements come back, lighter.' : said === 'same' ? 'We keep leaving it alone.' : said === 'worse' ? 'We stop, and say who can look at it.' : said ? 'We leave it alone, and ask you in a few days.' : '';
  return <Page testID="spot" title={`Since ${spot.since === TODAY ? 'today' : `${longDay(spot.since)}, ${shortDate(spot.since)}`}`} action={wait ? <Button testID="been-seen" label="I’ve been seen" onPress={() => go('seen', { spot: spot.id })} /> : <Button testID="save-answer" label={said ? 'Keep this' : 'Say how it is'} disabled={!said} onPress={save} />}>
    <Sentence bits={wait ? [`${titlePlace(spot)}: ${sign ? urgencyTitle[sign.urgency].toLowerCase() : 'see someone about it'}.`] : [`Day ${day}. My ${sayPlace(spot).replace('your ', '')} is`, { id: 'is', text: said ? SAID[said] : 'how?', on: !!said, onPress: nothing }, 'today.']} />
    {wait ? sign ? <Steps of={sign.steps} /> : <Txt role="sectionTitle">Have a doctor or physical therapist look at it before you train it again.</Txt>
      : <><Bank one label="How it is" testID="is" list={(spot.feel === 'careful' ? (['gone', 'same', 'again', 'worse'] as const) : (['gone', 'better', 'same', 'worse'] as const)).map((x) => ({ id: x, text: SAID[x], on: said === x }))} onPick={(x) => setSaid(x as Answer)} />{then ? <Txt role="sectionTitle">{then}</Txt> : null}</>}
    {long(spot) ? <Txt tone="care">{`It’s been two weeks. If ${mine} isn’t getting better, have a doctor or physical therapist look at it.`}</Txt> : null}
    <Figure tall={k.figure} near={k.personShort - space.s40} picked={spot} />
    {list.length ? <Part><Sentence role="sectionTitle" bits={[spot.stage ? 'Coming back, lighter first:' : 'For now we changed:']} /><Becomes list={list.map((c) => ({ was: c.was, now: c.now }))} /></Part> : <Txt>Nothing in your plan had to change.</Txt>}
    {spot.log.length ? <Part><Sentence role="sectionTitle" bits={['What you told us']} /><View>{spot.log.map((x, i) => <Line key={`${x.date}-${i}`} first={!i} title={x.word} right={<Txt role="meta" tone="soft">{sayDay(x.date)}</Txt>} />)}</View></Part> : null}
    {wait ? null : <Button kind="plain" testID="drop-spot" label="It’s fine. Put everything back" onPress={() => { back(); change(`Everything for your ${sayPlace(spot).replace('your ', '')} is back.`, (f) => dropSpot(f, spot.id)); }} />}
    <HelpLine />
  </Page>;
}

/* ---------------- a day that isn't right, and the way back ---------------- */

type Why = 'sleep' | 'worn' | 'ill' | 'fever' | 'life';
const WHY: Record<Why, string> = { sleep: 'slept badly', worn: 'am worn out', ill: 'feel sick', fever: 'have a fever', life: 'am having a hard time' };
type Way = 'ease' | 'light' | 'move' | 'rest' | 'break' | 'end';
export function Unwell({ p }: { p: Params }) {
  const { s } = useForm(), { lines } = useLiveCoach(), [hurt] = useState(() => (p.from === 'workout' && s.live && /stop this one/.test(lines.at(-1)?.words ?? '') ? lines.filter((x) => x.who === 'you').at(-1)?.words : undefined));
  // Live Coach sends every ache here. Where it hurts matters more than how the day feels.
  return hurt ? <Sore p={hurtAt(s, hurt)} /> : keptOf(s).away || p.back ? <ComeBack /> : <NotToday />;
}
function NotToday() {
  const { s, go, back, home, change } = useForm(), { finish } = useWorkout(), [why, setWhy] = useState<Why | null>(null), [way, setWay] = useState<Way | null>(null), w = todays(s), open = w && !w.done && !s.live && !s.profile.onHold ? w : undefined, { live } = s, logged = live ? doneMoves(live).reduce((n, m) => n + m.sets.length, 0) : 0, sick = why === 'fever' || why === 'ill', fever = why === 'fever', next = addDays(TODAY, 1), there = workoutOn(s, next);
  const light = open ? lighten(s, open.id).workouts.find((x) => x.id === open.id)! : undefined;
  const ways: { id: Way; text: string; then: string }[] = [...(live && !fever ? [{ id: 'ease' as Way, text: 'make the rest lighter', then: 'Less weight and fewer sets from here.' }] : []), ...(live ? [{ id: 'end' as Way, text: 'finish here', then: logged ? `Your ${plural(logged, 'set')} count.` : 'Nothing is logged yet, so nothing is saved.' }] : []),
    ...(open && !fever ? [{ id: 'light' as Way, text: 'make it lighter', then: `${light!.minutes} minutes, with less weight and fewer sets.` }, { id: 'move' as Way, text: 'do it tomorrow', then: there ? `${open.name} and ${there.name} change places.` : `${longDay(next)} is free.` }] : []), ...(open ? [{ id: 'rest' as Way, text: 'rest', then: 'This workout is let go. There is nothing to make up.' }] : []), { id: 'break', text: 'take a few days off', then: 'Your plan waits until you say you’re ready.' }];
  const wanted: Way = why === 'sleep' ? 'light' : why === 'worn' ? 'move' : why === 'life' ? 'rest' : 'break', chosen = ways.find((x) => x.id === way) ?? (live ? ways.find((x) => x.id === (sick || why === 'life' ? 'end' : 'ease')) : ways.find((x) => x.id === wanted)) ?? ways.at(-1)!;
  const act = () => {
    const leave = (text: string, make: (f: Facts) => Facts) => { back(); home('today'); change(text, make); }, words = why === 'ill' ? 'sick' : why ?? 'rest', x = chosen.id;
    if (x === 'end') finish(); else if (x === 'ease') { home(s.nav.tab); go('workout'); change('The rest is lighter now.', (f) => easeLive(resume(f, Date.now()))); } else if (x === 'break') leave('Your plan is waiting. Rest up.', (f) => goAway(finishWorkout(f, Date.now()), words, sick)); else if (open) leave(x === 'light' ? 'Today is lighter now.' : x === 'move' ? `${open.name} is tomorrow now.` : 'Rest up. Today is free.', (f) => (x === 'light' ? lighten : x === 'move' ? tomorrow : letGo)(f, open.id));
  };
  return <Page testID="unwell" title="Not feeling well" still action={<Button testID="unwell-do" disabled={!why} label={why ? capital(chosen.text) : 'Say how you feel'} onPress={act} />}>
    <Sentence bits={why ? ['I', { id: 'why', text: WHY[why], on: true, onPress: nothing }, ', so today I’ll', { id: 'way', text: chosen.text, onPress: nothing }, '.'] : ['Today I', { id: 'why', text: 'feel how?', onPress: nothing }]} />
    <Bank one label="How you feel" testID="why" list={(Object.keys(WHY) as Why[]).map((x) => ({ id: x, text: WHY[x], on: why === x }))} onPick={(x) => { setWhy(x as Why); setWay(null); }} />
    {why ? <Arrive key={fever ? 'fever' : 'ways'} style={{ gap: space.s16 }}>{fever ? <Steps of={signById('fever')!.steps} /> : null}<Txt role="sectionTitle">So today I’ll</Txt><Bank one label="What to do" testID="way" list={ways.map((x) => ({ id: x.id, text: x.text, on: chosen.id === x.id }))} onPick={(x) => setWay(x as Way)} /><Txt role="bodyStrong">{chosen.then}</Txt></Arrive> : <Txt>Missing a day costs you nothing. Your plan can wait.</Txt>}
    <HelpLine />
  </Page>;
}
const PACE: Record<Pace, string> = { easier: 'extra easy', easy: 'easy', same: 'as before' };
function ComeBack() {
  const { s, back, home, change } = useForm(), { away } = keptOf(s), off = Math.max(away ? daysBetween(away.since, TODAY) : 0, daysOff(s)), [day, setDay] = useState(1), [pace, setPace] = useState<Pace>('easy'), date = addDays(TODAY, day), after = comeBack(s, date, pace, off), one = after.workouts.filter((w) => !w.done && w.date >= date).sort((a, b) => a.date.localeCompare(b.date))[0], dayWord = (n: number) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : longDay(addDays(TODAY, n)));
  return <Page testID="come-back" title={`${plural(off, 'day')} off`} action={<Button testID="come-back-do" label={`Start ${dayWord(day)}`} onPress={() => { back(); home('today'); change('Welcome back. Your plan is on again.', (f) => comeBack(f, date, pace, off)); }} />}>
    <Sentence bits={['I’ll start again', { id: 'back-day', text: dayWord(day), on: true, onPress: () => setDay((day + 1) % 3) }, ',', { id: 'back-pace', text: PACE[pace], on: true, onPress: () => setPace(pace === 'easier' ? 'easy' : 'easier') }, '.']} />
    <Bank one label="First day back" testID="back-day" list={[0, 1, 2].map((n) => ({ id: `${n}`, text: dayWord(n), on: n === day }))} onPick={(x) => setDay(Number(x))} />
    <Bank one label="How gently" testID="pace" list={(['easier', 'easy', ...(away?.ill ? [] : ['same'])] as Pace[]).map((x) => ({ id: x, text: PACE[x], on: x === pace }))} onPick={(x) => setPace(x as Pace)} />
    <Txt>{away?.why === 'fever' ? 'Give it a full day without a fever first.' : 'Time off is fine, and strength comes back faster than it was built.'}</Txt>
    {one ? <Part><Sentence role="sectionTitle" bits={[`${one.name}, your first one back`]} /><View>{one.moves.map((m, i) => <View key={m.key}><Line first={!i} pic={m.id} title={nameOf(m.id)} /><SetLines id={m.id} sets={m.sets} /></View>)}</View></Part> : null}
  </Page>;
}

/* ---------------- when to get help ---------------- */

export function GetHelp({ p }: { p: Params }) {
  const { s, go, set, say } = useForm(), list = useAllSigns(), styles = useStyles(), sign = signById(p.sign), call = <Button kind="stop" testID="call" label="Call 911" onPress={() => say('This sample doesn’t place calls.')} style={styles.call} />;
  if (sign) {
    const all = sign.waits === 'all', held = s.profile.onHold && all;
    return <Page testID="help-now" title="Get help" still action={sign.urgency === 'now' || sign.urgency === 'help' ? call : undefined}><Sentence bits={[`${urgencyTitle[sign.urgency]}.`]} /><Steps of={sign.steps} />
      {held ? <><Txt role="sectionTitle">Your workouts are put away until you tell us you’ve been seen, even if you feel better. Everything you logged is saved.</Txt><Button kind="quiet" testID="to-hold" label="What to ask, and what’s still open" onPress={() => go('safety')} /></> : all ? <Part><Txt role="sectionTitle">Is this happening to you now?</Txt><Txt>We save what you logged, and put your workouts away until you’ve been seen.</Txt><Button kind="stop" testID="put-away" label="Yes, put my workouts away" onPress={() => set((f) => putAway(f, { from: 'sign', items: [sign.id] }, Date.now()))} /></Part> : sign.id === 'fever' ? null : <Button kind="quiet" testID="help-where" label="Show us where it is" onPress={() => go('sore')} />}
      <Button kind="plain" label="All the signs" testID="all-signs" onPress={list} /></Page>;
  }
  return <Page testID="get-help" title="When to get help" still action={call}>
    <Sentence tone="stop" bits={['Call 911 now for any of these.']} />
    <View style={styles.steps}>{wholeBody.map((x) => <Txt key={x} role="sectionTitle">{signById(x)!.name}</Txt>)}</View>
    <Txt>Outside the US, call your local emergency number. Don’t drive yourself.</Txt><Button kind="quiet" testID="happening" label="This is happening to me" onPress={() => go('get-help', { sign: 'heart' })} />
    {(['help', 'today', 'soon'] as const).filter((of) => signs.some((x) => x.urgency === of && !x.only)).map((of) => <Part key={of}><Sentence role="sectionTitle" bits={[urgencyTitle[of]]} /><View>{signs.filter((x) => x.urgency === of && !x.only).map((x, i) => <Line key={x.id} first={!i} testID={`help-${x.id}`} title={x.id === 'severe' ? 'Sudden or severe pain' : x.id === 'sharp' ? 'New, sharp pain' : x.name.replace('Wakes me', 'Pain that wakes you')} onPress={() => go('get-help', { sign: x.id })} />)}</View></Part>)}
    <Txt tone="soft">Form can’t tell you what’s wrong. It can leave things out until you know.</Txt>
  </Page>;
}

/* ---------------- numbers ---------------- */

/** Dots on one line, newest at the right and filled. */
function Dots({ values, say, from }: { values: readonly number[]; say: (n: number) => string; from: string }) {
  const styles = useStyles(), low2 = Math.min(...values), high = Math.max(...values), room = k.chartShort - k.cap * 2;
  return <View accessible accessibilityLabel={`From ${say(values[0])} to ${say(values.at(-1)!)}`} style={styles.dotsAll}><View style={styles.dots}>{values.map((v, i) => <View key={i} style={styles.dotCol}><View style={[styles.dot, { bottom: ((v - low2) / Math.max(0.1, high - low2)) * room }, i === values.length - 1 && styles.dotOn]} /></View>)}</View>
    <View style={styles.ends}><Txt role="meta" tone="soft">{`${from}, ${say(values[0])}`}</Txt><Txt role="meta">{`Now, ${say(values.at(-1)!)}`}</Txt></View></View>;
}
export function BodyWeight() {
  const { s, go, change } = useForm(), { units } = s.profile, on = keepsWeight(s), all = weightsOf(s), now = all[0], first = all.at(-1), by = now && first ? Math.round((inUnits(now.lb, units) - inUnits(first.lb, units)) * 10) / 10 : 0;
  if (!on) return <Page testID="body-weight" title="Body weight" action={<Button testID="weight-on" label="Keep my weight again" onPress={() => change('Your weight is back. Nothing was lost.', (f) => putWeights(f, { weightOff: false }))} />}><Sentence bits={['I keep my weight to myself.']} /><Txt>Form doesn’t show it anywhere, and your plan doesn’t need it.</Txt></Page>;
  return <Page testID="body-weight" title="Body weight" action={<Button testID="weigh" label={now?.date === TODAY ? 'Change today’s' : 'Add today’s'} onPress={() => go('word', { kind: 'weigh' })} />}>
    <Sentence bits={now ? ['I weigh', { id: 'weigh', text: sayBody(now.lb, units), onPress: () => go('word', { kind: 'weigh' }) }, first && first !== now && by ? `, ${Math.abs(by)} ${units} ${by < 0 ? 'less' : 'more'} than on ${shortDate(first.date)}.` : '.'] : ['I haven’t', { id: 'weigh', text: 'added my weight', onPress: () => go('word', { kind: 'weigh' }) }, 'yet.']} />
    {all.length > 1 ? <Dots values={[...all].reverse().map((x) => x.lb)} say={(n) => sayBody(n, units)} from={shortDate(first!.date)} /> : null}
    <Txt tone="soft">Only you see this. It never changes how hard you train.</Txt>
    <View>{all.slice(0, 8).map((x, i) => <Line key={x.date} first={!i} title={sayBody(x.lb, units)} right={<Txt tone="soft">{shortDate(x.date)}</Txt>} />)}</View>
    <Button kind="plain" testID="weight-off" label="I’d rather not keep my weight" onPress={() => change('Your weight is off. Nothing was deleted.', (f) => putWeights(f, { weightOff: true }))} />
  </Page>;
}
const SHARE: Record<string, string> = { sleep: 'how I sleep', pulse: 'my resting heart rate', steps: 'my steps', weight: 'my weight' };
export function Health() {
  const { s, change, go } = useForm(), kept = keptOf(s), on = readIds.filter((x) => kept.reads.includes(x)), put = (x: string) => { const next = on.includes(x as 'sleep') ? on.filter((y) => y !== x) : [...on, x]; change(next.includes(x as 'sleep') ? `Your phone shares ${SHARE[x]} now (sample).` : `Form stopped reading ${SHARE[x]}.`, (f) => keep({ ...f, areas: { ...f.areas, account: { ...f.areas.account, health: next.length > 0 } } }, { reads: next })); };
  const lines: Record<string, string> = { sleep: `I slept ${reads.sleep.say(reads.sleep.days.at(-1)!)} last night.`, pulse: `My heart rests at ${reads.pulse.days.at(-1)} beats a minute.`, steps: `I walked ${reads.steps.days.at(-1)!.toLocaleString('en-US')} steps yesterday.` };
  return <Page testID="health" title="Health numbers">
    <Sentence bits={['My phone shares', { id: 'share', text: on.length ? sayList(on.map((x) => SHARE[x])) : 'nothing', on: true, onPress: nothing }, 'with Form.']} />
    <Bank label="What your phone may share" testID="allow" list={readIds.map((x) => ({ id: x, text: SHARE[x], on: on.includes(x) }))} onPick={put} />
    <Txt>{on.length ? 'Only you see these. They never change your plan. How you feel does.' : 'Form reads nothing until you choose. Your phone asks you too, and you can say no there.'}</Txt>
    {on.filter((x) => reads[x].days.length).map((x) => <Part key={x} testID={`read-${x}`}><Sentence role="sectionTitle" bits={[lines[x]]} /><Dots values={reads[x].days} say={reads[x].say} from="Two weeks ago" /><Txt tone="soft">{`${usual(x)}.`}</Txt></Part>)}
    <Line title="My weight" sub={keepsWeight(s) && weightsOf(s)[0] ? sayBody(weightsOf(s)[0].lb, s.profile.units) : 'I keep it to myself'} testID="go-weight" onPress={() => go('body-weight')} />
  </Page>;
}
export { feelWord, answerWord };
export type Shown = ReactNode;

const useStyles = makeStyles(({ c, short }) => ({
  grow: { flex: 1, minWidth: 0 }, left: { alignSelf: 'flex-start' }, group: { gap: space.s12 }, then: { gap: space.s16, borderTopWidth: k.hair, borderTopColor: c.line, paddingTop: space.s20 },
  help: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target, borderTopWidth: k.hair, borderTopColor: c.line, paddingTop: space.s16 }, steps: { gap: space.s12, backgroundColor: c.stopSoft, marginHorizontal: -k.gutter, paddingHorizontal: k.gutter, paddingVertical: space.s20 }, step: { flexDirection: 'row', gap: space.s16 }, call: { backgroundColor: c.stopSoft },
  dotsAll: { gap: space.s8 }, dots: { height: short ? k.chartShort - space.s24 : k.chartShort, flexDirection: 'row', backgroundColor: wash.leafPale, borderRadius: round.small, paddingVertical: k.cap / 2, paddingHorizontal: space.s8 }, dotCol: { flex: 1, alignItems: 'center' }, dot: { position: 'absolute', width: k.cap, height: k.cap, borderRadius: k.cap / 2, backgroundColor: chart.rail }, dotOn: { backgroundColor: c.action }, ends: { flexDirection: 'row', justifyContent: 'space-between', gap: space.s8 },
}));
