// Talking or typing an answer, on a view of its own. In this preview nothing listens: the words are a sample that arrives
// as speech would, and the screen says so. Nothing changes in the answers until "Use this".
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useInputType } from '../../../variants/a/theme';
import { useFlow } from './flow';
import { n, useC, useZ } from './tokens';
import { understand, type PageId } from './model';
import { Icon, Link, Mic, Push, Txt, useCalm, useRoomy } from './parts';

const ASKS: Partial<Record<PageId, { ask: string; hint: string; sample: string }>> = {
  goals: { ask: 'What do you want to be stronger for?', hint: 'For example: stairs, tennis, keeping up with the kids', sample: 'I want to get stronger, and I have two flights of stairs at home' },
  experience: { ask: 'How much strength training have you done?', hint: 'For example: never, some years ago, most weeks', sample: 'I used to go, on and off, a while ago' },
  about: { ask: 'Your age and weight', hint: 'For example: I’m 58 and I weigh 168 pounds', sample: 'I’m 58 and I weigh 168 pounds' },
  limits: { ask: 'What is hard for you?', hint: 'For example: I can’t get down to the floor', sample: 'I can’t get down to the floor and my balance isn’t great' },
  careful: { ask: 'Anything to be careful about?', hint: 'For example: my right knee, or nothing', sample: 'My right knee, and sometimes my lower back' },
  check: { ask: 'Is any of it new, severe or getting worse?', hint: 'Say yes, no, or not sure', sample: 'No, it’s been like this for years' },
  places: { ask: 'Where will you train?', hint: 'For example: at home and in the park', sample: 'At home mostly, and outside when it’s warm' },
  'gear-home': { ask: 'What do you have at home?', hint: 'For example: dumbbells, a bench and a bike', sample: 'I have dumbbells, a bench and a cable machine' },
  'gear-gym': { ask: 'What does your gym have?', hint: 'For example: cables, a leg press and dumbbells', sample: 'It has cables, a leg press and lots of dumbbells' },
  'gear-outdoors': { ask: 'What can you use outdoors?', hint: 'For example: a park bench and some steps', sample: 'There’s a bench and some steps' },
  week: { ask: 'Which days suit you?', hint: 'For example: Monday, Wednesday and Saturday', sample: 'Monday, Wednesday and Saturday' },
  time: { ask: 'How long do you have?', hint: 'For example: half an hour', sample: 'About half an hour' },
  name: { ask: 'What should we call you?', hint: 'For example: Sam', sample: 'Call me Sam' },
};
type Mode = 'starting' | 'hearing' | 'quiet' | 'paused' | 'typing';
const WORD_MS = 330;

