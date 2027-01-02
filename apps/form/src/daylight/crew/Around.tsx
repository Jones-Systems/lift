// What sits around a workout: a few easy movements first, an exact number for a set, and your line on a locked phone while Coach talks.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SignIn as Plain, SignInLook, signInDark, type Moment } from '../../sign-in';
import { TextScaleOverride } from '../../variants/a/theme';
import { hearsWords } from '../../whole/areas/people/live/session';
import { useLiveCoach } from '../../whole/areas/people/live/useLiveCoach';
import { LiveCard, LockFace } from '../../whole/areas/snacks/Home';
import { first as snacks } from '../../whole/areas/snacks/keep';
import { keptStart } from '../../whole/areas/workout/Reading';
import { warmUpFor } from '../../whole/areas/workout/moves';
import { helpFor } from '../../whole/core/care';
import { cuesFor, endRest, lastTime, logSet, nameOf, sayLoad, setDraft, setsDone } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { SignIn } from '../../whole/SignIn';
import { Face } from './Faces';
import { Lane } from './Lane';
import { Below, Link, Links } from './parts';
import { Full, Ruler, Top } from './pieces';
import { box, clear, face, text, wash } from './tokens';

/** Easy movements for the parts today uses. Nothing is logged or timed. */
export function WarmUp() {
  const { s, back, mine } = useForm(), styles = useStyles(), { short, roomy } = useLook(), [, keep] = mine('workout', keptStart), [list] = useState(() => warmUpFor(s, s.live?.moves ?? [])), [at, setAt] = useState(0), now = list[at], next = list[at + 1], go = s.live?.moves[s.live.at], over = () => { back(); keep({ warm: true }); };
  if (!now || !go) return <Full testID="warm-up" middle onClose={back} footer={<Button testID="warm-back" label="Back" onPress={back} />}><Top title="Walk around for a few minutes" sub={go ? 'None of the usual warm-up movements suit you today.' : 'No workout is open.'} /></Full>;
  return <Full testID="warm-up" steps={[list.length]} at={at} label={`Warm-up, ${at + 1} of ${list.length}`} onClose={over} closeWord="Skip to your workout" onBack={at ? () => setAt(at - 1) : undefined} footer={<Button testID="warm-next" icon={next ? undefined : 'play'} label={next ? 'Next' : `Start ${nameOf(go.id).toLowerCase()}`} onPress={() => (next ? setAt(at + 1) : over())} />}>
    <View style={{ height: short || roomy ? box.shortLow : box.figureShort }}><Person key={now.id} id={now.id} /></View>
    <Arrive key={now.id} style={styles.gap}><View style={styles.row}><Txt role="stat" digits style={short || roomy ? undefined : text.count}>{`${now.reps}`}</Txt><View style={styles.grow}><Txt role="exerciseTitle" accessibilityRole="header">{nameOf(now.id)}</Txt><Txt tone="soft">{now.id === 'standing-march' ? 'steps, nice and slow' : 'times, nice and slow'}</Txt></View></View>{helpFor(s, now.id) ? <Txt role="bodyStrong">{helpFor(s, now.id)}</Txt> : null}<Txt role="button">{cuesFor(s, now.id)[0]?.text ?? ''}</Txt><Txt tone="soft">{now.why}</Txt></Arrive></Full>;
}

const room = { load: [0, 300], reps: [1, 50], secs: [5, 300] } as const;
/** One number of this set, as exact as you like: slide, step by one, or tap it and type. */
export const exact = (what: 'load' | 'reps' | 'secs') => function Exact() {
  const { s, set, back } = useForm(), live = s.live, m = live?.moves[live.at]; if (!live || !m) return <Below testID="amount-sheet"><Txt>No workout is open.</Txt></Below>;
  const units = what === 'load' ? s.profile.units : 'lb', one = units === 'kg' ? 2.205 : 1, value = Math.round((live.draft[what] ?? 0) / one), [min, max] = room[what], put = (n: number) => { const next = Math.round(Math.min(max, Math.max(min, n * one)) * 10) / 10; set((f) => setDraft(f, what === 'load' ? { load: next || null } : { [what]: next })); }, say = (n: number) => (what === 'load' ? sayLoad({ load: n }, m.id, s.profile.units) : `${n} ${what === 'reps' ? 'reps' : 'seconds'}`), last = lastTime(s, m.id)?.sets[live.set]?.[what], plan = m.sets[live.set]?.[what], picks = ([['plan', 'Plan', plan], ['last', 'Last time', last]] as const).filter(([, , n]) => n && n !== live.draft[what]);
  return <Below testID="amount-sheet" footer={<Button testID="amount-done" label="Done" onPress={back} />}><Txt tone="soft">{`${nameOf(m.id)}, set ${live.set + 1} of ${m.sets.length}`}</Txt>
    <Ruler testID="amount" label={what === 'load' ? 'weight' : what === 'reps' ? 'reps' : 'seconds'} value={what === 'load' && !value ? 'None' : `${value}`} unit={what === 'load' ? (value ? s.profile.units : '') : what === 'reps' ? 'reps' : 'seconds'} downOff={value <= min} upOff={value * one >= max} onStep={(by) => put(value + by)} onType={(x) => { const n = Number(x.replace(/[^\d.]/g, '')); if (!/\d/.test(x) || n * one > max || n * one < min) return false; put(n); return true; }} />
    {picks.length ? <Links>{picks.map(([id, word, n]) => <Link key={id} testID={`pick-${id}`} label={`${word}: ${say(n!)}`} onPress={() => put(n! / one)} />)}</Links> : what === 'load' && m.find ? <Txt tone="soft">Pick something you could lift easily. You can go up after the first set.</Txt> : null}</Below>;
};

