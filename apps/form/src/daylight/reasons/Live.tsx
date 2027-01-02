// Coach during a set: its words in one band between the cues and the numbers, and the whole band is the place to talk. The same band
// carries the walk-through and the counting. Nothing is played and no microphone opens in this preview; the words are samples.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { accountOf } from '../../whole/areas/account/facts';
import { callOutAt, hearsWords, LIMIT, sayTime, slowFor, slowLength, useLiveCoach, type LiveCoach } from '../../whole/areas/people/live';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import type { Training } from '../shared/useTraining';
import { Pic } from '../../whole/person';
import { Inside, Pill, Pills, useTone } from './parts';
import { Band, Mark } from './Pile';
import { at, gutter } from './tokens';
import type { Reason } from './why';

export type Coaching = { coach: LiveCoach; /** Shown large for a moment: "10", "Down". */ call: string | null; /** Counting slow reps: which one, or null. */ rep: number | null; canCount: boolean; count: () => void; stopCount: () => void; walking: boolean; walk: () => void; canWalk: boolean };

/** Everything Coach does during a workout, on the clock the screen shows. */
export function useCoaching(t: Training): Coaching {
  const { s, set } = useForm(), m = t.move, [began, setBegan] = useState<{ key: string; at: number } | null>(null), [now, setNow] = useState(0), [call, setCall] = useState<string | null>(null), key = `${m?.key}-${t.live?.set}-${t.live?.phase}`, slow = m ? slowFor(m.id) : null, counting = began?.key === key && !t.paused && !t.resting && !!m;
  const count = useCallback(() => { const at0 = Date.now(); setNow(at0); setBegan({ key, at: at0 + 2000 }); }, [key]), stopCount = useCallback(() => { setBegan(null); setCall(null); }, []);
  const coach = useLiveCoach(t.done || !m ? {} : t.resting ? { ready: t.rest.skip } : { log: () => t.log(), ...(slow && !t.timed && { pace: count }) }), say = useRef(coach.callOut), called = useRef(0); say.current = coach.callOut;
  useEffect(() => { if (!counting || t.held) return undefined; const timer = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(timer); }, [counting, t.held]);
  // Looking at a sheet or pausing stops the count. It never logs a set for anyone.
  useEffect(() => { if (began && (t.held || t.paused || began.key !== key)) stopCount(); }, [began, key, stopCount, t.held, t.paused]);
  const into = counting && began ? (now - began.at) / 1000 : -1, goal = t.draft.secs ?? 0, sec = t.hold.on ? goal - t.hold.left : Math.floor(into), what = t.hold.on ? { secs: goal } : { reps: t.draft.reps, slow };
  const on = t.hold.on || counting;
  useEffect(() => { if (!on) { setCall(null); return; } const c = callOutAt(what, sec); if (c) { setCall(c.words); called.current = sec; say.current(c); } else if (t.hold.on && sec - called.current > 1) setCall(null); }, [on, sec]); // eslint-disable-line react-hooks/exhaustive-deps
  const length = slowLength({ reps: t.draft.reps, slow }); useEffect(() => { if (counting && length && into > length + 2) stopCount(); }, [counting, into, length, stopCount]);
  // One tap. Without live coaching on, Coach comes only for the walk-through, with the microphone off, and goes again after it.
  const only = useRef(false), waits = useRef(false), walking = !!coach.walk;
  const walk = () => { if (coach.on) { coach.startWalk(); return; } only.current = true; waits.current = true; set((f) => ({ ...f, areas: { ...f.areas, live: { ...f.areas.live, begin: { mic: 'off', used: LIMIT - Math.max(60, coach.secondsLeft) } } } })); };
  useEffect(() => { if (!coach.on) return; if (waits.current) { waits.current = false; coach.startWalk(); return; } if (only.current && !coach.walk) { only.current = false; coach.end(); } });
  return { coach, call, rep: counting && into >= 0 && slow ? Math.min(t.draft.reps ?? 1, Math.floor(into / (slow.down + slow.up)) + 1) : counting ? 0 : null, canCount: !!slow && !t.timed, count, stopCount, walking, walk, canWalk: !!m && coach.canWalk(m.id) && !accountOf(s).offline };
}

