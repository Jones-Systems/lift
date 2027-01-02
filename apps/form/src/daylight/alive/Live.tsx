// Coaching by voice on the workout itself: what Coach says, one wide place to talk, and a way to stop. In this preview nothing is
// heard and nothing is played.
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { hearsWords, type LiveCoach } from '../../whole/areas/people/live';
import { hello } from '../../whole/areas/people/live/session';
import { walkFor } from '../../whole/areas/people/live/scripts';
import { useForm } from '../../whole/core/store';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { wash } from '../shared/tokens';
import { clock } from '../shared/useTraining';
import { gutter, sizes } from './tokens';
import { Act, Round, Word } from './words';

/** One tap and Coach talks through the whole movement. It needs no microphone and ends by itself. */
export function useWalkThrough(coach: LiveCoach, id: string | undefined) {
  const { s, set } = useForm(), only = useRef(false), walking = !!coach.walk, was = useRef(false), { end } = coach;
  useEffect(() => { if (was.current && !walking && only.current) { only.current = false; end(); } was.current = walking; }, [end, walking]);
  return { can: !!id && coach.canWalk(id), start: () => {
    if (!id) return; if (coach.on) { coach.startWalk(id); return; } const steps = walkFor(s, id); if (!steps) return; only.current = true;
    set((f) => ({ ...f, areas: { ...f.areas, live: { ...f.areas.live, begin: { mic: coach.mic, greeted: true, walk: { id, steps, i: 0, said: false, paused: false } } } } }));
  } };
}
/** What Coach says as it says it. */
export function Captions({ coach }: { coach: LiveCoach }) {
  const styles = useStyles(), { short, roomy } = useLook(), w = coach.walk; if (!w) return null;
  return <View testID="walk" style={styles.box}><View accessibilityLiveRegion="polite" style={styles.grow}>{w.cue && !short ? <Txt role="meta" tone="action" testID="walk-cue" maxFontSizeMultiplier={1.3}>{w.cue}</Txt> : null}<Txt role="bodyStrong" testID="walk-words" maxFontSizeMultiplier={short ? 1.2 : 1.4}>{w.words}</Txt></View>
    <View style={styles.row}><Round icon={w.paused ? 'play' : 'pause'} testID="walk-pause" label={w.paused ? 'Go on' : 'Pause'} onPress={() => coach.pauseWalk(!w.paused)} /><Round icon="rotate-ccw" testID="walk-again" label="Say that again" onPress={coach.againWalk} /><Round icon="chevron-right" testID="walk-skip" label="Skip to the next part" onPress={coach.skipStep} /><View style={styles.grow}>{roomy ? null : <Txt role="meta" tone="soft" digits style={styles.right}>{`${w.step + 1} of ${w.of}`}</Txt>}</View><Word testID="walk-stop" label="Stop" onPress={coach.stopWalk} /></View></View>;
}
/** What the small screen already shows another way: the first hello, and that the rest has begun. */
const shown = (line: string, mic: LiveCoach['mic']) => line === hello(mic) || line.startsWith('Take your rest.') || / left together\./.test(line);
/** Coach's line, and one wide place to talk that says plainly whether it can hear. */
export function Talk({ coach }: { coach: LiveCoach }) {
  const { go, coach: type } = useForm(), styles = useStyles(), { short, roomy } = useLook(), { hears, mic } = coach, held = useRef(0), always = mic === 'always', refused = hears.why === 'refused', off = mic === 'off' || refused, on = hears.is, tight = short || roomy;
  const line = hears.words ? `You: ${hears.words}` : (coach.ask ?? (refused ? 'I can’t hear you, but I can still talk you through it and count for you.' : coach.line)) || 'Go ahead. I’m with you.', asked = coach.ask?.match(/“(.+)”/)?.[1], picks = coach.picks.length ? coach.picks : asked ? [{ label: 'Yes', say: asked }, { label: 'No', say: '' }] : [];
  const label = off ? (refused ? 'Can’t hear you' : 'Microphone is off') : always ? (coach.muted ? 'Muted. Tap to unmute' : on ? 'Listening' : hearsWords[hears.why]) : on ? 'Listening. Let go to send' : hears.why === 'coach-talking' ? 'Hold to talk' : hearsWords[hears.why];
  // Hold it and let go, or tap once to start and once to stop. Always listening mutes, and off opens the choices.
  const down = () => { if (always) { coach.setMuted(!coach.muted); return; } if (off) { go('hands-free'); return; } if (on) { held.current = 0; coach.stopTalk(); return; } held.current = Date.now(); coach.talk(); };
  const up = () => { const since = held.current; held.current = 0; if (since && Date.now() - since > 450) coach.stopTalk(); };
  const brief = tight && !hears.words && !coach.ask && !refused && shown(coach.line ?? '', mic), says = tight && label === 'Hold to talk' && roomy ? 'Talk' : tight && off ? (refused ? 'Allow' : 'Mic is off') : tight ? label.split('. ')[0] : label;
  return <View testID="live" style={[styles.box, tight && styles.tight]}>{brief ? null : <View accessibilityLiveRegion="polite"><Txt role="bodyStrong" testID="live-line" numberOfLines={tight ? 2 : 4} maxFontSizeMultiplier={short ? 1.2 : 1.4}>{line}</Txt></View>}
    {picks.length ? <View style={styles.row}>{picks.map((p) => <Act small key={p.label} kind={p.say ? 'main' : 'quiet'} testID={p.say ? 'live-yes' : 'live-no'} label={p.label} onPress={() => coach.say(p.say)} style={picks.length < 3 ? styles.grow : null} />)}</View> : null}
    {picks.length && short ? null : <View style={styles.row}><Pressable testID="live-talk" accessibilityRole="button" accessibilityLabel={label} onPressIn={down} onPressOut={up} style={[styles.talk, on && styles.talkOn]}>{on ? <Wave /> : <Txt role="bodyStrong" numberOfLines={1} maxFontSizeMultiplier={1.25}>{says}</Txt>}</Pressable>
      {tight ? null : <Round icon="pencil" testID="live-type" label="Type instead" onPress={() => type(true)} />}<Round icon={off || coach.muted ? 'mic-off' : 'mic'} testID="live-mic" label="How Coach hears you" onPress={() => go('hands-free')} /><Round icon="x" testID="live-end" label="Stop coaching by voice" onPress={coach.end} /></View>}
    {coach.secondsLeft <= 300 ? <Txt role="meta" tone="soft" digits>{`${clock(coach.secondsLeft * 1000)} left with Coach. Your workout carries on after.`}</Txt> : null}
  </View>;
}
/** Moves while Coach can hear. */
function Wave() {
  const styles = useStyles(), { calm } = useLook(), [bars] = useState(() => Array.from({ length: 18 }, (_, i) => new Animated.Value(0.3 + Math.abs(Math.sin(i * 1.7)) * 0.5)));
  useEffect(() => { if (calm) return undefined; const timer = setInterval(() => bars.forEach((b, i) => Animated.timing(b, { toValue: 0.15 + Math.abs(Math.sin(Date.now() / 170 + i * 1.7)) * 0.85, duration: 120, useNativeDriver: false }).start()), 120); return () => clearInterval(timer); }, [bars, calm]);
  return <View aria-hidden style={styles.wave}>{bars.map((b, i) => <Animated.View key={i} style={[styles.waveBar, { height: b.interpolate({ inputRange: [0, 1], outputRange: [4, sizes.wave.height] }) }]} />)}</View>;
}
const useStyles = makeStyles(({ c }) => ({
  tight: { paddingVertical: space.s4 }, box: { backgroundColor: wash.leaf, paddingHorizontal: gutter, paddingVertical: space.s12, gap: space.s8 }, grow: { flex: 1, minWidth: 0 }, right: { textAlign: 'right' }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, talk: { flex: 1, minWidth: 0, ...sizes.talk, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s12 }, talkOn: { backgroundColor: c.action }, wave: { flexDirection: 'row', alignItems: 'center', ...sizes.wave }, waveBar: { ...sizes.waveBar, backgroundColor: c.onAction },
}));
