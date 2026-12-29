// 1. One choice for everything, made by tapping the line of today's own workout that is easy to read from where you are.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { together, midWork, stepForPhone, MOVES, SIZE_NAMES, type Look, USUAL } from './model';
import { App, Head, useNav } from './screens';
import { SampleSet, useLook } from './kept';
import { k, sp } from './tokens';
import { Aa, Btn, fill, Glyph, Note, Round, Sight, Title, useInsets, useSight, Words } from './ui';

/** Real lines from the workout, so nothing here looks like a test. */
const LINES = [`${MOVES[0].name}, 4 sets of 6`, MOVES[0].cues[0], 'Rest for 90 seconds', `${MOVES[1].name} next`, 'Log this set'] as const;
const ROOMIEST: Look = { ...together(4), things: 'one' };

export function V1({ state }: { state: string | null }) {
  const nav = useNav(state === 'set' ? 'workout' : 'today', state === 'set' ? midWork() : null);
  const kept = useLook(state === 'set' || state === 'later' ? together(3) : state === 'largest' ? together(4) : USUAL);
  const [lines, setLines] = useState(state === 'choose' || state === 'later' || state === 'phone'), [trying, setTrying] = useState<Look | null>(state === 'try' ? together(3) : null), [peek, setPeek] = useState(false), [said, setSaid] = useState<string | null>(null);
  const look = trying ?? kept.look, open = () => { setSaid(null); setPeek(false); setLines(true); };
  const choose = (next: Look) => { setLines(false); if (next.size === kept.look.size && next.things === kept.look.things) { setTrying(null); setSaid(next.size ? 'Form stays at this size.' : 'Then Form stays as it is.'); } else setTrying(next); };
  const keep = () => { if (trying) kept.keep(trying); setTrying(null); setPeek(false); setSaid('Kept on every screen.'); };
  const notice = trying ? (
    <Note say={peek ? 'A set at this size.' : 'Easy to read?'} testID="v1-try"><Btn label="Keep it" tone="main" onPress={keep} testID="v1-keep" />{peek ? null : <Btn label="Other lines" tone="panel" onPress={open} testID="v1-other" />}<Btn label={peek ? 'See Today' : 'See a set'} tone="plain" onPress={() => setPeek(!peek)} testID="v1-peek" /></Note>
  ) : said ? <Note say={said} testID="v1-said">{kept.before ? <Btn label="Undo" glyph="undo" tone="plain" onPress={() => { kept.undo(); setSaid(null); }} testID="v1-undo" /> : <Btn label="Fine" tone="plain" onPress={() => setSaid(null)} testID="v1-fine" />}</Note> : null;
  const corner = <Round spoken="Easier to see" onPress={open} testID="cez-open"><Aa /></Round>;
  return (
    <Sight skin="standard" look={look}>
      {lines ? <Lines now={kept.look} onPick={choose} onClose={() => { setLines(false); setTrying(null); }} /> : peek ? <SampleSet corner={corner} notice={notice} onLeave={() => setPeek(false)} /> : <App nav={nav} corner={corner} notice={notice} onEasier={open} />}
    </Sight>
  );
}

function Lines({ now, onPick, onClose }: { now: Look; onPick: (look: Look) => void; onClose: () => void }) {
  const { phone } = useSight();
  // This page keeps its own words at the phone's size, so only the lines differ.
  return <Sight skin="standard" look={{ ...USUAL, dark: now.dark }}><Page now={now} first={stepForPhone(phone)} onPick={onPick} onClose={onClose} /></Sight>;
}
function Page({ now, first, onPick, onClose }: { now: Look; first: number; onPick: (look: Look) => void; onClose: () => void }) {
  const { skin } = useSight(), inset = useInsets(), changed = now.size > first || now.things === 'one';
  return (
    <View style={[fill.fill, { backgroundColor: skin.paper, paddingTop: inset.top }]} testID="v1-lines">
      <Head left={<Words size={17} grow="control" soft>Easier to see</Words>} corner={<Round glyph="close" spoken="Close" onPress={onClose} testID="v1-close" />} />
      <ScrollView style={fill.fill} contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        <Title size={28}>Tap the first line that is easy to read</Title>
        <Words size={17} soft>{first > 0 ? 'Your phone already uses larger words, so these start there.' : 'Stand or sit the way you will be. All of Form follows the line.'}</Words>
        <View style={s.lines}>
          {LINES.map((line, i) => i < first ? null : (
            <Sight key={line} skin="standard" look={together(i)}>
              <LineRow line={line} name={SIZE_NAMES[i]} picked={now.size === i && now.things !== 'one'} onPress={() => onPick(together(i))} testID={`v1-line-${i}`} />
            </Sight>
          ))}
          {first >= 3 ? <Sight skin="standard" look={ROOMIEST}><LineRow line="One thing at a time" name="Shows only the next thing" picked={now.things === 'one'} onPress={() => onPick(ROOMIEST)} testID="v1-line-one" /></Sight> : null}
        </View>
      </ScrollView>
      <View style={[s.foot, { paddingBottom: inset.foot + sp[8] }]}>
        {first >= 3 ? null : <Btn label={now.things === 'one' ? 'One thing at a time is on' : 'None of these yet'} onPress={() => onPick(ROOMIEST)} testID="v1-none" />}
        {changed ? <Btn label="Back to normal" glyph="undo" tone="plain" onPress={() => onPick(together(first))} testID="v1-normal" /> : null}
      </View>
    </View>
  );
}
function LineRow({ line, name, picked, onPress, testID }: { line: string; name: string; picked: boolean; onPress: () => void; testID: string }) {
  const { skin } = useSight();
  return <Pressable accessibilityRole="button" accessibilityLabel={`${line}. ${name}`} accessibilityState={{ selected: picked }} onPress={onPress} testID={testID} style={({ pressed }) => [s.line, { borderRadius: skin.radius }, (picked || pressed) && { backgroundColor: skin.picked }]}><Words bold={picked} size={17} lead={1.18} style={s.words}>{line}</Words>{picked ? <Glyph name="check" color={skin.accent} /> : null}</Pressable>;
}
const s = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: k.gutter, paddingBottom: sp[12], gap: sp[8] }, lines: { flexGrow: 1, justifyContent: 'space-evenly', gap: sp[4], paddingTop: sp[8], marginHorizontal: -sp[12] },
  line: { minHeight: k.touch, paddingHorizontal: sp[12], paddingVertical: sp[8], flexDirection: 'row', alignItems: 'center', gap: sp[8] }, words: { flex: 1, minWidth: 0 }, foot: { paddingHorizontal: k.gutter, paddingTop: sp[4], gap: sp[4] },
});