/** What Coach called out, large. It is always on the screen, so it works with no sound. */
export function Call({ words }: { words: string | null }) { const styles = useStyles(); return words ? <View pointerEvents="none" accessibilityLiveRegion="assertive" testID="call-out" style={styles.call}><Txt role="stat" tone="action" digits maxFontSizeMultiplier={1.4}>{words}</Txt></View> : null; }

/** Between the cues and the numbers. A thin line of three ways in, until one of them is chosen. */
export function CoachBand({ c, t, reason }: { c: Coaching; t: Training; reason: Reason | null }) {
  const { coach } = c, { roomy, short } = useLook(), styles = useStyles(), tone = useTone(reason, true); if (t.done || !t.move) return null;
  if (c.walking) return <Walking c={c} tone={tone} />;
  if (c.rep !== null) return <View style={[styles.band, styles.row, { backgroundColor: tone }]}><Txt role={short ? 'bodyStrong' : 'sectionTitle'} style={styles.grow} digits>{c.rep ? `Rep ${c.rep} of ${t.draft.reps}` : 'Get ready'}</Txt><Pill ground testID="count-stop" label="Stop counting" onPress={c.stopCount} /></View>;
  if (coach.on) return <Talking c={c} tone={tone} />;
  const over = coach.ended && coach.ended !== 'asked' && coach.ended !== 'gone' ? coach.line : null;
  if (t.resting || t.hold.on) return over ? <View style={[styles.band, { backgroundColor: tone }]}><Txt role="meta">{over}</Txt></View> : null;
  if (short && roomy) return null;
  return <View style={styles.aids}>{over && !short ? <Txt role="meta" style={styles.wide}>{over}</Txt> : null}
    {c.canWalk ? <Aid testID="walk" label={roomy || short ? 'Talk me through' : 'Talk me through it'} onPress={c.walk} /> : null}{c.canCount && !short && !roomy ? <Aid testID="count" label="Count slowly" onPress={c.count} /> : null}<Aid testID="live-start" label={roomy ? 'Coach' : 'Live coach'} onPress={coach.start} /></View>;
}
const Aid = ({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) => { const styles = useStyles(); return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.aid, pressed && styles.down]}><Txt role="bodyStrong" tone="action" maxFontSizeMultiplier={1.5}>{label}</Txt></Pressable>; };

/** Coach goes through the whole movement by itself. The written cue leads, and what is being said runs under it. */
function Walking({ c, tone }: { c: Coaching; tone: string }) {
  const { coach } = c, w = coach.walk!, styles = useStyles(), { short, roomy, calm } = useLook(), page = useRef<ScrollView>(null), most = short ? 1.3 : undefined;
  // On a small phone the words move up as they are said, so the end of a long line is never lost.
  useEffect(() => { page.current?.scrollTo?.({ y: 0, animated: false }); if (!short) return undefined; const timer = setTimeout(() => page.current?.scrollToEnd?.({ animated: !calm }), sayTime(w.words) / 2); return () => clearTimeout(timer); }, [w.words, short, calm]);
  return <View testID="walking" style={[styles.band, { backgroundColor: tone }]}>
    <View style={styles.row}>{short && !roomy ? <Pic id={w.id} box={at.miniShort} plain /> : null}<ScrollView ref={page} style={[styles.grow, short ? styles.wordsWalk : roomy ? styles.wordsShort : styles.words]} contentContainerStyle={styles.inside}>{w.cue ? <Txt role={roomy ? 'caption' : 'meta'} tone="action" maxFontSizeMultiplier={most}>{w.cue}</Txt> : <Txt role="meta" tone="soft">{w.step ? 'And that is it' : nameOf(w.id)}</Txt>}<Txt role={short || roomy ? 'bodyStrong' : 'button'} testID="walk-words" accessibilityLiveRegion="polite" maxFontSizeMultiplier={most}>{w.words}</Txt></ScrollView></View>
    <View style={styles.row}><IconButton icon={w.paused ? 'play' : 'pause'} label={w.paused ? 'Go on' : 'Pause Coach'} testID="walk-pause" onPress={() => coach.pauseWalk(!w.paused)} /><IconButton icon="rotate-ccw" label="Say that again" testID="walk-again" onPress={coach.againWalk} /><IconButton icon="chevron-right" label="Next step" testID="walk-skip" onPress={coach.skipStep} />
      <Txt role="caption" tone="soft" digits style={[styles.grow, styles.middle]}>{w.paused && !short ? 'Paused' : roomy || short ? '' : `${w.step + 1} of ${w.of}`}</Txt><Pill ground testID="walk-stop" label="Stop" spoken="Stop the walk-through" onPress={coach.stopWalk} /></View>
  </View>;
}

