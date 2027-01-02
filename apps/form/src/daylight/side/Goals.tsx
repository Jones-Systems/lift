// What someone wants to do more easily. Where it was stands on one side and where it is now on the other, on every goal, in every check-in.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { suitable } from '../../whole/core/care';
import { longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, pause, resume } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { addFelt, answerOf, canOffer, canTry, checkedIn, dropGoal, dueGoals, everything, feelName, feels, feltOf, keptOf, nextCheckIn, partsOf, pickGoal, placeName, places, putAt, soreNow, thingOf, upToThem, useLearn, worrying, type Answer, type Feel, type Felt, type Kept, type Place, type Thing } from '../../whole/areas/learn/data';
import { Field, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { movementById } from '../../movements/data/movements';
import { Aside } from './Aside';
import { Choices, Facing, Says } from './Facing';
import { Flow, Line, Part, Steady, Top, Word, Words } from './parts';
import { Button } from './Press';
import { Split } from './Split';
import { useSeam } from './Stand';
import { k as n, sizes, tone } from './tokens';

const goalsOf = (k: Kept) => k.goals.flatMap((id) => thingOf(k, id) ?? []), rhythm = [{ id: '14', label: '2 weeks' }, { id: '28', label: 'Month' }, { id: '0', label: 'Off' }] as const;
const means: Record<Place, string> = { easy: 'I hardly think about it', effort: 'I can, but it takes some work', not: 'I avoid it, or can’t yet' };
const asked = (['easy', 'effort', 'not'] as const).map((id) => ({ id, label: placeName(id), sub: means[id] }));

export function Goals() {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), { seam, gap, edge } = useSeam(), [k, keep] = useLearn(), goals = goalsOf(k), due = nextCheckIn(s, k), open = everything(k).filter((t) => !k.goals.includes(t.id) && !k.reached.some((r) => r.id === t.id)), rest = open.filter((t) => k.where[t.id] && k.where[t.id] !== 'easy' && canOffer(s, t)), theirs = open.filter((t) => upToThem(s, t)), started = Object.keys(k.where).length > 0;
  const row = (t: Thing, i: number) => { const began = k.began[t.id], now = k.where[t.id] ?? 'effort', last = feltOf(k, t.id)[0], never = answerOf(s, t).is === 'never'; return <Tap key={t.id} testID={`goal-${t.id}`} label={`${t.name}. ${began ? `Was ${placeName(began.place)}. ` : ''}Now ${placeName(now)}`} onPress={() => go('goal', { id: t.id })} style={[styles.goal, { paddingHorizontal: edge }, i > 0 && styles.hair]}><View style={[styles.pair, roomy && styles.stack]}><View style={roomy ? undefined : { width: seam + gap - edge, paddingRight: gap + space.s8 }}><Txt role="sectionTitle">{t.name}</Txt>{began && began.place !== now ? <Txt role="meta">{`${placeName(began.place)}, ${shortDate(began.date)}`}</Txt> : null}</View><View style={styles.grow}><Txt role="meta" tone="soft">Now</Txt><Txt role="bodyStrong" tone={never ? 'care' : 'ink'}>{never ? 'Waiting for now' : placeName(now)}</Txt>{last?.feel ? <Txt role="meta" tone="action">{`${feelName(last.feel)}, ${shortDate(last.date)}`}</Txt> : null}</View></View></Tap>; };
  return <View testID="goals" style={styles.page}><Top /><Flow testID="goals-scroll"><View style={{ paddingHorizontal: edge, paddingBottom: space.s12 }}><Txt role="display" accessibilityRole="header">Goals</Txt>{s.profile.onHold ? <Txt tone="care">On hold. Check with a doctor first. Your goals wait here.</Txt> : null}</View>
    {!started ? <Facing tint={tone.today} left={<Says icon="target" words="What would you like to do more easily?" />}><Txt>Say how a few everyday things feel, then pick the ones to work on.</Txt><Button testID="goals-start" label="Start" onPress={() => go('sort-goals')} style={styles.under} /></Facing>
      : goals.length ? <View>{roomy ? null : <View style={[styles.field, { width: seam }]} />}{goals.map(row)}</View> : <View style={{ paddingHorizontal: edge }}><Txt>Nothing picked. Choose one from your list.</Txt></View>}
    <View style={[styles.below, { paddingHorizontal: edge }]}>
      {goals.length && !s.profile.onHold ? <Part title="Check-in" end={due ? <Word testID="check-in-later" label="Move it" onPress={() => go('check-in-later')} /> : undefined}><View style={[styles.pair, styles.often, roomy && styles.stack]}><View><Txt role="bodyStrong">{due ? due <= TODAY ? 'Today' : sayDay(due) : 'Off'}</Txt></View><View style={roomy ? undefined : styles.shrink}><Words testID="every" label="How often" options={rhythm} value={`${k.every}` as '14'} onChange={(x) => keep({ every: Number(x), notBefore: undefined })} /></View></View>{due ? <Button kind={due <= TODAY ? 'main' : 'quiet'} testID="check-in-go" label={due <= TODAY ? 'Check in' : 'Do it now'} onPress={() => go('check-in')} /> : null}</Part> : null}
      {k.reached.length ? <Part title="You can do these now">{k.reached.flatMap((r) => { const t = thingOf(k, r.id); return t ? [<Line key={r.id} testID={`reached-${r.id}`} icon="circle-check" title={t.name} sub={`Easy since ${shortDate(r.date)}`} onPress={() => go('goal', { id: t.id })} />] : []; })}</Part> : null}
      {rest.length ? <Part title="Could be easier">{rest.map((t, i) => <View key={t.id} style={[styles.pick, i > 0 && styles.hair]}><Tap testID={`sorted-${t.id}`} label={t.name} onPress={() => go('goal', { id: t.id })} style={styles.pickName}><Txt role="bodyStrong">{t.name}</Txt><Txt role="meta" tone="soft">{placeName(k.where[t.id])}</Txt></Tap><Word testID={`pick-${t.id}`} icon="plus" label="Pick" spoken={`Work toward ${t.name}`} onPress={() => keep(pickGoal(k, t.id), `${t.name} is a goal now.`)} /></View>)}</Part> : null}
      {theirs.length && !s.profile.onHold ? <Part title="Only if you want to">{theirs.map((t, i) => <Line key={t.id} first={!i} testID={`theirs-${t.id}`} title={t.name} sub={answerOf(s, t).why} onPress={() => go('goal', { id: t.id })} />)}</Part> : null}
      {started ? <View style={styles.links}><Word testID="goal-own" icon="plus" label="Add your own" onPress={() => go('own-goal')} /><Word testID="sort-again" icon="repeat" label="Sort again" onPress={() => go('sort-goals')} /></View> : null}
    </View></Flow></View>;
}

