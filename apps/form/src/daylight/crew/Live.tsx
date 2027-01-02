// Coach while you train, on the same workout screen: one tap talks someone through a movement, and a place to talk sits right above the log.
// In this preview nothing makes a sound and no microphone opens. What Coach says is shown, and what is heard are sample words.
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { liveStates, callOutAt, hearsWords, slowFor, slowLength, useLiveCoach, type LiveActs, type LiveCoach, type Mic } from '../../whole/areas/people/live';
import { walkFor } from '../../whole/areas/people/live/scripts';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import type { Training } from '../shared/useTraining';
import { CoachMark, Still } from './Faces';
import { Lane } from './Lane';
import { Below, Link, Links } from './parts';
import { Pick, Picks, Points } from './pieces';
import { box, clear, face, round, wash } from './tokens';

/** What is called out large right now: seconds on a hold, or which way to go on slow reps. */
export type Call = { words: string; under: string; loud: boolean };
type Mine = { /** A link can open slow reps already going. */ pace?: boolean; /** The walk-through was asked for by itself, so nothing stays on after it. */ only?: boolean };
const mineOf = (f: Facts) => (f.areas.crewLive ?? {}) as Mine, withMine = (f: Facts, patch: Mine): Facts => ({ ...f, areas: { ...f.areas, crewLive: { ...f.areas.crewLive, ...patch } } });
export const pacing = (f: Facts): Facts => withMine(f, { pace: true });
export { liveStates };

/** A short count before slow reps begin, in seconds. */
const LEAD = 3;
/** With no microphone, nobody is told to hold and talk. */
const HOLD = /hold to talk/i, DEAF = "I can't hear you, but I can still talk you through it and count for you.";
export function useLive(t: Training) {
  const { s, set } = useForm(), m = t.move, slow = m ? slowFor(m.id) : null, [from, setFrom] = useState<number | null>(null), spot = `${m?.key}-${t.live?.set}-${t.resting}`, mine = mineOf(s);
  const can = !!slow && !t.resting && !t.timed && !t.hold.on, begin = () => setFrom(t.now), acts: LiveActs = { ...(t.move && !t.resting && !t.hold.on ? { log: () => t.log() } : null), ...(t.resting ? { ready: t.rest.skip } : null), ...(can ? { pace: begin } : null) }, raw = useLiveCoach(acts), coach = { ...raw, line: raw.hears.why === 'refused' && (!raw.line || HOLD.test(raw.line)) ? DEAF : raw.line };
  // Slow reps follow the workout's own clock. Pausing, logging, resting or anything that covers the screen ends them.
  useEffect(() => { setFrom(null); }, [spot, t.paused, t.held]);
  useEffect(() => { if (mine.pace && can && !t.held) { set((f) => withMine(f, { pace: false })); setFrom(t.now); } }, [mine.pace, can, t.held, t.now, set]);
  const reps = { reps: t.draft.reps, slow }, secs = from === null ? null : Math.floor((t.now - from) / 1000), into = secs === null ? null : secs - LEAD, whole = slowLength(reps), over = into !== null && into > whole + 2;
  useEffect(() => { if (over) setFrom(null); }, [over]);
  let call: Call | null = null, spoken: ReturnType<typeof callOutAt> = null, moment = '';
  if (t.hold.on) { const gone = (t.draft.secs ?? 0) - t.hold.left; spoken = callOutAt({ secs: t.draft.secs }, gone); moment = `hold-${gone}`; call = { words: `${t.hold.left}`, under: t.hold.left === 1 ? 'second left' : 'seconds left', loud: !!spoken }; }
  else if (into !== null && slow) {
    if (into < 0) call = { words: `${-into}`, under: 'Get set', loud: false };
    else { spoken = callOutAt(reps, into); moment = `slow-${into}`; let at = Math.min(into, whole); while (at > 0 && !callOutAt(reps, at)) at -= 1; const now = callOutAt(reps, at), rep = Math.min(t.draft.reps ?? 1, Math.floor(into / (slow.down + slow.up)) + 1); call = { words: now?.words ?? '', under: into >= whole ? 'That was all of them' : `Rep ${rep} of ${t.draft.reps}`, loud: true }; }
  }
  const say = useRef(coach.callOut); say.current = coach.callOut; const last = useRef(''), heard = spoken && moment !== last.current ? spoken : null;
  useEffect(() => { if (heard) { last.current = moment; say.current(heard); } }, [heard, moment]);
  useEffect(() => { if (!t.hold.on && from === null) last.current = ''; }, [t.hold.on, from]);
  const walking = m && coach.walk?.id === m.id ? coach.walk : null, steps = m ? walkFor(s, m.id) : null, only = !!mine.only, ending = only && coach.on && !coach.walk, stop = useRef(coach.end); stop.current = coach.end;
  // Asked for by itself, the walk-through leaves nothing switched on behind it.
  useEffect(() => { if (!ending) return undefined; const timer = setTimeout(() => stop.current(), 400); return () => clearTimeout(timer); }, [ending]);
  const walk = () => { if (!m || !steps) return; setFrom(null); if (coach.on) { set((f) => withMine(f, { only: false })); coach.startWalk(m.id); } else set((f) => withMine({ ...f, areas: { ...f.areas, live: { ...f.areas.live, begin: { greeted: true, mic: 'off', walk: { id: m.id, steps, i: 0, said: false, paused: false } } } } }, { only: true })); };
  return { coach, call, walking, /** Coach has words for this one. */ canWalk: !!steps && !t.resting && !t.hold.on, walk, /** Live coaching, not only the walk-through. */ live: coach.on && !only, start: () => { set((f) => withMine(f, { only: false })); coach.start(); }, only,
    slow: can ? { on: from !== null, start: begin, stop: () => setFrom(null) } : null };
}
export type Live = ReturnType<typeof useLive>;

