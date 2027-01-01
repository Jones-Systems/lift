// Everyday things someone wants to do more easily. They sort them, pick a few, and only they can say one has moved.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById, movements, searchMovements } from '../../../movements/data/movements';
import { helpFor, suitable } from '../../core/care';
import { addDays, sayDay, shortDate, TODAY } from '../../core/dates';
import { nameOf, nextWorkout } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Buttons, Chip, Chips, Empty, Icon, IconButton, Note, Page, Row, Rows, Section, Segments, SheetBody, Stack, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { Beside } from './Beside';
import { ClipPic } from './Clip';
import { Cover } from './Cover';
import { answerOf, canOffer, canTry, dropGoal, dueGoals, everything, feelName, feltOf, nextCheckIn, pickGoal, placeName, places, putAt, thingOf, upToThem, useLearn, worrying, type Kept, type Place, type Thing } from './data';
import { sayStory } from './numbers';
import { Say } from './Say';
import { sizes } from './tokens';

const spot = (p: Place) => places.findIndex((x) => x.id === p) / (places.length - 1);
/** Not now, with effort, easy: where it was when picked, and where it is. */
export function Track({ now, was, words }: { now: Place; was?: Place; words?: boolean }) {
  const styles = useStyles(), at = spot(now), from = was ? spot(was) : at, left = (x: number) => ({ left: `${x * 100}%` as const });
  return <View accessible accessibilityLabel={`${placeName(now)}${was && was !== now ? `, was ${placeName(was).toLowerCase()}` : ''}`} style={styles.trackAll}><View style={styles.trackRoom}><View style={styles.rail} /><View style={[styles.railDone, { left: `${Math.min(from, at) * 100}%`, width: `${Math.abs(at - from) * 100}%` }]} />
    {places.map((x) => <View key={x.id} style={[styles.stop, left(spot(x.id))]} />)}{from !== at ? <View style={[styles.was, left(from)]} /> : null}<View style={[styles.mark, left(at)]} /></View>
    {words ? <View style={styles.trackWords}>{places.map((x, i) => <Txt key={x.id} role="caption" tone={x.id === now ? 'ink' : 'soft'} style={i === 0 ? undefined : i === 1 ? styles.mid : styles.end}>{x.label}</Txt>)}</View> : null}</View>;
}
/** One line on how it went: "With effort. Easier, Dec 23" */
function tell(k: Kept, t: Thing): string { const last = feltOf(k, t.id)[0], at = placeName(k.where[t.id] ?? 'effort'); return last?.feel ? `${at}. ${last.feel === 'same' ? 'The same' : feelName(last.feel)}, ${shortDate(last.date)}` : at; }
function GoalRow({ t }: { t: Thing }) {
  const { s, go } = useForm(), styles = useStyles(), [k] = useLearn(), now = k.where[t.id] ?? 'effort', { is, why } = answerOf(s, t), line = is === 'never' ? `Waiting for now. ${why}` : tell(k, t);
  return <Tap testID={`goal-${t.id}`} label={`${t.name}, ${line}`} onPress={() => go('goal', { id: t.id })} style={styles.goal}><Pic id={t.move} /><View style={styles.goalWords}><Txt role="bodyStrong">{t.name}</Txt><Txt role="meta" tone="soft">{line}</Txt><Track now={now} was={k.began[t.id]?.place} /></View></Tap>;
}
const sayDue = (due: string) => (due <= TODAY ? 'today' : due === addDays(TODAY, 1) ? 'tomorrow' : sayDay(due));
const goalsOf = (k: Kept) => k.goals.flatMap((id) => thingOf(k, id) ?? []);

