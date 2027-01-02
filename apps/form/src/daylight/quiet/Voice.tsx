// Coach during a set, on the same page: what it says stands in large type between the pages and the numbers, and the word under it is the
// place to talk. Nothing is played and no microphone opens in this preview; the words are samples.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { accountOf } from '../../whole/areas/account/facts';
import { callOutAt, hearsWords, LIMIT, slowFor, slowLength, useLiveCoach, type LiveCoach } from '../../whole/areas/people/live';
import { hello } from '../../whole/areas/people/live/session';
import { useForm } from '../../whole/core/store';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import type { Training } from '../shared/useTraining';
import { Link, Links, Rule, Serif, Steady, useGutter } from './parts';
import { k, line } from './tokens';

/** "10", "Down", "Up": called out large, and how far along it is. */
type Call = { words: string; under: string };
export type VoiceState = { coach: LiveCoach; on: boolean; call: Call | null; canWalk: boolean; walk: () => void; start: () => void; count?: () => void };
const LEAD = 3;
export function useVoice(t: Training): VoiceState {
  const { s, set } = useForm(), m = t.move, slow = m ? slowFor(m.id) : null, can = !!slow && !t.resting && !t.timed && !t.hold.on, [from, setFrom] = useState<number | null>(null), spot = `${m?.key}-${t.live?.set}-${t.resting}`, begin = useCallback(() => setFrom(Date.now()), []);
  const coach = useLiveCoach(t.done || !m ? {} : t.resting ? { ready: t.rest.skip } : { log: () => t.log(), ...(can ? { pace: begin } : null) }), say = useRef(coach.callOut), last = useRef(''); say.current = coach.callOut;
  useEffect(() => { setFrom(null); }, [spot, t.paused, t.held]);
  // Slow reps and a held position are counted on the workout's own clock. Counting never logs a set for anyone.
  const reps = { reps: t.draft.reps, slow }, into = from === null ? null : Math.floor((t.now - from) / 1000) - LEAD, whole = slowLength(reps), over = into !== null && into > whole + 2;
  useEffect(() => { if (over) setFrom(null); }, [over]);
  let call: Call | null = null, heard: ReturnType<typeof callOutAt> = null, moment = '';
  if (t.hold.on) { const gone = (t.draft.secs ?? 0) - t.hold.left; heard = callOutAt({ secs: t.draft.secs }, gone); moment = `hold-${gone}`; }
  else if (into !== null && slow) { if (into < 0) call = { words: `${-into}`, under: 'Get ready' }; else { heard = callOutAt(reps, into); moment = `slow-${into}`; let at = Math.min(into, whole); while (at > 0 && !callOutAt(reps, at)) at -= 1; call = { words: callOutAt(reps, at)?.words ?? '', under: into >= whole ? 'That was all of them' : `Rep ${Math.min(t.draft.reps ?? 1, Math.floor(into / (slow.down + slow.up)) + 1)} of ${t.draft.reps}` }; } }
  useEffect(() => { if (heard && moment !== last.current) { last.current = moment; say.current(heard); } }, [heard, moment]);
  // Asked for by itself, the walk-through comes with the microphone off and leaves nothing switched on behind it.
  const only = useRef(false), waits = useRef(false);
  const walk = () => { setFrom(null); if (coach.on) { coach.startWalk(); return; } only.current = true; waits.current = true; set((f) => ({ ...f, areas: { ...f.areas, live: { ...f.areas.live, begin: { mic: 'off', used: LIMIT - Math.max(60, coach.secondsLeft) } } } })); };
  useEffect(() => { if (!coach.on) return; if (waits.current) { waits.current = false; coach.startWalk(); return; } if (only.current && !coach.walk) { only.current = false; coach.end(); } });
  return { coach, on: coach.on, call, canWalk: !!m && !t.resting && !t.hold.on && coach.canWalk(m.id) && !accountOf(s).offline, walk, start: coach.start, count: can ? begin : undefined };
}