/** Large, so it can be followed with no sound and from a few steps away. */
export function Calling({ call, wide }: { call: Call; /** Under the large person. */ wide?: boolean }) {
  const styles = useStyles(), { roomy, short } = useLook();
  return <View testID="call-out" accessible accessibilityLiveRegion="assertive" accessibilityLabel={`${call.words}. ${call.under}`} style={[styles.call, wide && (!short || roomy) && styles.callWide, call.loud && styles.loud]}><Txt role={roomy ? 'value' : 'stat'} digits>{call.words}</Txt><Txt role="bodyStrong" tone="soft" style={styles.shrink}>{call.under}</Txt></View>;
}
/** The walk-through's own controls: wait, say it again, go on, stop. */
export function WalkKeys({ coach }: { coach: LiveCoach }) {
  const styles = useStyles(), w = coach.walk; if (!w) return null;
  return <View testID="walk-keys" style={styles.keys}>
    <IconButton icon={w.paused ? 'play' : 'pause'} label={w.paused ? 'Go on' : 'Wait here'} testID="walk-pause" onPress={() => coach.pauseWalk(!w.paused)} />
    <IconButton icon="rotate-ccw" label="Say that again" testID="walk-again" onPress={coach.againWalk} />
    <IconButton icon="chevrons-right" label="Skip to the next part" testID="walk-skip" onPress={coach.skipStep} />
    <IconButton icon="x" label="Stop" testID="walk-stop" onPress={coach.stopWalk} /></View>;
}
/** What Coach is saying, word for word, with Coach riding along the parts. */
export function Caption({ coach }: { coach: LiveCoach }) {
  const styles = useStyles(), w = coach.walk; if (!w) return null;
  return <View testID="walk" style={styles.caption}><Lane mine groups={[w.of]} done={w.step} rider={<CoachMark of={face.lane} />} label={`Part ${w.step + 1} of ${w.of}`} />
    {w.cue ? <Txt testID="walk-cue" role="meta" tone="action">{w.cue}</Txt> : null}
    <Arrive key={w.step} fast><Txt testID="walk-words" role="button" accessibilityLiveRegion="polite">{w.words}</Txt></Arrive>
    <Txt role="caption" tone="soft">{w.paused ? 'Waiting for you. Tap play to go on.' : 'Sample voice. You read it here, and no sound plays.'}</Txt></View>;
}

