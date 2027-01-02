// Live coaching on the workout screen: what the coach says, one large place to talk, and the calls. It sits between the person and
// the log, always in the same spot, so nothing someone needs for the set is covered. What the coach does lives in `people/live`.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useForm } from '../../core/store';
import { Button, Chip, Icon, Tap, Txt, type IconName } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { TextScaleOverride } from '../../../variants/a/theme';
import { sayTime, type LiveCoach } from '../people/live';
import type { Shown } from './calls';
import { fitWords, linesOf, sizes, WORDY } from './tokens';
import { Wave } from './Wave';

/** A press shorter than this is a tap: it starts talking, and the next one stops. */
const TAP = 350;
/** The coach is turned on and can take words. */
const open = (coach: LiveCoach) => coach.on && coach.mic !== 'off' && coach.hears.why !== 'refused';

/** Holding, tapping, and touching the coach while it talks, for the band and for the open part of the screen above it. */
export function useTalk(coach: LiveCoach) {
  const now = useRef(coach); now.current = coach; const press = useRef({ at: 0, was: false, down: false }), long = useRef(false);
  const held = coach.hears.why === 'listening' && (coach.mic === 'hold' || coach.muted);
  const isHeld = () => { const c = now.current; return c.hears.why === 'listening' && (c.mic === 'hold' || c.muted); };
  const begin = () => { const c = now.current; if (!open(c)) return; if (c.mic === 'always' && !c.muted) { if (c.talking) c.say(''); return; } c.talk(); };
  const toggle = () => { if (isHeld()) now.current.stopTalk(); else begin(); };
  return { held, can: open(coach),
    /** It listens from the first touch. Screen readers only ever send the press itself. */
    band: {
      onPressIn: () => { press.current = { at: Date.now(), was: isHeld(), down: true }; if (!press.current.was) begin(); },
      onPressOut: () => { if (isHeld() && (press.current.was || Date.now() - press.current.at >= TAP)) now.current.stopTalk(); },
      onPress: () => { if (!press.current.down) toggle(); press.current.down = false; },
    },
    /** Up here a finger may also be turning the person or moving the cues, so it waits to be sure. */
    stage: { delayLongPress: TAP, onPress: toggle, onLongPress: () => { long.current = true; if (!isHeld()) begin(); }, onPressOut: () => { if (long.current && isHeld()) now.current.stopTalk(); long.current = false; } } };
}
export type Talk = ReturnType<typeof useTalk>;

/** What the square says: whether it can hear right now, always with its own shape and its own words, and what a tap does. */
function signOf(coach: LiveCoach, held: boolean): { icon: IconName | 'wave'; words: string; act?: string } {
  const { why } = coach.hears;
  if (!coach.on) return { icon: 'x', words: 'Close' };
  if (held) return { icon: 'wave', words: 'Listening' };
  if (why === 'refused') return { icon: 'mic-off', words: 'No mic', act: 'Fix' };
  if (coach.mic === 'off') return { icon: 'mic-off', words: 'Mic is off', act: 'Change' };
  if (coach.mic === 'hold') return { icon: 'mic', words: 'Hold to talk' };
  if (coach.muted) return { icon: 'mic-off', words: 'Muted', act: 'Unmute' };
  return why === 'coach-talking' ? { icon: 'volume-2', words: 'Coach talking', act: 'Mute' } : { icon: 'wave', words: why === 'paused' ? 'Paused' : 'Listening', act: 'Mute' };
}

/** Answers to tap. A question from always listening can always be answered with yes or no. */
export const picksOf = (coach: LiveCoach) => (coach.ask && !coach.picks.length ? [{ label: 'Yes', say: /“(.+)”/.exec(coach.ask)?.[1] ?? '' }, { label: 'No', say: '' }] : coach.on ? coach.picks : []);

