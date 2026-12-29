// 7. Refined. Learned from car voice control: say what you see. Six words stand on the page. They are all Coach can hear, and
// each is also a button, so nobody has to guess what to say or say it aloud. The words can be changed.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Answers, Arrive, Blocked, Body, Btn, Chip, Controls, Foot, MicSign, SaidList, Sound, Spoken, StopScreen, T, Today, Top, TypeBox, Unsure, b, ease, useEnv, useScreen, useTalk } from './kit';
import { line, openAt, type LineId } from './model';
import { k, sp } from './tokens';

type Word = Readonly<{ id: LineId; word: string; does: string; say?: string }>;
const ALL: readonly Word[] = [
  { id: 'where', word: 'Where', does: 'should I feel it' }, { id: 'count', word: 'Count', does: 'the hold with me' }, { id: 'twelve', word: 'Twelve', does: 'write the number', say: 'Twelve' }, { id: 'heavy', word: 'Heavy', does: 'write how it felt' }, { id: 'knee', word: 'Hurts', does: 'and stop here', say: 'Hurts' }, { id: 'again', word: 'Again', does: 'say the last thing' },
  { id: 'breathe', word: 'Breathe', does: 'when to' }, { id: 'lighter', word: 'Lighter', does: 'for the next set' }, { id: 'setsLeft', word: 'Left', does: 'sets to go' }, { id: 'easy', word: 'Easy', does: 'write how it felt' },
];
const FIRST: readonly LineId[] = ['where', 'count', 'twelve', 'heavy', 'knee', 'again'];
const wordOf = (id: LineId) => ALL.find((w) => w.id === id)!;