const signs: Record<string, IconName> = { listening: 'mic', off: 'mic-off', muted: 'mic-off', 'coach-talking': 'volume-2', 'not-held': 'mic', refused: 'mic-off', interrupted: 'mic-off', paused: 'pause' };
/** The same signs in one word, for large text. */
const ENDED: Record<string, string> = { time: 'Our hour is up. Mic off.', offline: 'No internet. Mic off.', asked: 'Coach is off. Mic off.' }, brief: Record<string, string> = { 'not-held': 'Talk', 'coach-talking': 'Speaking', off: 'Mic off', refused: 'Not allowed', interrupted: 'Muted' };
/** "Was that for me?" Yes sends what was heard. No changes nothing. */
export function Asked({ coach }: { coach: LiveCoach }) {
  return <Links><Link label="Yes" testID="ask-yes" onPress={() => coach.say(/“(.+)”/.exec(coach.ask ?? '')?.[1] ?? 'Yes')} /><Link label="No, not you" testID="ask-no" tone="soft" onPress={() => coach.say('')} /></Links>;
}
/** Coach's line and one large place to talk, right above the log. It never covers the set. */
export function TalkBar({ live: { coach, live, only }, resting }: { live: Live; resting: boolean }) {
  const { go, coach: open } = useForm(), styles = useStyles(), { short, roomy, narrow } = useLook(), [shut, setShut] = useState(false), at = useRef(0), { hears, mic, muted } = coach;
  useEffect(() => { if (coach.on) setShut(false); }, [coach.on]);
  if (!live) return coach.ended && coach.line && !only && !shut && coach.ended !== 'gone' ? <View testID="live-ended" style={styles.ended}><Txt role="meta" style={styles.grow}>{roomy ? ENDED[coach.ended] ?? coach.line : coach.line}</Txt><IconButton bare icon="x" label="Close this" onPress={() => setShut(true)} /></View> : null;
  // The walk-through has its own way to wait and stop. On a small phone it gets the whole middle.
  if (short && coach.walk) return null;
  const on = hears.is, held = on && mic !== 'always', plain = roomy ? brief[hears.why] ?? hearsWords[hears.why] : hearsWords[hears.why], words = held || hears.words ? hears.words || (short && roomy ? 'Hearing you' : 'We can hear you') : short && roomy && mic === 'always' && hears.why === 'listening' ? 'Mic on' : plain, minutes = Math.ceil(coach.secondsLeft / 60);
  const press = () => { if (held) { coach.stopTalk(); at.current = 0; } else { at.current = Date.now(); coach.talk(); } }, up = () => { if (at.current && Date.now() - at.current > 450) { at.current = 0; coach.stopTalk(); } };
  const sign = <View style={[styles.sign, on ? styles.signOn : hears.why === 'muted' || hears.why === 'off' || hears.why === 'refused' || hears.why === 'interrupted' ? styles.signOff : null]}><Still><Icon name={signs[hears.why]} tone={on ? 'onAction' : 'ink'} /></Still></View>;
  return <View testID="talk-bar" style={styles.bar}>
    {resting && !short && coach.line && !coach.walk ? <View style={styles.line}><CoachMark of={face.stack} /><Txt role={short ? 'meta' : 'bodyStrong'} testID="live-line" accessibilityLiveRegion="polite" style={styles.grow}>{coach.line}</Txt></View> : null}
    {coach.ask ? short && !roomy && !resting ? null : <Asked coach={coach} /> : coach.picks.length ? <Links>{coach.picks.map((p) => <Link key={p.label} label={p.label} onPress={() => coach.say(p.say ?? p.label)} />)}</Links> : null}
    <View style={styles.row}>
      {hears.why === 'refused' || mic === 'off' ? <Pressable testID="talk-type" accessibilityRole="button" accessibilityLabel={`${hearsWords[hears.why]}. Type instead`} onPress={() => open(true)} style={styles.area}>{sign}<View style={styles.grow}><Txt role="bodyStrong">{short && roomy ? 'Type' : plain}</Txt>{short && roomy ? null : <Txt role="caption" tone="soft">Tap to type instead</Txt>}</View></Pressable>
        : <Pressable testID="talk" accessibilityRole="button" accessibilityLabel={held ? 'Listening. Tap to stop' : mic === 'always' ? `${hearsWords[hears.why]}. Tap to talk now` : 'Hold to talk, or tap to start and tap to stop'} onPressIn={press} onPressOut={up} style={[styles.area, on && styles.areaOn]}>{sign}<View style={styles.grow}><Txt role={short && roomy && mic === 'always' ? 'caption' : narrow && mic === 'always' ? 'meta' : 'bodyStrong'} testID="hears" accessibilityLiveRegion="polite">{words}</Txt>{on && !roomy && !(narrow && mic === 'always') ? <Wave /> : roomy || short ? null : <Txt role="caption" tone="soft">{hears.why === 'coach-talking' ? (mic === 'always' ? 'Tap to cut in' : 'Hold to cut in') : mic === 'always' ? 'Or tap here' : 'Or tap once to start'}</Txt>}</View></Pressable>}
      {mic === 'always' && hears.why !== 'refused' ? <Pressable testID="mute" accessibilityRole="switch" accessibilityState={{ checked: muted }} accessibilityLabel={muted ? 'Unmute' : 'Mute'} onPress={() => coach.setMuted(!muted)} style={[styles.mute, muted && styles.muteOn]}><Icon name={muted ? 'mic' : 'mic-off'} tone={muted ? 'onAction' : 'ink'} />{narrow || roomy ? null : <Txt role="bodyStrong" tone={muted ? 'onAction' : 'ink'}>{muted ? 'Unmute' : 'Mute'}</Txt>}</Pressable> : null}
      <IconButton bare icon="ellipsis" label={`How Coach hears you. ${minutes} minutes left`} testID="live-more" onPress={() => go('live-mic')} /></View>
    {short || roomy ? null : <Txt role="caption" tone="soft">{`${minutes} min left with Coach. Sample words, and no sound plays.`}</Txt>}
  </View>;
}
/** A line that moves while someone is heard. */
export function Wave({ still }: { still?: boolean }) {
  const styles = useStyles(), { calm } = useLook(), [bars] = useState(() => Array.from({ length: 18 }, (_, i) => new Animated.Value(0.25 + (i % 3) * 0.2)));
  useEffect(() => { if (calm || still) return undefined; const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: 0.15 + Math.abs(Math.sin(Date.now() / 170 + i * 1.9)) * 0.85, duration: 130, useNativeDriver: false }).start()), 140); return () => clearInterval(timer); }, [bars, calm, still]);
  return <View aria-hidden style={styles.wave}>{bars.map((b, i) => <Animated.View key={i} style={[styles.waveBar, still && styles.waveStill, { height: b.interpolate({ inputRange: [0, 1], outputRange: [box.waveBar, box.ticks] }) }]} />)}</View>;
}