export function LiveBand({ coach, talk, call, next, more, onClose }: { /** There is a cue or an answer to fit in too. */ more: boolean; coach: LiveCoach; talk: Talk; /** Shown large. */ call: Shown | null; /** Between two calls. */ next: string | null; onClose: () => void }) {
  const { go } = useForm(), styles = useStyles(), { c, scale, short, narrow, roomy, calm } = useLook(), { held } = talk, [room, setRoom] = useState(0), voice = coach.on || !!coach.ended, sign = signOf(coach, held), { walk } = coach;
  const picks = held || call || walk ? [] : picksOf(coach), deaf = coach.on && coach.hears.why === 'refused' && coach.lines.length < 2 && !coach.talking, tone = held ? 'onAction' as const : 'ink' as const;
  const words = held ? coach.hears.words || 'Go ahead.' : walk ? walk.words : next && !coach.talking ? next : deaf ? 'I can’t hear you, but I can still talk you through it and count for you.' : voice ? coach.line ?? 'Say “this feels heavy”, or “how do I do this?”' : next ?? '', quiet = !held && !walk && (words === next || !coach.line);
  const height = roomy ? (more ? sizes.band.roomyMore : sizes.band.roomy) : short ? (more ? sizes.band.shortMore : sizes.band.short) : more && scale > WORDY ? sizes.band.tallMore : sizes.band.tall, by = Math.min(scale, roomy && !short ? sizes.band.grows : WORDY), lead = held ? 'You' : walk?.cue ?? '';
  const tall = height - (short ? space.s8 : space.s12) * 2, used = (lead ? Math.min(2, linesOf(lead, sizes.band.lead.fontSize * by, room)) * sizes.band.lead.lineHeight * by : 0) + (picks.length ? size.buttonSmall : 0);
  const type = fitWords(words, room, tall - used, scale), press = coach.on && talk.can ? talk.band : undefined;
  const square = !coach.on ? onClose : coach.hears.why === 'refused' || coach.mic === 'off' ? () => go('live-mic') : coach.mic === 'always' && !held ? () => coach.setMuted(!coach.muted) : null;
  const inSquare = <><View style={[styles.sign, (coach.hears.is && !held) && styles.hears]}>{sign.icon === 'wave' ? <Wave color={c.onAction} /> : <Icon name={sign.icon} tone={tone} box={short ? size.icon : sizes.band.icon} />}</View>
    <Txt role="caption" tone={tone} style={styles.center} testID="live-sign">{sign.words}</Txt>{sign.act ? <View style={styles.act}><Txt role="caption">{sign.act}</Txt></View> : null}</>;
  // Words longer than their place move up as they are said, so the end is never lost.
  const page = useRef<ScrollView>(null), follow = !call && type.over;
  useEffect(() => { page.current?.scrollTo?.({ y: 0, animated: false }); if (!follow) return undefined; const timer = setTimeout(() => page.current?.scrollToEnd?.({ animated: !calm }), sayTime(words) / 2); return () => clearTimeout(timer); }, [words, follow, calm]);
  const way = call?.words === 'Down' || call?.words === 'Up';
  return <View testID="live-band" style={[styles.band, { height }, held && styles.held]}><TextScaleOverride fontScale={by}>
    <Pressable {...press} disabled={!press} testID="live-words" accessibilityRole={press ? 'button' : 'text'} accessibilityLabel={`${words}${press ? '. Touch to talk' : ''}`} style={styles.words} onLayout={(e) => setRoom(e.nativeEvent.layout.width - (short ? space.s12 : space.s16) * 2)}>
      {call ? <View style={styles.call} accessibilityLiveRegion="assertive" testID="call-out">
        {way ? <Icon name={call.words === 'Down' ? 'arrow-down' : 'arrow-up'} tone="action" box={short ? sizes.call.iconShort : sizes.call.icon} /> : null}
        <Txt role="stat" tone="action" digits style={short || narrow ? sizes.call.short : way ? sizes.call.word : sizes.call.tall}>{call.words}</Txt>{!call.note ? null : <Txt role="bodyStrong" digits style={styles.callNote}>{call.note}</Txt>}</View>
        : <View accessibilityLiveRegion="polite" style={[styles.said, picks.length > 0 && styles.above]}>
          {held ? <Txt role="caption" tone="onAction">You</Txt> : walk?.cue ? <Txt role="caption" tone="action" numberOfLines={2} testID="walk-cue">{walk.cue}</Txt> : null}
          <ScrollView ref={page} style={styles.scroll} scrollEnabled={type.over} showsVerticalScrollIndicator={type.over} contentContainerStyle={styles.scrollIn}><TextScaleOverride fontScale={1}><Txt role="bodyStrong" tone={held ? 'onAction' : quiet ? 'soft' : 'ink'} style={type.look} testID="live-line">{words}</Txt></TextScaleOverride></ScrollView>
        </View>}
    </Pressable>
    {voice ? square ? <Tap testID={coach.on ? coach.mic === 'always' && coach.hears.why !== 'refused' ? 'live-mute' : 'live-fix' : 'live-close'} label={`${sign.words}${sign.act ? `. ${sign.act}` : ''}`} onPress={square} style={styles.square}>{inSquare}</Tap>
      : <Pressable {...talk.band} testID="live-talk" accessibilityRole="button" accessibilityState={{ selected: held }} accessibilityLabel={held ? 'Listening. Stop talking' : 'Talk to your coach'} style={[styles.square, held && styles.squareHeld]}>{inSquare}</Pressable> : null}
    {picks.length ? <View style={styles.picks}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.picksIn}>{picks.map((x, i) => <Chip key={x.label} testID={`live-pick-${i}`} label={x.label} onPress={() => coach.say(x.say)} />)}</ScrollView></View> : null}
  </TextScaleOverride></View>;
}

