// Coach inside the workout. The workout stays as it is; this adds Coach's words just above it, and that strip is also the place to talk.
// Every spoken word is shown. This preview opens no microphone and plays nothing: voices are samples, and the strip says so.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { callOutAt, hearsWords, LIMIT, slowFor, slowLength, useLiveCoach, type LiveActs, type LiveCoach, type Mic } from '../../whole/areas/people/live';
import { momentOf } from '../../movements/figure/clips';
import { walkFor } from '../../whole/areas/people/live/scripts';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { PlannedMove } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, SheetBody, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import type { Training } from '../shared/useTraining';
import { wash } from '../shared/tokens';
import { Choices } from './controls';
import { Wave } from './Listen';
import { Cap } from './page';
import { capital, Sentence, useBig, Word, type Bit } from './say';
import { huge, k } from './tokens';

export type Big = { words: string; under?: string; icon?: IconName; /** Where the person is in the movement, so they go down as Coach says it. */ phase?: number };
export type Pace = { on: boolean; start: () => void; stop: () => void; can: boolean; rep: number; of: number; big: Big | null };
export type Coached = { coach: LiveCoach; pace: Pace; big: Big | null; /** Something to show above the workout. */ open: boolean; close: () => void; press: () => void; walk: () => void; canWalk: boolean };

