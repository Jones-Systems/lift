// Body and health: point at a spot, say what it is like, and see what today becomes. Each spot is a line from hurting to back, with your face where you are on it.
// A sign that cannot wait always comes first and is never folded away.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { movements } from '../../movements/data/movements';
import { FADES, insteadOf, leans, leftOutBy, limitIds, limits, limitWord, placeName, places, sided, soreSpots, titlePlace, yourPlace, type Place, type Side, type Spot } from '../../whole/core/care';
import { addDays, daysBetween, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, doneMoves, lighterNow, nameOf, pause, plural, resume, sayMove, skipMove, swapNow, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { keepsWeight, sayBody, weightsOf } from '../../whole/core/weights';
import { Figure, type Where } from '../../whole/areas/body/Figure';
import { addSpot, answerSpot, ASK, dropSpot, due, feelWord, keptOf, long, newSpot, putAway, quietFor, settleLive, type Answer } from '../../whole/areas/body/plan';
import { signsFor, strongest, urgencyTitle } from '../../whole/areas/body/signs';
import { around, type Line as Became } from '../../whole/areas/body/Sore';
import { Arrive, Button, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Face } from './Faces';
import { Lane } from './Lane';
import { Line, Link, Links, Paper, Part, Words } from './parts';
import { together } from './people';
import { Aside, Full, Mark, Marks, Pick, Picks, Steps, Stops, Top } from './pieces';
import { box, face } from './tokens';

/** "Hurts when used. Day 4" */
export const spotLine = (x: Spot) => (x.feel === 'careful' ? 'An old spot. We keep it gentle' : `${x.stage ? 'Coming back, lighter' : feelWord[x.feel]}. ${daysBetween(x.since, TODAY) ? `Day ${daysBetween(x.since, TODAY) + 1}` : 'Since today'}`);
/** From hurting to back, and where this one is. */
const far = (x: Spot) => (x.feel === 'wait' ? 0 : x.feel === 'sore' ? 2 : x.feel === 'careful' ? 3 : x.stage + 1);

/** What needs an answer now: a hold, a break, or a spot to ask about. Nothing when all is well. */
export function BodyNow() {
  const { s, go } = useForm(), kept = keptOf(s), asking = soreSpots(s).find(due), quiet = quietFor(s);
  const now = s.profile.onHold ? ['Your workouts are waiting', 'See someone first, then tell us what they said. Your plan is kept.', 'What to do', () => go('safety'), 'see-hold'] as const : kept.away ? ['You are taking a break', `${daysBetween(kept.away.since, TODAY) ? `Since ${longDay(kept.away.since)}. ` : ''}Your plan waits until you are ready.`, 'I am ready', () => go('unwell'), 'see-away'] as const
    : asking ? [`How is ${yourPlace(asking)}?`, spotLine(asking), 'Tell us', () => go('spot', { spot: asking.id }), 'ask-spot'] as const : quiet ? ['Ready to start again?', `${quiet} days off is fine. The first workouts are lighter.`, 'Have a look', () => go('unwell', { back: '1' }), 'start-again'] as const : null;
  return now ? <Aside title={now[0]}><Txt>{now[1]}</Txt><Links><Link label={now[2]} testID={now[4]} onPress={now[3]} /></Links></Aside> : null;
}
export function Body() {
  const { s, go } = useForm(), [where, setWhere] = useState<Where | null>(null), { short } = useLook(), styles = useStyles(), kept = keptOf(s), spots = soreSpots(s), weight = keepsWeight(s) ? weightsOf(s)[0] : undefined, known = where && spots.find((x) => x.place === where.place && x.side === where.side), hard = limitIds.filter((x) => limitWord(s, x));
  const tell = () => { if (known) go('spot', { spot: known.id }); else go('sore', where ? { place: where.place, ...(where.side && { side: where.side }) } : {}); setWhere(null); };
  return <Paper testID="body" back under={<>
    {spots.length || kept.other ? <Part title="Going easy on"><View style={styles.spots}>{kept.other ? <Line last testID="other-spot" title="Something else is sore" sub="Show us where, so we can leave it alone" onPress={() => go('sore')} /> : null}{spots.map((x) => <Tap key={x.id} testID={`spot-${x.place}`} label={`${titlePlace(x)}. ${spotLine(x)}`} onPress={() => go('spot', { spot: x.id })} style={styles.spot}><View style={styles.row}><Txt role="button" style={styles.grow}>{titlePlace(x)}</Txt>{due(x) ? <Txt role="meta" tone="action" style={styles.strong}>How is it now?</Txt> : null}</View><Lane mine groups={[4]} done={far(x)} rider={<Face me of={face.lane} />} label={spotLine(x)} /><Txt role="meta" tone="soft">{spotLine(x)}</Txt></Tap>)}</View></Part> : null}
    <Marks label="About your body">
      {s.profile.onHold ? null : <Mark testID="go-unwell" icon="moon" tone="aqua" title={kept.away ? 'Come back' : 'I feel unwell'} now={kept.away ? 'Lighter at first' : 'Lighter, later or rest'} onPress={() => go('unwell')} />}
      <Mark testID="go-help" icon="shield-alert" tone="sun" title="Get help" now="When not to wait" onPress={() => go('get-help')} />
      <Mark testID="go-limits" icon="person-standing" title="What is hard" now={hard.length ? `${plural(hard.length, 'thing')} set` : kept.avoid ? 'Told to avoid some' : 'Nothing set'} onPress={() => go('limits')} />
      <Mark testID="go-health" icon="weight" title="Weight" now={weight ? sayBody(weight.lb, s.profile.units) : 'Not kept'} onPress={() => go('body-weight')} />
      <Mark testID="go-numbers" icon="heart" tone="aqua" title="Health numbers" now={kept.reads.length && s.areas.account?.health ? `${kept.reads.length} from your phone` : 'Nothing is read'} onPress={() => go('health')} />
      <Mark testID="go-safety" icon="clipboard-list" title="Safety questions" now={s.profile.onHold ? 'Waiting' : 'Answered'} onPress={() => go('safety')} /></Marks>
  </>}>
    <Top title="Body and health" /><BodyNow />
    <View style={styles.figure}><Figure testID="figure" tall={short ? box.figureShort : box.figure} kept={spots} picked={where} onPick={setWhere} /></View>
    <Button testID="tell-sore" label={known ? `See ${yourPlace(known)}` : where ? `Tell us about ${yourPlace(where)}` : 'Something is sore'} onPress={tell} />
  </Paper>;
}

/* ---------------- something is sore ---------------- */

type How = Spot['how']; type Act = 'swap' | 'skip' | 'light' | 'stay' | 'end';
const likely = (id: string): Place[] => places.filter((x) => leans(id, x) === 2).slice(0, 5);
/** One movement that changes: what was planned, and what it becomes. */
export function Becomes({ line: { was, now, kind } }: { line: Became }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), units = s.profile.units, name = nameOf(was.id);
  return <View accessible accessibilityLabel={kind === 'out' ? `${name} is left out` : kind === 'swap' ? `${nameOf(now!.id)} instead of ${name}. ${sayMove(now!, units)}` : `${name}, lighter. ${sayMove(now!, units)}, instead of ${sayMove(was, units)}`} style={styles.becomes}>{roomy ? null : <Pic id={now?.id ?? was.id} box={box.pic} plain playing={kind !== 'out'} />}<View style={styles.grow}>
    {kind === 'light' ? <><Txt role="bodyStrong">{name}</Txt><Txt role="meta">{`Now ${sayMove(now!, units)}`}</Txt><Txt role="meta" tone="soft" style={styles.gone}>{sayMove(was, units)}</Txt></> : kind === 'swap' ? <><Txt role="bodyStrong">{nameOf(now!.id)}</Txt><Txt role="meta" tone="soft">{sayMove(now!, units)}</Txt><Txt role="meta" tone="soft" style={styles.gone}>{name}</Txt></> : <><Txt role="bodyStrong" tone="soft" style={styles.gone}>{name}</Txt><Txt role="meta" tone="soft">Left out for now</Txt></>}</View></View>;
}
export function Sore({ p }: { p: Params }) {
  const { s, go, back, home, set, change } = useForm(), { finish } = useWorkout(), { short } = useLook(), styles = useStyles(), scroller = useRef<ScrollView>(null), during = p.from === 'workout' && !!s.live, id = p.id ?? '', given = p.place && places.includes(p.place as Place) ? { place: p.place as Place, side: (p.side || undefined) as Side | undefined } : null;
  const [where, setWhere] = useState<Where | null>(given), [step, setStep] = useState(given ? 1 : 0), [picked, setPicked] = useState<string[]>(p.sign ? p.sign.split(',') : []), [feel, setFeel] = useState<'sore' | 'hurts' | null>((p.feel as 'sore') ?? null), [how, setHow] = useState<How | null>(null), [names, setNames] = useState(false), [act, setAct] = useState<Act | null>(null);
  // The workout's clock stops while someone decides, and goes on when they come back.
  useEffect(() => { if (!during) return undefined; set((f) => pause(f, Date.now())); return () => set((f) => resume(f, Date.now())); }, [during, set]);
  useEffect(() => { scroller.current?.scrollTo({ y: 0, animated: false }); }, [step]);
  const sign = strongest(picked), spot = where && (sign || feel) ? newSpot({ ...where, side: sided(where.place) ? where.side : undefined, feel: sign ? 'wait' : feel!, signs: picked, how: how ?? (sign || feel === 'hurts' ? 'swap' : 'light') }) : null, mine = where ? yourPlace(where) : '', all = sign?.waits === 'all';
  const choose = (next: Where) => { setWhere(next); setPicked([]); setFeel(null); setHow(null); setAct(null); };
  const on = () => { if (step === 1 && sign && all) { set((f) => putAway(addSpot(f, spot!), { from: 'sign', items: picked }, Date.now())); back(); home(s.nav.tab); go('get-help', { sign: sign.id, now: '1' }); return; } setStep(step + 1); };
  let later = false;
  const foot = (label: string, press: () => void, off = false, kind: 'main' | 'stop' = 'main') => { later = off; return <Button testID="sore-next" kind={kind} label={label} disabled={off} onPress={press} />; };
  const figure = <View style={styles.figure}><Figure testID="figure" tall={short ? box.figureShort : box.spotPage} near={step ? (short ? box.nearShort : box.near) : undefined} picked={where} kept={step ? [] : soreSpots(s)} onPick={step ? undefined : choose} /></View>;
  let title = '', body: React.ReactNode = null, footer: React.ReactNode = null;
  if (step === 0) {
    title = during ? 'Stop for a moment' : 'Where is it?'; const quick = during ? likely(id) : [];
    body = <>{during ? <Txt>Put the weight down. Your place is kept.</Txt> : null}{figure}{quick.length ? <Part title={`${nameOf(id)} uses these`}><Words label="Likely places" testID="quick" options={quick.map((x) => ({ id: x, label: placeName(x) }))} value={where?.place ?? null} onChange={(x) => choose({ place: x })} /></Part> : null}
      {names ? <Part title="By name"><Words label="Places on the body" testID="place" options={places.map((x) => ({ id: x, label: placeName(x) }))} value={where?.place ?? null} onChange={(x) => choose({ place: x })} /></Part> : <Links><Link label="Pick it by name" testID="by-name" onPress={() => setNames(true)} /></Links>}</>;
    footer = foot(where ? `Next: ${titlePlace(where).toLowerCase()}` : 'Tap the spot first', on, !where);
  } else if (step === 1 && where) {
    title = `What is ${mine} like?`; const toggle = (x: string) => { setFeel(null); setPicked(picked.includes(x) ? picked.filter((y) => y !== x) : [...picked, x]); };
    body = <>{figure}{sided(where.place) ? <Words label="Which side" testID="side" options={[{ id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }, { id: 'both', label: 'Both' }]} value={where.side ?? 'both'} onChange={(x) => setWhere({ ...where, side: x === 'both' ? undefined : x as Side })} /> : null}
      <Part title="Any of these?"><Picks label="Warning signs">{signsFor(where.place).map((x) => <Pick key={x.id} many testID={`sign-${x.id}`} title={x.name} on={picked.includes(x.id)} tone={x.waits === 'all' && picked.includes(x.id) ? 'stop' : undefined} onPress={() => toggle(x.id)} />)}</Picks></Part>
      <Part title="None of those"><Picks label="What it is like">{([['sore', 'Sore or stiff', 'Like the day after a workout'], ['hurts', 'It hurts when I use it', 'Or it aches and will not settle']] as const).map(([x, name, sub]) => <Pick key={x} testID={`feel-${x}`} title={name} sub={sub} on={feel === x} onPress={() => { setPicked([]); setFeel(x); setHow(null); setAct(null); }} />)}</Picks></Part></>;
    footer = foot(all ? 'Get help' : 'Next', on, !sign && !feel, sign ? 'stop' : 'main');
  } else if (spot && during) {
    title = 'What now?'; const m = s.live!.moves[s.live!.at], swap = m ? insteadOf(addSpot(s, spot), m.id, s.live!.moves.map((x) => x.id)) : null, logged = countSets(doneMoves(s.live!)), name = m ? nameOf(m.id) : '', touches = !!m && leans(m.id, spot.place) > 0, chosen: Act = act ?? (spot.feel === 'sore' ? (m && s.live!.draft.load ? 'light' : 'stay') : swap && !sign ? 'swap' : 'skip');
    const done = () => {
      const words = chosen === 'swap' ? `${nameOf(swap!)} instead of ${name}.` : chosen === 'light' ? `${name} is lighter now.` : chosen === 'stay' ? 'Back to your set.' : `Skipped ${name}.`, save = (f: Facts) => settleLive(addSpot(f, spot)), make = chosen === 'swap' ? (f: Facts) => swapNow(f, swap!) : chosen === 'light' ? (f: Facts) => lighterNow(f) : chosen === 'skip' ? skipMove : (f: Facts) => f;
      if (chosen === 'end') { set((f) => resume(addSpot(f, spot), Date.now())); finish(); return; } back(); change(words, (f) => make(save(resume(f, Date.now()))));
    };
    const rows: [Act, string, string, string?][] = [...(swap && !sign ? [['swap', `Do ${nameOf(swap).toLowerCase()} instead`, `Leaves ${mine} alone`, swap] as [Act, string, string, string]] : []), ...(spot.feel === 'sore' ? [...(s.live!.draft.load ? [['light', 'Make it lighter', 'For the sets you have left'] as [Act, string, string]] : []), ['stay', 'Go back to this set', 'If it eased when you stopped'] as [Act, string, string]] : []), ['skip', `Skip ${name.toLowerCase()}`, 'Keep the rest of the workout'], ['end', 'Finish here', logged ? `${plural(logged, 'set')} saved` : 'Nothing logged yet, so nothing is saved']];
    body = <>{sign ? <Aside kind="stop"><Steps tone="stop" list={sign.steps} /></Aside> : <Txt>{touches ? `${name} leans on ${mine}. Pain is not something to push through.` : `${name} does not ask much of ${mine}, but you know best.`}</Txt>}<Picks label="What to do">{rows.map(([x, a, b, pic]) => <Pick key={x} testID={`now-${x}`} left={pic ? <Pic id={pic} box={box.pic} plain /> : undefined} title={a} sub={b} on={chosen === x} onPress={() => setAct(x)} />)}</Picks></>;
    footer = foot(chosen === 'end' ? 'Finish here' : chosen === 'stay' ? 'Back to the set' : 'Keep going', done);
  } else if (spot) {
    title = `Going easy on ${mine}`; const after = addSpot(s, spot), w = s.live ? undefined : todays(s), now = todays(after), open = w && !w.done && now && !s.profile.onHold ? w : undefined, lines = open ? around(open.moves, now!.moves) : [], touched = lines.filter((x) => x.kind !== 'same'), rest = lines.filter((x) => x.kind === 'same'), later = after.workouts.filter((x) => x.id !== w?.id && keptOf(after).changes.some((c) => c.workout === x.id));
    const done = () => { back(); home('today'); change(open && touched.length ? `Today goes easy on ${mine}.` : `We'll go easy on ${mine}.`, (f) => addSpot(f, spot)); }, ways: { id: How; label: string }[] = [...(spot.feel === 'sore' ? [{ id: 'light' as How, label: 'Make it lighter' }] : []), { id: 'swap', label: 'Swap it' }, { id: 'out', label: 'Take it out' }];
    body = <>{sign ? <><Aside kind="stop"><Steps tone="stop" list={sign.steps} /></Aside><Txt tone="soft">{`Until someone has looked at it, we leave ${mine} alone. The rest of your plan stays open.`}</Txt></> : null}
      {open && touched.length ? <Part title={`Today, ${open.name.toLowerCase()}`}><Words label="How to change it" testID="how" options={ways} value={spot.how} onChange={setHow} />{touched.map((x) => <Becomes key={x.was.key} line={x} />)}{rest.length ? <Txt tone="soft">{`${together(rest.map((x) => nameOf(x.was.id)))} ${rest.length > 1 ? 'stay' : 'stays'} as planned.`}</Txt> : null}</Part> : <Txt>{open ? `Nothing today leans on ${mine}, so your workout stays as it is.` : `We plan around ${mine} from here.`}</Txt>}
      <Part title="After today">{later.length ? <Txt>{later.length > 1 ? `${later.length} workouts after today change too.` : `${longDay(later[0].date)} changes too.`}</Txt> : null}<Txt tone="soft">{spot.feel === 'sore' ? `If you say nothing, this is gone by ${longDay(addDays(spot.since, FADES))}.` : spot.feel === 'hurts' ? `We ask how it feels on ${longDay(spot.ask)}. As it gets better, movements come back a few at a time, lighter first.` : 'When you have been seen, tell us what they said. Movements come back from there.'}</Txt></Part></>;
    footer = foot(open && touched.length ? 'Change today' : 'Save', done);
  }
  return <Full testID="sore" scroller={scroller} onClose={back} onBack={step ? () => setStep(step - 1) : undefined} steps={[3]} at={step} label={`Step ${step + 1} of 3`} footer={footer} later={later}><Txt role="pageTitle" accessibilityRole="header">{title}</Txt><Arrive key={step} style={styles.step}>{body}<Links><Link icon="shield-alert" tone="stop" label="Chest pain, or feeling faint?" testID="sore-help" onPress={() => go('get-help')} /></Links></Arrive></Full>;
}

