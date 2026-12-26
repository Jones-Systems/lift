// Answering out loud. The words appear as they are heard, understood parts light up straight away, and nothing is used
// until you say it is right. In this preview a sample answer stands in for the phone's own speech recognition.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { slotPhrase, type Answers, type SlotId, type TurnId } from './model';
import { Btn, T, useTalk, useTypeScale } from './parts';
import { SAMPLE_SPEECH } from './replies';
import { Mark } from './Sentence';
import { talkLayout as L, talkSpace as sp, talkType, topicColor } from './tokens';
import { merge, understand, type Heard } from './understand';

const WORD_MS = 135;

/** A line of speech with the understood words lit in their topic's colour. */
export function LitText({ text, heard, testID }: { text: string; heard: Heard; testID?: string }) {
  const { look, c } = useTalk();
  const parts: { text: string; slot?: SlotId }[] = [];
  let at = 0;
  for (const span of heard.spans) {
    if (span.start > at) parts.push({ text: text.slice(at, span.start) });
    parts.push({ text: text.slice(span.start, span.end), slot: span.slot });
    at = span.end;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return (
    <T role="title" testID={testID} accessibilityLiveRegion="polite">
      {parts.map((p, i) => p.slot
        ? <T key={i} role="title" style={{ backgroundColor: topicColor[p.slot], textDecorationLine: look === 'clear' ? 'underline' : 'none', textDecorationColor: c.ink }}>{p.text}</T>
        : p.text)}
    </T>
  );
}

/** "I heard" as small colored words, live while someone types or talks. */
export function HeardWords({ heard, answers }: { heard: Heard; answers: Answers }) {
  const next = useMemo(() => merge(answers, heard), [answers, heard]);
  const words = heard.slots.map((slot) => ({ slot, text: slotPhrase(slot, next) })).filter((w): w is { slot: SlotId; text: string } => !!w.text);
  if (!words.length && !heard.worse && !heard.note) return null;
  return (
    <View style={s.words} testID="talk-heard" accessibilityLiveRegion="polite">
      <T role="small">I hear</T>
      {words.map((w) => <Mark key={w.slot} slot={w.slot} text={w.text} />)}
      {heard.worse ? <Mark slot="care" text="new or getting worse" /> : null}
      {heard.note ? <T role="small">{heard.note}</T> : null}
    </View>
  );
}

export function Listening({ turn, answers, onUse, onType, onAgain }: {
  turn: TurnId; answers: Answers; onUse: (text: string) => void; onType: (text: string) => void; onAgain?: () => void;
}) {
  const { c, reduceMotion } = useTalk();
  const words = useMemo(() => SAMPLE_SPEECH[turn].split(' '), [turn]);
  const [count, setCount] = useState(reduceMotion ? words.length : 0);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (reduceMotion) { setCount(words.length); return undefined; }
    setCount(0);
    const timer = setInterval(() => setCount((n) => { if (n >= words.length) { clearInterval(timer); return n; } return n + 1; }), WORD_MS);
    return () => clearInterval(timer);
  }, [words, run, reduceMotion]);
  const text = words.slice(0, count).join(' ');
  const heard = useMemo(() => understand(text, turn, answers), [text, turn, answers]);
  const done = count >= words.length;
  // Room for four lines from the start, so the buttons never slide away from a finger.
  const room = useTypeScale('title') * talkType.title.lineHeight * 4;
  return (
    <View style={s.listen} testID="talk-listening">
      <T role="smallStrong" color={c.soft}>{done ? 'Did I get that right?' : 'Listening…'}</T>
      <View style={{ minHeight: room }}>{text ? <LitText text={text} heard={heard} testID="talk-transcript" /> : <T role="title" color={c.soft}>Go ahead, I’m listening.</T>}</View>
      <Ribbon level={done ? 0 : 1} beat={count} />
      <Btn label={done ? 'That’s right' : 'Use what you have'} disabled={!count} onPress={() => onUse(text)} testID="talk-use" />
      <View style={s.pair}>
        <Btn kind="quiet" label="Say it again" onPress={() => { setRun((n) => n + 1); onAgain?.(); }} testID="talk-again" />
        <Btn kind="quiet" label="Fix it by typing" onPress={() => onType(text)} testID="talk-fix" />
      </View>
      <T role="small" color={c.soft} center>Sample voice for this preview. Your microphone is off.</T>
    </View>
  );
}

const WAVE = 'M0 30 C20 6 40 6 60 30 S100 54 120 30 S160 6 180 30 S220 54 240 30 S280 6 300 30 S340 54 360 30 S400 6 420 30 S460 54 480 30 S520 6 540 30 S580 54 600 30 S640 6 660 30 S700 54 720 30 S760 6 780 30 S820 54 840 30';
const BANDS: readonly { slot: SlotId; ms: number; tall: number; back?: boolean }[] = [
  { slot: 'care', ms: 2600, tall: 1 }, { slot: 'goal', ms: 3400, tall: 0.7, back: true }, { slot: 'days', ms: 2100, tall: 0.5 },
];

/** Your voice as three soft ribbons that swell with each word and lie flat when you stop. */
export function Ribbon({ level, beat }: { level: number; beat: number }) {
  return <View style={s.ribbon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>{BANDS.map((b) => <Band key={b.slot} {...b} level={level} beat={beat} />)}</View>;
}
function Band({ slot, ms, tall, back, level, beat }: { slot: SlotId; ms: number; tall: number; back?: boolean; level: number; beat: number }) {
  const { reduceMotion, look, c } = useTalk();
  const travel = useSharedValue(0);
  const swell = useSharedValue(0.12);
  useEffect(() => {
    if (reduceMotion || !level) { cancelAnimation(travel); return; }
    travel.value = 0;
    travel.value = withRepeat(withTiming(1, { duration: ms, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(travel);
  }, [travel, ms, reduceMotion, level]);
  useEffect(() => {
    if (reduceMotion) { swell.value = level ? tall * 0.6 : 0.12; return; }
    swell.value = level
      ? withSequence(withTiming(tall * (0.65 + ((beat * 7) % 5) * 0.09), { duration: 90 }), withTiming(tall * 0.42, { duration: 260 }))
      : withTiming(0.08, { duration: 420 });
  }, [beat, level, swell, tall, reduceMotion]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: (back ? travel.value - 1 : -travel.value) * 120 }, { scaleY: swell.value }] }));
  return (
    <Reanimated.View style={[s.band, style]}>
      <Svg width={840} height={60} viewBox="0 0 840 60"><Path d={WAVE} fill="none" stroke={look === 'clear' ? c.action : topicColor[slot]} strokeWidth={look === 'clear' ? 5 : 11} strokeLinecap="round" /></Svg>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  listen: { gap: sp.md, paddingTop: sp.sm },
  pair: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: sp.xs },
  words: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp.sm },
  ribbon: { height: L.mic, overflow: 'hidden', marginHorizontal: -L.gutter },
  band: { position: 'absolute', left: 0, top: 0 },
});