export function Talk({ page, silent = false, onClose }: { page: PageId; /** Shows what happens when no voice comes through. */ silent?: boolean; onClose: () => void }) {
  const z = useZ(), c = useC(), roomy = useRoomy();
  const { a, set, top, bottom } = useFlow(), type = useInputType('body'), { ask, hint, sample } = ASKS[page] ?? { ask: '', hint: '', sample: '' }, [mode, setMode] = useState<Mode>('starting'), [text, setText] = useState(''), said = useRef(0), input = useRef<TextInput | null>(null), words = sample.split(' ');
  useEffect(() => {
    if (mode === 'starting') { const id = setTimeout(() => setMode(silent ? 'quiet' : 'hearing'), silent ? 2600 : 900); return () => clearTimeout(id); }
    if (mode !== 'hearing') return undefined;
    const id = setInterval(() => { if (said.current >= words.length) { setMode('paused'); return; } const word = words[said.current]; said.current += 1; setText((was) => (was ? `${was} ${word}` : word)); }, WORD_MS);
    return () => clearInterval(id);
  }, [mode, silent, words.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const { patch, heard } = understand(page, text, a), live = mode === 'hearing' || mode === 'starting' || mode === 'quiet';
  const status = { starting: 'Listening…', hearing: 'We can hear you', quiet: 'We aren’t hearing anything', paused: text && !roomy ? 'Paused. Change any word, or keep talking.' : 'Paused', typing: 'Type your answer' }[mode];
  const links = (
    <View style={z.between}>
      {live ? <Link label="Pause" onPress={() => setMode('paused')} testID="on6-pause" /> : <Link label={mode === 'typing' ? 'Talk instead' : 'Keep talking'} onPress={() => { if (said.current >= words.length) { said.current = 0; setText(''); } input.current?.blur(); setMode('starting'); }} testID="on6-more" />}
      {mode === 'typing' ? null : <Link label="Type instead" onPress={() => { setMode('typing'); setTimeout(() => input.current?.focus(), 60); }} testID="on6-type" />}
    </View>
  );
  return (
    <View style={z.talk} testID="on6-talk-view" accessibilityViewIsModal>
      <View style={{ paddingTop: top }}><View style={z.top}><Pressable testID="on6-talk-close" accessibilityRole="button" accessibilityLabel="Back to tapping" onPress={onClose} style={({ pressed }) => [z.topButton, pressed && z.pressed]}><Icon name="x" size={n.iconBig} color={c.ink} /></Pressable><Txt role="bodyStrong" style={z.fill}>Back to tapping</Txt></View></View>
      <KeyboardAvoidingView style={z.fill} behavior="padding">
        <ScrollView contentContainerStyle={z.talkBody} keyboardShouldPersistTaps="handled">
          <View style={z.head}><Txt role="sectionTitle" accessibilityRole="header">{ask}</Txt>{roomy && text ? null : <Txt role="body" style={z.soft}>{hint}</Txt>}</View>
          {mode === 'typing' ? null : <View style={z.heard}><View style={z.mic}><Mic size={n.iconBig} color={mode === 'hearing' ? c.green : c.soft} /><Txt role="bodyStrong" style={z.shrink} accessibilityLiveRegion="polite" testID="on6-status">{status}</Txt></View>{roomy && mode === 'paused' ? null : <Wave level={mode === 'hearing' ? 1 : 0} />}{mode === 'quiet' ? <Txt role="body">Hold the phone a little closer, and check that the microphone is on in Settings. You can type instead.</Txt> : null}</View>}
          <View style={z.words}>
            <TextInput ref={input} testID="on6-words" {...type.scaling} multiline value={text} onChangeText={setText} onFocus={() => { if (live) setMode('paused'); }} placeholder={mode === 'typing' ? 'Type here' : 'Your words appear here.'} placeholderTextColor={c.soft} accessibilityLabel="Your words" style={[type.style, z.wordsInput, roomy && z.wordsTall]} />
          </View>
          {text ? heard.length ? <View style={z.tight} testID="on6-heard"><Txt role="bodyStrong">This is what we’ll fill in</Txt>{heard.map((h) => <View key={h} style={z.mic}><Icon name="check" size={n.icon} color={c.green} /><Txt role="body" style={z.shrink}>{h}</Txt></View>)}</View> : mode === 'hearing' ? null : <Txt role="body" style={z.amber} testID="on6-not-heard">We didn’t catch an answer in that. Change the words, or go back and tap.</Txt> : null}
          {roomy ? links : null}
          <Txt role="body" style={z.soft}>In this preview the microphone is off. The words are a sample.</Txt>
        </ScrollView>
        <View style={[z.foot, { paddingBottom: bottom + 8 }]}>
          <Push label="Use this" disabled={!heard.length} onPress={() => { set(patch); onClose(); }} testID="on6-use" />
          {roomy ? null : links}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
/** Rises and falls with the voice. Flat when nothing is heard; a steady line of levels when less motion is asked for. */
function Wave({ level }: { level: number }) {
  const z = useZ();
  const calm = useCalm(), [beat, setBeat] = useState(0);
  useEffect(() => { if (!level || calm) return undefined; const id = setInterval(() => setBeat((b) => b + 1), 90); return () => clearInterval(id); }, [level, calm]);
  return <View style={z.wave} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="on6-wave">{Array.from({ length: n.barCount }, (_, i) => { const shape = Math.sin((i + 1) / (n.barCount + 1) * Math.PI), voice = calm ? 0.55 : 0.3 + 0.7 * Math.abs(Math.sin(beat * 0.55 + i * 0.9) * Math.cos(beat * 0.23 + i * 0.37)); return <View key={i} style={[z.waveBar, { height: 4 + level * shape * voice * n.wave }]} />; })}</View>;
}