/* ---------------- one spot over time ---------------- */

const sub: Record<Answer, string> = { gone: 'Movements come back.', better: 'A few come back, lighter.', same: 'Keep leaving it alone.', worse: 'Stop, and see who can look at it.', again: 'Leave it alone, and ask me in a few days.' }, short: Record<Answer, string> = { gone: 'Gone', better: 'Better', same: 'The same', worse: 'Worse', again: 'It is back' };
const answers = (x: Spot): Answer[] => (x.feel === 'careful' ? ['worse', 'again', 'same', 'gone'] : ['worse', 'same', 'better', 'gone']);
export function SpotPage({ p }: { p: Params }) {
  const { s, go, back, change } = useForm(), styles = useStyles(), { short: low } = useLook(), [said, setSaid] = useState<Answer | null>(null), [all, setAll] = useState(false), [again, setAgain] = useState(false), kept = keptOf(s), spot = kept.sore.find((x) => x.id === p.spot), asks = !!spot && (again || due(spot));
  if (!spot) return <Paper testID="spot" back><Txt role="pageTitle">This spot has settled</Txt><Links><Link label="Body and health" onPress={() => go('body')} /></Links></Paper>;
  const mine = yourPlace(spot), changed = kept.changes.filter((c) => c.now?.why?.includes(mine) || leftOutBy(spot, c.was.id)).filter((c, i, list) => list.findIndex((x) => x.was.id === c.was.id) === i), planned = new Set(changed.map((c) => c.was.id)), also = movements.filter((m) => leftOutBy(spot, m.id) && !planned.has(m.id)), sign = strongest(spot.signs ?? []);
  const save = () => { if (!said) return; setAgain(false); if (said === 'worse') { change(`We'll leave ${mine} alone.`, (f) => answerSpot(f, spot, said)); setSaid(null); return; } const over = said !== 'same' && said !== 'again' && (spot.feel === 'sore' || spot.feel === 'careful' || (spot.stage === 2 && said === 'gone')); if (over) back(); else setSaid(null);
    change(over ? `Good. Everything for ${mine} is back.` : said === 'same' ? (spot.feel === 'careful' ? 'Noted. We keep it gentle there.' : `Noted. We ask again on ${longDay(addDays(TODAY, ASK.hurts))}.`) : said === 'again' ? `We'll leave ${mine} alone.` : said === 'gone' ? 'Good. Movements are back, lighter at first.' : 'Good. A few movements are back, lighter.', (f) => answerSpot(f, spot, said)); };
  return <Paper testID="spot" back later={spot.feel !== 'wait' && !said} footer={spot.feel === 'wait' ? <Button testID="been-seen" label="I have been seen" onPress={() => go('seen', { spot: spot.id })} /> : asks ? <Button testID="save-answer" label={said ? 'Save' : 'Tap how it is first'} disabled={!said} onPress={save} /> : undefined} under={<>
    <Part title={spot.stage ? 'Coming back' : spot.feel === 'careful' ? 'What we do not suggest' : 'What we leave alone'}><Txt tone="soft">{spot.stage === 2 ? 'Everything is back, a little lighter. When it still feels fine, your usual weights return.' : spot.stage ? 'What asks a little of it is back, lighter. What leans on it hard can wait.' : spot.feel === 'careful' ? `Harder movements that lean on ${mine}. You can still choose them yourself.` : `These lean on ${mine}. They come back a few at a time.`}</Txt>
      {changed.length ? <View>{changed.map((c, i) => <Line key={c.key} last={i === changed.length - 1} left={<Pic id={c.was.id} box={box.pic} plain playing={false} />} title={nameOf(c.was.id)} sub={c.now ? (c.now.id === c.was.id ? `Lighter for now: ${sayMove(c.now, s.profile.units)}` : `${nameOf(c.now.id)} for now`) : 'Left out for now'} onPress={() => go('movement', { id: c.was.id })} />)}</View> : <Txt>Nothing in your plan had to change.</Txt>}
      {also.length ? all ? <Txt tone="soft">{`${together(also.map((m) => m.name))}.`}</Txt> : <Links><Link label={`${plural(also.length, changed.length ? 'other movement' : 'movement')} we won't suggest`} testID="also" onPress={() => setAll(true)} /></Links> : null}</Part>
    {spot.log.length ? <Part title="What you told us">{spot.log.map((x, i) => <View key={`${x.date}-${i}`} accessible style={styles.row}><Txt tone="soft" style={styles.when}>{x.date === TODAY ? 'Today' : shortDate(x.date)}</Txt><Txt role="bodyStrong" style={styles.grow}>{x.word}</Txt></View>)}</Part> : null}
    {spot.feel === 'wait' ? null : <Links><Link testID="drop-spot" icon="undo-2" label={spot.feel === 'careful' ? 'It is fine now' : 'It is fine. Put everything back'} onPress={() => { back(); change(`Everything for ${mine} is back.`, (f) => dropSpot(f, spot.id)); }} /></Links>}</>}>
    <Top title={titlePlace(spot)} sub={spot.since === TODAY ? 'Since today' : `Since ${sayDay(spot.since)}`} />
    <View style={styles.figure}><Figure tall={low ? box.figureShort : box.figure} near={low ? box.nearShort : box.near} picked={spot} /></View>
    {spot.feel === 'wait' ? <Aside kind="stop" title={sign ? urgencyTitle[sign.urgency] : 'See someone about this'}>{sign ? <Steps tone="stop" list={sign.steps} /> : `You told us ${mine} may be getting worse. Have a doctor or physical therapist look at it before you train it again.`}</Aside>
      : asks ? <Part title="How is it today?">{long(spot) ? <Aside title="Two weeks is long enough to ask">{`If ${mine} is not getting better, have a doctor or physical therapist look at it.`}</Aside> : null}<Stops label="How it is" testID="is" options={answers(spot).map((x) => ({ id: x, label: short[x], sub: spot.feel === 'careful' && x === 'same' ? 'Keep it gentle there.' : spot.feel === 'careful' && x === 'gone' ? 'Stop being careful with it.' : sub[x] }))} value={said} onChange={setSaid} /></Part>
      : <View style={styles.spot}><Lane mine groups={[4]} done={far(spot)} rider={<Face me of={face.lane} />} label={spotLine(spot)} /><Txt role="bodyStrong">{spotLine(spot)}</Txt><Txt tone="soft">{`We ask again on ${spot.feel === 'careful' ? shortDate(spot.ask) : longDay(spot.ask)}.`}</Txt><Links><Link testID="ask-again" label="It changed" onPress={() => setAgain(true)} /></Links></View>}
  </Paper>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, strong: { fontWeight: '700' as const }, row: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: roomy ? 0 : space.s12 }, figure: { marginHorizontal: -size.gutter / 2 }, step: { gap: space.s24 }, spots: { gap: space.s20 }, spot: { gap: space.s4 }, when: { minWidth: box.labelRoom },
  becomes: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, gone: { textDecorationLine: 'line-through' as const, color: c.soft },
}));
