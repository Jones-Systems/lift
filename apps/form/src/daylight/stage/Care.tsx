// Your body. Touch the person where it is sore, turn them to reach the back, and the stage comes close to that place. What
// changes because of it is shown by someone doing it.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { Muscle } from '../../movements/contract';
import { movements } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { addSpot, answerSpot, answerWord, ASK, comeBack, daysOff, dropSpot, due, easeLive, goAway, keptOf, letGo, lighten, long, newSpot, putAway, quietFor, settleLive, stepsBack, tomorrow, type Answer, type Pace } from '../../whole/areas/body/plan';
import { signById, signsFor, strongest } from '../../whole/areas/body/signs';
import { spotLine } from '../../whole/areas/body/Spot';
import { around, listed, type Line as Turned } from '../../whole/areas/body/Sore';
import { FADES, insteadOf, leans, leftOutBy, limitIds, limits, limitWord, placeName, places, sayPlace, sided, soreSpots, titlePlace, yourPlace, type Place, type Side, type Spot } from '../../whole/core/care';
import { addDays, daysBetween, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, doneMoves, finishWorkout, lighterNow, nameOf, pause, plural, resume, sayMove, skipMove, swapNow, todays, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { keepsWeight, sayBody, weightsOf } from '../../whole/core/weights';
import { Button, Buttons, Chip, Chips, Icon, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Choice, Choices, Doors, Steps } from './bits';
import { Board, Part } from './Board';
import { facingAt, facingOf, sameSpot, type Facing, type Where } from './joints';
import { useWalk } from './Now';
import { Line, Lines, Lineup, Words } from './parts';
import type { Scene } from './scene';
import { sizes, turnTo } from './tokens';

const views: readonly { id: Facing; label: string }[] = [{ id: 'front', label: 'Front' }, { id: 'back', label: 'Back' }];
const sidesOf: readonly { id: 'left' | 'right' | 'both'; label: string }[] = [{ id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }, { id: 'both', label: 'Both' }];
const shortName = (x: Place) => (x in muscles ? muscles[x as Muscle].short : placeName(x)), STAND = { id: 'calf-raise', pose: 'stands' as const };
/** The standing person, which side faces us, and the place someone points at. */
export function usePointing(first: Where | null = null) {
  const [where, setWhere] = useState<Where | null>(first), [side, setSide] = useState<Facing>(facingOf(first));
  const choose = (next: Where | null) => { setWhere(next); if (next && facingOf(next) === 'back') setSide('back'); else if (next && facingOf(next) === 'front' && !['head', 'neck', 'shoulders', 'elbow', 'forearms', 'wrist', 'knee', 'ankle'].includes(next.place)) setSide('front'); };
  return { where, choose, side, setSide, face: turnTo[side], turned: (degrees: number) => setSide(facingAt(degrees)) };
}
const FrontBack = ({ side, onSide }: { side: Facing; onSide: (x: Facing) => void }) => <View style={{ marginHorizontal: size.gutter }}><Words label="Side of the body" testID="side-of" options={views} value={side} onChange={onSide} /></View>;

/* ---------------- the way in ---------------- */
export function BodyHub(_: { p: Params }) {
  const { s, go } = useForm(), { where, choose, side, setSide, face, turned } = usePointing(), { short, roomy } = useLook(), kept = keptOf(s), spots = soreSpots(s), known = where && spots.find((x) => sameSpot(x, where)), asking = spots.find(due), hold = s.profile.onHold, quiet = quietFor(s), weight = keepsWeight(s) ? weightsOf(s)[0] : undefined, hard = limitIds.filter((x) => limitWord(s, x)).map((x) => limits[x].name.toLowerCase());
  const line = hold ? 'Your workouts are waiting until you’ve seen someone.' : kept.away ? 'You’re taking a break. Your plan is waiting.' : spots.length ? `Going easy on ${listed(spots.map(yourPlace))}.` : quiet ? `${quiet} days off is fine. We’ll ease you in.` : 'Nothing is sore right now.';
  const press = () => { if (known) go('spot', { spot: known.id }); else if (where) go('sore', { place: where.place, ...(where.side && { side: where.side }) }); else if (hold) go('safety'); else if (asking) go('spot', { spot: asking.id }); else if (kept.away || quiet) go('unwell', { back: '1' }); else go('sore'); choose(null); };
  return <Board testID="body" title={where ? titlePlace(where) : 'Body and health'} line={where ? (known ? spotLine(known) : 'Is this the spot?') : line}
    scene={{ ...STAND, title: where ? titlePlace(where) : roomy && short ? 'Tap a sore spot' : 'Tap where it’s sore', line: where ? undefined : 'Drag to turn them around.', face, marks: [...spots.map(({ place, side: x }) => ({ place, side: x, on: !!where && sameSpot({ place, side: x }, where) })), ...(where && !known ? [{ ...where, on: true }] : [])] }} acts={{ point: choose, turned }}
    under={<FrontBack side={side} onSide={(x) => { setSide(x); choose(null); setSide(x); }} />}
    foot={<Button testID="tell-sore" label={known ? 'How is it?' : where ? 'It’s sore here' : hold ? 'What to do' : asking ? `How is ${yourPlace(asking)}?` : kept.away || quiet ? 'Ready to come back' : 'Something is sore'} onPress={press} />}>
    <Doors list={[!hold && { id: 'go-unwell', title: kept.away ? 'Your break' : 'I don’t feel well', sub: kept.away ? 'Come back when you’re ready' : 'Lighter, later or rest', onPress: () => go('unwell') }, { id: 'go-help', title: 'When to get help', sub: 'Chest pain, fainting, trouble breathing', care: true, onPress: () => go('get-help') }]} />
    {spots.length || kept.other ? <Part title="Going easy on"><Lines>{[...spots.map((x) => <Line key={x.id} testID={`spot-${x.place}`} title={titlePlace(x)} sub={spotLine(x)} onPress={() => go('spot', { spot: x.id })} />), kept.other ? <Line key="other" testID="other-spot" title="Something else is sore" sub="Show us where, so we can leave it alone" onPress={() => go('sore')} /> : null]}</Lines></Part> : null}
    <Part title="About your body"><Doors list={[{ id: 'go-health', title: weight ? sayBody(weight.lb, s.profile.units) : 'Health numbers', sub: weight ? `Body weight, ${shortDate(weight.date)}` : 'Only what you choose to keep', onPress: () => go('health') }, { id: 'go-week', title: 'Your week', sub: 'Sets for each part', onPress: () => go('week-body') },
      { id: 'go-limits', title: 'What’s hard for you', sub: hard.length ? listed(hard.slice(0, 3)) : 'Nothing set', onPress: () => go('limits') }, { id: 'go-safety', title: 'Safety questions', sub: hold ? 'Waiting until you’ve been seen' : 'Before you train', care: hold, onPress: () => go('safety') }]} />{kept.avoid ? <Txt tone="soft">{`Told to avoid: ${kept.avoid}`}</Txt> : null}</Part>
  </Board>;
}

/* ---------------- something is sore ---------------- */
type How = Spot['how'];
/** What was planned and what it becomes, as two people side by side. Tap one to see it done. */
function Turn({ line: { was, now, kind }, on, onPress }: { line: Turned; on: boolean; onPress: () => void }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), name = nameOf(was.id), units = s.profile.units, title = kind === 'swap' ? nameOf(now!.id) : name, sub = kind === 'swap' ? `Instead of ${name.toLowerCase()}` : kind === 'light' ? `${sayMove(now!, units)}, not ${sayMove(was, units)}` : 'Left out for now';
  return <Tap testID={`turn-${was.id}`} label={`${title}. ${sub}`} chosen={on} onPress={onPress} style={styles.turn}>{roomy ? null : <View style={styles.two}>{kind === 'swap' ? <><View style={styles.was}><Pic id={was.id} box={44} plain playing={false} /></View><Icon name="arrow-right" tone="soft" box={size.iconSmall} /></> : null}<View style={kind === 'out' ? styles.was : null}><Pic id={now?.id ?? was.id} plain playing={on && kind !== 'out'} /></View></View>}<View style={styles.grow}><Txt role="bodyStrong" tone={on ? 'action' : 'ink'}>{title}</Txt><Txt role="meta" tone="soft">{sub}</Txt></View></Tap>;
}
export function Sore({ p }: { p: Params }) {
  const { s, go, back, home, set, change } = useForm(), { finish } = useWorkout(), { roomy } = useLook(), during = p.from === 'workout' && !!s.live, id = p.id ?? '', given: Where | null = p.place && places.includes(p.place as Place) ? { place: p.place as Place, side: (p.side || undefined) as Side | undefined } : null;
  const point = usePointing(given), { where } = point, [step, setStep] = useState(given ? 1 : 0), [picked, setPicked] = useState<string[]>(p.sign ? p.sign.split(',') : []), [feel, setFeel] = useState<'sore' | 'hurts' | null>((p.feel as 'sore') ?? null), [how, setHow] = useState<How | null>(null), [act, setAct] = useState<'swap' | 'skip' | 'light' | 'stay' | 'end' | null>(null), [seen, setSeen] = useState(0);
  // The workout's clock stops while someone decides, and goes on when they come back.
  useEffect(() => { if (!during) return undefined; set((f) => pause(f, Date.now())); return () => set((f) => resume(f, Date.now())); }, [during, set]);
  const choose = (next: Where | null) => { point.choose(next); setPicked([]); setFeel(null); setHow(null); setAct(null); };
  const sign = strongest(picked), spot = where && (sign || feel) ? newSpot({ ...where, side: sided(where.place) ? where.side : undefined, feel: sign ? 'wait' : feel!, signs: picked, how: how ?? (sign || feel === 'hurts' ? 'swap' : 'light') }) : null, mine = where ? yourPlace(where) : '', all = sign?.waits === 'all';
  const stage: Scene = { ...STAND, title: where ? titlePlace(where) : 'Point to it', line: where ? undefined : during ? 'Put the weight down first. Your place is kept.' : 'Drag to turn them around.', face: point.face, near: step > 0, marks: where ? [{ ...where, on: true }] : [] };
  const foot = (label: string, onPress: () => void, off = false, stop = false) => <Buttons>{step ? <Button kind="quiet" fill={!roomy} testID="sore-back" label="Back" onPress={() => setStep(step - 1)} /> : null}<Button fill testID="sore-next" kind={stop ? 'stop' : 'main'} label={label} disabled={off} onPress={onPress} /></Buttons>;
  const help = <Doors list={[{ id: 'sore-help', title: 'Chest pain or feeling faint?', sub: 'Or trouble breathing. Get help now.', care: true, onPress: () => go('get-help') }]} />;
  const which = where && sided(where.place) ? <Words label="Which side" testID="side" options={sidesOf} value={where.side ?? 'both'} onChange={(x) => point.choose({ ...where, side: x === 'both' ? undefined : x })} /> : null;

  if (step === 0 || !where) {
    const quick = during ? places.filter((x) => leans(id, x) === 2).slice(0, 5) : [];
    return <Board testID="sore" title={during ? 'Stop for a moment. Where is it?' : 'Where is it?'} line={where ? titlePlace(where) : 'Tap the person, or pick it by name.'} scene={stage} acts={{ point: choose, turned: point.turned }}
      under={<View style={{ marginHorizontal: size.gutter }}>{where && which ? which : <Words label="Side of the body" testID="side-of" options={views} value={point.side} onChange={point.setSide} />}</View>} foot={foot(where ? 'Next' : 'Point to it first', () => setStep(1), !where)}>
      {quick.length ? <Part title={`${nameOf(id)} uses these`}><Chips label="Likely places">{quick.map((x) => <Chip key={x} role="radio" testID={`quick-${x}`} label={shortName(x)} on={where?.place === x} onPress={() => choose({ place: x })} />)}</Chips></Part> : null}
      <Part title="By name"><Doors list={places.map((x) => ({ id: `place-${x}`, title: shortName(x), onPress: () => choose({ place: x }) }))} /></Part>{help}
    </Board>;
  }
  if (step === 1) {
    const toggle = (x: string) => { setFeel(null); setPicked(picked.includes(x) ? picked.filter((y) => y !== x) : [...picked, x]); };
    const next = () => { if (sign && all) { set((f) => putAway(addSpot(f, spot!), { from: 'sign', items: picked }, Date.now())); back(); home(s.nav.tab); go('get-help', { sign: sign.id, now: '1' }); return; } setSeen(0); setStep(2); };
    return <Board testID="sore" start="half" title="What is it like?" scene={stage} foot={foot(all ? 'Get help' : 'Next', next, !sign && !feel, !!sign)} under={which ? <View style={{ marginHorizontal: size.gutter }}>{which}</View> : undefined}>
      <Choices label="What it is like">{([['sore', 'Sore or stiff', 'Like the day after a workout'], ['hurts', 'It hurts when I use it', 'Or it aches and won’t settle']] as const).map(([x, name, sub]) => <Choice key={x} testID={`feel-${x}`} title={name} sub={sub} on={feel === x} onPress={() => { setPicked([]); setFeel(x); setHow(null); setAct(null); }} />)}</Choices>
      <Part title="Or is it any of these?"><Choices label="Warning signs">{signsFor(where.place).map((x) => <Choice many key={x.id} testID={`sign-${x.id}`} title={x.name} on={picked.includes(x.id)} onPress={() => toggle(x.id)} />)}</Choices></Part>{help}
    </Board>;
  }
  if (!spot) return null;
  if (during) {
    const live = s.live!, m = live.moves[live.at], swap = m ? insteadOf(addSpot(s, spot), m.id, live.moves.map((x) => x.id)) : null, logged = countSets(doneMoves(live)), name = m ? nameOf(m.id) : '', touches = !!m && leans(m.id, spot.place) > 0, chosen = act ?? (spot.feel === 'sore' ? (m && live.draft.load ? 'light' : 'stay') : swap && !sign ? 'swap' : 'skip');
    const done = () => {
      const words = chosen === 'swap' ? `${nameOf(swap!)} instead of ${name}.` : chosen === 'light' ? `${name} is lighter now.` : chosen === 'stay' ? 'Back to your set.' : `Skipped ${name}.`, save = (f: Facts) => settleLive(addSpot(f, spot)), make = chosen === 'swap' ? (f: Facts) => swapNow(f, swap!) : chosen === 'light' ? (f: Facts) => lighterNow(f) : chosen === 'skip' ? skipMove : (f: Facts) => f;
      if (chosen === 'end') { set((f) => resume(addSpot(f, spot), Date.now())); finish(); return; } back(); change(words, (f) => make(save(resume(f, Date.now()))));
    };
    const rows: [typeof chosen, string, string][] = [...(swap && !sign ? [['swap', `Do ${nameOf(swap).toLowerCase()} instead`, `Leaves ${mine} alone`] as [typeof chosen, string, string]] : []), ...(spot.feel === 'sore' ? [...(live.draft.load ? [['light', 'Make it lighter', 'For the sets you have left'] as [typeof chosen, string, string]] : []), ['stay', 'Go back to this set', 'If it eased when you stopped'] as [typeof chosen, string, string]] : []), ['skip', `Skip ${name.toLowerCase()}`, 'Keep the rest of the workout'], ['end', 'Finish here', logged ? `${plural(logged, 'set')} saved` : 'Nothing logged yet, so nothing is saved']];
    return <Board testID="sore" start="half" title="What now?" line={sign ? undefined : touches ? `${name} leans on ${mine}. Pain isn’t something to push through.` : `${name} doesn’t ask much of ${mine}, but you know best.`} scene={chosen === 'swap' && swap ? { id: swap, title: nameOf(swap), line: `Leaves ${mine} alone` } : stage} foot={foot(chosen === 'end' ? 'Finish here' : chosen === 'stay' ? 'Back to the set' : 'Keep going', done)}>
      {sign ? <Steps tone="stop" of={sign.steps} /> : null}<Choices label="What now">{rows.map(([x, a, b]) => <Choice key={x} testID={`now-${x}`} title={a} sub={b} on={chosen === x} onPress={() => setAct(x)} />)}</Choices>{help}
    </Board>;
  }
  const after = addSpot(s, spot), w = s.live ? undefined : todays(s), now = todays(after), open = w && !w.done && now && !s.profile.onHold ? w : undefined, lines = open ? around(open.moves, now!.moves) : [], touched = lines.filter((x) => x.kind !== 'same'), rest = lines.filter((x) => x.kind === 'same'), later = after.workouts.filter((x) => x.id !== w?.id && keptOf(after).changes.some((c) => c.workout === x.id)), shown = touched[Math.min(seen, touched.length - 1)], act2 = shown?.now ?? null;
  const ways: { id: How; label: string }[] = [...(spot.feel === 'sore' ? [{ id: 'light' as How, label: 'Lighter' }] : []), { id: 'swap', label: 'Swap' }, { id: 'out', label: 'Take out' }];
  return <Board testID="sore" start="half" title={`Going easy on ${mine}`} line={open && touched.length ? `What changes in ${open.name.toLowerCase()} today` : open ? 'Nothing today leans on it. Your workout stays as it is.' : 'We’ll plan around it from here.'}
    scene={act2 && !sign ? { id: act2.id, title: nameOf(act2.id), line: shown.kind === 'swap' ? `Instead of ${nameOf(shown.was.id).toLowerCase()}` : sayMove(act2, s.profile.units) } : stage} acts={{ walk: act2 && touched.length > 1 ? (by) => setSeen((seen + by + touched.length) % touched.length) : undefined }}
    foot={foot(open && touched.length ? 'Change today' : 'Save', () => { back(); home('today'); change(open && touched.length ? `Today goes easy on ${mine}.` : `We’ll go easy on ${mine}.`, (f) => addSpot(f, spot)); })}>
    {sign ? <><Steps tone="stop" of={sign.steps} /><Txt tone="soft">{`Until someone has looked at it, we’ll leave ${mine} alone. The rest of your plan stays open.`}</Txt></> : null}
    {open && touched.length ? <View><Words label="How to change it" testID="how" options={ways} value={spot.how} onChange={(x) => { setSeen(0); setHow(x); }} /><Lines>{touched.map((x, i) => <Turn key={x.was.key} line={x} on={x === shown} onPress={() => setSeen(i)} />)}</Lines>{rest.length ? <Txt tone="soft">{`${listed(rest.map((x) => nameOf(x.was.id)))} ${rest.length > 1 ? 'stay' : 'stays'} as planned.`}</Txt> : null}</View> : null}
    <Part title="After today">{later.length ? <Txt>{later.length > 1 ? `${later.length} workouts after today change too.` : `${longDay(later[0].date)} changes too.`}</Txt> : null}
      <Txt tone="soft">{spot.feel === 'sore' ? `If you say nothing, this is gone by ${longDay(addDays(spot.since, FADES))}.` : spot.feel === 'hurts' ? `We’ll ask how it feels on ${longDay(spot.ask)}. As it gets better, movements come back a few at a time, lighter first.` : 'When you’ve been seen, tell us what they said. Movements come back from there.'}</Txt></Part>
  </Board>;
}