/** One goal: the movement that builds it on one side, then and now on the other. */
export function Goal({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), { roomy, short } = useLook(), { top, bottom } = useSpot(), { height } = useWindowDimensions(), { edge } = useSeam(), [k, keep] = useLearn(), t = thingOf(k, p.id), [head, setHead] = useState(0);
  if (!t) return <View testID="goal" style={styles.page}><Top /><View style={{ paddingHorizontal: edge }}><Txt role="exerciseTitle">This one isn’t on your list</Txt><Word label="Goals" onPress={() => go('goals')} /></View></View>;
  const now = k.where[t.id] ?? 'effort', on = k.goals.includes(t.id), won = k.reached.find((r) => r.id === t.id), log = feltOf(k, t.id), can = canTry(s, t), said = answerOf(s, t), began = k.began[t.id], seen = height - top - n.row - bottom + space.s24 - head, builds = [...new Set([t.move, ...t.helps])].filter((id) => suitable(s).some((m) => m.id === id)).slice(0, 3);
  const move = (x: Place) => { if (x !== now) keep(putAt(k, t.id, x), x === 'easy' && on ? `${t.name}: done. Checked off.` : `Moved to ${placeName(x).toLowerCase()}.`); };
  const act = can ? on ? <Button testID="goal-check" label="Check in on this" onPress={() => go('check-in', { id: t.id })} /> : won || now === 'easy' ? null : <Button testID="goal-pick" label="Work toward this" onPress={() => keep(pickGoal(k, t.id), `${t.name} is a goal now.`)} /> : <Txt tone="care">{s.profile.onHold ? 'Check with a doctor first. This waits for you.' : `${said.why}. It can wait until you feel ready.`}</Txt>;
  return <View testID="goal" style={styles.page}><Top end={on ? <View style={styles.end}><Word testID="goal-drop" label="Take it off" onPress={() => { back(); keep(dropGoal(k, t.id), `${t.name} is off your goals.`); }} /></View> : undefined} /><Flow>
    <View style={styles.hero}><View onLayout={(e) => setHead(e.nativeEvent.layout.height)} style={{ paddingHorizontal: edge, paddingTop: space.s12, paddingBottom: space.s12 }}><Txt role={short || roomy ? 'pageTitle' : 'display'} accessibilityRole="header">{t.name}</Txt></View>
      <Aside mirror tint={tone.today} id={t.move} seen={seen} h={short ? seen : n.goal} >{began && began.place !== now ? <View style={styles.was}><Txt role="meta" tone="soft">{shortDate(began.date)}</Txt><Txt>{placeName(began.place)}</Txt></View> : null}<Txt role="meta" tone="soft">{won ? `Easy since ${shortDate(won.date)}` : 'Now'}</Txt><Choices testID="place" label="How it is now" options={places.map((x) => ({ id: x.id, label: x.label }))} value={[now]} onPick={move} /></Aside></View>
    <View style={[styles.below, { paddingHorizontal: edge }]}>{act}
      {log.length ? <Part title="How it has felt">{log.map((x, i) => <View key={x.id} style={[styles.entry, i > 0 && styles.hair, roomy && styles.stack]}><Txt role="bodyStrong" style={roomy ? undefined : styles.when}>{shortDate(x.date)}</Txt><View style={styles.grow}><Txt role="bodyStrong">{x.feel ? feelName(x.feel) : x.place ? placeName(x.place) : 'Noted'}</Txt>{x.words ? <Txt>{x.words}</Txt> : null}</View><Tap label={`Delete the note from ${sayDay(x.date)}`} onPress={() => keep({ felt: k.felt.filter((y) => y !== x) }, 'Note deleted.')} style={styles.bin}><Icon name="trash-2" tone="soft" box={size.iconSmall} /></Tap></View>)}</Part> : null}
      <Part title="What builds it"><View style={styles.builds}>{builds.map((id) => <Tap key={id} testID={`helps-${id}`} label={nameOf(id)} onPress={() => go('movement', { id })} style={roomy ? styles.buildWide : styles.build}><Pic id={id} box={sizes.picTall} plain /><Txt role="bodyStrong" style={roomy ? styles.grow : undefined}>{nameOf(id)}</Txt></Tap>)}</View></Part></View></Flow></View>;
}