/** Everything live in one workout: Coach, slow reps counted out loud, and the seconds left on a hold. `still` holds one call-out to look at. */
export function useCoached(t: Training, m: PlannedMove, still?: string): Coached {
  const form = useForm(), { s, set } = form, acts = useRef<LiveActs>({}), coach = useLiveCoach(acts.current), pace = usePace(t, m, coach, still), hold = useHoldCalls(t, m, coach, still), [over, setOver] = useState(false), ended = useRef(coach.ended);
  const work = !t.resting && !t.done; acts.current = {}; if (work) acts.current.log = () => t.log(); if (t.resting) acts.current.ready = t.rest.skip; if (work && pace.can) acts.current.pace = pace.start;
  // How it ended is said once, and the workout carries on under it.
  useEffect(() => { if (ended.current === coach.ended) return; ended.current = coach.ended; setOver(!!coach.ended); }, [coach.ended]);
  useEffect(() => { if (!over || coach.ended !== 'asked') return undefined; const timer = setTimeout(() => setOver(false), 5000); return () => clearTimeout(timer); }, [over, coach.ended]);
  const walk = () => {
    const steps = walkFor(s, m.id); if (!steps) return; pace.stop(); if (coach.on) { coach.startWalk(m.id); return; } if (coach.secondsLeft <= 0) { coach.start(); return; }
    // One tap and it starts. There is no greeting and no guide first.
    const used = LIMIT - coach.secondsLeft; set((f) => ({ ...f, areas: { ...f.areas, live: { guideSeen: coach.guideSeen, mic: coach.mic, ...f.areas.live, begin: { mic: coach.mic, used, walk: { id: m.id, steps, i: 0, said: false, paused: false } } } } }));
  };
  return { coach, pace, big: pace.big ?? hold, open: coach.on || over, close: () => (coach.on ? coach.end() : setOver(false)), press: () => { if (!coach.on) coach.start(); }, walk, canWalk: work && coach.canWalk(m.id) };
}
/** Slow reps: down for three, up for two, on one clock. It stops when the set is logged, the workout is held, or someone says so. */
function usePace(t: Training, m: PlannedMove, coach: LiveCoach, still?: string): Pace {
  const slow = slowFor(m.id), reps = t.draft.reps ?? 0, set = { reps, slow }, [from, setFrom] = useState<number | null>(null), [now, setNow] = useState(0), held = t.held || t.paused || t.resting || t.done, key = `${m.key}-${t.live?.set}-${t.live?.phase}`, last = useRef(''), say = useRef(coach.callOut); say.current = coach.callOut;
  const [word, setWord] = useState<string | null>(null), looking = still === 'down' || still === 'up', secs = from === null ? 0 : Math.max(0, Math.floor((now - from) / 1000)), one = slow ? slow.down + slow.up : 1, on = from !== null, can = !!slow && !t.timed;
  const stop = useCallback(() => { setFrom(null); setWord(null); last.current = ''; }, []);
  useEffect(() => { stop(); }, [key, stop]); useEffect(() => { if (held) stop(); }, [held, stop]);
  useEffect(() => { if (!on) return undefined; const timer = setInterval(() => setNow(Date.now()), 50); return () => clearInterval(timer); }, [on]);
  const call = on ? callOutAt(set, secs) : null, id = call ? `${secs}-${call.words}` : '';
  useEffect(() => { if (!call || last.current === id) return; last.current = id; setWord(call.words); say.current(call); });
  useEffect(() => { if (!on || secs < slowLength(set) + 2) return; stop(); });
  const words = looking ? (still === 'down' ? 'Down' : 'Up') : word, rep = looking ? 3 : Math.min(reps, Math.floor(secs / one) + 1);
  return { on: on || looking, can, start: () => { if (can) { coach.stopWalk(); setNow(Date.now()); setFrom(Date.now() + 1500); setWord('Ready'); } }, stop, rep, of: reps, big: (on || looking) && words ? { words, under: words === 'Done' ? 'Log it when you’re ready.' : words === 'Ready' ? 'Slow and steady.' : `Rep ${rep} of ${reps}`, icon: words === 'Down' ? 'arrow-down' : words === 'Up' ? 'arrow-up' : undefined, phase: looking ? 0.3 : !slow || from === null || now < from || words === 'Done' ? 0 : along(m.id, (now - from) / 1000, slow) } : null };
}
/** How far through the movement someone is on the slow clock. A movement that changes sides does one side in each rep. */
export function along(id: string, secs: number, slow: NonNullable<ReturnType<typeof slowFor>>): number {
  const first = slow.first === 'down' ? slow.down : slow.up, one = slow.down + slow.up, rep = Math.floor(secs / one), at = secs % one, ease = (x: number) => x * x * (3 - 2 * x), half = at < first ? ease(at / first) / 2 : 0.5 + ease((at - first) / (one - first)) / 2;
  return momentOf(id, 0.5) === 0.5 ? half : ((rep % 2) + half) / 2;
}
/** 20, 10 and 5 seconds left, and then done, from the same clock as the number on the screen. They show with Coach on or off. */
function useHoldCalls(t: Training, m: PlannedMove, coach: LiveCoach, still?: string): Big | null {
  const [big, setBig] = useState<Big | null>(null), goal = t.draft.secs ?? 0, { on, left } = t.hold, was = useRef({ on: false, left: 0 }), key = `${m.key}-${t.live?.set}-${t.live?.phase}`, place = useRef(key), say = useRef(coach.callOut); say.current = coach.callOut;
  useEffect(() => {
    const before = was.current, same = place.current === key; was.current = { on, left }; place.current = key; if (!same) { setBig(null); return; }
    const call = on && left !== before.left ? callOutAt({ secs: goal }, goal - left) : !on && before.on && before.left <= 1 ? callOutAt({ secs: goal }, goal) : null;
    if (call) { setBig({ words: call.words, under: call.words === 'Done' ? 'Let it go and breathe.' : 'seconds left' }); say.current(call); } else if (!on && before.on) setBig(null);
  }, [on, left, goal, key]);
  useEffect(() => { if (!big) return undefined; const timer = setTimeout(() => setBig(null), 2200); return () => clearTimeout(timer); }, [big]);
  return still && /^\d+$/.test(still) ? { words: still, under: 'seconds left' } : big;
}

/* ---------------- what shows ---------------- */