/** Pause, say it again, and skip. Beside the person for as long as a walk-through lasts. */
export function WalkRail({ coach }: { coach: LiveCoach }) {
  const styles = useStyles(), paused = !!coach.walk?.paused;
  return <><Tap testID="walk-pause" label={paused ? 'Go on' : 'Pause'} onPress={() => coach.pauseWalk(!paused)} style={styles.round}><Icon name={paused ? 'play' : 'pause'} /></Tap>
    <Tap testID="walk-again" label="Say that again" onPress={coach.againWalk} style={styles.round}><Icon name="rotate-ccw" /></Tap>
    <Tap testID="walk-skip" label="Skip to the next step" onPress={coach.skipStep} style={styles.round}><Icon name="chevrons-right" /></Tap></>;
}
export function PaceRail({ onStop }: { onStop: () => void }) { const styles = useStyles(); return <Tap testID="pace-stop" label="Stop counting" onPress={onStop} style={styles.round}><Icon name="x" /></Tap>; }

/** In the top bar: starts live coaching, and once it is on, leads to everything about it. Near the end it shows the minutes left. */
export function LiveButton({ coach, onStart }: { coach: LiveCoach; onStart: () => void }) {
  const { go } = useForm(), styles = useStyles(), { scale, narrow } = useLook(), minutes = Math.ceil(coach.secondsLeft / 60), few = narrow || scale > WORDY;
  if (coach.on) return <Tap testID="live-more" label={`Live coaching is on, ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} left. See what was said, or end it`} onPress={() => go('hands-free')} style={[styles.live, styles.liveOn]}>{minutes <= SOON ? null : <Icon name="volume-2" tone="onAction" box={size.iconSmall} />}{few && minutes > SOON ? null : <TextScaleOverride fontScale={few ? 1 : scale}><Txt role="bodyStrong" tone="onAction" digits numberOfLines={1}>{minutes > SOON ? 'Live' : few ? `${minutes}m` : `${minutes} min`}</Txt></TextScaleOverride>}</Tap>;
  return few ? <Tap testID="live-start" label="Talk with your coach" onPress={onStart} style={styles.live}><Icon name="mic" box={size.iconSmall} /></Tap> : <Button small kind="quiet" icon="mic" testID="live-start" label="Talk" spoken="Talk with your coach" onPress={onStart} style={styles.live} />;
}
/** From this many minutes the time left shows. */
const SOON = 5;

/** Ending by choice says so for a moment and then makes room. The other endings stay until they are read. */
export function useEnding(coach: LiveCoach) {
  const [shut, setShut] = useState(false), { on, ended } = coach;
  useEffect(() => { setShut(false); if (on || ended !== 'asked') return undefined; const timer = setTimeout(() => setShut(true), sizes.band.says); return () => clearTimeout(timer); }, [on, ended]);
  return { ending: !on && !!ended && !shut, close: () => setShut(true), /** Asked again when it can't start, it says why again. */ start: () => { setShut(false); coach.start(); } };
}

const useStyles = makeStyles(({ c, short, narrow, roomy, scale }) => ({
  band: { marginHorizontal: space.s12, marginTop: space.s4, marginBottom: short ? space.s4 : space.s12, borderRadius: size.card, backgroundColor: c.panel, flexDirection: 'row', overflow: 'hidden' }, held: { backgroundColor: c.action },
  words: { flex: 1, minWidth: 0, paddingHorizontal: short ? space.s12 : space.s16, paddingVertical: short ? space.s8 : space.s12, userSelect: 'none' as const }, said: { flex: 1 }, above: { paddingBottom: size.buttonSmall }, scroll: { flex: 1 }, scrollIn: { flexGrow: 1, justifyContent: 'center' },
  square: { width: short ? sizes.band.squareShort : sizes.band.square * Math.min(scale, WORDY), margin: short ? space.s4 : space.s8, borderRadius: size.card - space.s8, backgroundColor: c.chosen, alignItems: 'center', justifyContent: 'center', gap: short ? 0 : space.s4, paddingHorizontal: space.s4, userSelect: 'none' as const }, squareHeld: { backgroundColor: c.actionDown },
  sign: { ...(short ? sizes.band.signShort : sizes.band.sign), alignItems: 'center', justifyContent: 'center' }, hears: { backgroundColor: c.action }, center: { textAlign: 'center' as const }, act: { borderRadius: size.chip, backgroundColor: c.panel, paddingHorizontal: space.s12, paddingVertical: short ? 0 : space.s4 },
  call: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, callNote: { flexShrink: 1 },
  picks: { position: 'absolute', left: 0, right: (short ? sizes.band.squareShort : sizes.band.square * Math.min(scale, WORDY)) + space.s16, bottom: space.s4 }, picksIn: { gap: space.s8, paddingHorizontal: space.s12 },
  round: { width: size.target, height: size.target, borderRadius: size.target / 2, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  live: { minHeight: size.buttonSmall, minWidth: size.buttonSmall, paddingHorizontal: narrow ? space.s8 : space.s12, borderRadius: size.radius, backgroundColor: c.panel, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s4 }, liveOn: { backgroundColor: c.action },
}));
