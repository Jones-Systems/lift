// While you talk: one page that shows it can hear you, or says it can't and what to try, with your words as they are picked
// up. Tap the words and they can be changed where they stand; listening waits while you do. In this preview the microphone
// stays off and nothing makes a sound: an invented person's words stand in for yours.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { t } from '../../variants/a/theme';
import { k, skin } from '../../variants/d/tokens';
import { Link, Push, RoundButton, Txt, useCalm } from '../../variants/d/ui';
import { Prompts } from './Conversation';
import type { Ask } from './coach';
import { listen } from './listen';
import type { Known, Units } from './model';
import { Field, Lit } from './parts';
import { c, hue, pace } from './tokens';

type Hearing = 'waiting' | 'hearing' | 'quiet' | 'nothing' | 'editing';
const SAY: Readonly<Record<Hearing, readonly [string, string]>> = {
  waiting: ['I’m listening', 'Start whenever you’re ready.'], hearing: ['We can hear you', 'Take your time. Pauses are fine.'], quiet: ['We can hear you', 'Keep going, or tap Done.'],
  nothing: ['We’re not hearing anything', 'You can try one of these:'], editing: ['Listening is paused', 'Change your words, then carry on.'],
};

export function Talking({ ask, known, units, speech, who, start = '', top, onDone, onType, onWho }: {
  ask: Ask; known: Known; units: Units; /** What the sample voice says, or null for silence. */ speech: string | null; who: string; /** Words already typed. */ start?: string; top: number; onDone: (words: string) => void; onType: (words: string) => void; onWho: () => void;
}) {
  const calm = useCalm(), [words, setWords] = useState(start), [edit, setEdit] = useState(false), [since, setSince] = useState(0), at = useRef(0), [beat, setBeat] = useState(0), scroll = useRef<ScrollView | null>(null);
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
  const lights = useMemo(() => (words.trim() ? listen(words, ask.id, known, units).lights : []), [words, ask.id, known, units]), live = hearing === 'hearing', [title, line] = SAY[hearing];
  return (
    <View style={s.root} testID="on20-talking">
      <View style={[s.bar, { paddingTop: top + t.space.s4 }]}><RoundButton tone="quiet" icon="chevron-left" label="Back to typing" onPress={() => onType(words)} testID="on20-talk-back" /><Pressable testID="on20-who" accessibilityRole="button" accessibilityLabel={`Preview: the microphone is off. Sample voice: ${who}. Change`} onPress={onWho} style={({ pressed }) => [s.who, pressed && s.faded]}><Txt role="caption" style={s.soft}>{`Preview: microphone off · ${who}`}</Txt></Pressable></View>
      <ScrollView ref={scroll} style={s.fill} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} onContentSizeChange={() => { if (!edit && words) scroll.current?.scrollToEnd({ animated: !calm }); }}>
        <Txt role="body" style={s.soft}>{ask.line}</Txt>
        <View accessibilityLiveRegion="polite" style={s.status}><Txt role="pageTitle" accessibilityRole="header" testID="on20-hearing">{title}</Txt><Txt role="body" style={s.soft}>{line}</Txt></View>
        {hearing === 'nothing' ? (
          <View style={s.tips}>{['Hold the phone a little closer.', 'In Settings, check that form may use the microphone.', 'If a headset is connected, try without it.'].map((x) => <View key={x} style={s.tip}><View style={s.bullet} /><Txt role="body" style={s.fill}>{x}</Txt></View>)}<Push tone="quiet" label="Type instead" onPress={() => onType(words)} style={s.gap} testID="on20-type-instead" /></View>
        ) : <Wave live={live} beat={beat} />}
        {edit ? (
          <View style={s.editing}><Field testID="on20-talk-edit" value={words} onChange={setWords} label="Your words" autoFocus /></View>
        ) : words ? (
          <Pressable testID="on20-talk-words" accessibilityRole="button" accessibilityLabel={words} accessibilityHint="Opens your words to change them. Listening waits." onPress={() => setEdit(true)} style={s.words}><Lit words={words} lights={lights} role="body" /><Txt role="meta" style={s.link}>Tap your words to change them</Txt></Pressable>
        ) : hearing !== 'nothing' && ask.id === 'open' ? <Prompts draft={words} /> : hearing !== 'nothing' && ask.items ? <View style={s.tips}>{ask.items.map((x) => <View key={x} style={s.tip}><View style={s.bullet} /><Txt role="body" style={s.fill}>{x}</Txt></View>)}</View> : null}
        {words && ask.id === 'open' && !edit ? <View style={s.gap}><Prompts draft={words} /></View> : null}
      </ScrollView>
      <View style={s.foot}>
        {edit ? <Push label="Keep talking" tone="quiet" onPress={() => setEdit(false)} testID="on20-keep-talking" /> : null}
        <Push label="Done" disabled={!words.trim()} onPress={() => onDone(words)} testID="on20-talk-done" />
        {words && !edit ? <Link label="Start again" onPress={() => { at.current = 0; setWords(''); setSince(0); }} style={s.centre} testID="on20-again" /> : null}
      </View>
    </View>
  );
}

/** The shape of the voice. It lies flat when nothing is heard, so it never pretends. */
function Wave({ live, beat }: { live: boolean; beat: number }) {
  return (
    <View style={s.wave} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: c.bars }, (_, i) => {
        const swell = Math.sin((i / c.bars) * Math.PI), a = Math.abs(Math.sin(i * 1.7 + beat * 0.9)) * 0.6 + Math.abs(Math.sin(i * 0.53 - beat * 1.3)) * 0.4;
        return <View key={i} style={[s.waveBar, live ? s.waveOn : null, { height: live ? c.waveLeast + swell * a * (c.wave - c.waveLeast) : c.waveLeast }]} />;
      })}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: skin.panel }, fill: { flex: 1 }, soft: { color: skin.soft }, link: { color: skin.action }, faded: { opacity: k.faded }, centre: { alignSelf: 'center' }, gap: { marginTop: t.space.s20 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space.s8, paddingHorizontal: t.space.s16 }, who: { minHeight: k.play, justifyContent: 'center', flexShrink: 1 }, page: { paddingHorizontal: k.gutter, paddingTop: t.space.s12, paddingBottom: t.space.s24 }, status: { marginTop: t.space.s16, gap: t.space.s4 },
  wave: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: c.wave, marginVertical: t.space.s20 }, waveBar: { width: c.bar, borderRadius: k.radius, backgroundColor: skin.quietLip }, waveOn: { backgroundColor: skin.action },
  tips: { marginTop: t.space.s16, gap: t.space.s8 }, tip: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s12 }, bullet: { width: k.pageDot, height: k.pageDot, borderRadius: k.radius, backgroundColor: skin.action },
  words: { gap: t.space.s8 }, editing: { backgroundColor: hue.field, borderRadius: t.space.s16, borderWidth: c.heavy, borderColor: skin.action, padding: t.space.s16, marginTop: t.space.s4 }, foot: { paddingHorizontal: k.gutter, paddingTop: t.space.s8, paddingBottom: t.space.s8, gap: t.space.s8, borderTopWidth: c.rule, borderTopColor: skin.line, backgroundColor: skin.panel },
});