/* ---------------- full-screen moments ---------------- */

/** The top row of a moment: close or a step back, and where it is. */
export function Moment({ where, onBack, title, children, foot, testID }: { where?: string; onBack?: () => void; title: string; children: React.ReactNode; foot?: React.ReactNode; testID: string }) {
  const styles = useStyles(), { back } = useForm(), { bottom } = useSpot(), { edge } = useSeam();
  return <View testID={testID} style={styles.page}><Top><Tap testID="cover-close" label={onBack ? 'Back' : 'Close'} onPress={onBack ?? back} style={styles.close}><Icon name={onBack ? 'chevron-left' : 'x'} /></Tap>{where ? <Txt role="bodyStrong" digits>{where}</Txt> : null}</Top><View style={{ paddingHorizontal: edge }}><Steady to={n.words}><Txt role="pageTitle" accessibilityRole="header">{title}</Txt></Steady></View>{children}{foot ? <View style={{ paddingHorizontal: edge, paddingBottom: bottom, paddingTop: space.s8 }}>{foot}</View> : null}</View>;
}
/** One thing at a time, then pick a few. Leaving early keeps what was sorted. */
export function SortGoals() {
  const { s, go, back } = useForm(), styles = useStyles(), { edge } = useSeam(), [k, keep] = useLearn(), [list] = useState(() => everything(k).filter((t) => canOffer(s, t) || (k.goals.includes(t.id) && canTry(s, t)))), [at, setAt] = useState(0), t = list[at], wish = list.filter((x) => k.where[x.id] && k.where[x.id] !== 'easy');
  if (!t) return <Moment testID="sort-goals" title="Which should get easier?" onBack={() => setAt(list.length - 1)} foot={<Button testID="sort-done" label={k.goals.length ? 'Done' : 'Nothing for now'} onPress={back} />}><ScrollView testID="sort-goals-scroll" style={styles.grow} contentContainerStyle={{ paddingHorizontal: edge, paddingVertical: space.s12 }}>{wish.length ? <Choices many testID="wish" label="Goals" options={wish.map((x) => ({ id: x.id, label: x.name, sub: placeName(k.where[x.id]) }))} value={k.goals} onPick={(id) => keep(k.goals.includes(id) ? dropGoal(k, id) : pickGoal(k, id))} /> : <Txt>All of these are easy for you.</Txt>}<Word icon="plus" testID="goal-own" label="Add your own" onPress={() => go('own-goal')} /></ScrollView></Moment>;
  const now = k.where[t.id], drop = () => { const where = { ...k.where }; delete where[t.id]; keep({ where, ...dropGoal(k, t.id) }); setAt(at + 1); };
  return <Moment testID="sort-goals" title={t.name} where={`${at + 1} of ${list.length}`} onBack={at ? () => setAt(at - 1) : undefined} foot={<Button testID="sort-next" label="Next" disabled={!now} onPress={() => setAt(at + 1)} />}>
    <Split key={t.id} testID="sort-goals" who={{ id: t.move }}><Txt role="bodyStrong">How is this now?</Txt><Choices testID="sort" label="How it is now" options={asked} value={now ? [now] : []} onPick={(x) => keep({ where: { ...k.where, [t.id]: x }, ...(x === 'easy' ? dropGoal(k, t.id) : null) })} /><Word testID="sort-none" tone="soft" label="I don’t do this" onPress={drop} /></Split></Moment>;
}

