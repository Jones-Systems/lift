// While you talk: one page that shows it can hear you, or says it can't and what to try, with your words as they are picked
// up. Tap the words and they can be changed where they stand; listening waits while you do. In this preview the microphone
// stays off and nothing makes a sound: an invented person's words stand in for yours.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, IconButton, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Prompts } from './Conversation';
import type { Ask } from './coach';
import { listen } from './listen';
import type { Known, Units } from './model';
import { Bullets, Lit, Words } from './parts';
import { pace, z } from './tokens';

type Hearing = 'waiting' | 'hearing' | 'quiet' | 'nothing' | 'editing';
const SAY: Readonly<Record<Hearing, readonly [string, string]>> = {
  waiting: ['I’m listening', 'Start whenever you’re ready.'], hearing: ['We can hear you', 'Take your time. Pauses are fine.'], quiet: ['We can hear you', 'Keep going, or tap Done.'],
  nothing: ['We’re not hearing anything', 'You can try one of these:'], editing: ['Listening is paused', 'Change your words, then carry on.'],
};

export function Talking({ ask, known, units, speech, who, start = '', top, bottom, onDone, onType, onWho }: {
  ask: Ask; known: Known; units: Units; /** What the sample voice says, or null for silence. */ speech: string | null; who: string; /** Words already typed. */ start?: string; top: number; bottom: number; onDone: (words: string) => void; onType: (words: string) => void; onWho: () => void;
}) {
  const s = useStyles(), { calm, roomy } = useLook(), [words, setWords] = useState(start), [edit, setEdit] = useState(false), [since, setSince] = useState(0), at = useRef(0), [beat, setBeat] = useState(0), scroll = useRef<ScrollView | null>(null);
  const over = speech === null || at.current >= speech.length;
  useEffect(() => {
    if (edit) return undefined;
    const step = calm ? pace.calmBeat : pace.beat, id = setInterval(() => {
      setBeat((n) => n + 1); setSince((ms) => ms + step);
      if (speech === null || at.current >= speech.length) return;
      // Whole words arrive, the way a recogniser gives them.
      let next = Math.min(speech.length, at.current + Math.round(pace.letters * (step / pace.beat))); while (next < speech.length && speech[next] !== ' ') next += 1;
      const more = speech.slice(at.current, next); at.current = next; setWords((was) => (was && !/\s$/.test(was) && !/^\s/.test(more) ? `${was} ${more}` : was + more));
    }, step);
    return () => clearInterval(id);
  }, [edit, speech, calm]);
  const hearing: Hearing = edit ? 'editing' : words !== start && !over ? 'hearing' : words !== start ? 'quiet' : since > pace.silence ? 'nothing' : 'waiting';
  const lights = useMemo(() => (words.trim() ? listen(words, ask.id, known, units).lights : []), [words, ask.id, known, units]), [title, line] = SAY[hearing];
  return <View style={s.root} testID="on20-talking">
    <View style={[s.bar, { paddingTop: top + space.s4 }]}><IconButton icon="chevron-left" label="Back to typing" onPress={() => onType(words)} testID="on20-talk-back" /><Tap testID="on20-who" label={`Preview: the microphone is off. ${who}. Change`} onPress={onWho} style={s.who}><Txt role="caption" tone="soft" style={s.right}>{`Preview: microphone off\n${who}`}</Txt></Tap></View>
    {/* Whether you can be heard stays on the page, however long the words get. */}
    <View style={s.status}><View accessibilityLiveRegion="polite"><Txt role={roomy ? 'sectionTitle' : 'pageTitle'} accessibilityRole="header" testID="on20-hearing">{title}</Txt>{roomy && words ? null : <Txt tone="soft">{line}</Txt>}</View>{hearing === 'nothing' || edit ? null : <Wave live={hearing === 'hearing'} beat={beat} />}</View>
    <ScrollView ref={scroll} style={s.fill} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} onContentSizeChange={() => { if (!edit && words) scroll.current?.scrollToEnd({ animated: !calm }); }}>
      <Txt tone="soft">{ask.line}</Txt>
      {hearing === 'nothing' ? <View style={s.tips}><Bullets lines={['Hold the phone a little closer.', 'In Settings, check that Form may use the microphone.', 'If a headset is connected, try without it.']} /><Button kind="quiet" label="Type instead" onPress={() => onType(words)} testID="on20-type-instead" /></View> : null}
      {edit ? <View style={s.editing}><Words testID="on20-talk-edit" value={words} onChange={setWords} label="Your words" autoFocus /></View>
        : words ? <Tap testID="on20-talk-words" label={words} hint="Opens your words to change them. Listening waits." onPress={() => setEdit(true)} style={s.words}><Lit words={words} lights={lights} /><Txt role="meta" tone="action">Tap your words to change them</Txt></Tap>
          : hearing !== 'nothing' && ask.items ? <Bullets lines={ask.items} /> : null}
      {ask.id === 'open' && !edit && hearing !== 'nothing' && !(roomy && words) ? <Prompts draft={words} /> : null}
    </ScrollView>
    <View style={[s.foot, { paddingBottom: bottom + space.s8 }]}>
      {edit ? <Button label="Keep talking" kind="quiet" onPress={() => setEdit(false)} testID="on20-keep-talking" /> : null}
      <Button label="Done" disabled={!words.trim()} onPress={() => onDone(words)} testID="on20-talk-done" />
      {words && !edit ? <Button small kind="plain" label="Start again" onPress={() => { at.current = 0; setWords(''); setSince(0); }} testID="on20-again" /> : null}
    </View>
  </View>;
}

/** The shape of the voice. It lies flat when nothing is heard, so it never pretends. */
function Wave({ live, beat }: { live: boolean; beat: number }) {
  const s = useStyles();
  return <View style={s.wave} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{Array.from({ length: z.bars }, (_, i) => {
    const swell = Math.sin((i / z.bars) * Math.PI), a = Math.abs(Math.sin(i * 1.7 + beat * 0.9)) * 0.6 + Math.abs(Math.sin(i * 0.53 - beat * 1.3)) * 0.4;
    return <View key={i} style={[s.waveBar, live ? s.waveOn : null, { height: live ? z.least + swell * a * (z.tall - z.least) : z.least }]} />;
  })}</View>;
}

const useStyles = makeStyles(({ c }) => ({
  root: { flex: 1, backgroundColor: c.page }, fill: { flex: 1 }, right: { textAlign: 'right' }, bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s8, paddingHorizontal: size.gutter }, who: { minHeight: size.target, justifyContent: 'center', flexShrink: 1 },
  page: { paddingHorizontal: size.gutter, paddingTop: space.s12, paddingBottom: space.s24 }, status: { paddingHorizontal: size.gutter, paddingTop: space.s12 }, tips: { marginTop: space.s16, gap: space.s20 },
  wave: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', ...z.wave, marginTop: space.s16, marginBottom: space.s8 }, waveBar: { ...z.bar, backgroundColor: c.stageDeep }, waveOn: { backgroundColor: c.action },
  words: { gap: space.s8, marginTop: space.s8 }, editing: { backgroundColor: c.panel, borderRadius: size.card, borderWidth: z.edge, borderColor: c.action, padding: space.s16, marginTop: space.s16 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s8, gap: space.s8, borderTopWidth: size.line, borderTopColor: c.line, backgroundColor: c.page },
}));
