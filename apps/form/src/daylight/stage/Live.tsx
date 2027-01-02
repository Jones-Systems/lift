// Live coaching on the one workout screen. Coach's words stand where the first cue stood, with one wide place to talk under
// them. The set, the numbers and the button below never move. In this preview nothing is heard and nothing is played.
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { hearsWords, useLiveCoach, type LiveCoach, type Mic } from '../../whole/areas/people/live';
import { walkFor } from '../../whole/areas/people/live/scripts';
import { hello } from '../../whole/areas/people/live/session';
import { useForm } from '../../whole/core/store';
import { Button, IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { clock } from '../shared/useTraining';
import { Choice, Choices, Doors, Wave } from './bits';
import { Board, Part } from './Board';
import { k, sizes } from './tokens';

/** One tap and Coach talks through the whole movement. It needs no microphone, so nothing is asked first, and it ends by itself. */
export function useWalkThrough(coach: LiveCoach, id: string | undefined) {
  const { s, set } = useForm(), only = useRef(false), walking = !!coach.walk, was = useRef(false), { end } = coach;
  useEffect(() => { if (was.current && !walking && only.current) { only.current = false; end(); } was.current = walking; }, [end, walking]);
  return {
    can: !!id && coach.canWalk(id), /** Only the walk-through is on, not a whole coaching session. */ alone: only.current,
    start: () => {
      if (!id) return; if (coach.on) { coach.startWalk(id); return; } const steps = walkFor(s, id); if (!steps) return; only.current = true;
      set((f) => ({ ...f, areas: { ...f.areas, live: { ...f.areas.live, begin: { mic: coach.mic, greeted: true, walk: { id, steps, i: 0, said: false, paused: false } } } } }));
    },
    stop: () => { coach.stopWalk(); },
  };
}

/** What Coach says as it says it, moving on by itself. */
export function Captions({ coach, slim, brief }: { coach: LiveCoach; /** Smaller margins, for a card that brings its own. */ slim?: boolean; /** Very little room: the words take the fewest lines. */ brief?: boolean }) {
  const styles = useStyles(), { roomy, short, narrow } = useLook(), w = coach.walk; if (!w) return null;
  // Large words: every word, with pause and stop beside them, so the set and its button stay where they are.
  const most = short ? k.captionWords : k.captionWordsTall;
  if (roomy || brief) return <View testID="walk" style={[styles.box, slim && styles.slim, styles.beside]}><ScrollView style={[styles.words, short ? null : styles.wordsTall]} accessibilityLiveRegion="polite">{w.cue && !(brief && roomy) ? <Txt role="meta" tone="action" testID="walk-cue" maxFontSizeMultiplier={most}>{w.cue}</Txt> : null}<Txt role="bodyStrong" testID="walk-words" maxFontSizeMultiplier={most}>{w.words}</Txt></ScrollView>
    <View><IconButton icon={w.paused ? 'play' : 'pause'} testID="walk-pause" label={w.paused ? 'Go on' : 'Pause'} onPress={() => coach.pauseWalk(!w.paused)} /><IconButton bare icon="x" testID="walk-stop" label="Stop" onPress={coach.stopWalk} /></View></View>;
  return <View testID="walk" style={[styles.box, slim && styles.slim]}>
    <View accessibilityLiveRegion="polite">{w.cue ? <Txt role="meta" tone="action" testID="walk-cue">{w.cue}</Txt> : null}<Txt role={roomy || short ? 'bodyStrong' : 'button'} testID="walk-words" maxFontSizeMultiplier={short ? 1.3 : undefined}>{w.words}</Txt></View>
    <View style={styles.row}><Button small kind="quiet" testID="walk-pause" icon={w.paused ? 'play' : 'pause'} label={w.paused ? 'Go on' : 'Pause'} onPress={() => coach.pauseWalk(!w.paused)} />
      {roomy ? null : <IconButton bare icon="rotate-ccw" testID="walk-again" label="Say that again" onPress={coach.againWalk} />}<IconButton bare icon="chevron-right" testID="walk-skip" label="Skip to the next part" onPress={coach.skipStep} />
      <View style={styles.grow}>{roomy || narrow ? null : <Txt role="meta" tone="soft" digits numberOfLines={1} style={styles.right}>{`${w.step + 1} of ${w.of}`}</Txt>}</View><Button small kind="plain" testID="walk-stop" label="Stop" onPress={coach.stopWalk} style={styles.flat} /></View>
  </View>;
}

const MICS: readonly { id: Mic; title: string; word: string; sub: string }[] = [
  { id: 'hold', title: 'Hold to talk', word: 'Hold', sub: 'It hears you only while you hold. Or tap once to start and once to stop.' }, { id: 'always', title: 'Always listening', word: 'Always', sub: 'Just talk. One tap mutes it, and it stays muted until you tap again.' }, { id: 'off', title: 'Off', word: 'Off', sub: 'Coach still talks. You type or tap to answer.' },
];
/** What it says when the phone won't let it listen. */
const DEAF = 'I can’t hear you, but I can still talk you through it and count for you.';
const DEAF_BRIEF = 'I can’t hear you, but I’ll talk.';
/** Lines the screen already says another way: the hello, a rest that is counting down, and the time left. */
const shown = (line: string, mic: Mic) => line === hello(mic) || line.startsWith('Take your rest.') || / left together\./.test(line);
/** Why Coach stopped, in its own short words, until it is put away. */
export function Over({ line, onClose }: { line: string; onClose: () => void }) {
  const styles = useStyles(), { roomy, short } = useLook();
  return <View testID="live-over" accessibilityLiveRegion="polite" style={[styles.box, styles.beside]}><Txt role="bodyStrong" maxFontSizeMultiplier={roomy && short ? k.tightWords : undefined} style={styles.grow}>{line}</Txt><IconButton bare icon="x" testID="live-over-close" label="Put this away" onPress={onClose} /></View>;
}
/** Coach's line, one wide place to talk, and whether it can hear right now in words and in shape. */
export function Talk({ coach, slim, brief }: { coach: LiveCoach; /** Smaller margins and a shorter button, for a card that brings its own. */ slim?: boolean; /** Very little room: what the screen already says another way is left out. */ brief?: boolean }) {
  const { go } = useForm(), styles = useStyles(), { roomy, short, narrow } = useLook(), most = roomy && short ? k.tightWords : undefined, { hears, mic } = coach, held = useRef(0), always = mic === 'always', off = mic === 'off' || hears.why === 'refused', on = hears.is;
  const refused = hears.why === 'refused', line = hears.words || (coach.walk ? '' : coach.ask ?? (refused ? (brief ? DEAF_BRIEF : DEAF) : coach.line)) || '', asked = coach.ask?.match(/“(.+)”/)?.[1], picks = coach.picks.length ? coach.picks : asked ? [{ label: 'Yes', say: asked }, { label: 'No', say: '' }] : [], label = off ? (hears.why === 'refused' ? 'Can’t hear you' : 'Microphone is off') : always ? (coach.muted ? 'Muted. Tap to unmute' : on ? 'Listening. Tap to mute' : hearsWords[hears.why]) : on ? 'Listening. Let go to send' : hears.why === 'coach-talking' ? 'Hold to talk' : hearsWords[hears.why];
  // Hold it and let go, or tap once to start and once to stop. Always listening mutes, and off opens the choices.
  const down = () => { if (always) { coach.setMuted(!coach.muted); return; } if (off) { go(hears.why === 'refused' ? 'ask-mic' : 'live-mic'); return; } if (on) { held.current = 0; coach.stopTalk(); return; } held.current = Date.now(); coach.talk(); };
  const up = () => { const since = held.current; held.current = 0; if (since && Date.now() - since > 450) coach.stopTalk(); };
  return <View testID="live" style={[styles.box, slim && styles.slim]}>
    {coach.walk || (brief && !hears.words && !coach.ask && !refused && shown(line, mic)) ? null : <View accessibilityLiveRegion="polite"><Txt role={roomy || short ? 'bodyStrong' : 'button'} numberOfLines={refused || coach.ask ? undefined : slim ? 4 : roomy ? 2 : 3} maxFontSizeMultiplier={most} testID="live-line">{hears.words ? `You: ${hears.words}` : line || 'Go ahead. I’m with you.'}</Txt></View>}
    {picks.length && !coach.walk ? <View style={styles.row} accessibilityLabel="Answers">{picks.map((p) => <View key={p.label} style={picks.length < 3 ? styles.grow : null}><Button small kind={p.say ? 'main' : 'quiet'} testID={p.say ? 'live-yes' : 'live-no'} label={p.label} spoken={p.say && p.label === 'Yes' ? `Yes, ${p.say}` : p.label} onPress={() => coach.say(p.say)} /></View>)}{short ? <IconButton bare icon="x" testID="live-end" label="Stop live coaching" onPress={coach.end} /> : null}</View> : null}
    {short && picks.length && !coach.walk ? null : <View style={styles.row}>
      <Pressable testID="live-talk" accessibilityRole="button" accessibilityLabel={label} accessibilityHint={mic === 'hold' ? 'Hold it, or tap to start and tap to stop' : undefined} onPressIn={down} onPressOut={up} style={[styles.talk, slim && styles.talkSlim, on && styles.talkOn]}>
        <View pointerEvents="none" style={styles.talkIn}><View style={[styles.sign, on ? styles.signOn : styles.signOff]} />{on && !roomy && !always ? <View style={styles.grow}><Wave on tone="onAction" /></View> : <Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'} numberOfLines={roomy && !most ? 2 : 1} maxFontSizeMultiplier={most} style={styles.shrink}>{(most || (slim && roomy)) && label === 'Hold to talk' ? 'Talk' : brief && off ? (refused ? 'Allow' : 'Mic is off') : narrow ? label.split('. ')[0] : label}</Txt>}</View></Pressable>
      <IconButton icon={off || coach.muted ? 'mic-off' : 'mic'} testID="live-mic" label={`How it hears you: ${MICS.find((m) => m.id === mic)!.title}`} onPress={() => go('live-mic')} /><IconButton bare icon="x" testID="live-end" label="Stop live coaching" onPress={coach.end} />
    </View>}
    {coach.secondsLeft <= 300 ? <Txt role="meta" tone="soft" digits numberOfLines={brief ? 1 : undefined} maxFontSizeMultiplier={brief ? k.tightWords : undefined}>{`${clock(coach.secondsLeft * 1000)} left with Coach${brief ? '' : '. Your workout carries on after.'}`}</Txt> : null}
  </View>;
}

/* ---------------- the pages about it ---------------- */
const STAND = { id: 'calf-raise', pose: 'stands' as const };
export function LiveMic() {
  const { back, go } = useForm(), { mic, setMic, hears, on } = useLiveCoach();
  return <Board testID="live-mic-sheet" start="half" levels={['half', 'full']} title="How Coach hears you" line="Music gets quieter while either of you talks. It never stops." scene={{ ...STAND, title: MICS.find((m) => m.id === mic)!.title, line: on ? hearsWords[hears.why] : undefined }} foot={<Button testID="live-mic-done" label="Done" onPress={back} />}>
    {hears.why === 'refused' ? <><Txt tone="care">Your phone isn’t letting Form use the microphone. Coach still talks, and the countdowns still show.</Txt><Button kind="quiet" label="Let it hear me" testID="live-mic-ask" onPress={() => go('ask-mic')} /></> : null}
    <Choices label="How Coach hears you">{MICS.map((m) => <Choice key={m.id} testID={`live-mic-${m.id}`} title={m.title} sub={m.sub} on={m.id === mic} onPress={() => setMic(m.id)} />)}</Choices>
    {mic === 'off' ? null : <Part title="Good to know"><Txt tone="soft">{mic === 'always' ? 'If other people are talking, it acts only on words about your workout. If it isn’t sure, it asks on the screen and changes nothing.' : 'With the phone locked it can’t hear you. Unlock it to talk.'}</Txt><Txt tone="soft">A phone call turns the microphone off. So does ending your workout.</Txt></Part>}
    <Doors list={[{ id: 'live-mic-guide', title: 'What Coach can do', onPress: () => go('live-guide') }, { id: 'live-mic-lock', title: 'On a locked phone', onPress: () => go('live-lock') }]} />
  </Board>;
}
/** Shown once before the first session, each thing acted out as it is read. */
const CAN = [
  { id: 'goblet-squat', title: 'Talks you through it', line: 'Say “How do I do this?”', more: 'Coach goes through the whole movement by itself, and its words show on the screen.' },
  { id: 'forearm-plank', title: 'Calls out the time', line: '20, 10 and 5 seconds left', more: 'On a hold it counts you down. On slow reps it says when to go down and when to come up.' },
  { id: 'bicep-curl', title: 'Changes your workout', line: 'Say “This feels heavy”', more: 'Or “Swap this one”. Every change is shown, and you can undo it.' },
  { id: 'supported-row', title: 'Answers questions', line: 'Say “What did I do last time?”', more: 'It knows your log and your plan.' },
  { id: 'calf-raise', title: 'Stops if something hurts', line: 'Just say so', more: 'It stops the workout and opens help.' },
] as const;
export function LiveGuide({ p }: { p: Readonly<Record<string, string>> }) {
  const { s, set, back, go } = useForm(), { guideDone } = useLiveCoach(), done = useRef(guideDone), at = Math.min(CAN.length - 1, Number((s.areas.stage as { can?: number } | undefined)?.can ?? p.at ?? 0)), x = CAN[at], to = (n: number) => set((f) => ({ ...f, areas: { ...f.areas, stage: { ...f.areas.stage, can: (n + CAN.length) % CAN.length } } }));
  useEffect(() => { done.current = guideDone; }); useEffect(() => () => done.current(), []);
  return <Board testID="live-guide" start="half" levels={['half', 'full']} title={x.title} line={x.more} scene={{ id: x.id, title: x.line, pose: x.id === 'calf-raise' ? 'stands' : 'plays' }} acts={{ walk: (by) => to(at + by) }} foot={<Button testID="live-guide-done" label="Got it" onPress={back} />}>
    <Choices label="What Coach can do">{CAN.map((c, i) => <Choice key={c.id} testID={`can-${i}`} title={c.title} sub={c.line} on={i === at} onPress={() => to(i)} />)}</Choices>
    <Doors list={[{ id: 'guide-mic', title: 'How Coach hears you', onPress: () => go('live-mic') }]} />
  </Board>;
}
/** What the phone shows while it is locked: one large button, and nothing private. */
export function LiveLock() {
  const { back } = useForm(), coach = useLiveCoach(), { showing } = useSpot(), always = coach.mic === 'always', { setLocked, locked } = coach;
  useEffect(() => { if (showing && !locked) setLocked(true); }, [locked, setLocked, showing]);
  return <Board testID="live-lock" levels={['low']} title={always ? (coach.muted ? 'Coach can’t hear you' : 'Coach can hear you') : 'Coach can’t hear you now'} line={always ? 'This is all your locked phone shows.' : 'Holding to talk needs an unlocked phone. Coach still talks.'} scene={{ ...STAND, number: true, title: '9:41', line: 'Your phone, locked' }}
    foot={<>{always ? <Button testID="lock-mute" icon={coach.muted ? 'mic' : 'mic-off'} label={coach.muted ? 'Unmute' : 'Mute'} onPress={() => coach.setMuted(!coach.muted)} /> : null}<Button kind="quiet" testID="unlock" label="Unlock the phone" onPress={() => { setLocked(false); back(); }} /></>} />;
}
const useStyles = makeStyles(({ c }) => ({
  beside: { flexDirection: 'row', alignItems: 'flex-start' }, words: { flex: 1, maxHeight: k.captions }, wordsTall: { maxHeight: k.captionsTall }, box: { marginHorizontal: size.gutter, gap: space.s8 }, grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, right: { textAlign: 'right' as const }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, slim: { marginHorizontal: space.s16 }, flat: { paddingHorizontal: 0 },
  talk: { flex: 1, ...sizes.talk, backgroundColor: c.quiet, justifyContent: 'center', paddingHorizontal: space.s20 }, talkSlim: { paddingHorizontal: space.s12 }, talkOn: { backgroundColor: c.action }, talkIn: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  sign: { ...sizes.sign, borderColor: c.soft }, signOn: { borderColor: c.onAction, backgroundColor: c.onAction }, signOff: { ...sizes.signOff },
}));
