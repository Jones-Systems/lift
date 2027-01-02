// Body and health: point at what is sore, and each spot is a row with its days as marks. Everything else about the body is one step away.
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { muscles } from '../../movements/data/muscles';
import type { Muscle } from '../../movements/contract';
import { movements } from '../../movements/data/movements';
import { useCallFirst } from '../../whole/areas/body/Help';
import { Figure, type Where } from '../../whole/areas/body/Figure';
import { readIds, reads, usual, type ReadId } from '../../whole/areas/body/numbers';
import { addSpot, answerSpot, answerWord, dropSpot, due, feelWord, keep, keptOf, long, newSpot, putAway, quietFor, settle, settleLive, type Answer } from '../../whole/areas/body/plan';
import { signById, signs, signsFor, strongest, urgencyTitle, wholeBody } from '../../whole/areas/body/signs';
import { FADES, insteadOf, leans, leftOutBy, limitIds, limits, limitWord, placeName, places, sayLimit, sayPlace, sided, soreSpots, titlePlace, yourPlace, type LimitId, type LimitWord, type Place, type Side, type Spot } from '../../whole/core/care';
import { addDays, daysBetween, longDay, sayDay, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { countSets, doneMoves, lighterNow, nameOf, pause, plural, resume, skipMove, swapNow, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Params, PlannedMove } from '../../whole/core/types';
import { keepsWeight, sayBody, weightsOf } from '../../whole/core/weights';
import { Button, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { wash } from '../shared/tokens';
import { useGlance, useOpen } from './glance';
import { Aside, Main, Next, Numbered, OnOff, Opens, Picks, Title, Type } from './more';
import { Act, Band, Big, Flat, Link, Part, Sets, Steady, Unfold, Words } from './parts';
import { gutter, sizes } from './tokens';

/* ---------------- everything about the body ---------------- */

/** What needs an answer now. Nothing when all is well. */
function Now() {
  const { s } = useForm(), open = useOpen(), kept = keptOf(s);
  if (s.profile.onHold) return <Opens testID="see-hold" big title="Your workouts are waiting" sub="See someone first, then tell us what they said" onPress={() => open('safety')} />;
  if (kept.away) return <Opens testID="see-away" big title="You’re taking a break" sub="Come back when you’re ready" onPress={() => open('unwell')} />;
  return quietFor(s) && !soreSpots(s).some(due) ? <Opens testID="start-again" big title="Ready to start again?" sub={`${quietFor(s)} days off is fine. We’ll ease you in.`} onPress={() => open('unwell', { back: '1' })} /> : null;
}
export function Body({ p }: { p: Params }) {
  const { s } = useForm(), open = useOpen(), styles = useStyles(), { short } = useLook(), [where, setWhere] = useState<Where | null>(null), kept = keptOf(s), spots = soreSpots(s), known = where && spots.find((x) => x.place === where.place && x.side === where.side), [row, setRow] = useState<string | null>(p.spot ?? spots.find(due)?.id ?? null), hard = limitIds.filter((x) => limitWord(s, x)).map((x) => limits[x].name.toLowerCase()), weight = keepsWeight(s) ? weightsOf(s)[0] : undefined;
  return <Flat testID="body"><Main><Title>Body and health</Title><Now />
    <View style={styles.figure}><Figure testID="figure" tall={short ? sizes.figShort : sizes.fig} kept={spots} picked={where} onPick={setWhere} /></View>
    <Button testID="tell-sore" kind={where ? 'main' : 'quiet'} label={known ? `See ${yourPlace(known)}` : where ? `Tell us about ${yourPlace(where)}` : 'Something is sore'} onPress={() => { if (known) setRow(known.id); else open('sore', where ? { place: where.place, ...(where.side && { side: where.side }) } : {}); setWhere(null); }} />
    {kept.other ? <Opens testID="other-spot" title="Something else is sore" sub="Show us where, so we can leave it alone" onPress={() => open('sore')} /> : null}
    {spots.length ? <Part title="Going easy on">{spots.map((x) => <SpotRow key={x.id} spot={x} open={row === x.id} land={p.spot === x.id} onOpen={() => setRow(row === x.id ? null : x.id)} />)}</Part> : p.spot ? <Txt tone="soft">That spot has settled. Nothing is left out for it.</Txt> : null}
  </Main>
  <Band><View>
    {s.profile.onHold ? null : <Opens testID="go-unwell" title={kept.away ? 'Come back from your break' : 'I don’t feel well'} sub={kept.away ? 'Lighter at first' : 'Make today lighter, move it, or rest'} onPress={() => open('unwell')} />}
    <Opens testID="go-help" title="When to get help" sub="Chest pain, fainting, trouble breathing" onPress={() => open('get-help')} />
    <Opens testID="go-limits" title="What’s hard for you" sub={[hard.join(', '), kept.avoid && `told to avoid: ${kept.avoid}`].filter(Boolean).join('. ') || 'Nothing set. Like kneeling, or reaching up'} onPress={() => open('limits')} />
    <Opens testID="go-health" title="Health numbers" sub={weight ? `${sayBody(weight.lb, s.profile.units)} on ${shortDate(weight.date)}` : 'Only what you choose to keep'} onPress={() => open('health')} />
    <Opens testID="go-safety" title="Safety questions" sub={s.profile.onHold ? 'Waiting until you’ve been seen' : kept.answers?.some((x) => x !== 'joint') ? 'You were told it’s fine to train' : 'None of them apply to you'} onPress={() => open('safety')} />
  </View></Band></Flat>;
}

/* ---------------- one sore spot ---------------- */

const answers = (x: Spot): Answer[] => (x.feel === 'careful' ? ['gone', 'same', 'again', 'worse'] : ['gone', 'better', 'same', 'worse']);
const meaning: Record<Answer, string> = { gone: 'Movements come back.', better: 'A few movements come back, lighter.', same: 'We keep leaving it alone and ask again.', worse: 'Stop, and have someone look at it.', again: 'We leave it alone and ask again in a few days.' };
export const spotLine = (x: Spot) => (x.feel === 'careful' ? 'An old spot. We keep it gentle' : `${x.stage ? 'Coming back, lighter' : feelWord[x.feel]}. ${daysBetween(x.since, TODAY) ? `Day ${daysBetween(x.since, TODAY) + 1}` : 'Since today'}`);
/** Each day since it began, as a mark. A day someone answered is filled. */
function Days({ spot }: { spot: Spot }) { const styles = useStyles(), n = Math.min(10, daysBetween(spot.since, TODAY) + 1), told = new Set(spot.log.map((x) => x.date)); return <View aria-hidden style={styles.dots}>{Array.from({ length: n }, (_, i) => <View key={i} style={[styles.dot, told.has(addDays(TODAY, i - n + 1)) ? styles.dotTold : styles.dotDay]} />)}</View>; }
function SpotRow({ spot, open, onOpen, land }: { spot: Spot; open: boolean; onOpen: () => void; land: boolean }) {
  const { s, change } = useForm(), go = useOpen(), styles = useStyles(), { narrow } = useLook(), [said, setSaid] = useState<Answer | null>(null), [again, setAgain] = useState(false), [all, setAll] = useState(false), mine = yourPlace(spot), asks = spot.feel !== 'wait' && (again || due(spot)), sign = strongest(spot.signs ?? []);
  const changed = keptOf(s).changes.filter((c) => c.now?.why?.includes(mine) || leftOutBy(spot, c.was.id)).filter((c, i, list) => list.findIndex((x) => x.was.id === c.was.id) === i), also = movements.filter((m) => leftOutBy(spot, m.id) && !changed.some((c) => c.was.id === m.id));
  const save = () => { if (!said) return; setAgain(false); setSaid(null); change(said === 'worse' || said === 'again' ? `We’ll leave ${mine} alone.` : said === 'same' ? 'Noted. We’ll ask again.' : said === 'gone' ? `Good. Movements for ${mine} are back.` : 'Good. A few movements are back, lighter.', (f) => answerSpot(f, spot, said)); };
  return <Opens testID={`spot-${spot.place}`} land={land} title={titlePlace(spot)} sub={spotLine(spot)} end={narrow ? undefined : <Days spot={spot} />} open={open} onPress={onOpen}>
    {spot.feel === 'wait' ? <><Txt role="bodyStrong" tone="stop">{sign ? urgencyTitle[sign.urgency] : 'See someone about this'}</Txt>{sign ? <Numbered of={sign.steps} /> : <Txt>{`You told us ${mine} may be getting worse. Have a doctor or physical therapist look at it before you train it again.`}</Txt>}<Button testID="been-seen" label="I’ve been seen" onPress={() => go('seen', { spot: spot.id })} /></>
      : asks ? <><Txt role="bodyStrong">How is it today?</Txt>{long(spot) ? <Aside>{`Two weeks is long enough to ask. If ${mine} isn’t getting better, have a doctor or physical therapist look at it.`}</Aside> : null}<Words label="How it is today" testID="is" options={answers(spot).map((id) => ({ id, label: answerWord[id] }))} value={said} onChange={setSaid} />{said ? <Txt tone="soft">{spot.feel === 'careful' && said === 'gone' ? 'We stop being careful with it.' : spot.feel === 'careful' && said === 'same' ? 'We keep it gentle there.' : meaning[said]}</Txt> : null}<Button testID="save-answer" label="Save" disabled={!said} onPress={save} /></>
        : <><Txt tone="soft">{`We’ll ask again on ${spot.feel === 'careful' ? shortDate(spot.ask) : longDay(spot.ask)}.`}</Txt><Act testID="ask-again" label="It changed" onPress={() => setAgain(true)} /></>}
    {changed.length ? <View style={styles.list}><Txt role="bodyStrong">{spot.stage ? 'Coming back' : 'What changed in your plan'}</Txt>{changed.map((c) => <Was key={c.key} was={c.was} now={c.now} />)}</View> : null}
    {also.length ? <><Link testID="also" label={all ? 'Hide the rest' : `${plural(also.length, 'movement')} we won’t suggest`} onPress={() => setAll(!all)} />{all ? <Txt tone="soft">{`${listed(also.map((m) => m.name))}.`}</Txt> : null}</> : null}
    {spot.log.length ? <View>{spot.log.map((x, i) => <Txt key={`${x.date}-${i}`} role="meta" tone="soft" digits>{`${sayDay(x.date)}: ${x.word.toLowerCase()}`}</Txt>)}</View> : null}
    {spot.feel === 'wait' ? null : <Link testID="drop-spot" label="It’s fine now. Put everything back" onPress={() => change(`Everything for your ${sayPlace(spot).replace('your ', '')} is back.`, (f) => dropSpot(f, spot.id))} />}
  </Opens>;
}
const listed = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
/** One movement that changed: what stands there now, and what it stands in for. */
export function Was({ was, now }: { was: PlannedMove; now: PlannedMove | null }) {
  const styles = useStyles(), name = nameOf(was.id);
  return <View style={styles.was}><Pic id={now?.id ?? was.id} box={sizes.picSmall} plain playing={!!now} /><View style={styles.grow}><Txt role="bodyStrong" tone={now ? 'ink' : 'soft'}>{now ? nameOf(now.id) : name}</Txt><Txt role="meta" tone="soft">{!now ? 'Left out for now' : now.id === was.id ? 'Lighter for now' : `Instead of ${name.toLowerCase()}`}</Txt>{now ? <Sets id={now.id} sets={now.sets} find={now.find} kinds="plan" box="small" /> : null}</View></View>;
}

/* ---------------- something is sore ---------------- */

const chipName = (x: Place) => (x in muscles ? muscles[x as Muscle].short : placeName(x)), likely = (id: string): Place[] => places.filter((x) => leans(id, x) === 2).slice(0, 5);
type Act0 = 'swap' | 'skip' | 'light' | 'stay' | 'end';
export function Sore({ p }: { p: Params }) {
  const { s, back, home, set, change } = useForm(), open = useOpen(), { finish } = useWorkout(), { floor } = useGlance(), styles = useStyles(), { short } = useLook(), during = p.from === 'workout' && !!s.live, given = p.place && places.includes(p.place as Place) ? { place: p.place as Place, side: (p.side || undefined) as Side | undefined } : null;
  const [where, setWhere] = useState<Where | null>(given), [step, setStep] = useState(given ? 1 : 0), [picked, setPicked] = useState<string[]>([]), [feel, setFeel] = useState<'sore' | 'hurts' | null>((p.feel as 'sore') ?? null), [how, setHow] = useState<Spot['how'] | null>(null), [names, setNames] = useState(false), [act, setAct] = useState<Act0 | null>(null);
  // The workout's clock stops while someone decides, and goes on when they come back.
  useEffect(() => { if (!during) return undefined; set((f) => pause(f, Date.now())); return () => set((f) => resume(f, Date.now())); }, [during, set]);
  const sign = strongest(picked), all = sign?.waits === 'all', spot = where && (sign || feel) ? newSpot({ ...where, side: sided(where.place) ? where.side : undefined, feel: sign ? 'wait' : feel!, signs: picked, how: how ?? (sign || feel === 'hurts' ? 'swap' : 'light') }) : null, mine = where ? yourPlace(where) : '', choose = (next: Where) => { setWhere(next); setPicked([]); setFeel(null); setHow(null); setAct(null); };
  const help = <Opens testID="sore-help" title="Chest pain or feeling faint?" sub="Or trouble breathing. Get help now" onPress={() => open('get-help')} />, page = (title: string, sub: string | undefined, body: React.ReactNode, foot: React.ReactNode) => <Flat key={step} testID="sore" floor={floor} foot={foot}><Main><Title sub={sub}>{title}</Title>{body}{help}</Main></Flat>;
  if (!step || !where) { const quick = during ? likely(p.id ?? '') : []; return page(during ? 'Stop for a moment' : 'Where is it?', during ? 'Put the weight down. Your place is kept.' : 'Tap the spot, or pick it by name.', <>
    {quick.length ? <View><Txt role="meta" tone="soft">{`${nameOf(p.id ?? '')} uses these`}</Txt><Words label="Likely places" testID="quick" options={quick.map((id) => ({ id, label: chipName(id) }))} value={where?.place ?? null} onChange={(place) => choose({ place })} /></View> : null}
    <View style={styles.figure}><Figure testID="figure" tall={short ? sizes.figShort : sizes.fig} picked={where} kept={soreSpots(s)} onPick={choose} /></View>
    {where && sided(where.place) ? <Which where={where} onPick={setWhere} /> : null}
    <Link testID="by-name" label={names ? 'Hide the names' : 'Pick it by name'} onPress={() => setNames(!names)} /><Unfold open={names}><Words label="Places on the body" testID="place" options={places.map((id) => ({ id, label: chipName(id) }))} value={where?.place ?? null} onChange={(place) => choose({ place })} /></Unfold>
  </>, where ? <Next testID="sore-next" label={`Next: ${titlePlace(where).toLowerCase()}`} onPress={() => setStep(1)} /> : null); }
  if (step === 1) { const next = () => { if (sign && all) { set((f) => putAway(addSpot(f, spot!), { from: 'sign', items: picked }, Date.now())); back(); home(s.nav.tab); open('get-help', { sign: sign.id, now: '1' }); return; } setStep(2); };
    return page('What is it like?', titlePlace(where), <>{sided(where.place) ? <Which where={where} onPick={setWhere} /> : null}<Part title="First, any of these?"><Picks many label="Warning signs" testID="sign" options={signsFor(where.place).map((x) => ({ id: x.id, title: x.name }))} value={picked} onChange={(x) => { setFeel(null); setPicked(picked.includes(x) ? picked.filter((y) => y !== x) : [...picked, x]); }} /></Part>
      <Part title="None of those"><Picks label="What it is like" testID="feel" options={[{ id: 'sore', title: 'Sore or stiff', sub: 'Like the day after a workout' }, { id: 'hurts', title: 'It hurts when I use it', sub: 'Or it aches and won’t settle' }]} value={feel} onChange={(x) => { setPicked([]); setFeel(x as 'sore'); setHow(null); setAct(null); }} /></Part></>,
    <Next onBack={() => setStep(0)} testID="sore-next" kind={all ? 'stop' : 'main'} label={all ? 'Get help' : 'Next'} disabled={!sign && !feel} onPress={next} />); }
  if (!spot) return null;
  if (during) {
    const m = s.live!.moves[s.live!.at], swap = m ? insteadOf(addSpot(s, spot), m.id, s.live!.moves.map((x) => x.id)) : null, logged = countSets(doneMoves(s.live!)), name = m ? nameOf(m.id) : '', chosen = act ?? (spot.feel === 'sore' ? (m && s.live!.draft.load ? 'light' : 'stay') : swap && !sign ? 'swap' : 'skip');
    const done = () => { if (chosen === 'end') { set((f) => resume(addSpot(f, spot), Date.now())); finish(); return; } const save = (f: Facts) => settleLive(addSpot(resume(f, Date.now()), spot)); back(); change(chosen === 'swap' ? `${nameOf(swap!)} instead of ${name}.` : chosen === 'light' ? `${name} is lighter now.` : chosen === 'stay' ? 'Back to your set.' : `Skipped ${name}.`, (f) => (chosen === 'swap' ? swapNow(save(f), swap!) : chosen === 'light' ? lighterNow(save(f)) : chosen === 'skip' ? skipMove(save(f)) : save(f))); };
    const ways = [...(swap && !sign ? [{ id: 'swap', title: nameOf(swap), sub: `Instead. It leaves ${mine} alone`, left: <Pic id={swap} box={sizes.picSmall} plain /> }] : []), ...(spot.feel === 'sore' ? [...(s.live!.draft.load ? [{ id: 'light', title: 'Make it lighter', sub: 'For the sets you have left' }] : []), { id: 'stay', title: 'Go back to this set', sub: 'If it eased when you stopped' }] : []), { id: 'skip', title: `Skip ${name.toLowerCase()}`, sub: 'Keep the rest of the workout' }, { id: 'end', title: 'Finish here', sub: logged ? `${plural(logged, 'set')} saved` : 'Nothing logged yet, so nothing is saved' }];
    return page('What now?', sign ? undefined : m && leans(m.id, spot.place) ? `${name} leans on ${mine}. Pain isn’t something to push through.` : `${name} doesn’t ask much of ${mine}, but you know best.`, <>{sign ? <Numbered of={sign.steps} /> : null}<Picks label="What to do now" testID="now" options={ways} value={chosen} onChange={(x) => setAct(x as Act0)} /></>, <Next onBack={() => setStep(1)} testID="sore-next" label={chosen === 'end' ? 'Finish here' : chosen === 'stay' ? 'Back to the set' : 'Keep going'} onPress={done} />);
  }
  const after = addSpot(s, spot), w = s.live ? undefined : todays(s), now = todays(after), on = w && !w.done && now && !s.profile.onHold ? w : undefined, lines = on ? on.moves.map((m) => ({ was: m, now: now!.moves.find((y) => y.key === m.key) ?? null })) : [], touched = lines.filter((x) => JSON.stringify([x.now?.id, x.now?.sets]) !== JSON.stringify([x.was.id, x.was.sets])), rest = lines.filter((x) => !touched.includes(x)), later = after.workouts.filter((x) => x.id !== w?.id && keptOf(after).changes.some((c) => c.workout === x.id));
  const save = () => { back(); home('today'); change(on && touched.length ? `Today goes easy on ${mine}.` : `We’ll go easy on ${mine}.`, (f) => addSpot(f, spot)); };
  return page(`Going easy on ${mine}`, sign ? undefined : on && touched.length ? 'This is today with that in mind.' : `Nothing today leans on ${mine}.`, <>
    {sign ? <><Numbered of={sign.steps} /><Txt tone="soft">{`Until someone has looked at it, we leave ${mine} alone. The rest of your plan stays open.`}</Txt></> : null}
    {on && touched.length ? <View style={styles.list}><Words label="How to change it" testID="how" options={[...(spot.feel === 'sore' ? [{ id: 'light' as const, label: 'Lighter' }] : []), { id: 'swap' as const, label: 'Swap' }, { id: 'out' as const, label: 'Take out' }]} value={spot.how} onChange={setHow} />{touched.map((x) => <Was key={x.was.key} {...x} />)}{rest.length ? <Txt tone="soft">{`${listed(rest.map((x) => nameOf(x.was.id)))} ${rest.length > 1 ? 'stay' : 'stays'} as planned.`}</Txt> : null}</View> : null}
    <Txt tone="soft">{[later.length ? (later.length > 1 ? `${later.length} workouts after today change too.` : `${longDay(later[0].date)} changes too.`) : '', spot.feel === 'sore' ? `If you say nothing, this is gone by ${longDay(addDays(spot.since, FADES))}.` : spot.feel === 'hurts' ? `We’ll ask how it feels on ${longDay(spot.ask)}. Movements come back a few at a time, lighter first.` : 'When you’ve been seen, tell us what they said.'].filter(Boolean).join(' ')}</Txt>
  </>, <Next onBack={() => setStep(1)} testID="sore-next" label={on && touched.length ? 'Change today' : 'Save'} onPress={save} />);
}
const Which = ({ where, onPick }: { where: Where; onPick: (x: Where) => void }) => <Words label="Which side" testID="side" options={[{ id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }, { id: 'both', label: 'Both' }]} value={where.side ?? 'both'} onChange={(x) => onPick({ ...where, side: x === 'both' ? undefined : (x as Side) })} />;

/* ---------------- what is hard ---------------- */

const says: readonly { id: LimitWord | 'fine'; label: string }[] = [{ id: 'fine', label: 'Fine' }, { id: 'help', label: 'With help' }, { id: 'rather', label: 'I’d rather not' }, { id: 'cant', label: 'I can’t' }];
export function Limits() {
  const { s, change } = useForm(), styles = useStyles(), kept = keptOf(s), [avoid, setAvoid] = useState(kept.avoid), done = avoid.trim() !== kept.avoid;
  const effect = (x: LimitId) => { const word = limitWord(s, x); return word === 'cant' ? 'Left out of your plan. Something else stands there.' : word === 'help' ? `Kept, with ${limits[x].help}.` : word === 'rather' ? 'Swapped and not suggested. You can still choose it.' : null; };
  const say = (x: LimitId, word: LimitWord | 'fine') => { if ((limitWord(s, x) ?? 'fine') !== word) change('Your plan fits that now.', (f) => settle({ ...f, profile: sayLimit(f.profile, x, word === 'fine' ? null : word) }, word === 'rather' ? [x] : [])); };
  return <Flat testID="limits"><Main gap="wide"><Title sub="Your plan works around what you say here. Each change shows in it right away.">What’s hard for you</Title>
    {limitIds.map((x) => <View key={x} testID={`limit-${x}`}><Big as={sizes.name}>{limits[x].name}</Big><Words label={limits[x].name} testID={`limit-${x}`} options={says} value={limitWord(s, x) ?? 'fine'} onChange={(word) => say(x, word)} />{effect(x) ? <Txt role="meta" tone="care">{effect(x)}</Txt> : null}</View>)}
    <View style={styles.list}><Big as={sizes.name}>Told to avoid anything?</Big><Txt tone="soft">By a doctor or therapist. Your words, as they said it.</Txt><Type testID="avoid" label="In your own words" sample="Lifting over my head" value={avoid} onChange={setAvoid} />{done ? <Button small testID="avoid-save" label="Keep this" onPress={() => change('Noted in your words.', (f) => keep(f, { avoid: avoid.trim() }))} style={styles.left} /> : null}{kept.avoid ? <Txt role="meta" tone="soft">Form can’t check your plan against this. Skip anything that goes against it.</Txt> : null}</View>
  </Main></Flat>;
}

/* ---------------- numbers from the phone ---------------- */

const short = (id: ReadId, n: number) => (id === 'sleep' ? `${Math.round(n / 60)}` : id === 'steps' ? `${Math.round(n / 1000)}k` : `${n}`);
export function HealthNumbers({ p }: { p: Params }) {
  const { s, change } = useForm(), open = useOpen(), styles = useStyles(), { width } = useWindowDimensions(), kept = keptOf(s), allowed = !!s.areas.account?.health, on = allowed ? readIds.filter((x) => kept.reads.includes(x)) : [], [choose, setChoose] = useState(p.choose === '1' || !on.length), last = keepsWeight(s) ? weightsOf(s)[0] : undefined, wide = Math.min(sizes.dayMark, (width - gutter * 2) / 7 - space.s4);
  const turn = (x: ReadId, yes: boolean) => { const next = yes ? [...on, x] : on.filter((y) => y !== x); change(yes ? `${reads[x].name} shows here now.` : `Form no longer reads ${reads[x].name.toLowerCase()}.`, (f) => keep({ ...f, areas: { ...f.areas, account: { ...f.areas.account, health: next.length > 0 } } }, { reads: next })); };
  return <Flat testID="health"><Main gap="wide"><Title sub="Only you see these. They never change your plan. How you feel does.">Health numbers</Title>
    <Opens testID="go-weight" big title="Body weight" sub={!keepsWeight(s) ? 'Off' : last ? `${sayBody(last.lb, s.profile.units)} on ${shortDate(last.date)}` : 'Add it if you’d like to'} onPress={() => open('body-weight')} />
    {on.filter((x) => reads[x].days.length).map((x) => { const r = reads[x], days = r.days.slice(-7); return <View key={x} testID={`read-${x}`} style={styles.read}><View style={styles.readHead}><Big as={sizes.name} style={styles.grow}>{r.name}</Big><Txt role="button" digits>{r.say(days[6]).replace(' beats a minute', ' a minute')}</Txt></View>
      <View accessible accessibilityLabel={`${r.name}, the last seven days. ${days.map((n) => r.say(n)).join(', ')}`} style={styles.week}>{days.map((n, i) => { const d = addDays(TODAY, i - 6 - (x === 'steps' ? 1 : 0)); return <View key={d} style={styles.dayOne}><View style={[styles.dayMark, { width: wide, height: wide, borderRadius: wide / 2 }, i === 6 && styles.dayNow]}><Steady to={1.15}><Txt role="bodyStrong" digits tone={i === 6 ? 'onAction' : 'ink'}>{short(x, n)}</Txt></Steady></View><Steady to={1.15}><Txt role="caption" tone="soft">{shortDay(d).slice(0, 3)}</Txt></Steady></View>; })}</View>
      <Txt role="meta" tone="soft" digits>{`${r.sub}. ${usual(x)}.`}</Txt></View>; })}
    {on.length ? <Link testID="choose-reads" label={choose ? 'Hide the choices' : 'Choose what Form can read'} onPress={() => setChoose(!choose)} /> : null}
    {choose ? <Part testID="reads" title="What Form can read"><Txt tone="soft">Your phone asks you too, and you can say no there. Turn one off and Form clears it from here.</Txt><View>{readIds.map((x) => <OnOff key={x} testID={`allow-${x}`} title={reads[x].name} sub={reads[x].sub} on={on.includes(x)} onChange={(yes) => turn(x, yes)} />)}</View></Part> : null}
  </Main></Flat>;
}

/* ---------------- when to get help ---------------- */

const Call = ({ white }: { /** On the red band. */ white?: boolean }) => { const { say } = useForm(), styles = useStyles(); return <Button kind="stop" style={white ? styles.white : undefined} testID="call" label="Call 911" onPress={() => say('This sample doesn’t place calls.')} />; };
export function GetHelp({ p }: { p: Params }) {
  const { s, set } = useForm(), open = useOpen(), styles = useStyles(), first = useCallFirst(), [row, setRow] = useState<string | null>(null), sign = signById(p.sign), abroad = 'Outside the US, call your local emergency number. Don’t drive yourself.';
  const mine = (x: (typeof signs)[number], now?: boolean) => { const all = x.waits === 'all', held = s.profile.onHold && (!!now || all); const call = x.urgency === 'now' || x.urgency === 'help' ? <Call /> : null; return <>{first ? call : null}<Numbered of={x.steps} />{first ? null : call}{held ? <><Aside>Your workouts are put away until you tell us you’ve been seen, even if you feel better. Everything you logged is saved.</Aside><Link testID="to-hold" label="What to ask, and what’s still open" onPress={() => open('safety')} /></> : all ? <Act testID="put-away" tone="stop" label="This is me, now. Put my workouts away" onPress={() => set((f) => putAway(f, { from: 'sign', items: [x.id] }, Date.now()))} /> : x.id === 'fever' ? null : <Act testID="help-where" label="Show us where it is" onPress={() => open('sore')} />}</>; };
  if (sign) return <Flat testID="help-now"><Main><Title>{urgencyTitle[sign.urgency]}</Title>{mine(sign, !!p.now)}</Main></Flat>;
  return <Flat testID="get-help"><Main><Title sub={first ? undefined : abroad}>When to get help</Title>{first ? <Call /> : null}
    <View style={styles.now}><Big as={sizes.name} tone="stop" accessibilityRole="header">Call 911 now for</Big>{wholeBody.map((x) => <Txt key={x} role="bodyStrong">{signById(x)!.name}</Txt>)}{first ? <Txt>{abroad}</Txt> : <Call white />}<Act white testID="happening" tone="stop" label="This is happening to me" onPress={() => open('get-help', { sign: 'heart' })} /></View>
    {([['help', 'Get medical help right away'], ['today', 'See someone today'], ['soon', 'See someone soon']] as const).filter(([of]) => signs.some((x) => x.urgency === of && !x.only)).map(([of, title]) => <Part key={of} title={title}>{signs.filter((x) => x.urgency === of && !x.only).concat(of === 'soon' ? signs.filter((x) => x.id === 'fever') : []).map((x) => <Opens key={x.id} testID={`help-${x.id}`} title={x.id === 'severe' ? 'Sudden or severe pain' : x.id === 'sharp' ? 'New, sharp pain' : x.name.replace('Wakes me', 'Pain that wakes you')} open={row === x.id} onPress={() => setRow(row === x.id ? null : x.id)}>{mine(x)}</Opens>)}</Part>)}
    <Txt tone="soft">Form can’t tell you what’s wrong. It can leave things out until you know.</Txt>
  </Main></Flat>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0, gap: space.s4 }, left: { alignSelf: 'flex-start' }, figure: { marginHorizontal: -space.s4 }, list: { gap: space.s12 }, was: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, dots: { flexDirection: 'row', gap: sizes.markGap }, dot: { ...sizes.setDot }, dotDay: { backgroundColor: wash.glow }, dotTold: { backgroundColor: c.care },
  read: { gap: space.s12 }, readHead: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: space.s8 }, week: { flexDirection: 'row', justifyContent: 'space-between' }, dayOne: { alignItems: 'center', gap: space.s4 }, dayMark: { backgroundColor: wash.leaf, alignItems: 'center', justifyContent: 'center' }, dayNow: { backgroundColor: c.action },
  white: { backgroundColor: c.page }, now: { gap: space.s12, backgroundColor: c.stopSoft, marginHorizontal: -gutter, paddingHorizontal: gutter, paddingVertical: space.s20 },
}));