const LONG = 350;
/** Coach's words, and under them the one large place to talk. A hold talks while it lasts; a tap starts and stops. */
function Talking({ c: { coach }, tone }: { c: Coaching; tone: string }) {
  const { go } = useForm(), styles = useStyles(), { short, roomy } = useLook(), { hears, mic } = coach, held = useRef(0), always = mic === 'always', off = mic === 'off', listening = hears.is, min = Math.ceil(coach.secondsLeft / 60);
  const down = () => { if (always || off) return; held.current = 0; if (hears.why === 'listening') { held.current = -1; coach.stopTalk(); return; } held.current = Date.now(); coach.talk(); }, up = () => { if (held.current > 0 && Date.now() - held.current > LONG) coach.stopTalk(); };
  const press = () => { if (hears.why === 'refused') go('ask-mic'); else if (off) go('live-mic'); else if (always) coach.setMuted(!coach.muted); }, brief = short || roomy, words = brief ? (hears.why === 'refused' ? 'Not allowed' : off ? 'Mic off' : listening ? 'Listening' : always ? (coach.muted ? 'Muted' : hearsWords[hears.why]) : 'Hold to talk') : hears.why === 'refused' ? 'Microphone is not allowed' : off ? 'Microphone is off' : always ? (coach.muted ? 'Muted. Tap to unmute' : listening ? 'Listening. Tap to mute' : `${hearsWords[hears.why]}. Tap to mute`) : listening ? 'Listening. Let go, or tap to stop' : 'Hold to talk, or tap';
  return <View testID="live" style={[styles.band, { backgroundColor: tone }]}>
    <ScrollView style={short || roomy ? styles.wordsShort : styles.words} contentContainerStyle={styles.inside}><Txt role={short || roomy ? 'bodyStrong' : 'sectionTitle'} testID="live-line" accessibilityLiveRegion="polite" maxFontSizeMultiplier={short ? 1.3 : undefined}>{hears.words ? `“${hears.words}”` : hears.why === 'refused' && coach.lines.length < 2 ? 'I can’t hear you, but I can still talk you through it and count for you.' : coach.line ?? 'I’m here with you.'}</Txt>
      {coach.picks.length && !hears.words ? <Pills>{coach.picks.map((p) => <Pill key={p.label} ground label={p.label} onPress={() => coach.say(p.say ?? p.label)} />)}</Pills> : null}{coach.ask ? <Pills><Pill ground testID="live-yes" label="Yes, that was for you" onPress={() => coach.say(coach.ask?.match(/“(.+?)”/)?.[1] ?? '')} /><Pill ground testID="live-no" label="No" onPress={() => coach.say('')} /></Pills> : null}</ScrollView>
    <View style={styles.row}><Pressable testID="live-talk" accessibilityRole="button" accessibilityLabel={words} accessibilityHint={always || off ? undefined : 'Hold, or tap to start and tap again to stop'} onPressIn={down} onPressOut={up} onPress={press} style={[styles.talk, listening && styles.talkOn]}>
        <View style={[styles.hear, listening ? styles.hearOn : styles.hearNot]}><Icon name={listening || (!always && !off && hears.why !== 'refused') ? 'mic' : 'mic-off'} tone={listening ? 'onAction' : 'ink'} /></View><Txt role="bodyStrong" tone={listening ? 'action' : 'ink'} maxFontSizeMultiplier={1.5} style={styles.grow}>{words}</Txt></Pressable>
      {brief && roomy ? null : <IconButton bare icon="settings" label={`How Coach hears you. ${min} minutes left`} testID="live-settings" onPress={() => go('live-mic')} />}<IconButton bare icon="x" label="End live coaching" testID="live-end" onPress={coach.end} /></View>
    {short || roomy ? null : <Txt role="caption" tone="soft" digits>{`Sample voices. Nothing is recorded.${min < 15 ? ` ${min} min with Coach left.` : ''}`}</Txt>}
  </View>;
}

