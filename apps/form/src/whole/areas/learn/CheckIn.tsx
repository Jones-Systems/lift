// How does it feel now? One everyday goal at a time, or one movement after doing it. Last time sits beside now, and no answer is a bad one.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../../movements/data/movements';
import type { Answer as Said } from '../../core/care';
import { longDay, sayDay, shortDate, TODAY } from '../../core/dates';
import { nameOf, pause, resume } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Chip, Chips, Empty, Icon, Note, Rows, Segments, Stack, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Beside } from './Beside';
import { Recorder } from './Clip';
import { Cover } from './Cover';
import { addFelt, answerOf, canTry, checkedIn, dueGoals, feelName, feels, feltOf, keptOf, nextCheckIn, partsOf, placeName, places, soreNow, thingOf, useLearn, worrying, type Answer, type Feel, type Felt, type Place, type Thing } from './data';
import { Say } from './Say';

/** Last time beside now. */
function ThenNow({ was, feel, place }: { was: Felt; feel?: Feel; place?: Place }) {
  const styles = useStyles(), tell = (f?: Feel, p?: Place) => (f ? feelName(f) : p ? placeName(p) : '');
  return <View style={styles.pair}><View style={styles.cell}><Txt role="caption" tone="soft">{`Last time, ${shortDate(was.date)}`}</Txt><Txt role="bodyStrong">{tell(was.feel, was.place) || 'Noted'}</Txt>{was.words ? <Txt role="meta" tone="soft" numberOfLines={3}>{was.words}</Txt> : null}</View>
    <View style={[styles.cell, !!(feel || place) && styles.cellOn]} accessibilityLiveRegion="polite"><Txt role="caption" tone="soft">Now</Txt><Txt role="bodyStrong" tone={feel || place ? 'ink' : 'soft'}>{tell(feel, place) || 'You say'}</Txt></View></View>;
}
const heard: Record<Feel, string> = { easier: 'I did it slowly and did not need my hands.', same: 'Much like last time.', harder: 'I slept badly and felt stiff.' };