/** One call-out, large enough to read from the floor. */
export function CallBig({ big, id, small, onStop }: { big: Big; /** The movement, when it carries on under the words. */ id?: string; small?: boolean; onStop?: () => void }) {
  const styles = useStyles(), { roomy, short } = useLook();
  return <View testID="call-out" accessibilityLiveRegion="assertive" style={styles.call}>{id ? <View style={styles.fill}><Person id={id} {...(big.phase === undefined ? null : { playing: false, phase: big.phase })} /></View> : null}
    <View style={[styles.callWords, !id && styles.callAlone]}>{big.icon ? <View style={styles.callIcon}><Icon name={big.icon} tone="onAction" box={short ? 28 : 36} /></View> : null}<Arrive key={big.words} fast rise={big.words === 'Up' ? 24 : big.words === 'Down' ? -24 : 0}><Txt role="stat" digits maxFontSizeMultiplier={1} style={small || (id && (short || roomy)) ? huge.restSmall : huge.rest}>{big.words}</Txt></Arrive></View>
    <View style={[styles.callUnder, !id && styles.callAlone]}><Cap max={1.4}><Txt role="sectionTitle" digits>{big.under}</Txt></Cap>{onStop ? <Word mark={{ id: 'pace-stop', text: 'stop counting', onPress: onStop }} /> : null}</View>
  </View>;
}
/** The walk-through: the person moving, and the one written cue Coach is talking about. */
export function Walk({ coach, m }: { coach: LiveCoach; m: PlannedMove }) {
  const styles = useStyles(), { short, roomy } = useLook(), walk = coach.walk!, cues = walk.of - 2, title = walk.cue ?? (walk.step ? 'That’s all of it.' : nameOf(m.id)), role = short ? 'bodyStrong' as const : 'sectionTitle' as const, row = short || roomy;
  const words = <View style={styles.walkWords}><Cap max={short ? 1.4 : 1.6}>{short && roomy ? null : <Txt role="meta" tone="soft">{walk.cue ? `Cue ${walk.step} of ${cues}` : walk.step ? 'Start when you’re ready' : `${cues === 1 ? 'One cue' : `${cues} cues`}, one at a time`}</Txt>}<Arrive key={walk.step} fast rise={12}><View testID="walk-cue" style={walk.cue ? styles.lit : null}><Txt role={role}>{title}</Txt></View></Arrive></Cap></View>;
  return <View testID="walk" style={[styles.walk, row && styles.walkRow]}>{row ? <Pic id={m.id} box={roomy && short ? k.picSmall : k.corner} plain /> : <View style={styles.fill}><Person id={m.id} /></View>}{words}</View>;
}