/* ---------------- what opens from below ---------------- */

/** What Coach can do while someone trains. Shown once before the first time, and easy to find again. */
export function LiveGuide() {
  const { back, go } = useForm(), { guideDone } = useLiveCoach(), done = useRef(guideDone); useEffect(() => { done.current = guideDone; }); useEffect(() => () => done.current(), []);
  return <Below testID="live-guide" footer={<Button label="Start" testID="live-guide-done" onPress={back} />}><Txt>Your workout stays just as it is. Coach talks with you while you do it, and every word shows on the screen.</Txt>
    <View style={styles_.list}>{([['volume-2', 'How do I do this?', 'Coach talks you through it, one part at a time.'], ['timer', 'Start my plank', 'You hear 20, 10 and 5 seconds left, and down and up on slow reps.'], ['weight', 'This feels heavy', 'The weight comes down. You can always put it back.'], ['rotate-ccw', 'What did I do last time?', 'Coach looks it up.'], ['shield-check', 'Something hurts', 'The workout stops and help opens.']] as const).map(([icon, say, sub]) => <View key={say} style={styles_.say}><Icon name={icon} tone="action" /><View style={styles_.grow}><Txt role="bodyStrong">{`“${say}”`}</Txt><Txt role="meta" tone="soft">{sub}</Txt></View></View>)}</View>
    <Links><Link icon="mic" label="Choose how Coach hears you" testID="live-guide-mic" onPress={() => go('live-mic')} /></Links></Below>;
}
const mics: readonly { id: Mic; title: string; sub: string }[] = [
  { id: 'hold', title: 'Hold to talk', sub: 'Coach hears you only while you hold. Or tap to start and tap to stop.' }, { id: 'always', title: 'Always listening', sub: 'Just talk. One tap mutes it, and it stays muted until you tap again.' }, { id: 'off', title: 'Microphone off', sub: 'Coach still talks. You tap or type.' },
];
export function LiveMic() {
  const { back, go } = useForm(), { mic, setMic, hears, on, end, secondsLeft } = useLiveCoach();
  return <Below testID="live-mic" footer={<Button label="Done" testID="live-mic-done" onPress={back} />}>
    {hears.why === 'refused' ? <View><Txt role="bodyStrong" tone="care">Your phone is not letting Form use the microphone.</Txt><Links><Link label="Let Coach hear me" testID="live-mic-ask" onPress={() => go('ask-mic')} /></Links></View> : null}
    <Picks label="How Coach hears you">{mics.map((x) => <Pick key={x.id} testID={`live-mic-${x.id}`} title={x.title} sub={x.sub} on={x.id === mic} onPress={() => setMic(x.id)} />)}</Picks>
    <Points icon="info" tone="soft" list={['Music gets quieter while either of you talks. It never stops.', mic === 'always' ? 'If other people are talking, Coach acts only on words about your workout. When it is not sure, it asks on the screen.' : 'With the phone locked, Coach cannot hear you.', 'A phone call turns the microphone off. So does the end of your workout.', 'This preview uses sample words. Nothing is recorded, and no sound plays.']} />
    <Links><Link icon="info" label="What Coach can do" testID="live-mic-guide" onPress={() => go('live-guide')} />{on ? <Link icon="circle-stop" tone="stop" label={`Stop coaching, ${Math.ceil(secondsLeft / 60)} min left`} testID="live-end" onPress={() => { back(); end(); }} /> : null}</Links></Below>;
}
export const sayHow = (id: string) => `Coach has no words for ${nameOf(id).toLowerCase()} yet. The cues are here to read.`;