function Ask({ testID, title, hint, beside, move, was, place, where, next, onNext, onSkip, onHurts }: {
  testID: string; title: string; hint: string; /** What helps, or why it is up to them. */ beside?: Said; move: string; was?: Felt; /** Where a goal is now. Missing for a movement. */ place?: Place; where?: string; next: string; onNext: (a: Answer) => void; onSkip?: () => void; onHurts: () => void;
}) {
  const { go } = useForm(), styles = useStyles(), { narrow, short } = useLook(), [feel, setFeel] = useState<Feel | undefined>(), [at, setAt] = useState<Place | undefined>(was ? place : undefined), [words, setWords] = useState(''), [noting, setNoting] = useState(false), [clip, setClip] = useState<number | undefined>(), [filming, setFilming] = useState(false), worry = worrying(words);
  if (filming) return <Recorder testID="clip-step" move={move} onBack={() => setFilming(false)} onKeep={(secs) => { setClip(secs); setFilming(false); }} />;
  // On a small phone the help comes first, so it is never below the fold.
  const helpFirst = short && beside?.is === 'help', first = !was, ready = first ? (place ? !!at : !!(words.trim() || clip)) : !!feel;
  return <Cover testID={testID} id={move} where={where} follow={noting} footer={<><Button testID="ask-next" label={next} disabled={!ready} onPress={() => onNext({ feel, place: place ? at : undefined, words, clip })} /><View style={styles.low}>{onSkip ? <Button small kind="plain" testID="ask-skip" label="Skip" spoken="Skip this one" onPress={onSkip} /> : null}<Button small kind="plain" testID="ask-hurts" label="It hurts" onPress={onHurts} /></View></>}>
    <View style={styles.title}><Txt role="sectionTitle" accessibilityRole="header">{title}</Txt>{helpFirst ? null : <Txt tone="soft">{hint}</Txt>}</View>
    {beside ? <Beside said={beside} /> : null}{helpFirst ? <Txt tone="soft">{hint}</Txt> : null}
    {was ? <ThenNow was={was} feel={feel} /> : null}
    {was ? <Stack gap="s8"><Txt role="bodyStrong">How does it feel next to last time?</Txt><View accessibilityRole="radiogroup"><Chips label="How it feels">{feels.map((x) => <Chip key={x.id} role="radio" testID={`feel-${x.id}`} label={x.label} on={feel === x.id} onPress={() => setFeel(x.id)} />)}</Chips></View></Stack> : null}
    {place ? <Stack gap="s8"><Txt role="bodyStrong">{first ? 'How is this for you now?' : 'Where is it now?'}</Txt>{narrow ? <Chips label="Where it is now">{places.map((x) => <Chip key={x.id} role="radio" testID={`place-${x.id}`} label={x.label} on={at === x.id} onPress={() => setAt(x.id)} />)}</Chips> : <Segments label="Where it is now" testID="place" options={places} value={at ?? ('' as Place)} onChange={setAt} />}</Stack> : null}
    {noting ? <Say testID="ask-words" label="In your own words" value={words} onChange={setWords} sample={heard[feel ?? 'easier']} /> : null}
    {worry ? <Note kind="care" icon="shield-check" title="Pain is worth a closer look"><Txt tone="care">Leave this one alone until you know more. Form can't tell what is behind it.</Txt><Button small kind="plain" label="When to get help" onPress={() => go('get-help')} style={styles.flush} /></Note> : null}
    <View style={styles.extras}>{noting ? null : <Button small kind="quiet" icon="square-pen" testID="ask-note" label="Add a note" onPress={() => setNoting(true)} />}{clip ? <Button small kind="quiet" icon="x" testID="ask-clip-drop" label={`Clip, ${clip} sec`} spoken={`Clip, ${clip} seconds. Delete it`} onPress={() => setClip(undefined)} /> : <Button small kind="quiet" icon="camera" testID="ask-clip" label="Add a clip" onPress={() => setFilming(true)} />}</View>
  </Cover>;
}

/** The goals whose turn it is. `from: workout` keeps to the body parts trained today and holds the workout's clock. */
export function CheckIn({ p }: { p: Params }) {
  const { s, set, go, back } = useForm(), [kept, keep] = useLearn(), during = p.from === 'workout', moves = s.live?.moves ?? s.workouts.find((w) => w.date === TODAY)?.moves ?? [];
  const [list] = useState<Thing[]>(() => { const k = keptOf(s), due = dueGoals(s, during ? partsOf(moves) : undefined); return p.id ? [thingOf(k, p.id)].filter((t): t is Thing => !!t && canTry(s, t)) : due.length ? due : during || s.profile.onHold ? [] : k.goals.flatMap((id) => { const t = thingOf(k, id); return t && canTry(s, t) ? [t] : []; }); });
  const [at, setAt] = useState(0), [said, setSaid] = useState<{ thing: Thing; was?: Felt; a: Answer }[]>([]), held = useRef(false);
  // The workout waits while someone is here, and goes on when they leave.
  useEffect(() => { if (during && s.live && s.live.pausedAt === null) { held.current = true; set((f) => pause(f, Date.now())); } return () => { if (held.current) set((f) => resume(f, Date.now())); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const t = list[at], answer = t ? answerOf(s, t) : { is: 'yes' as const }, out = during && s.live ? 'Start the workout' : 'Done';
  if (!list.length) return <Cover testID="check-in" tall><Empty title={s.profile.onHold ? 'On hold for now' : 'Nothing to check today'} action="Close" onAction={back}>{s.profile.onHold ? 'Check with a doctor first. Your goals wait here.' : soreNow(s) ? `${soreNow(s)}: sore right now. Your goals wait, and keep their place.` : 'What is hard for you to do is left out.'}</Empty></Cover>;
  if (t) return <Ask key={t.id} testID="check-in" title={t.name} hint={answer.is === 'rather' ? 'Think of the last time you did it. No need to try it now.' : t.ask} beside={answer} move={t.move} was={feltOf(kept, t.id)[0]} place={kept.where[t.id] ?? 'effort'} where={list.length > 1 ? `${at + 1} of ${list.length}` : undefined} next={at < list.length - 1 ? 'Next' : 'Save'}
    onNext={(a) => { const was = feltOf(kept, t.id)[0]; keep(checkedIn(kept, t.id, a)); setSaid([...said, { thing: t, was, a }]); setAt(at + 1); }} onSkip={() => (at === list.length - 1 && !said.length ? back() : setAt(at + 1))} onHurts={() => { setAt(at + 1); go('sore'); }} />;
  return <Told said={said} out={out} onDone={back} />;
}
function Told({ said, out, onDone }: { said: { thing: Thing; was?: Felt; a: Answer }[]; out: string; onDone: () => void }) {
  const { s } = useForm(), styles = useStyles(), [kept] = useLearn(), next = nextCheckIn(s, kept), won = said.filter((x) => x.a.place === 'easy'), harder = said.some((x) => x.a.feel === 'harder');
  return <Cover testID="check-in" tall footer={<Button testID="check-in-done" label={out} onPress={onDone} />}>
    <Txt role="pageTitle" accessibilityRole="header">{won.length ? 'You can do this now' : said.length ? 'Thanks. It’s noted.' : 'Another time, then'}</Txt>
    {won.map((x) => <View key={x.thing.id} style={styles.won}><Icon name="circle-check" tone="action" /><View style={styles.grow}><Txt role="button">{x.thing.name}</Txt><Txt tone="soft">Checked off your list. Pick something new when you feel like it.</Txt></View></View>)}
    {said.length ? <Rows>{said.map(({ thing, was, a }) => <View key={thing.id} style={styles.told}><Txt role="bodyStrong">{thing.name}</Txt>{was ? <ThenNow was={was} feel={a.feel} place={a.place} /> : <Txt tone="soft">{`First check: ${a.place ? placeName(a.place).toLowerCase() : 'noted'}. Next time you can compare.`}</Txt>}{a.words ? <Txt role="meta" tone="soft">{a.words}</Txt> : null}</View>)}</Rows> : null}
    {harder ? <Txt>Some days feel harder. Sleep, stress and a busy week all do that. Your plan stays as it is.</Txt> : null}
    {next && !s.live ? <Txt tone="soft">{`Next check-in: ${next <= TODAY ? 'when you like' : `${longDay(next)}, ${shortDate(next)}`}.`}</Txt> : null}
  </Cover>;
}

/** After doing a movement: how it felt this time. */
export function FeltPage({ p }: { p: Params }) {
  const { s, go, back, say } = useForm(), [kept, keep] = useLearn(), was = feltOf(kept, p.id)[0];
  if (!movementById[p.id]) return <Cover testID="felt" tall><Empty title="This movement isn't in the library" action="Close" onAction={back} /></Cover>;
  // A note belongs to the day it was done, so it shows beside those sets.
  const day = s.live?.moves.some((m) => m.id === p.id) ? TODAY : p.date ?? s.sessions.find((x) => x.moves.some((m) => m.id === p.id))?.date ?? TODAY;
  return <Ask testID="felt" title={`How did it feel?`} hint={`${nameOf(p.id)}, ${sayDay(day).startsWith('T') || sayDay(day) === 'Yesterday' ? sayDay(day).toLowerCase() : sayDay(day)}`} move={p.id} was={was?.date === day ? feltOf(kept, p.id)[1] : was} next="Save" onHurts={() => { back(); go('sore'); }}
    onNext={(a) => { const add = addFelt(kept, p.id, a), [now, ...rest] = add.felt!; keep({ felt: [{ ...now, date: day }, ...rest.filter((x) => !(x.of === p.id && x.date === day))] }); back(); say('Saved.'); }} />;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, title: { gap: space.s4 }, pair: { flexDirection: roomy ? 'column' : 'row', gap: space.s8 }, cell: { flex: roomy ? undefined : 1, backgroundColor: c.quiet, borderRadius: size.small, paddingVertical: space.s12, paddingHorizontal: space.s16, gap: 0 }, cellOn: { backgroundColor: c.chosen },
  low: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.s24 }, extras: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, flush: { alignSelf: 'flex-start', paddingHorizontal: 0 }, won: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, told: { padding: space.s16, gap: space.s8 },
}));