/** Goals as Progress shows them: a check-in when one is due, each goal, or the way to begin. */
export function GoalsPart() {
  const { s, go } = useForm(), styles = useStyles(), [k] = useLearn(), goals = goalsOf(k), due = dueGoals(s), sorted = Object.keys(k.where).length > 0;
  if (!goals.length) return <Section title="Your goals" testID="goals-part"><Txt>{sorted ? 'Nothing picked right now. Choose something from everyday life to work toward.' : 'What would you like to do more easily? Getting up from a low chair, or carrying groceries upstairs?'}</Txt><Button kind="quiet" testID="goals-start" label="Choose goals" onPress={() => go(sorted ? 'goals' : 'sort-goals')} />{k.reached.length ? <Reached /> : null}</Section>;
  return <Section title="Your goals" testID="goals-part">{due.length ? <View style={styles.due}><View><Txt role="bodyStrong">Time for a check-in</Txt><Txt tone="soft">See how {due.length > 1 ? 'these feel' : 'this feels'} now. About {due.length > 2 ? 'two minutes' : 'a minute'}.</Txt></View><Buttons><Button fill small testID="check-in-go" label="Check in" onPress={() => go('check-in')} /><Button fill small kind="quiet" testID="check-in-later" label="Later" onPress={() => go('check-in-later')} style={styles.onStage} /></Buttons></View> : null}
    <Rows>{goals.slice(0, 4).map((t) => <GoalRow key={t.id} t={t} />)}</Rows><View style={styles.start}><Button kind="quiet" small testID="goals-open" label="See and change goals" onPress={() => go('goals')} /></View></Section>;
}
function Reached() {
  const { go } = useForm(), [k] = useLearn();
  return <Rows>{k.reached.flatMap((r) => { const t = thingOf(k, r.id); return t ? [<Row key={r.id} testID={`reached-${r.id}`} icon="circle-check" title={t.name} sub={`Easy since ${shortDate(r.date)}`} onPress={() => go('goal', { id: t.id })} />] : []; })}</Rows>;
}

const rhythm = [{ id: '14', label: '2 weeks' }, { id: '28', label: 'Month' }, { id: '0', label: 'Off' }] as const;
export function Goals() {
  const { s, go } = useForm(), [k, keep] = useLearn(), goals = goalsOf(k), due = nextCheckIn(s, k), open = everything(k).filter((t) => !k.goals.includes(t.id) && !k.reached.some((r) => r.id === t.id)), rest = open.filter((t) => k.where[t.id] && canOffer(s, t)), theirs = open.filter((t) => upToThem(s, t));
  if (!Object.keys(k.where).length) return <Page testID="goals" title="Goals"><Txt>Sort a few everyday things by how they feel, then pick the ones you'd like to get easier.</Txt><Button testID="goals-start" label="Start" onPress={() => go('sort-goals')} /></Page>;
  return <Page testID="goals" title="Goals">
    {s.profile.onHold ? <Note kind="care" icon="shield-check" title="On hold for now">Check with a doctor first. Your goals wait here.</Note> : null}
    <Section title="Working toward">{goals.length ? <Rows>{goals.map((t) => <GoalRow key={t.id} t={t} />)}</Rows> : <Txt tone="soft">Nothing picked. Choose one from your list below.</Txt>}</Section>
    {goals.length && !s.profile.onHold ? <Section title="Check-ins"><Txt tone="soft">{due ? `Next one: ${sayDue(due)}. Try the movement and say how it feels.` : k.every ? 'Your goals are waiting, so there is nothing to check. Nothing counts as missed.' : 'Off. You can still check in from a goal.'}</Txt><Segments label="How often" testID="every" options={rhythm} value={`${k.every}` as '14'} onChange={(x) => keep({ every: Number(x), notBefore: undefined })} />{due ? <Buttons><Button fill kind={due <= TODAY ? 'main' : 'quiet'} testID="check-in-go" label={due <= TODAY ? 'Check in' : 'Do it now'} onPress={() => go('check-in')} /><Button fill kind="quiet" icon="calendar-days" testID="check-in-later" label="Move" onPress={() => go('check-in-later')} /></Buttons> : null}</Section> : null}
    {k.reached.length ? <Section title="You can do these now"><Reached /></Section> : null}
    {(['effort', 'not', 'easy'] as const).map((id) => { const x = places.find((y) => y.id === id)!, list = rest.filter((t) => k.where[t.id] === x.id); return list.length ? <Section key={x.id} title={x.label}><Rows>{list.map((t) => <Row key={t.id} testID={`sorted-${t.id}`} title={t.name} onPress={() => go('goal', { id: t.id })} right={x.id === 'easy' ? undefined : <IconButton icon="plus" testID={`pick-${t.id}`} label={`Work toward ${t.name}`} onPress={() => keep(pickGoal(k, t.id), `${t.name} is a goal now.`)} />} />)}</Rows></Section> : null; })}
    {theirs.length && !s.profile.onHold ? <Section title="Only if you want to"><Rows>{theirs.map((t) => <Row key={t.id} testID={`theirs-${t.id}`} title={t.name} sub={answerOf(s, t).why} onPress={() => go('goal', { id: t.id })} />)}</Rows></Section> : null}
    <Buttons><Button fill kind="quiet" icon="plus" testID="goal-own" label="Add your own" onPress={() => go('own-goal')} /><Button fill kind="quiet" label="Sort again" testID="sort-again" onPress={() => go('sort-goals')} /></Buttons>
  </Page>;
}