/* ---------------- one sore spot over time ---------------- */
const subs: Record<Answer, string> = { gone: 'Movements come back', better: 'A few come back, lighter', same: 'Keep leaving it alone', worse: 'Stop, and see who can look at it', again: 'Leave it alone, and ask me in a few days' };
export function SpotPage({ p }: { p: Params }) {
  const { s, go, back, change } = useForm(), styles = useStyles(), [said, setSaid] = useState<Answer | null>(null), [again, setAgain] = useState(false), [all, setAll] = useState(false), [seen, setSeen] = useState<string | null>(null), kept = keptOf(s), spot = kept.sore.find((x) => x.id === p.spot);
  if (!spot) return <Board testID="spot" title="Nothing here any more" line="This spot has settled." scene={{ ...STAND, title: 'All clear' }} foot={<Button label="Body and health" onPress={back} />} />;
  const mine = yourPlace(spot), asks = again || due(spot), changed = kept.changes.filter((c) => c.now?.why?.includes(mine) || leftOutBy(spot, c.was.id)).filter((c, i, list) => list.findIndex((x) => x.was.id === c.was.id) === i), planned = new Set(changed.map((c) => c.was.id)), also = movements.filter((m) => leftOutBy(spot, m.id) && !planned.has(m.id)), sign = strongest(spot.signs ?? []), list: Answer[] = spot.feel === 'careful' ? ['gone', 'same', 'again', 'worse'] : ['gone', 'better', 'same', 'worse'], wait = spot.feel === 'wait';
  const save = () => {
    if (!said) return; setAgain(false); if (said === 'worse') { change(`We’ll leave ${mine} alone.`, (f) => answerSpot(f, spot, said)); setSaid(null); return; }
    const over = said !== 'same' && said !== 'again' && (spot.feel === 'sore' || spot.feel === 'careful' || (spot.stage === 2 && said === 'gone')); if (over) back(); else setSaid(null);
    change(over ? `Good. Everything for ${mine} is back.` : said === 'same' ? (spot.feel === 'careful' ? 'Noted. We’ll keep it gentle there.' : `Noted. We’ll ask again on ${longDay(addDays(TODAY, ASK.hurts))}.`) : said === 'again' ? `We’ll leave ${mine} alone.` : said === 'gone' ? 'Good. Movements are back, lighter at first.' : 'Good. A few movements are back, lighter.', (f) => answerSpot(f, spot, said));
  };
  const face = turnTo[facingOf(spot)], look = seen ? changed.find((c) => c.key === seen) : undefined;
  return <Board testID="spot" start="half" title={asks && !wait ? `How is ${mine} today?` : titlePlace(spot)} line={`${spotLine(spot)}. ${spot.since === TODAY ? '' : `Since ${longDay(spot.since)}, ${shortDate(spot.since)}.`}`.trim()}
    scene={look?.now ? { id: look.now.id, title: nameOf(look.now.id), line: look.now.id === look.was.id ? 'Lighter for now' : `For now, not ${nameOf(look.was.id).toLowerCase()}` } : { ...STAND, title: titlePlace(spot), face, near: true, marks: [{ place: spot.place, side: spot.side, on: true }] }}
    foot={wait ? <Button testID="been-seen" label="I’ve been seen" onPress={() => go('seen', { spot: spot.id })} /> : !asks ? <Button kind="quiet" testID="ask-again" label="It changed" onPress={() => setAgain(true)} /> : <Button testID="save-answer" label={said ? 'Save' : 'Pick how it is first'} disabled={!said} onPress={save} />}>
    {wait ? <Part title={sign?.urgency === 'today' ? 'See someone today' : 'See someone about this'}>{sign ? <Steps tone="stop" of={sign.steps} /> : <Txt>{`You told us ${mine} may be getting worse. Have a doctor or physical therapist look at it before you train it again.`}</Txt>}</Part>
      : asks ? <>{long(spot) ? <Note kind="care" icon="shield-check">{`Two weeks is long enough to ask. If ${mine} isn’t getting better, have a doctor or physical therapist look at it.`}</Note> : null}<Choices label="How it is">{list.map((x) => <Choice key={x} testID={`is-${x}`} title={answerWord[x]} sub={spot.feel === 'careful' && x === 'same' ? 'Keep it gentle there' : spot.feel === 'careful' && x === 'gone' ? 'Stop being careful with it' : subs[x]} on={said === x} onPress={() => setSaid(x)} />)}</Choices></>
      : <Txt tone="soft">{`We’ll ask again on ${longDay(spot.ask)}, ${shortDate(spot.ask)}.`}</Txt>}
    <Part title={spot.stage ? 'Coming back' : spot.feel === 'careful' ? 'What we don’t suggest' : 'What we’re leaving alone'}>
      <Txt tone="soft">{spot.stage === 2 ? 'Everything is back, a little lighter. When it still feels fine, your usual weights return.' : spot.stage ? 'What asks a little of it is back, lighter. What leans on it hard can wait.' : spot.feel === 'careful' ? `Harder movements that lean on ${mine}. You can still choose them yourself.` : `These lean on ${mine}. They come back a few at a time.`}</Txt>
      {changed.length ? <Lines>{changed.map((c) => <Turn key={c.key} line={{ was: c.was, now: c.now, kind: !c.now ? 'out' : c.now.id === c.was.id ? 'light' : 'swap' }} on={seen === c.key} onPress={() => setSeen(seen === c.key ? null : c.key)} />)}</Lines> : <Txt>Nothing in your plan had to change.</Txt>}
      {also.length ? <><Button small kind="plain" label={all ? 'Hide the rest' : `${plural(also.length, changed.length ? 'other movement' : 'movement')} we won’t suggest`} icon={all ? 'chevron-up' : 'chevron-down'} onPress={() => setAll(!all)} style={styles.start} />{all ? <Txt tone="soft">{`${listed(also.map((m) => m.name))}.`}</Txt> : null}</> : null}</Part>
    {spot.log.length ? <Part title="What you’ve told us">{spot.log.map((x, i) => <View key={`${x.date}-${i}`} accessible style={styles.told}><Txt tone="soft" style={styles.when}>{sayDay(x.date)}</Txt><Txt role="bodyStrong" style={styles.grow}>{x.word}</Txt></View>)}</Part> : null}
    {wait ? null : <Button kind="quiet" testID="drop-spot" label={spot.feel === 'careful' ? 'It’s fine now' : 'It’s fine. Put everything back'} onPress={() => { back(); change(`Everything for your ${sayPlace(spot).replace('your ', '')} is back.`, (f) => dropSpot(f, spot.id)); }} />}
  </Board>;
}