/** Your line on a locked phone, with what Coach says and whether it can hear. */
export function LiveLock() {
  const { s, set, go, mine } = useForm(), [k] = mine('snacks', snacks), styles = useStyles(), { scale } = useLook(), { top, bottom } = useSpot(), coach = useLiveCoach(), [now, setNow] = useState(() => Date.now()), locked = useRef(coach.setLocked), live = s.live;
  useEffect(() => { locked.current = coach.setLocked; }); useEffect(() => { const lock = locked; lock.current(true); return () => lock.current(false); }, []); useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, []);
  const over = live?.phase === 'rest' && live.restEnds !== null && now >= live.restEnds && live.pausedAt === null; useEffect(() => { if (over) set(endRest); });
  const { on, mic, muted, hears } = coach, open = mic === 'always' && !muted && hears.why !== 'refused';
  return <View testID="live-lock" style={[styles.lock, { paddingTop: top, paddingBottom: bottom }]}><TextScaleOverride fontScale={Math.min(scale, 1.2)}><LockFace whole foot={<>{live ? <LiveCard live={live} now={now} units={s.profile.units} names={k.open} onOpen={() => go('workout')} onLog={() => set((f) => logSet(f, Date.now()))} onSkip={() => set(endRest)}>
    <Lane mine groups={live.moves.map((m) => m.sets.length)} done={setsDone(live)} rider={<Face me of={face.lane} />} label={`${setsDone(live)} sets done`} />
    {on ? <>{coach.line && k.open ? <Txt role="meta">{coach.line}</Txt> : null}<View style={styles.hears}><Icon name={mic === 'hold' ? 'lock' : hears.is ? 'mic' : hears.why === 'coach-talking' ? 'volume-2' : 'mic-off'} tone={hears.is ? 'action' : 'soft'} /><View accessibilityLiveRegion="polite" style={styles.grow}><Txt role="bodyStrong" testID="lock-sign">{mic === 'hold' ? 'Unlock to talk' : hearsWords[hears.why]}</Txt></View>{mic === 'always' && hears.why !== 'refused' ? <Button small kind="quiet" testID="lock-mute" label={open ? 'Mute' : 'Unmute'} onPress={() => coach.setMuted(open)} /> : null}</View></> : null}
  </LiveCard> : <Button testID="lock-open" label="Open Form" onPress={() => go('today')} />}<Txt role="caption" tone="soft" style={styles.center}>{live ? 'Sample locked phone. Tap the card to open Form.' : 'No workout is under way.'}</Txt></>} /></TextScaleOverride></View>;
}

/** The shared sign-in by itself, in each of its moments. */
export function SignInMoments({ p }: { p: Params }) {
  const { mine, back, home, say } = useForm(), [{ moment }] = mine('signIn', { moment: 'buttons' as Moment }), styles = useStyles(), spot = useSpot(), dark = p.dark === '1', title = ['buttons', 'waiting', 'failed', 'canceled', 'unavailable'].includes(moment), done = () => { home('today'); say("You're in. This is a preview, so nothing was saved."); };
  return <View testID="sign-in-set" style={[styles.page, dark && { backgroundColor: signInDark.page }]}><View style={[styles.signTop, dark && styles.clear, { paddingTop: spot.top }]}><IconButton bare icon="x" label="Close" testID="sign-in-close" onPress={back} /></View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.signIn, { paddingBottom: spot.bottom + space.s24 }]}>
    {title ? <>{dark ? null : <Face me of={face.big} />}<Txt role="display" accessibilityRole="header" style={dark ? { color: signInDark.ink } : undefined}>Sign in to Form</Txt></> : null}{dark ? <SignInLook scheme="dark"><Plain moment={moment} onDone={done} /></SignInLook> : <SignIn moment={moment} onDone={done} />}</ScrollView></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, gap: { gap: space.s12 }, center: { textAlign: 'center' as const }, row: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: roomy ? space.s4 : space.s16 }, lock: { flex: 1, backgroundColor: wash.aqua }, hears: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target },
  page: { flex: 1, backgroundColor: c.panel }, clear: { backgroundColor: clear }, signTop: { backgroundColor: wash.sand, alignItems: 'flex-end', paddingHorizontal: space.s12 }, signIn: { paddingHorizontal: size.gutter, paddingTop: space.s32, gap: space.s24 },
}));
