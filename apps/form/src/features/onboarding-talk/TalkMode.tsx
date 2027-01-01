// Talking: one clear view with the question, a line that moves with your voice, whether we can hear you in plain words, and
// what you've said, large enough to read and change. It stays on from question to question until you leave it.
import { useEffect, useRef, useState, type Ref } from 'react';
import { StyleSheet, View, type TextInput } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { EAR, SPEECH, barOf, earOf, loudness, timeline, wordsBy, type Ear, type Trouble } from './mic';
import { T, useTalk } from './parts';
import { Spoken } from './Sentence';
import { WordsBox } from './Words';
import { talkLayout as L, talkMotion as M, talkSpace as sp } from './tokens';

const TICK = M.tick, BARS = 44;
const FLAT: readonly number[] = Array.from({ length: BARS }, () => 0);
type Hearing = Readonly<{ ear: Ear; bars: readonly number[] }>;

/** Listens to the sample voice: says how loud it is now, hands over each word once it has been said, and notices silence. */
function useEar({ on, script, run, paused, editing, trouble, answered, onWord }: {
  on: boolean; script: string; /** Changes with the question, so each one starts afresh. */ run: string; paused: boolean; editing: boolean; trouble: Trouble; answered: boolean; onWord: (word: string) => void;
}): Hearing {
  const [now, setNow] = useState({ ms: 0, loud: 0, everHeard: false, quietFor: 0 });
  const [bars, setBars] = useState(FLAT);
  const give = useRef(onWord); give.current = onWord;
  const live = useRef({ run: '', ms: 0, said: 0, lastLoud: 0, ever: false, words: timeline('') });
  const open = on && !paused && !editing && trouble !== 'refused';
  useEffect(() => {
    if (!on) return undefined;
    if (live.current.run !== run) { live.current = { run, ms: 0, said: 0, lastLoud: 0, ever: false, words: timeline(script) }; setNow({ ms: 0, loud: 0, everHeard: false, quietFor: 0 }); setBars(FLAT); }
    if (!open) { setBars(FLAT); return undefined; }
    live.current.lastLoud = live.current.ms; // after a pause, silence is counted from now
    const timer = setInterval(() => {
      const l = live.current;
      l.ms += TICK;
      const loud = loudness(l.words, l.ms, trouble);
      if (loud > SPEECH) { l.lastLoud = l.ms; l.ever = true; }
      if (trouble === 'none') for (const n = wordsBy(l.words, l.ms); l.said < n; l.said += 1) give.current(l.words[l.said].text);
      setBars((all) => [...all.slice(1), barOf(loud)]);
      setNow({ ms: l.ms, loud, everHeard: l.ever, quietFor: l.ms - l.lastLoud });
    }, TICK);
    return () => clearInterval(timer);
    // The script belongs to its run: it is read once, when the question changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, open, run, trouble]);
  return { ear: earOf({ trouble, paused, editing, everHeard: now.everHeard, quietFor: now.quietFor, answered }), bars };
}

/** The last few seconds of sound. Every bar is how loud it was at that moment; a flat line means nothing came in. */
function Wave({ bars, ear }: { bars: readonly number[]; ear: Ear }) {
  const { c, reduceMotion } = useTalk();
  const [width, setWidth] = useState(340);
  const gap = width / BARS, mid = L.wave / 2, bad = EAR[ear].bad, off = ear === 'paused' || ear === 'editing';
  // With less motion the line stays put and shows one level that rises and falls.
  const shown = reduceMotion ? bars.map((_, i) => (i / BARS < bars[BARS - 1] ? bars[BARS - 1] : 0)) : bars;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width || 340)} testID="talk-wave" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width={width} height={L.wave}>
        {shown.map((v, i) => { const h = Math.max(L.waveLeast, v * (mid - 3)); return <Line key={i} x1={(i + 0.5) * gap} x2={(i + 0.5) * gap} y1={mid - h} y2={mid + h} stroke={bad ? c.carefulInk : off ? c.chipLine : c.action} strokeWidth={Math.max(3, gap * 0.5)} strokeLinecap="round" />; })}
      </Svg>
    </View>
  );
}

export function TalkMode({ compact, question, why, script, run, paused, editing, trouble, answered, onWord, text, onText, onWaiting, onEditing, example, inputRef, onPreview }: {
  /** Little room: the reason goes below the words. */ compact: boolean; script: string; run: string; paused: boolean; editing: boolean; trouble: Trouble; answered: boolean; onWord: (word: string) => void; question: string; why: string; text: string; onText: (text: string) => void; /** Whether they may still be speaking, so nothing has been missed yet. */ onWaiting: (waiting: boolean) => void; onEditing: (on: boolean) => void; example: string; inputRef?: Ref<TextInput>; onPreview: () => void;
}) {
  const { c } = useTalk(), reason = why ? <T role="small" color={c.soft}>{why}</T> : null;
  const { ear, bars } = useEar({ on: true, script, run, paused, editing, trouble, answered, onWord }), state = EAR[ear];
  const waiting = ear === 'ready' || ear === 'hearing';
  useEffect(() => { onWaiting(waiting); }, [waiting, onWaiting]);
  return (
    <View style={s.all} testID="talk-listening">
      <View style={s.tight}>
        <Spoken key={question} text={question} role="ask" header testID="talk-question" />
        {compact ? null : reason}
      </View>
      <View style={[s.ear, { backgroundColor: state.bad ? c.carefulFill : c.tableDeep }]}>
        <View style={s.row} accessibilityLiveRegion="polite" testID={`talk-ear-${ear}`}>
          <Icon name={ear === 'hearing' ? 'circle-check' : state.bad ? 'triangle-alert' : ear === 'paused' || ear === 'editing' ? 'pause' : 'mic'} size={sp.xxl - 4} color={state.bad ? c.carefulInk : c.action} />
          <T role="title" color={state.bad ? c.carefulInk : c.ink} style={s.shrink}>{state.say}</T>
        </View>
        <Wave bars={bars} ear={ear} />
        {state.help ? <T role="small" color={state.bad ? c.carefulInk : c.soft}>{state.help}</T> : null}
      </View>
      <View style={s.words}>
        <T role="smallStrong" color={c.soft}>{text ? 'Your words. Tap them to change them.' : 'Your words will appear here.'}</T>
        <WordsBox big value={text} onChange={onText} onFocus={() => onEditing(true)} onBlur={() => onEditing(false)} placeholder={example} label="What you said" testID="talk-transcript" inputRef={inputRef} />
      </View>
      {compact ? reason : null}
      <T role="small" color={c.soft} onPress={onPreview} accessibilityRole="button" testID="talk-preview-mic" style={s.link}>Sample voice. Your microphone is off. See other microphone states.</T>
    </View>
  );
}

const s = StyleSheet.create({
  all: { gap: sp.lg },
  tight: { gap: sp.xs },
  ear: { borderRadius: L.radius.tile, paddingHorizontal: sp.lg, paddingVertical: sp.md, gap: sp.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: sp.sm },
  shrink: { flexShrink: 1 },
  words: { gap: sp.sm },
  link: { textDecorationLine: 'underline', paddingVertical: sp.sm },
});