export function V07({ at }: { at: string | null }) {
  const { skin, calm, short, scale } = useEnv(), talk = useTalk({ ...openAt('calf-raise', at), ...(!at || at === 'start' || at === 'words' || at === 'missing' ? { mic: 'on' as const } : {}) }), { s, act, say } = talk;
  const [view, setView] = useState<'work' | 'said' | 'later'>(at === 'said' ? 'said' : at === 'later' ? 'later' : 'work'), [mine, setMine] = useState<readonly LineId[]>(FIRST), [swapping, setSwapping] = useState<number | null>(at === 'swap' ? 4 : null), [editing, setEditing] = useState(at === 'swap'), [missing, setMissing] = useState(at === 'missing'), [spoken, setSpoken] = useState<LineId | null>(null);
  const live = s.mic === 'on', answered = !!s.turn && s.stage !== 'hearing';
  useScreen(`${view}-${s.phase}-${s.stage}-${editing}-${missing}`);
  useEffect(() => { if (s.stage === 'answered' && s.counting === null) setSpoken(null); }, [s.stage, s.counting]);
  const use = (w: Word) => { if (s.stage === 'answering') talk.cut(); setMissing(false); setSpoken(w.id); say({ ...line(w.id, s.move), say: w.say ?? w.word }, live ? 'voice' : 'tapped'); };
  const back = () => { act({ type: 'rest-turn' }); setSpoken(null); setMissing(false); };
  if (view === 'later') return (
    <Today day="Thursday" onStart={() => { act({ type: 'restart' }); act({ type: 'mic', on: true }); setView('work'); }}>
      <View style={z.later}><T tone="soft">Your six words</T><T k="title">{mine.map((id) => wordOf(id).word).join(', ')}</T>
        {mine.includes('again') ? <><T>You didn’t use “Again” on Tuesday. Would “Lighter” be more useful?</T><View style={b.answers}><Chip label="Yes, swap it" onPress={() => setMine((all) => all.map((id) => (id === 'again' ? 'lighter' : id)))} testID="tlc-swap-yes" /><Chip label="Leave it" onPress={() => setView('work')} /></View></> : <T tone="soft">“Lighter” took the place of “Again”.</T>}</View>
    </Today>
  );
  if (view === 'said') return <><Top left={<T k="title" accessibilityRole="header">The words you used</T>} right={<Sound />} /><Body><SaidList talk={talk} /></Body><Foot><Btn label="Done" onPress={() => setView('later')} testID="tlc-done" /></Foot></>;
  const words = (
    <View style={z.words} testID="tlc-words">{mine.map((id, i) => { const w = wordOf(id), on = spoken === id || (editing && swapping === i); return (
      <Pressable key={id} testID={`tlc-word-${id}`} accessibilityRole="button" accessibilityLabel={editing ? `Change the word ${w.word}` : `${w.word}: ${w.does}`} onPress={() => (editing ? setSwapping(i) : use(w))} style={({ pressed }) => [z.word, short && z.wordShort, { borderRadius: skin.radius, backgroundColor: on ? skin.field2 : skin.clear }, ease(calm), pressed && b.pressed]}>
        <T k={short ? 'title' : 'far'} maxFontSizeMultiplier={1.05} style={z.wordText}>{w.word}</T><T k="small" tone="soft">{w.does}</T>
      </Pressable>
    ); })}</View>
  );
  return (
    <View style={b.fill}>
      <View style={[b.fill, { backgroundColor: live ? skin.field : skin.paper }, ease(calm, 'background-color', 420)]}>
        <Top left={<MicSign talk={talk} off="Mic off. Tap the words" onPress={() => { if (s.mic !== 'blocked') act({ type: 'mic', on: !live }); }} />} right={<Sound />} />
        <Body>
          <Blocked talk={talk} />
          {editing ? (
            <><T k="title">{swapping === null ? 'Which word shall we change?' : `Instead of “${wordOf(mine[swapping]).word}”`}</T>{swapping === null ? words : <View style={b.answers}>{ALL.filter((w) => !mine.includes(w.id)).map((w) => <Chip key={w.id} fill={skin.white} label={w.word} testID={`tlc-new-${w.id}`} onPress={() => { setMine((all) => all.map((id, i) => (i === swapping ? w.id : id))); setSwapping(null); setEditing(false); }} />)}</View>}<Btn small kind="plain" label="Leave the words as they are" onPress={() => { setEditing(false); setSwapping(null); }} testID="tlc-keep-words" style={b.start} /></>
          ) : missing ? (
            <Arrive style={z.gap}><T k="far">That’s not on the page.</T><T k="lead">I only know these six words. I didn’t keep what you said.</T><Btn small kind="plain" icon="arrow-left" label="Back to the words" onPress={back} testID="tlc-back" style={b.start} /></Arrive>
          ) : answered ? (
            <Arrive key={s.turn!.id} style={z.gap}><T k="lead" quote tone="soft">{s.turn!.said}</T>{s.counting !== null ? <View testID="tlc-count" accessibilityLiveRegion="polite"><T k="count">{s.counting}</T><T k="lead">Say stop, or touch to stop.</T></View> : <Spoken talk={talk} />}<Unsure talk={talk} />{s.counting !== null ? null : <Answers talk={talk} fill={live ? skin.white : undefined} />}
              {s.counting !== null ? <Btn label="Stop" kind="white" icon="circle-stop" onPress={talk.cut} testID="tlc-stop-count" /> : <Btn small kind="plain" icon="arrow-left" label="Back to the words" onPress={back} testID="tlc-back" style={b.start} />}</Arrive>
          ) : <>{short ? null : <T k="lead" tone="soft">{live ? 'Say one of these, or tap it.' : 'Tap one.'}</T>}{words}</>}
        </Body>
        {editing ? null : <View style={z.under}>
          {answered || missing ? null : <View style={scale > 1.3 ? b.start : z.links}><Btn small kind="plain" label="Change the words" onPress={() => { setEditing(true); setSwapping(null); }} testID="tlc-edit" />{live ? <Btn small kind="plain" label="Say something else" onPress={() => { back(); setMissing(true); }} testID="tlc-else" /> : null}</View>}
          <TypeBox talk={{ ...talk, type: (text) => { setMissing(false); talk.type(text); } }} placeholder="Something else? Type it" /></View>}
      </View>
      <Controls slim talk={talk} onStart={back} onFinish={() => setView('said')} />
      <StopScreen talk={talk} onEnd={() => setView('said')} />
    </View>
  );
}

const z = StyleSheet.create({
  gap: { gap: sp.s14 }, words: { flexDirection: 'row', flexWrap: 'wrap', rowGap: sp.s10, marginHorizontal: -sp.s10 }, word: { width: k.half, minHeight: k.target, paddingHorizontal: sp.s10, paddingVertical: sp.s8 } as const, wordShort: { paddingVertical: sp.s4 }, wordText: { marginBottom: sp.s2 },
  under: { gap: sp.s4, paddingHorizontal: k.gutter, paddingBottom: sp.s10 }, links: { flexDirection: 'row', justifyContent: 'space-between' }, later: { gap: sp.s12 },
});
