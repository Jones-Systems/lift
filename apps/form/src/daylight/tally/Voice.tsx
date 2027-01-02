// Coach beside the set, on the same workout page. Its words show as they are said in a warm strip on top of the bar, so the
// numbers and Log never move. One tap starts a walk-through that goes on by itself; staying on adds one large place to talk.
// Nothing is played here and no microphone opens: what is heard is sample words, and the strip says so.
import { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Icon, IconButton, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { wash } from '../shared/tokens';
import { callOutAt, hearsWords, slowFor, useLiveCoach, type LiveCoach, type Mic } from './coaching';
import { Act, Big, Flat, Link, Steady, Words } from './parts';
import { gutter, sizes } from './tokens';

const mics = [{ id: 'hold', label: 'Hold to talk' }, { id: 'always', label: 'Always on' }, { id: 'off', label: 'Mic off' }] as const;
const signs: Record<LiveCoach['hears']['why'], IconName> = { listening: 'activity', off: 'mic-off', muted: 'mic-off', 'coach-talking': 'message-circle', 'not-held': 'mic', refused: 'mic-off', interrupted: 'mic-off', paused: 'pause' };

/** A walk-through, a live session, or nothing. */
export function CoachStrip({ coach }: { coach: LiveCoach }) {
  const styles = useStyles(), { short } = useLook(), { walk } = coach;
  if (!coach.on) return coach.ended && coach.ended !== 'asked' && coach.line ? <View testID="live-over" style={styles.strip}><Steady to={short ? 1.15 : 1.35}><Txt role="bodyStrong">{coach.line}</Txt></Steady></View> : null;
  const lines = short && !coach.walk ? 3 : undefined, heard = /“(.+)”/.exec(coach.ask ?? '')?.[1], deaf = coach.hears.why === 'refused' && coach.lines.length < 2, picks = coach.ask && !coach.picks.length ? [{ label: 'Yes, do it', say: heard ?? '' }, { label: 'No', say: '' }] : coach.picks;
  return <View testID="live-strip-coach" style={styles.strip}><Steady to={short ? 1.15 : 1.35}>
    {walk ? <>
      <View style={styles.top}><Steps at={walk.step} of={walk.of} /><View style={styles.controls}>
        <IconButton bare testID="walk-pause" icon={walk.paused ? 'play' : 'pause'} label={walk.paused ? 'Go on' : 'Pause Coach'} onPress={() => coach.pauseWalk(!walk.paused)} /><IconButton bare testID="walk-again" icon="rotate-ccw" label="Say that again" onPress={coach.againWalk} /><IconButton bare testID="walk-skip" icon="chevrons-right" label="Skip to the next step" onPress={coach.skipStep} /><IconButton bare testID="walk-stop" icon="x" label="Stop the walk-through" onPress={coach.stopWalk} /></View></View>
      {short && walk.cue ? <Txt role="bodyStrong" tone="action" testID="walk-cue">{walk.cue}</Txt> : null}
      <Said soft={short && !!walk.cue} words={walk.words} lines={lines} /></>
      : <View style={styles.top}><View style={styles.grow}><Said words={deaf ? 'I can’t hear you, but I can still talk you through it and count for you.' : coach.line ?? 'I’m here. Ask for anything about this set.'} lines={lines} /></View><IconButton bare testID="live-end" icon="x" label="End live coaching" onPress={coach.end} /></View>}
    {picks.length && !walk ? <View style={styles.picks}>{picks.slice(0, 3).map((x, i) => <Act white key={x.label} testID={`live-pick-${i}`} label={x.label} onPress={() => coach.say(x.say)} />)}</View> : null}
    {coach.solo || (short && walk) ? null : <Talk coach={coach} />}
  </Steady></View>;
}
/** `soft` when the written cue leads above it. */
const Said = ({ words, lines, soft }: { words: string; lines?: number; soft?: boolean }) => <View accessibilityLiveRegion="polite"><Txt role={soft ? 'body' : 'bodyStrong'} testID="coach-says" numberOfLines={lines}>{words}</Txt></View>;
/** The steps of the walk-through, as small marks that fill. */
const Steps = ({ at, of }: { at: number; of: number }) => { const styles = useStyles(); return <View accessible accessibilityLabel={`Step ${at + 1} of ${of}`} style={styles.steps}>{Array.from({ length: of }, (_, i) => <View key={i} style={[styles.step, i < at && styles.stepDone, i === at && styles.stepNow]} />)}</View>; };

/** One large place to hold or tap, and the three ways Coach can hear. Words and a picture both say whether it can. */
function Talk({ coach }: { coach: LiveCoach }) {
  const { go } = useForm(), styles = useStyles(), { short } = useLook(), { hears, mic, muted } = coach, held = hears.is && mic === 'hold', always = mic === 'always', blocked = hears.why === 'refused';
  const title = hears.words ? hears.words : blocked ? 'Let Coach hear you' : hears.why === 'interrupted' && !always ? 'Hold to talk' : always ? (muted ? (short ? 'Muted' : 'Muted. Tap to unmute') : hears.is ? (short ? 'Listening' : 'Listening. Tap to mute') : hearsWords[hears.why]) : held ? 'Listening' : hearsWords[hears.why];
  const [at, setAt] = useState(0), press = always || blocked ? undefined : () => { setAt(Date.now()); if (!held) coach.talk(); };
  // Held and let go sends it. A quick tap leaves it open, and the next tap sends it.
  const lift = always || blocked ? undefined : () => { if (held && Date.now() - at > 400) coach.stopTalk(); }, [open, setOpen] = useState(false);
  return <View style={styles.talking}>
    {mic === 'off' ? null : <Pressable testID="live-talk" accessibilityRole="button" accessibilityLabel={title} onPressIn={() => { if (held) setOpen(true); press?.(); }} onPressOut={() => { if (open && held) { setOpen(false); coach.stopTalk(); } else lift?.(); }} onPress={always ? () => coach.setMuted(!muted) : blocked ? () => go('ask-mic') : undefined} style={[styles.talk, short && styles.talkShort, hears.is && styles.talkOn, always && muted && styles.talkOff]}>
      {hears.is ? <Wave /> : <Icon name={signs[hears.why]} tone="action" />}<Txt role="button" numberOfLines={short ? 1 : 2} style={styles.shrink}>{title}</Txt></Pressable>}
    {(short || coach.ask) && mic !== 'off' ? null : <View style={styles.foot}><Words label="How Coach hears you" testID="mic" options={mics} value={mic} onChange={(x: Mic) => coach.setMic(x)} /></View>}
    {short || coach.ask ? null : <View style={styles.note}><Txt role="meta" tone="soft" digits style={styles.grow}>{`${Math.ceil(coach.secondsLeft / 60)} min left. Sample voice.`}</Txt><Link testID="live-help" label="What can it do?" onPress={() => go('live-guide')} /></View>}
  </View>;
}
/** Moves while a voice is heard. */
function Wave() {
  const styles = useStyles(), { calm } = useLook(), [bars] = useState(() => Array.from({ length: 7 }, () => new Animated.Value(0.5)));
  useEffect(() => { if (calm) return undefined; const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: 0.25 + Math.abs(Math.sin(Date.now() / 190 + i * 1.3)) * 0.75, duration: 130, useNativeDriver: false }).start()), 130); return () => clearInterval(timer); }, [bars, calm]);
  return <View aria-hidden style={styles.wave}>{bars.map((b, i) => <Animated.View key={i} style={[styles.waveBar, { height: b.interpolate({ inputRange: [0, 1], outputRange: [4, sizes.talkWave] }) }]} />)}</View>;
}