/* ---------------- not feeling well, and coming back ---------------- */
type Why = 'sleep' | 'worn' | 'ill' | 'life' | 'fever'; type Way = 'ease' | 'light' | 'move' | 'rest' | 'break' | 'end';
const whys: readonly [Why, string][] = [['sleep', 'I slept badly'], ['worn', 'I’m worn out'], ['ill', 'I have a cold or feel sick'], ['fever', 'I have a fever'], ['life', 'It’s a hard time right now']], best: Record<Why, Way> = { sleep: 'light', worn: 'move', ill: 'break', fever: 'break', life: 'rest' };
export function Unwell({ p }: { p: Params }) { const { s } = useForm(); return keptOf(s).away || p.back ? <Return /> : <Ask p={p} />; }
function Ask({ p }: { p: Params }) {
  const { s, go, back, home, change } = useForm(), { finish } = useWorkout(), [why, setWhy] = useState<Why | null>((p.why as Why) ?? null), [way, setWay] = useState<Way | null>(null), [step, setStep] = useState(p.why ? 1 : 0), { roomy } = useLook();
  const w = todays(s), open = w && !w.done && !s.live && !s.profile.onHold ? w : undefined, live = s.live, next = addDays(TODAY, 1), there = workoutOn(s, next), logged = live ? countSets(doneMoves(live)) : 0, sick = why === 'fever' || why === 'ill', fever = why === 'fever', lighter = open ? lighten(s, open.id).workouts.find((x) => x.id === open.id)! : undefined;
  const ways: [Way, string, string][] = [
    ...(live && !fever ? [['ease', 'Make the rest lighter', 'Less weight, fewer sets'] as [Way, string, string]] : []), ...(live ? [['end', 'Finish here', logged ? `${plural(logged, 'set')} saved. That counts` : 'Nothing logged yet, so nothing is saved'] as [Way, string, string]] : []),
    ...(open && !fever ? [['light', 'Make today lighter', `${lighter!.minutes} minutes, less weight, fewer sets`] as [Way, string, string], ['move', 'Do it tomorrow', there ? `Changes places with ${there.name}` : `${longDay(next)} is free`] as [Way, string, string]] : []),
    ...(open ? [['rest', 'Rest today', 'This one is let go. Nothing to make up'] as [Way, string, string]] : []), ['break', 'Take a few days off', 'Your plan waits until you say you’re ready']];
  const wanted = why ? best[why] : null, chosen = way && ways.some(([x]) => x === way) ? way : live ? (sick || why === 'life' ? 'end' : 'ease') : ways.some(([x]) => x === wanted) ? wanted! : 'break', label: Record<Way, string> = { ease: 'Make it lighter', light: 'Make it lighter', move: 'Do it tomorrow', rest: 'Rest today', break: 'Start my break', end: 'Finish here' };
  const act = () => {
    const words = why === 'ill' ? 'sick' : why ?? 'rest', leave = (text: string, make: (f: Facts) => Facts) => { back(); home('today'); change(text, make); };
    if (chosen === 'end') { finish(); return; } if (chosen === 'ease') { home(s.nav.tab); go('workout'); change('The rest is lighter now.', (f) => easeLive(resume(f, Date.now()))); return; }
    if (chosen === 'break') { leave(logged ? `${plural(logged, 'set')} saved. Rest up.` : 'Your plan is waiting. Rest up.', (f) => goAway(finishWorkout(f, Date.now()), words, sick)); return; } if (!open) return;
    if (chosen === 'light') leave('Today is lighter now.', (f) => lighten(f, open.id)); else if (chosen === 'move') leave(`${open.name} is now tomorrow.`, (f) => tomorrow(f, open.id)); else leave('Rest up. Today is free.', (f) => letGo(f, open.id));
  };
  const help = <Doors list={[{ id: 'unwell-help', title: 'Chest pain or feeling faint?', sub: 'Or trouble breathing. Get help now.', care: true, onPress: () => go('get-help') }]} />, SIT: Scene = { id: 'sit-to-stand', pose: 'settles', title: 'Take a seat', line: live ? 'What you’ve done is kept.' : 'Missing a day costs you nothing.' };
  if (!step) return <Board testID="unwell" start="half" title="How do you feel?" scene={SIT} foot={<Button testID="unwell-do" label="Next" disabled={!why} onPress={() => setStep(1)} />}><Choices label="How you feel">{whys.map(([id, name]) => <Choice key={id} testID={`why-${id}`} title={name} on={why === id} onPress={() => { setWhy(id); setWay(null); }} />)}</Choices>{help}</Board>;
  // What the lighter day looks like is done on the stage while someone decides.
  const first = chosen === 'light' && lighter ? lighter.moves[0] : null;
  return <Board testID="unwell" start="half" title="What feels right?" scene={first ? { id: first.id, title: `${lighter!.minutes} minutes`, line: `${nameOf(first.id)}, ${sayMove(first, s.profile.units)}` } : { ...SIT, title: chosen === 'move' ? longDay(next) : chosen === 'end' ? 'That’s enough' : 'Rest up', line: ways.find(([x]) => x === chosen)?.[2] }}
    foot={<Buttons><Button kind="quiet" fill={!roomy} label="Back" testID="unwell-back" onPress={() => setStep(0)} /><Button fill testID="unwell-do" label={label[chosen]} onPress={act} /></Buttons>}>
    {fever ? <Steps tone="stop" of={signById('fever')!.steps} /> : null}<Choices label="What feels right">{ways.map(([id, name, sub]) => <Choice key={id} testID={`way-${id}`} title={name} sub={sub} on={chosen === id} onPress={() => setWay(id)} />)}</Choices>{help}
  </Board>;
}
/** After a break, said or not: when to start, how gently, and the first workout back done for you to see. */
function Return() {
  const { s, go, back, home, change } = useForm(), { roomy } = useLook(), { away } = keptOf(s), off = Math.max(away ? daysBetween(away.since, TODAY) : 0, daysOff(s)), ill = !!away?.ill, [day, setDay] = useState<'0' | '1' | '2'>('1'), [pace, setPace] = useState<Pace>('easy');
  const date = addDays(TODAY, Number(day)), one = comeBack(s, date, pace, off).workouts.filter((w) => !w.done && w.date >= date).sort((a, b) => a.date.localeCompare(b.date))[0], n = stepsBack(off, pace).length, { at, pick, walk } = useWalk(one?.moves.length ?? 0), m = one?.moves[at], dayWord = (i: number) => longDay(addDays(TODAY, i)).slice(0, roomy ? 3 : undefined);
  const paces: { id: Pace; label: string }[] = [{ id: 'easier', label: 'Extra easy' }, { id: 'easy', label: 'Easy' }, ...(ill ? [] : [{ id: 'same' as Pace, label: 'As before' }])];
  return <Board testID="come-back" start="half" title="Ready to come back?" line={away ? `${daysBetween(away.since, TODAY) ? `Resting since ${longDay(away.since)}.` : 'Your break started today.'} No hurry.` : `${plural(off, 'day')} since your last workout. That’s fine.`}
    scene={m ? { id: m.id, title: nameOf(m.id), line: sayMove(m, s.profile.units) } : { ...STAND, title: 'Good to see you' }} acts={{ walk }}
    foot={<Buttons>{away && !roomy ? <Button fill kind="quiet" testID="stay-away" label="Not yet" onPress={back} /> : null}<Button fill testID="come-back-do" label={one ? `Start ${day === '0' ? 'today' : longDay(date)}` : 'I’m back'} onPress={() => { back(); home('today'); change('Welcome back. Your plan is on again.', (f) => comeBack(f, date, pace, off)); }} /></Buttons>}>
    {away?.why === 'fever' ? <Note kind="care" icon="shield-check">Wait until the fever is gone. Give it a full day without one before you train.</Note> : null}
    {one ? <><Part title="When?"><Words label="First day back" testID="back-day" options={[{ id: '0', label: 'Today' }, { id: '1', label: dayWord(1) }, { id: '2', label: dayWord(2) }]} value={day} onChange={setDay} /></Part>
      <Part title="How gently?"><Words label="How gently" testID="pace" options={paces} value={pace} onChange={setPace} /><Txt tone="soft">{n ? `${n === 1 ? 'The first workout is' : `The first ${['', 'one', 'two', 'three', 'four'][n]} are`} lighter, with fewer sets. Then your usual weights return.` : 'Your usual weights and sets, from the start.'}</Txt></Part>
      <Part title={one.name}><View style={{ marginHorizontal: -size.gutter }}><Lineup testID="first-back" label="Your first workout back" ids={one.moves.map((x) => x.id)} at={at} onPick={pick} /></View></Part></> : <Txt>Nothing is planned yet. Add a workout from your week when you’re ready.</Txt>}
    <Doors list={[{ id: 'return-help', title: 'Still not right?', sub: 'When to talk to a doctor', onPress: () => go('get-help') }]} />
  </Board>;
}
const useStyles = makeStyles(({ roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start', paddingHorizontal: 0 }, turn: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button, paddingVertical: space.s8 }, two: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, was: sizes.off,
  told: { flexDirection: roomy ? 'column' : 'row', gap: roomy ? 0 : space.s12 }, when: sizes.when,
}));