export function Goal({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), [k, keep] = useLearn(), t = thingOf(k, p.id); if (!t) return <Page title="Goal"><Empty title="This one isn't on your list" action="Goals" onAction={() => go('goals')} /></Page>;
  const now = k.where[t.id] ?? 'effort', on = k.goals.includes(t.id), won = k.reached.find((r) => r.id === t.id), log = feltOf(k, t.id), can = canTry(s, t), said = answerOf(s, t), began = k.began[t.id];
  const move = (x: Place) => { if (x !== now) keep(putAt(k, t.id, x), x === 'easy' && on ? `${t.name}: done. Checked off.` : `Moved to ${placeName(x).toLowerCase()}.`); };
  return <Page testID="goal" title={t.name} kicker={won ? `Easy since ${shortDate(won.date)}` : on && began ? `Goal since ${shortDate(began.date)}` : undefined} trailing={on ? <IconButton icon="trash-2" testID="goal-drop" label="Take it off your goals" onPress={() => { back(); keep(dropGoal(k, t.id), `${t.name} is off your goals.`); }} /> : undefined}>
    <Stack gap="s16">{won ? <View style={styles.won}><Icon name="circle-check" tone="action" /><Txt role="bodyStrong">You can do this now.</Txt></View> : null}<Track now={now} was={began?.place} words />
      <Txt role="bodyStrong">How is it for you now?</Txt><Places value={now} onChange={move} /></Stack>
    {can ? <Beside said={said} /> : null}
    {can ? on ? <Button testID="goal-check" label="Check in on this" onPress={() => go('check-in', { id: t.id })} /> : won || now === 'easy' ? null : <Button testID="goal-pick" label="Work toward this" onPress={() => keep(pickGoal(k, t.id), `${t.name} is a goal now.`)} /> : <Note kind="care" icon="shield-check" title="Waiting for now">{s.profile.onHold ? 'Check with a doctor first. This waits for you.' : `${said.why}. ${on ? 'Your goal keeps its place, and nothing counts as missed.' : 'It can wait until you feel ready.'}`}</Note>}
    {log.length ? <Section title="How it has felt"><Rows>{log.map((x) => <View key={x.id} style={styles.entry}><View style={styles.grow}><Txt role="meta" tone="soft">{sayDay(x.date)}</Txt><Txt role="bodyStrong">{x.feel ? feelName(x.feel) : x.place ? placeName(x.place) : 'Noted'}</Txt>{x.words ? <Txt>{x.words}</Txt> : null}</View>{x.clip ? <ClipPic felt={x} move={t.move} /> : null}<IconButton bare icon="trash-2" tone="soft" label={`Delete the note from ${sayDay(x.date)}`} onPress={() => keep({ felt: k.felt.filter((y) => y !== x) }, 'Note deleted.')} /></View>)}</Rows></Section> : null}
    <Section title="What builds it"><Rows>{[...new Set([t.move, ...t.helps])].filter((id) => suitable(s).some((m) => m.id === id)).slice(0, 3).map((id) => <Row key={id} testID={`helps-${id}`} left={<Pic id={id} />} title={nameOf(id)} sub={helpFor(s, id) ? helpFor(s, id)! : s.sessions.some((x) => x.moves.some((m) => m.id === id)) ? sayStory(s, id) : movementById[id]?.everyday} onPress={() => go('movement', { id })} />)}</Rows></Section>
  </Page>;
}
/** Three places, one chosen. Words wrap to chips where a row is too narrow. */
function Places({ value, onChange }: { value?: Place; onChange: (x: Place) => void }) {
  const { narrow } = useLook(); return narrow ? <Chips label="How it is now">{places.map((x) => <Chip key={x.id} role="radio" testID={`place-${x.id}`} label={x.label} on={value === x.id} onPress={() => onChange(x.id)} />)}</Chips> : <Segments label="How it is now" testID="place" options={places} value={value ?? ('' as Place)} onChange={onChange} />;
}