/** Coach's words, with the ones already said in ink and the rest still to come. */
function Said({ words, talking, role }: { words: string; talking: boolean; role: 'body' | 'bodyStrong' | 'sectionTitle' }) {
  const { calm } = useLook(), list = words.split(' '), [n, setN] = useState(talking && !calm ? 1 : list.length), all = !talking || calm || n >= list.length;
  useEffect(() => { if (all) return undefined; const timer = setTimeout(() => setN(n + 1), 340); return () => clearTimeout(timer); }, [n, all]);
  return <Txt role={role} testID="coach-line">{all ? words : <>{`${list.slice(0, n).join(' ')} `}<Txt role={role} tone="soft">{list.slice(n).join(' ')}</Txt></>}</Txt>;
}
const SIGN: Record<LiveCoach['hears']['why'], IconName> = { listening: 'mic', off: 'mic-off', muted: 'mic-off', 'coach-talking': 'message-circle', 'not-held': 'mic', refused: 'mic-off', interrupted: 'mic-off', paused: 'pause' };
const HOLD = 400;
/** A spoken line with more letters than this is set a little smaller on a small phone, so it never covers the cue it is about. */
const LONG = 76;
/** Just above the workout: what Coach says, and the large place to talk. Hold it, or tap it once to start and again to stop. */
export function Strip({ live }: { live: Coached }) {
  const { coach } = live, { go, coach: type } = useForm(), styles = useStyles(), { short, roomy, narrow } = useLook(), { hears, mic, on, walk } = coach, down = useRef<{ at: number; began: boolean } | null>(null), held = mic === 'hold' && hears.is, yours = hears.words, [tapped, setTapped] = useState(false);
  const begin = () => { if (!on) return; down.current = { at: Date.now(), began: mic === 'hold' && !held }; setTapped(false); if (mic === 'hold' && !held && hears.why !== 'refused') coach.talk(); };
  const end = () => { const d = down.current; if (d?.began && Date.now() - d.at > HOLD) { coach.stopTalk(); down.current = null; } };
  const press = () => {
    const d = down.current; down.current = null; if (!on) return; if (hears.why === 'refused') go('ask-mic'); else if (mic === 'off') type(true); else if (mic === 'always') { if (coach.muted) coach.setMuted(false); else coach.say(''); }
    else if (!d) { if (held) coach.stopTalk(); else { coach.talk(); setTapped(true); } } else if (!d.began) coach.stopTalk(); else setTapped(true);
  };
  const idle = mic === 'off' ? 'Tap here to type. Your workout carries on as normal.' : mic === 'always' ? 'Just talk. Say “this feels heavy”, or ask me anything.' : 'Hold here to talk. Say “this feels heavy”, or ask me anything.', role = short || walk ? 'body' as const : 'bodyStrong' as const,
    // On a small phone the strip closes up to one line when nobody is talking, so every cue shows again.
    quiet = short && !held && !yours && !coach.talking && !coach.ask && !coach.picks.length && !walk && !live.pace.on;
  // Without the microphone, "hold to talk" would be wrong. Say what still works.
  const deaf = hears.why === 'refused' && coach.lines.length < 2, heard = /“(.+)”/.exec(coach.ask ?? '')?.[1];
  const mode = (text: string): Bit => ({ id: 'live-mic', text, hint: 'Changes how Coach hears you', onPress: () => go('live-mic') }), sign: Bit[] = held ? [tapped ? 'Tap when you’re done' : 'I can hear you'] : hears.why === 'not-held' ? [mode('Hold'), 'to talk'] : hears.why === 'listening' ? narrow || roomy ? [mode('Listening')] : [mode('Always'), 'listening'] : hears.why === 'off' ? ['Microphone', mode('off')] : hears.why === 'refused' ? [narrow || roomy ? 'Mic' : 'Microphone', mode('not allowed')] : hears.why === 'coach-talking' ? [mode(mic === 'always' ? 'Coach' : 'Hold'), mic === 'always' ? 'is talking' : 'to talk'] : hears.why === 'muted' ? [mode('Muted')] : [hearsWords[hears.why]];
  const closed = <IconButton bare icon="x" testID="live-end" label={on ? 'End live coaching' : 'Close'} onPress={live.close} />;
  if (!on) return <View testID="live-strip-over" style={[styles.strip, styles.row]}><View style={styles.grow} accessibilityLiveRegion="polite"><Cap max={short ? 1.15 : 1.5}><Txt role="body" testID="coach-line">{coach.line}</Txt></Cap></View>{closed}</View>;
  const talk = { onPressIn: begin, onPressOut: end, onPress: press }, button = { ...talk, testID: 'live-talk', accessibilityRole: 'button' as const, accessibilityHint: 'Hold it, or tap once to start and again to stop', accessibilityLabel: held ? 'Stop talking' : mic === 'off' ? 'Type to Coach' : mic === 'always' ? (coach.muted ? 'Unmute' : 'Talk now') : 'Talk to Coach' };
  // Anywhere on the strip is a place to talk. One part of it carries the name for a screen reader.
  return <Pressable testID="live" accessible={false} tabIndex={-1} {...talk} style={({ pressed }) => [styles.strip, (held || pressed) && styles.hearing]}><Cap max={short ? (walk && (coach.line?.length ?? 0) > LONG ? 1.1 : 1.35) : 1.5}>
    {quiet ? null : <Pressable {...button} style={styles.talk}>
      <View accessibilityLiveRegion="polite" style={styles.fillIn}>{yours ? <Txt role={role} tone="action" testID="your-words">{`“${yours}”`}</Txt> : held ? <Wave low on /> : live.pace.on ? <Txt role={role}>I’ll count. You move.</Txt> : walk?.paused ? <Txt role={role}>Paused. Go on when you’re ready.</Txt> : deaf ? <Txt role={role}>I can’t hear you, but I can still talk you through it and count for you.</Txt> : coach.line ? <Said key={coach.line} words={coach.line} talking={coach.talking} role={role} /> : <Txt role={role} tone="soft">{idle}</Txt>}</View>
    </Pressable>}
    {coach.picks.length && !held ? <View style={styles.picks}>{coach.picks.slice(0, 3).map((x, i) => <Word key={x.say} mark={{ id: `live-pick-${i}`, text: x.label, hint: 'Says this', onPress: () => coach.say(x.say) }} />)}</View> : null}
    {coach.ask && !held ? <View style={styles.picks}>{heard ? <Word mark={{ id: 'live-yes', text: 'yes, do it', hint: 'Coach does what you said', onPress: () => coach.say(heard) }} /> : null}<Word mark={{ id: 'live-not-you', text: 'not for you', hint: 'Coach goes on and nothing changes', onPress: () => coach.say('') }} /></View> : null}
    {walk ? <View style={styles.row}><WalkButtons coach={coach} />{closed}</View>
      : <View style={styles.row}><Pressable {...(quiet ? button : { ...talk, accessible: false, tabIndex: -1 as const })} style={[styles.sign, hears.is && styles.signOn, hears.why === 'muted' && styles.signMuted]}><Icon name={SIGN[hears.why]} tone={hears.is ? 'onAction' : 'ink'} box={size.iconSmall} /></Pressable><View style={styles.grow}><Cap max={narrow && mic === 'always' ? 1 : 1.5}><Sentence role="bodyStrong" testID="live-sign" bits={sign} /></Cap></View>
        {mic === 'always' && hears.why !== 'refused' ? <Cap max={narrow ? 1 : 1.5}><Button small kind={coach.muted ? 'main' : 'quiet'} icon={narrow || roomy ? undefined : coach.muted ? 'mic' : 'mic-off'} testID="live-mute" label={coach.muted ? 'Unmute' : 'Mute'} onPress={() => coach.setMuted(!coach.muted)} style={narrow || roomy ? undefined : styles.mute} /></Cap> : null}{closed}</View>}
    {short || coach.ask ? null : <Txt role="caption" tone="soft">{coach.secondsLeft < 600 ? `About ${Math.max(1, Math.round(coach.secondsLeft / 60))} min left with Coach. Your workout carries on after. ` : ''}Sample words. No microphone or sound here.</Txt>}
  </Cap></Pressable>;
}
function WalkButtons({ coach }: { coach: LiveCoach }) {
  const styles = useStyles(), { narrow, roomy } = useLook(), paused = !!coach.walk?.paused, tight = narrow || roomy, pause = { icon: paused ? 'play' as const : 'pause' as const, label: paused ? 'Go on' : 'Pause', testID: 'walk-pause', onPress: () => coach.pauseWalk(!paused) }, again = { icon: 'rotate-ccw' as const, label: 'Again', testID: 'walk-again', onPress: coach.againWalk }, skip = { icon: 'chevrons-right' as const, label: 'Skip', testID: 'walk-skip', onPress: coach.skipStep };
  return <View style={styles.walkButtons}><Button small icon={pause.icon} label={pause.label} testID={pause.testID} onPress={pause.onPress} style={styles.onAction} />{[again, skip].map((x) => (tight ? <IconButton key={x.testID} icon={x.icon} label={x.label === 'Again' ? 'Say that again' : 'Skip to the next cue'} testID={x.testID} onPress={x.onPress} /> : <Button key={x.testID} small kind="quiet" icon={x.icon} label={x.label} testID={x.testID} onPress={x.onPress} />))}</View>;
}

