// Talking is its own clear view, left with one tap. It shows the question, a wave that follows the voice, whether we can
// hear it, the words we picked up, which can be edited right there, and the answer we took from them. Nothing is used
// until "Use this answer".
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Say, useLook } from '../look';
import type { Answers, StepId } from '../model';
import { Panel, Push, RoundButton, TextButton, Tick } from '../parts';
import { M, wave as W, words as F } from '../tokens';
import { hear, SAMPLE_WORDS, TRY_SAYING } from './hear';
import { useListening, type ListenState } from './listen';

const STATUS: Readonly<Record<ListenState, string>> = {
  starting: 'Getting ready to listen', listening: 'We’re listening. Go ahead.', hearing: 'We can hear you', quiet: 'We are not hearing anything', paused: 'Paused while you edit', done: 'Got it', blocked: 'The microphone is off for Form',
};
const TIPS = ['Move a little closer to your phone.', 'Check that nothing covers the microphone.', 'Or type your answer in the box below.'];

export function TalkView({ step, question, a, onUse, onClose, silent: first }: { step: StepId; question: string; a: Answers; onUse: (patch: Partial<Answers>) => void; onClose: () => void; silent?: boolean }) {
  const look = useLook();
  const { c } = look;
  const insets = useSafeAreaInsets();
  const [silent, setSilent] = useState(!!first);
  const sample = SAMPLE_WORDS[step] ?? '';
  const { state, levels, words, setWords, pause, resume, again, isSample } = useListening({ sample, silent });
  const heard = hear(step, words, a);
  const input = useRef<TextInput>(null);
  const settled = state === 'done' || state === 'paused' || state === 'quiet' || state === 'blocked' || (state === 'listening' && !!words);
  useEffect(() => () => pause(), [pause]);
  return (
    <View testID="ets-talk" accessibilityViewIsModal style={[s.page, { backgroundColor: c.page, paddingTop: insets.top + M.tight }]}>
      <View style={s.head}>
        <Say role="strong" color={c.action} style={s.fill}>Say it or type it</Say>
        <RoundButton glyph="close" label="Stop talking and go back" onPress={onClose} testID="ets-talk-close" />
      </View>
      <ScrollView testID="ets-talk-scroll" style={s.fill} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <Say role="title" accessibilityRole="header">{question}</Say>
        <View style={s.hearing}>
          <Wave levels={levels} lively={state === 'hearing'} />
          <Say role="strong" align="center" accessibilityLiveRegion="polite" testID="ets-talk-status">{STATUS[state]}</Say>
          {state === 'quiet' || state === 'blocked' ? <View style={s.tips}>{(state === 'blocked' ? ['Turn it on for Form in your phone’s settings.', TIPS[2]] : TIPS).map((tip) => <Say key={tip} align="center" soft>{tip}</Say>)}</View> : null}
        </View>
        <View style={s.words}>
          <Say role="small" soft>{words ? 'What we picked up. Tap the words to change them.' : 'Your words appear here. You can type too.'}</Say>
          <TextInput ref={input} testID="ets-talk-words" accessibilityLabel="What we picked up" multiline value={words} onFocus={pause} onChangeText={setWords} placeholder={TRY_SAYING[step]} placeholderTextColor={c.soft} allowFontScaling={false}
            style={[look.type('lead'), s.field, { color: c.ink, backgroundColor: c.tile, borderColor: c.line, borderWidth: c.lineWidth }]} />
          {state === 'paused' || state === 'quiet' || state === 'blocked' ? <TextButton label="Listen again" onPress={() => { setSilent(false); if (words) resume(); else again(); }} testID="ets-talk-listen" /> : null}
        </View>
        {heard ? (
          <Panel testID="ets-talk-answer">
            <Say role="small" soft>Your answer</Say>
            {heard.said.split('\n').map((line) => <View key={line} style={s.line}><Tick on size={M.glyph} /><Say role="strong" style={s.fill}>{line}</Say></View>)}
          </Panel>
        ) : words && settled ? <Panel tone="care" testID="ets-talk-miss"><Say color={c.onCare}>{`We heard your words but couldn’t match them to an answer. Try ${TRY_SAYING[step] ?? 'other words'}.`}</Say></Panel> : null}
        {isSample ? (
          <View style={s.sample}>
            <Say role="small" soft>Sample voice: this preview doesn’t use your microphone and makes no sound.</Say>
            {silent ? null : <TextButton plain label="Show what happens in silence" onPress={() => { setSilent(true); again(); }} testID="ets-talk-silence" />}
          </View>
        ) : null}
      </ScrollView>
      <View style={[s.foot, { paddingBottom: insets.bottom + M.gap }]}>
        <Push label="Use this answer" off={!heard} onPress={() => { if (heard) onUse(heard.patch); }} testID="ets-talk-use" />
        <TextButton align="center" label="Start over" onPress={() => { setSilent(false); again(); }} testID="ets-talk-again" />
      </View>
    </View>
  );
}

function Wave({ levels, lively }: { levels: readonly number[]; lively: boolean }) {
  const { c } = useLook();
  return (
    <View testID="ets-wave" style={s.wave} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {levels.map((level, i) => <View key={i} style={[s.bar, { height: Math.max(W.least, level) * W.tall, backgroundColor: lively ? c.action : c.soft }]} />)}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, page: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: M.gutter },
  head: { flexDirection: 'row', alignItems: 'center', gap: M.gap, paddingHorizontal: M.gutter, paddingBottom: M.tight },
  body: { paddingHorizontal: M.gutter, paddingBottom: M.gap, gap: M.gap }, hearing: { gap: M.tight, alignItems: 'center' }, tips: { gap: M.hair },
  wave: { height: W.tall, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: W.gap }, bar: { width: W.bar, borderRadius: W.radius },
  words: { gap: M.hair }, field: { minHeight: F.least, borderRadius: M.tile, padding: F.pad, textAlignVertical: 'top' },
  line: { flexDirection: 'row', alignItems: 'center', gap: M.tight }, sample: { gap: 0 }, foot: { paddingHorizontal: M.gutter, paddingTop: M.tight, gap: M.hair },
});