/* ---------------- what Coach can do, and how it hears you ---------------- */

const mics = [['hold', 'Hold to talk', 'It hears you only while you hold. Or tap once to start and again to stop.'], ['always', 'Always listening', 'Just talk. One tap mutes it, until you tap again.'], ['off', 'Off', 'Coach still talks. You type or tap to answer.']] as const;
export function LiveGuide() {
  const { back, go } = useForm(), { guideDone } = useLiveCoach(), done = useRef(guideDone); useEffect(() => { done.current = guideDone; }); useEffect(() => () => done.current(), []);
  return <Inside testID="live-guide" flush foot={<Button label="Got it" testID="live-guide-done" onPress={back} />}>
    <View style={styles0.pad}><Txt>Your workout stays as it is. Coach talks with you while you do it, and every word shows on the screen.</Txt></View>
    <View><Band tone="aqua" title="“How do I do this?”" sub="It walks you through the movement, start to finish, by itself." /><Band tone="sun" title="“This feels heavy.”" sub="It changes the workout while you rest. You can always undo it." /><Band tone="leaf" title="20, 10, 5" sub="It counts down a hold, and calls down and up when you want slow reps." /><Band title="“That hurts.”" sub="It stops and opens help."><Pills><Pill testID="live-guide-mic" icon="mic" label="Choose how it hears you" onPress={() => go('live-mic')} /></Pills><Txt role="meta" tone="soft">You have an hour with Coach in each workout. After that the workout carries on without it.</Txt></Band></View>
  </Inside>;
}
export function LiveMic(_: { p: Params }) {
  const { back, go } = useForm(), { mic, setMic, hears } = useLiveCoach();
  return <Inside testID="live-mic" foot={<Button label="Done" testID="live-mic-done" onPress={back} />}>
    {hears.why === 'refused' ? <><Txt>Your phone isn’t letting Form use the microphone. Coach still talks, and the countdowns still show.</Txt><Pills><Pill testID="live-mic-ask" label="Let it hear me" onPress={() => go('ask-mic')} /></Pills></> : null}
    <View>{mics.map(([id, title, sub], i) => <Mark key={id} testID={`live-mic-${id}`} title={title} sub={sub} on={mic === id} last={i === mics.length - 1} onPress={() => setMic(id)} />)}</View>
    <Txt tone="soft">{`Music gets quieter while either of you talks. It never stops.${mic === 'always' ? ' If Coach isn’t sure you meant it, it asks on the screen and changes nothing.' : ''} A phone call turns the microphone off. So does ending your workout.`}</Txt>
    <Pills><Pill testID="live-mic-guide" label="What Coach can do" onPress={() => go('live-guide')} /></Pills>
  </Inside>;
}
const styles0 = { pad: { paddingHorizontal: gutter, paddingBottom: at.over + space.s12 } };

const useStyles = makeStyles(({ c, short, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, middle: { textAlign: 'center' as const }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, down: { backgroundColor: c.quiet, borderRadius: size.chip }, wide: { flexBasis: '100%' as const, paddingHorizontal: space.s8 },
  band: { borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, paddingHorizontal: gutter, paddingTop: short ? space.s12 : space.s16, paddingBottom: at.panelRound + (short ? space.s4 : space.s8), marginBottom: -at.panelRound, gap: space.s8 },
  words: at.coachRoom, wordsShort: { maxHeight: roomy && !short ? at.coachRoomTall.maxHeight : at.miniShort + space.s24 }, wordsWalk: { maxHeight: at.miniShort * 2 + space.s8 }, inside: { gap: space.s8 },
  aids: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: gutter - space.s8 }, aid: { ...at.aid, paddingHorizontal: space.s8, justifyContent: 'center' },
  call: { position: 'absolute', right: gutter, top: 0, ...at.call, backgroundColor: c.panel },
  talk: { flex: 1, minHeight: size.button + space.s8, flexDirection: 'row', alignItems: 'center', gap: space.s12, borderRadius: size.radius, backgroundColor: c.panel, paddingHorizontal: space.s8 }, talkOn: { backgroundColor: c.chosen }, hear: { ...at.hear, borderColor: c.ink, alignItems: 'center', justifyContent: 'center' }, hearOn: { backgroundColor: c.action, borderColor: c.action }, hearNot: at.hearNot,
}));