/* ---------------- what Coach can do, and how it hears you ---------------- */

const TRY: readonly (readonly [words: string, does: string])[] = [['Walk me through it', 'It goes cue by cue while you move.'], ['This feels heavy', 'Your next set gets lighter. You can undo it.'], ['Count with me', 'It says down and up for slow reps, and the time left on a hold.'], ['What did I do last time?', 'It looks in your log.'], ['My knee hurts', 'It stops and opens help.']];
/** Shown once, before the first time, and always there from "How it hears you". */
export function LiveGuide() {
  const { back, go } = useForm(), styles = useStyles(), coach = useLiveCoach(), { mic } = coach, done = useRef(coach.guideDone); done.current = coach.guideDone;
  useEffect(() => () => done.current(), []);
  return <SheetBody testID="live-guide" footer={<Button label="Got it" testID="live-guide-done" onPress={back} />}>
    <Sentence role="sectionTitle" bits={['While you train, you can say things like these.']} />
    <View>{TRY.map(([words, does], i) => <View key={words} style={[styles.try, i > 0 && styles.hair]}><Txt role="sectionTitle">{`“${words}”`}</Txt><Txt role="meta" tone="soft">{does}</Txt></View>)}</View>
    <Sentence role="sectionTitle" bits={['I hear you', { id: 'guide-mic', text: mic === 'hold' ? 'while you hold' : mic === 'always' ? 'all the time' : 'never, so you type', onPress: () => go('live-mic') }, '.']} />
    <Txt tone="soft">We have an hour together in each workout. After that it carries on without me.</Txt>
  </SheetBody>;
}
const MICS: readonly { id: Mic; text: string; sub: string }[] = [{ id: 'hold', text: 'while I hold', sub: 'Or tap once to start, and again to stop.' }, { id: 'always', text: 'all the time', sub: 'Just talk. One tap mutes it, and it stays muted.' }, { id: 'off', text: 'never', sub: 'Coach still talks. You type or tap.' }];
export function LiveMic() {
  const { back, go } = useForm(), { mic, setMic, hears } = useLiveCoach(), big = useBig();
  return <SheetBody testID="live-mic" footer={<Button label="Done" testID="live-mic-done" onPress={back} />}>
    <Sentence role={big} bits={[`Coach hears me ${MICS.find((x) => x.id === mic)!.text}.`]} />
    {hears.why === 'refused' ? <Sentence role="bodyStrong" bits={['Your phone isn’t letting Form use the microphone. You can', { id: 'live-mic-ask', text: 'turn it on', onPress: () => go('ask-mic') }, '.']} /> : null}
    <Choices label="When Coach hears you" list={MICS.map((x) => ({ ...x, text: capital(x.text), on: x.id === mic }))} onPick={(id) => setMic(id as Mic)} />
    <Txt tone="soft">{mic === 'always' ? 'If other people are talking, it acts only on words about your workout. If it isn’t sure, it asks on the screen. With the phone locked it keeps listening while your workout is open, and Mute is on the lock screen.' : mic === 'hold' ? 'With the phone locked, it can’t hear you. Unlock it to talk.' : 'The time left on a hold still shows large.'}</Txt>
    <Txt tone="soft">Music gets quieter while either of you talks. It never stops. A phone call turns the microphone off, and so does ending your workout.</Txt>
    <Sentence role="bodyStrong" bits={['See', { id: 'live-mic-guide', text: 'what I can say', onPress: () => go('live-guide') }, '.']} />
  </SheetBody>;
}