const LONG = 350;
export function Voice({ voice: { coach, call, count } }: { voice: VoiceState }) {
  const { go } = useForm(), styles = useStyles(), edge = useGutter(), { short, roomy } = useLook(), tight = short && roomy, { hears, mic, walk } = coach, held = useRef(0), always = mic === 'always', off = mic === 'off';
  // On a small phone the cue stays in view: the hello and the time left are on the screen another way.
  const pad = [styles.band, { paddingHorizontal: edge }];
  if (call) return <View style={pad}><Rule ink /><View testID="call-out" accessible accessibilityLiveRegion="assertive" accessibilityLabel={`${call.words}. ${call.under}`} style={styles.call}><Serif as={short ? 'leadShort' : 'title'} cap={1.2} digits>{call.words}</Serif><Txt tone="soft">{call.under}</Txt></View></View>;
  if (!coach.on) return coach.ended === 'offline' || coach.ended === 'time' ? <View style={pad}><Rule /><Txt tone="soft">{coach.line}</Txt></View> : null;
  const line = hears.words ? `“${hears.words}”` : coach.line ?? 'I’m here with you.', quiet = short && !hears.words && !coach.ask && !coach.picks.length && hears.why !== 'refused' && (line === hello(mic) || line.startsWith('Take your rest.') || / left together\./.test(line) || line === 'I’m here with you.');
  if (walk) return <View testID="walk" style={pad}><Rule ink /><ScrollView style={short ? styles.walkShort : styles.room}>{walk.cue && !tight ? <Txt role="meta" tone="soft" testID="walk-cue">{walk.cue}</Txt> : null}<Serif as={short ? 'cueShort' : 'step'} cap={short ? 1.15 : 1.3} accessibilityLiveRegion="polite" testID="walk-words">{walk.words}</Serif></ScrollView>
    <Links><Link testID="walk-pause" label={walk.paused ? 'Go on' : 'Wait'} onPress={() => coach.pauseWalk(!walk.paused)} />{tight ? null : <Link testID="walk-again" label="Again" spoken="Say that again" onPress={coach.againWalk} />}<Link testID="walk-skip" label="Next" onPress={coach.skipStep} /><Link testID="walk-stop" label="Stop" onPress={coach.stopWalk} /></Links></View>;
  const down = () => { if (always || off) return; held.current = 0; if (hears.why === 'listening') { held.current = -1; coach.stopTalk(); return; } held.current = Date.now(); coach.talk(); }, up = () => { if (held.current > 0 && Date.now() - held.current > LONG) coach.stopTalk(); };
  const press = () => { if (hears.why === 'refused') go('ask-mic'); else if (off) go('live-mic'); else if (always) coach.setMuted(!coach.muted); }, words = hears.why === 'refused' ? 'Microphone not allowed' : off ? 'Microphone is off' : always ? (coach.muted ? 'Muted. Tap to unmute' : hearsWords[hears.why]) : hears.is ? 'Listening. Let go to stop' : 'Hold to talk';
  return <View testID="live" style={pad}><Rule ink />{quiet ? null : <ScrollView style={short ? styles.roomShort : styles.room}><Serif as={short ? 'cueShort' : 'step'} cap={short ? 1.1 : 1.3} testID="live-line" accessibilityLiveRegion="polite">{line}</Serif>
      {coach.ask ? <Links><Link testID="live-yes" label="Yes, I meant you" onPress={() => coach.say(coach.ask?.match(/“(.+?)”/)?.[1] ?? '')} /><Link testID="live-no" label="No" onPress={() => coach.say('')} /></Links> : coach.picks.length && !hears.words ? <Links>{coach.picks.map((p) => <Link key={p.label} label={p.label} onPress={() => coach.say(p.say ?? p.label)} />)}</Links> : null}</ScrollView>}
    <View style={styles.talkRow}><Pressable testID="live-talk" accessibilityRole="button" accessibilityLabel={words} onPressIn={down} onPressOut={up} onPress={press} style={styles.talk}><View style={[styles.ear, hears.is && styles.earOn]} /><Steady to={1.3}><Txt role="bodyStrong" tone={hears.is ? 'action' : 'ink'}>{words}</Txt></Steady></Pressable>{count && !short ? <Link testID="count" label="Count slowly" onPress={count} /> : null}<Link testID="live-end" label="End" spoken="End live coaching" onPress={coach.end} /></View>
    {short ? null : <Txt role="caption" tone="soft">Sample words. Nothing is recorded.</Txt>}</View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  band: { gap: space.s4, paddingBottom: short ? 0 : space.s8 }, call: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s12, paddingTop: space.s4 }, room: { maxHeight: k.corner, flexGrow: 0, paddingTop: space.s4 }, roomShort: { maxHeight: k.picMid, flexGrow: 0 }, walkShort: { maxHeight: k.corner, flexGrow: 0 },
  talkRow: { flexDirection: 'row', alignItems: 'center', gap: space.s20 }, talk: { flex: 1, minHeight: k.tap, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, ear: { width: k.headOn, height: k.headOn, borderRadius: k.headOn, borderWidth: line.mid, borderColor: c.ink }, earOn: { borderColor: c.action, backgroundColor: c.action },
}));