const tell = (f?: Feel, p?: Place) => (f ? feelName(f) : p ? placeName(p) : '');
/** Last time on one side, now on the other. */
function ThenNow({ was, feel, place }: { was: Felt; feel?: Feel; place?: Place }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View style={[styles.pair, styles.thenNow, roomy && styles.stack]}><View style={[styles.cell, styles.cellWas]}><Txt role="meta">{shortDate(was.date)}</Txt><Txt role="bodyStrong">{tell(was.feel, was.place) || 'Noted'}</Txt>{was.words ? <Txt role="meta">{was.words}</Txt> : null}</View><View style={[styles.cell, styles.cellNow]} accessibilityLiveRegion="polite"><Txt role="meta">Now</Txt><Txt role="bodyStrong">{tell(feel, place) || 'You say'}</Txt></View></View>;
}
function Ask({ testID, title, hint, move, was, place, where, next, onNext, onSkip, onHurts }: { testID: string; title: string; hint: string; move: string; was?: Felt; /** Where a goal is now. Missing for a movement. */ place?: Place; where?: string; next: string; onNext: (a: Answer) => void; onSkip?: () => void; onHurts: () => void }) {
  const { go } = useForm(), styles = useStyles(), { roomy } = useLook(), [feel, setFeel] = useState<Feel>(), [at, setAt] = useState<Place | undefined>(was ? place : undefined), [words, setWords] = useState(''), [noting, setNoting] = useState(false), worry = worrying(words), ready = was ? !!feel : place ? !!at : !!words.trim();
  return <Moment testID={testID} title={title} where={where} foot={<View style={styles.foot}>{was && !roomy ? <ThenNow was={was} feel={feel} /> : null}<View style={styles.ways}>{/* Always in sight, never under the cards. */}<Steady to={n.big}><Word testID="ask-hurts" tone="stop" label="It hurts" onPress={onHurts} />{onSkip ? <Word testID="ask-skip" label="Skip" spoken="Skip this one" onPress={onSkip} /> : null}</Steady><View style={styles.grow}><Button testID="ask-next" label={next} disabled={!ready} onPress={() => onNext({ feel, place: place ? at : undefined, words })} /></View></View></View>}>
    <Split wide testID={testID} who={{ id: move }} mirror tint={tone.move}><Txt>{hint}</Txt>
      {was ? <View style={styles.under}><Txt role="meta" tone="soft">Next to last time</Txt><Choices testID="feel" label="How it feels" options={feels} value={feel ? [feel] : []} onPick={setFeel} /></View> : null}
      {place ? <View style={styles.under}><Txt role="meta" tone="soft">{was ? 'And now it’s' : 'How is it now?'}</Txt><Choices testID="place" label="Where it is now" options={places} value={at ? [at] : []} onPick={setAt} /></View> : null}
      {noting || (!was && !place) ? <Field label="In your words" testID="ask-words" multiline value={words} onChangeText={setWords} placeholder="Like “no hands this time”" /> : <Word icon="pencil" testID="ask-note" label="Add a note" onPress={() => setNoting(true)} />}
      {worry ? <><Txt tone="care">Leave this one alone until you know more. Form can’t tell what is behind it.</Txt><Word label="When to get help" onPress={() => go('get-help')} /></> : null}
      </Split></Moment>;
}
/** The goals whose turn it is. `from: workout` keeps to the body parts trained today and holds the workout's clock. */
export function CheckIn({ p }: { p: Params }) {
  const { s, set, go, back } = useForm(), styles = useStyles(), { edge } = useSeam(), [kept, keep] = useLearn(), during = p.from === 'workout', moves = s.live?.moves ?? s.workouts.find((w) => w.date === TODAY)?.moves ?? [];
  const [list] = useState<Thing[]>(() => { const k = keptOf(s), due = dueGoals(s, during ? partsOf(moves) : undefined); return p.id ? [thingOf(k, p.id)].filter((t): t is Thing => !!t && canTry(s, t)) : due.length ? due : during || s.profile.onHold ? [] : k.goals.flatMap((id) => { const t = thingOf(k, id); return t && canTry(s, t) ? [t] : []; }); });
  const [at, setAt] = useState(0), [said, setSaid] = useState<{ thing: Thing; was?: Felt; a: Answer }[]>([]), held = useRef(false);
  useEffect(() => { if (during && s.live && s.live.pausedAt === null) { held.current = true; set((f) => pause(f, Date.now())); } return () => { if (held.current) set((f) => resume(f, Date.now())); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const t = list[at], out = during && s.live ? 'Start the workout' : 'Done';
  if (!list.length) return <Moment testID="check-in" title={s.profile.onHold ? 'On hold for now' : 'Nothing to check today'} foot={<Button label="Close" onPress={back} />}><View style={[styles.grow, { paddingHorizontal: edge }]}><Txt>{s.profile.onHold ? 'Check with a doctor first. Your goals wait here.' : soreNow(s) ? `${soreNow(s)}: sore right now. Your goals wait.` : 'What is hard for you is left out.'}</Txt></View></Moment>;
  if (t) return <Ask key={t.id} testID="check-in" title={t.name} hint={answerOf(s, t).is === 'rather' ? 'Think of the last time you did it. No need to try it now.' : t.ask} move={t.move} was={feltOf(kept, t.id)[0]} place={kept.where[t.id] ?? 'effort'} where={list.length > 1 ? `${at + 1} of ${list.length}` : undefined} next={at < list.length - 1 ? 'Next' : 'Save'}
    onNext={(a) => { const was = feltOf(kept, t.id)[0]; keep(checkedIn(kept, t.id, a)); setSaid([...said, { thing: t, was, a }]); setAt(at + 1); }} onSkip={() => (at === list.length - 1 && !said.length ? back() : setAt(at + 1))} onHurts={() => { setAt(at + 1); go('sore'); }} />;
  const next = nextCheckIn(s, kept), won = said.some((x) => x.a.place === 'easy');
  return <Moment testID="check-in" title={won ? 'You can do this now' : said.length ? 'Noted' : 'Another time, then'} foot={<Button testID="check-in-done" label={out} onPress={back} />}><ScrollView style={styles.grow} contentContainerStyle={[styles.told, { paddingHorizontal: edge }]}>{said.map(({ thing, was, a }) => <View key={thing.id} style={styles.toldOne}><Txt role="sectionTitle">{thing.name}</Txt>{was ? <ThenNow was={was} feel={a.feel} place={a.place} /> : <Txt>{`First check: ${a.place ? placeName(a.place).toLowerCase() : 'noted'}.`}</Txt>}{a.words ? <Txt>{a.words}</Txt> : null}</View>)}
    {said.some((x) => x.a.feel === 'harder') ? <Txt>Some days feel harder. Your plan stays as it is.</Txt> : null}{next && !s.live ? <Txt tone="soft">{`Next check-in: ${next <= TODAY ? 'when you like' : `${longDay(next)}, ${shortDate(next)}`}.`}</Txt> : null}</ScrollView></Moment>;
}
/** After doing a movement: how it felt this time. */
export function FeltPage({ p }: { p: Params }) {
  const { s, go, back, say } = useForm(), [kept, keep] = useLearn(), was = feltOf(kept, p.id)[0]; if (!movementById[p.id]) return <Moment testID="felt" title="This movement isn’t here"><View /></Moment>;
  const day = s.live?.moves.some((m) => m.id === p.id) ? TODAY : p.date ?? s.sessions.find((x) => x.moves.some((m) => m.id === p.id))?.date ?? TODAY;
  return <Ask testID="felt" title="How did it feel?" hint={`${nameOf(p.id)}, ${shortDate(day)}`} move={p.id} was={was?.date === day ? feltOf(kept, p.id)[1] : was} next="Save" onHurts={() => { back(); go('sore'); }}
    onNext={(a) => { const add = addFelt(kept, p.id, a), [now, ...rest] = add.felt!; keep({ felt: [{ ...now, date: day }, ...rest.filter((x) => !(x.of === p.id && x.date === day))] }); back(); say('Saved.'); }} />;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, ways: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, grow: { flex: 1, minWidth: 0 }, end: { flex: 1, alignItems: 'flex-end' }, under: { marginTop: space.s12 }, below: { paddingTop: space.s20, gap: space.s24 }, field: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: tone.days, ...sizes.fieldEnd }, goal: { paddingVertical: space.s12, gap: space.s4 }, hair: { ...sizes.hairline, borderTopColor: tone.hair }, pair: { flexDirection: 'row' }, often: { justifyContent: 'space-between', alignItems: 'center' }, shrink: { flexShrink: 1 }, stack: { flexDirection: 'column', gap: space.s4 }, hero: { backgroundColor: tone.today, ...sizes.block, overflow: 'hidden' }, was: { paddingBottom: space.s8 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, pickName: { flex: 1, minWidth: 0, minHeight: size.button, justifyContent: 'center' }, links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24 }, entry: { flexDirection: 'row', gap: space.s8, paddingVertical: space.s8 }, when: sizes.restWhen, bin: { ...sizes.step, alignItems: 'center', justifyContent: 'center' }, builds: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, build: { flex: 1, minWidth: 0, gap: space.s4 }, buildWide: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  close: { minHeight: size.target, paddingRight: space.s16, justifyContent: 'center' }, foot: { gap: space.s8 }, thenNow: { ...sizes.choice, overflow: 'hidden' }, cell: { flex: 1, paddingVertical: space.s8, paddingHorizontal: space.s12 }, cellWas: { backgroundColor: tone.days }, cellNow: { backgroundColor: tone.today }, told: { paddingVertical: space.s16, gap: space.s16 }, toldOne: { gap: space.s8 },
}));