const useStyles = makeStyles(({ c, short, roomy }) => ({
  fill: { flex: 1, minHeight: 0 }, grow: { flex: 1, minWidth: 0 }, fillIn: { minHeight: short ? 0 : space.s40, justifyContent: 'center' }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target },
  strip: { marginHorizontal: space.s8, marginBottom: space.s8, paddingHorizontal: space.s12, paddingVertical: short ? space.s4 : space.s8, gap: short ? 0 : space.s4, borderRadius: k.cornerRadius, backgroundColor: wash.aquaDeep }, hearing: { backgroundColor: wash.glow }, talk: { minHeight: size.target, justifyContent: 'center', paddingHorizontal: space.s4, paddingVertical: space.s4, borderRadius: k.markRadius },
  picks: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s12, paddingHorizontal: space.s4, paddingBottom: space.s8 },
  sign: { width: k.mini, height: k.mini, borderRadius: k.mini / 2, backgroundColor: wash.white, alignItems: 'center', justifyContent: 'center' }, signOn: { backgroundColor: c.action }, signMuted: { borderRadius: k.markRadius, borderWidth: k.under, borderColor: c.ink }, mute: { minWidth: k.picBig - space.s32 },
  walkButtons: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, onAction: { flexShrink: 0 },
  walk: { flex: 1, paddingHorizontal: k.gutter, paddingBottom: space.s12, gap: space.s8 }, walkRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, walkWords: { gap: space.s4, flexShrink: 1 }, lit: { alignSelf: 'flex-start', backgroundColor: wash.glow, borderRadius: k.markRadius, paddingHorizontal: space.s8, paddingVertical: space.s4, marginLeft: -space.s8 },
  call: { flex: 1, paddingHorizontal: k.gutter, paddingBottom: space.s12 }, callWords: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, callAlone: { justifyContent: 'center', alignItems: 'center' }, callIcon: { width: size.button, height: size.button, borderRadius: size.button / 2, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' }, callUnder: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12 },
  try: { paddingVertical: space.s12, gap: space.s2 }, hair: { borderTopWidth: k.hair, borderTopColor: c.line },
}));