const means: Record<Place, string> = { easy: 'I hardly think about it', effort: 'I can, but it takes some work', not: 'I avoid it, or can’t yet' };
/** One thing at a time, then pick a few. Leaving early keeps what was sorted. */
export function SortGoals() {
  const { s, go, back } = useForm(), [k, keep] = useLearn(), [list] = useState(() => everything(k).filter((t) => canOffer(s, t) || (k.goals.includes(t.id) && canTry(s, t)))), [at, setAt] = useState(0), t = list[at], picking = !t, wish = list.filter((x) => k.where[x.id] && k.where[x.id] !== 'easy');
  if (picking) return <Cover testID="sort-goals" tall onBack={() => setAt(list.length - 1)} footer={<Button testID="sort-done" label={k.goals.length ? 'Done' : 'Nothing for now'} onPress={back} />}>
    <View><Txt role="pageTitle" accessibilityRole="header">Which would you like to get easier?</Txt><Txt tone="soft">Pick a few. You can change them any time in Progress.</Txt></View>
    {wish.length ? <Rows>{wish.map((x) => { const on = k.goals.includes(x.id); return <Row key={x.id} testID={`wish-${x.id}`} role="checkbox" left={<Pic id={x.move} />} title={x.name} sub={placeName(k.where[x.id])} chosen={on} onPress={() => keep(on ? dropGoal(k, x.id) : pickGoal(k, x.id))} />; })}</Rows> : <Txt>All of these are easy for you. You can add something of your own.</Txt>}
    {list.length < everything(k).length ? <Txt role="meta" tone="soft">{`What is hard or sore for you is left out.${everything(k).some((x) => upToThem(s, x)) ? ' What you’d rather skip is in Goals, if you want it.' : ''}`}</Txt> : null}
    <Button kind="quiet" icon="plus" testID="goal-own" label="Add your own" onPress={() => go('own-goal')} /></Cover>;
  const now = k.where[t.id], drop = () => { const where = { ...k.where }; delete where[t.id]; keep({ where, ...dropGoal(k, t.id) }); setAt(at + 1); };
  return <Cover testID="sort-goals" id={t.move} where={`${at + 1} of ${list.length}`} onBack={at ? () => setAt(at - 1) : undefined} footer={<><Button testID="sort-next" label="Next" disabled={!now} onPress={() => setAt(at + 1)} /><Button small kind="plain" testID="sort-none" label="I don't do this" onPress={drop} /></>}>
    <View><Txt role="sectionTitle" accessibilityRole="header">{t.name}</Txt><Txt tone="soft">How is this for you now?</Txt></View>
    <View accessibilityRole="radiogroup"><Rows>{[...places].reverse().map((x) => <Row key={x.id} testID={`sort-${x.id}`} role="radio" title={x.label} sub={means[x.id]} chosen={now === x.id} onPress={() => keep({ where: { ...k.where, [t.id]: x.id }, ...(x.id === 'easy' ? dropGoal(k, t.id) : null) })} />)}</Rows></View>
  </Cover>;
}
export function OwnGoal() {
  const { s, go, back } = useForm(), [k, keep] = useLearn(), [words, setWords] = useState(''), [place, setPlace] = useState<Place>('effort'), [like, setLike] = useState<string | null>(null), worry = worrying(words), name = words.trim();
  const fine = new Set(suitable(s).map((m) => m.id)), near = [...new Set([...name.toLowerCase().split(/\s+/).filter((x) => x.length > 3).flatMap((x) => searchMovements(movements, { query: x }).map((m) => m.id)), 'sit-to-stand', 'hip-hinge', 'step-up', 'wall-push-up', ...fine])].filter((id) => fine.has(id)).slice(0, 4), move = like && near.includes(like) ? like : near[0];
  const add = () => { const id = `own-${k.own.length + 1}`, next: Kept = { ...k, own: [...k.own, { id, name: name[0].toUpperCase() + name.slice(1), move, helps: [], ask: 'Try it gently, or think of the last time you did it.', own: true }], where: { ...k.where, [id]: place } }; back(); keep({ ...next, ...(place === 'easy' ? null : pickGoal(next, id)) }, 'Added to your goals.'); };
  return <SheetBody testID="own-goal" footer={worry ? <Button kind="quiet" label="When to get help" onPress={() => go('get-help')} /> : <Button testID="own-add" label="Add it" disabled={name.length < 4 || !move} onPress={add} />}>
    <Say testID="own-words" label="What would you like to do more easily?" placeholder="Lift my grandson" value={words} onChange={setWords} sample="Lift my grandson out of his crib" />
    {worry ? <Note kind="care" icon="shield-check" title="Pain is worth a closer look">Ask a doctor or physical therapist before you train for this. Form can't tell what is behind it.</Note> : name.length > 3 ? <><Stack gap="s8"><Txt role="bodyStrong">How is it for you now?</Txt><Places value={place} onChange={setPlace} /></Stack>{move ? <Stack gap="s8"><Txt role="bodyStrong">Which movement is most like it?</Txt><Rows>{near.map((id) => <Row key={id} testID={`like-${id}`} role="radio" left={<Pic id={id} box={size.step} />} title={nameOf(id)} sub={helpFor(s, id) ?? undefined} chosen={move === id} onPress={() => setLike(id)} />)}</Rows></Stack> : <Note kind="care" icon="shield-check" title="Waiting for now">{s.profile.onHold ? 'Check with a doctor first. Then come back and add it.' : 'Every movement like this is hard or sore for you right now.'}</Note>}</> : null}
  </SheetBody>;
}
export function CheckInLater() {
  const { s, back } = useForm(), [, keep] = useLearn(), next = nextWorkout(s), to = (date: string, words: string) => { back(); keep({ notBefore: date }, `Check-in moved to ${words}.`); };
  return <SheetBody testID="check-in-later-sheet"><Txt tone="soft">Nothing is lost by waiting.</Txt><Rows>{next ? <Row testID="later-workout" title="Before my next workout" sub={`${next.name}, ${sayDay(next.date)}`} plain onPress={() => to(next.date, next.date === addDays(TODAY, 1) ? 'tomorrow' : sayDay(next.date))} /> : null}<Row testID="later-week" title="In a week" sub={sayDay(addDays(TODAY, 7))} plain onPress={() => to(addDays(TODAY, 7), sayDay(addDays(TODAY, 7)))} /><Row title="In two weeks" sub={sayDay(addDays(TODAY, 14))} plain onPress={() => to(addDays(TODAY, 14), sayDay(addDays(TODAY, 14)))} /></Rows></SheetBody>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, due: { backgroundColor: c.stage, borderRadius: size.card, padding: space.s16, gap: space.s12 }, onStage: { backgroundColor: c.panel }, goal: { flexDirection: 'row', alignItems: 'center', gap: space.s16, paddingHorizontal: space.s16, paddingVertical: space.s16 }, goalWords: { flex: 1, minWidth: 0, gap: space.s4 }, won: { flexDirection: 'row', gap: space.s8, alignItems: 'center' }, entry: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingLeft: space.s16, paddingRight: space.s8, paddingVertical: space.s12 },
  trackAll: { gap: space.s4 }, trackRoom: { ...sizes.trackRoom, justifyContent: 'center', marginHorizontal: sizes.mark.width / 2 }, rail: { ...sizes.track, backgroundColor: c.quietDown }, railDone: { position: 'absolute', ...sizes.track, backgroundColor: c.action }, stop: { position: 'absolute', ...sizes.dot, marginLeft: -sizes.dot.width / 2, backgroundColor: c.stageDeep },
  mark: { position: 'absolute', ...sizes.mark, marginLeft: -sizes.mark.width / 2, backgroundColor: c.action }, was: { position: 'absolute', ...sizes.markWas, marginLeft: -sizes.markWas.width / 2, borderColor: c.action, backgroundColor: c.page }, trackWords: { flexDirection: 'row' }, mid: { flex: 1, textAlign: 'center' as const }, end: { textAlign: 'right' as const },
}));