/* ---------------- call-outs ---------------- */

/** The count for slow reps, on its own clock. It stops when the set is logged, the workout is paused, or someone leaves. */
export function usePace(id: string | undefined, reps: number | undefined, key: string, stopped: boolean, coach: LiveCoach) {
  const [from, setFrom] = useState<number | null>(null), [now, setNow] = useState(0), slow = id ? slowFor(id) : null, can = !!slow && !!reps, secs = from === null ? 0 : Math.max(0, (now - from) / 1000), one = slow ? slow.down + slow.up : 1;
  useEffect(() => { setFrom(null); }, [key]); useEffect(() => { if (stopped) setFrom(null); }, [stopped]);
  useEffect(() => { if (from === null) return undefined; const timer = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(timer); }, [from]);
  const rep = Math.min(reps ?? 0, Math.floor(secs / one) + 1), into = secs % one, over = can && secs >= one * (reps ?? 0), first = slow?.first ?? 'down', turn = slow ? (first === 'down' ? slow.down : slow.up) : 0, way = into < turn ? first : first === 'down' ? 'up' : 'down';
  const at = Math.floor(secs), { callOut } = coach; useEffect(() => { if (from === null || !slow) return; const call = callOutAt({ reps, slow }, at); if (call) callOut(call); }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  return { can, on: from !== null, words: over ? 'Done' : way === 'down' ? 'Down' : 'Up', sub: over ? 'Log it when you’re ready' : `Rep ${rep} of ${reps}`, start: () => { const t = Date.now(); setNow(t); setFrom(t); }, stop: () => setFrom(null) };
}
export type Pace = ReturnType<typeof usePace>;
/** What is called out, large, where the rest clock also stands. */
export function Call({ word, clock, sub, end, testID }: { word: string; clock: string; sub: string; end?: { label: string; go: () => void }; testID?: string }) {
  const styles = useStyles(); return <View testID={testID} accessibilityLiveRegion="assertive" style={styles.call}>{word ? <Txt role="bodyStrong" tone="action">{word}</Txt> : null}<Big as={sizes.clock} cap={1.3} digits>{clock}</Big><View style={styles.grow}><Steady to={1.2}><Txt tone="soft">{sub}</Txt></Steady></View>{end ? <Link label={end.label} onPress={end.go} /> : null}</View>;
}
/** Says the seconds left on a hold, off the same clock the page shows. */
export function useHoldCalls(on: boolean, left: number, secs: number, coach: LiveCoach) { const { callOut } = coach; useEffect(() => { if (!on) return; const call = callOutAt({ secs }, secs - left); if (call) callOut(call); }, [on, left]); } // eslint-disable-line react-hooks/exhaustive-deps

/* ---------------- what it can do ---------------- */

const can: readonly [say: string, does: string][] = [['“How do I do this?”', 'Walks you through the movement, step by step.'], ['“This feels heavy.”', 'Makes it lighter. Undo puts it back.'], ['“Swap this one.”', 'Finds one that works the same part.'], ['“What did I do last time?”', 'Shows every set, with the date.'], ['“Count with me.”', 'Calls out down and up for slow reps, and the last seconds of a hold.'], ['“Something hurts.”', 'Stops, and opens help.']];
export function LiveGuide() {
  const { guideDone } = useLiveCoach(), styles = useStyles(); useEffect(() => () => guideDone(), []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Flat testID="live-guide"><View style={styles.guide}>
    <View><Big as={sizes.menu} accessibilityRole="header">Coach stays while you train</Big><Txt tone="soft">Your sets, cues and Log stay where they are. Coach’s words show above them.</Txt></View>
    <View style={styles.list}>{can.map(([say, does]) => <View key={say}><Big as={sizes.name}>{say}</Big><Txt tone="soft">{does}</Txt></View>)}</View>
    <View style={styles.list}><Big as={sizes.name} accessibilityRole="header">How it hears you</Big><Hears /></View>
  </View></Flat>;
}
const hearing: Record<Mic, readonly string[]> = {
  hold: ['It hears you only while you hold the button. You can also tap once to start and again to send.', 'With the phone locked it can’t hear you. Unlock it to talk.'],
  always: ['Just talk. One tap mutes it. If other people are talking and it isn’t sure, it asks and changes nothing.', 'With the phone locked it keeps listening while your workout is open. Mute is on the locked phone too.'],
  off: ['Coach still talks. You type or tap to answer.'],
};
/** The three ways Coach can hear, and what each one means. */
function Hears() {
  const { go } = useForm(), { mic, setMic, hears } = useLiveCoach(), styles = useStyles();
  return <><Words label="How Coach hears you" testID="guide-mic" options={mics} value={mic} onChange={(x: Mic) => setMic(x)} />
    {hears.why === 'refused' ? <View style={styles.start}><Txt>Your phone isn’t letting Form use the microphone. Coach still talks, and the counts still show.</Txt><Act testID="guide-ask" icon="mic" label="Let Coach hear me" onPress={() => go('ask-mic')} /></View> : null}
    {hearing[mic].map((x) => <Txt key={x} tone="soft">{x}</Txt>)}
    <Txt tone="soft">{`Music gets quieter while either of you talks.${mic === 'off' ? '' : ' A phone call, or ending the workout, turns the microphone off.'} You have an hour with Coach in each workout.`}</Txt></>;
}
export function LiveMic() {
  const { go } = useForm(), styles = useStyles();
  return <Flat testID="live-mic"><View style={styles.guide}><View style={styles.list}><Big as={sizes.menu} accessibilityRole="header">How Coach hears you</Big><Hears /></View><Link testID="mic-guide" label="What can it do?" onPress={() => go('live-guide')} /></View></Flat>;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, strip: { backgroundColor: wash.sun, ...sizes.strip, paddingHorizontal: gutter, paddingTop: short ? space.s8 : space.s12, paddingBottom: sizes.tuck + (short ? space.s8 : space.s12), marginBottom: -sizes.tuck, gap: short ? space.s4 : space.s8 },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, controls: { flexDirection: 'row', marginRight: -space.s8, marginLeft: 'auto' as const }, picks: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  steps: { flexDirection: 'row', alignItems: 'center', gap: space.s8, flexShrink: 1 }, step: { ...sizes.walkStep, borderWidth: sizes.stroke, borderColor: c.action }, stepDone: { backgroundColor: c.action }, stepNow: { backgroundColor: c.action, transform: [{ scale: 1.5 }] },
  talking: { gap: space.s4 }, talk: { minHeight: sizes.talk.height, borderRadius: sizes.talk.borderRadius, backgroundColor: c.panel, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s12, paddingHorizontal: space.s20, userSelect: 'none' as never }, talkShort: { minHeight: size.target }, talkOn: { backgroundColor: c.chosen }, talkOff: { backgroundColor: c.quietDown },
  wave: { flexDirection: 'row', alignItems: 'center', gap: space.s4, height: sizes.talkWave }, waveBar: { ...sizes.waveBar, backgroundColor: c.action }, foot: { flexDirection: 'row' }, note: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: roomy ? 0 : space.s8 }, call: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  guide: { paddingHorizontal: gutter, paddingTop: space.s8, gap: space.s32 }, list: { gap: space.s16 }, start: { gap: space.s12, alignItems: 'flex-start' },
}));