const styles_ = { list: { gap: space.s16 }, say: { flexDirection: 'row', gap: space.s12 }, grow: { flex: 1, minWidth: 0 } } as const;
const useStyles = makeStyles(({ c, short, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 },
  call: { flexDirection: roomy ? 'row' : 'column', alignItems: roomy ? 'baseline' as const : 'flex-start', columnGap: space.s12, borderRadius: round.field, paddingVertical: space.s4, paddingHorizontal: space.s12, marginLeft: -space.s12, backgroundColor: clear }, callWide: { flexDirection: 'row', alignItems: 'baseline' as const, justifyContent: 'center', marginLeft: 0, alignSelf: 'stretch' }, loud: { backgroundColor: wash.sun },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: narrow && !roomy ? space.s4 : space.s8 }, caption: { gap: space.s8 },
  bar: { backgroundColor: wash.sand, borderTopLeftRadius: round.sheet, borderTopRightRadius: round.sheet, paddingHorizontal: size.gutter, paddingTop: short ? space.s8 : space.s12, paddingBottom: short ? space.s4 : space.s8, gap: space.s8 }, line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s8 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  area: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: box.mic, borderRadius: box.mic / 2, backgroundColor: c.panel, flexDirection: 'row', alignItems: 'center', gap: short && roomy ? space.s4 : space.s12, paddingHorizontal: short && roomy ? space.s4 : space.s8, paddingVertical: space.s4 }, areaOn: { backgroundColor: wash.leaf },
  sign: { width: size.buttonSmall, height: size.buttonSmall, borderRadius: size.buttonSmall / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet }, signOn: { backgroundColor: c.action }, signOff: { borderRadius: space.s8, borderWidth: box.thin, borderColor: c.soft, backgroundColor: c.panel },
  mute: { minHeight: box.mic, minWidth: box.mic, justifyContent: 'center', borderRadius: box.mic / 2, paddingHorizontal: space.s16, flexDirection: 'row', alignItems: 'center', gap: space.s8, backgroundColor: c.panel }, muteOn: { backgroundColor: c.action },
  wave: { height: box.ticks, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: box.waveGap }, waveBar: { width: box.waveBar, borderRadius: box.waveBar, backgroundColor: c.action }, waveStill: { backgroundColor: c.quietDown },
  ended: { flexDirection: 'row', alignItems: 'center', gap: space.s8, backgroundColor: wash.sand, paddingLeft: size.gutter, paddingRight: space.s8, paddingVertical: space.s4 },
}));
