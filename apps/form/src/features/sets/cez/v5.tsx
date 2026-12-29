// 5. Two real pieces of Form, one above the other. Touch the one that is nicer to read; a few touches settle words, ink, buttons and pictures.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { answer, firstPair, isTest, midWork, MOVES, pairOf, same, SIZE_NAMES, stepForPhone, WORKOUT, type Look, type Part, type Test, USUAL } from './model';
import { App, Head, useNav } from './screens';
import { useLook } from './kept';
import { k, sp } from './tokens';
import { Aa, Btn, fill, Glyph, Note, Person, Round, Row, Sight, Title, useInsets, useSight, Words } from './ui';

const ASK: Record<Part, string> = { words: 'Which is nicer to read?', ink: 'Which words stand out?', buttons: 'Which is easier to touch?', pictures: 'Which picture helps you?' };
const LARGE: Look = { size: 3, dark: true, big: true, still: false, things: 'all' };
const sayAll = (l: Look) => [l.size ? `${SIZE_NAMES[l.size].toLowerCase().replace('as usual', 'usual')} words` : 'usual words', l.dark ? 'darker ink' : 'soft ink', l.big ? 'bigger buttons' : 'usual buttons', l.still ? 'still pictures' : 'start-position pictures'].join(', ');

export function V5({ state }: { state: string | null }) {
  const set = state === 'set', nav = useNav(set ? 'workout' : 'today', set ? midWork() : null), kept = useLook(set || state === 'later' || state === 'mine' || state === 'before' ? LARGE : state === 'largest' ? { ...LARGE, size: 4 } : USUAL);
  const [page, setPage] = useState<'hello' | 'pairs' | 'mine' | 'before' | null>(state === null || state === 'start' ? 'hello' : state === 'choose' || state === 'ink' || state === 'buttons' || state === 'pictures' ? 'pairs' : state === 'mine' ? 'mine' : state === 'before' ? 'before' : null);
  const [trying, setTrying] = useState<Look | null>(state === 'try' ? LARGE : null), [said, setSaid] = useState<string | null>(null);
  const look = trying ?? kept.look, open = () => { setSaid(null); setPage(same(kept.look, USUAL) ? 'pairs' : 'mine'); };
  const settle = (l: Look) => { setPage(null); if (same(l, kept.look)) { setTrying(null); setSaid('Form stays as it is.'); } else setTrying(l); };
  const change = (l: Look) => { kept.keep(l); setSaid(null); };
  const notice = trying ? <Note say={`${sayAll(trying)[0].toUpperCase()}${sayAll(trying).slice(1)}.`} testID="v5-try"><Btn label="Keep" tone="main" onPress={() => { kept.keep(trying); setTrying(null); setSaid('Kept.'); }} testID="v5-keep" /><Btn label="No, go back" tone="plain" onPress={() => { setTrying(null); setSaid('Form stays as it was.'); }} testID="v5-drop" /></Note>
    : said ? <Note say={said} testID="v5-said">{said === 'Kept.' ? <Btn label="Undo" glyph="undo" tone="plain" onPress={() => { kept.undo(); setSaid(null); }} testID="v5-undo" /> : <Btn label="OK" tone="plain" onPress={() => setSaid(null)} testID="v5-ok" />}</Note> : null;
  return (
    <Sight skin="refined" look={look}>
      {page === 'hello' ? <Hello onGo={() => setPage('pairs')} onSkip={() => setPage(null)} />
        : page === 'pairs' ? <Pairs from={kept.look} part={state === 'ink' || state === 'buttons' || state === 'pictures' ? state : 'words'} onDone={settle} onLeave={() => setPage(null)} />
        : page === 'before' ? <Two ask="Now, or before?" a={kept.look} b={USUAL} part="words" names={['Now', 'Before']} same="Keep it as it is" onPick={(p) => { if (p === 1) { kept.keep(USUAL); setSaid('Kept.'); } setPage(p === 1 ? null : 'mine'); }} onLeave={() => setPage('mine')} />
        : page === 'mine' ? <Mine look={kept.look} onChange={change} onPairs={() => setPage('pairs')} onBefore={() => setPage('before')} onClose={() => setPage(null)} />
        : <App nav={nav} notice={notice} onEasier={open} corner={<Round spoken="How Form looks" onPress={open} testID="cez-open"><Aa /></Round>} />}
    </Sight>
  );
}

function Hello({ onGo, onSkip }: { onGo: () => void; onSkip: () => void }) {
  const { skin } = useSight(), inset = useInsets();
  return (
    <View style={[fill.fill, { backgroundColor: skin.paper, paddingTop: inset.top }]} testID="v5-hello">
      <ScrollView style={fill.fill} contentContainerStyle={s.hello} showsVerticalScrollIndicator={false}>
        <Title size={38}>Before we begin, let’s make this comfortable to read</Title>
        <Words size={19}>You will see the same piece of Form twice. Touch the one you like better.</Words>
        <Words size={19} soft>It takes a few touches, and you can change it any day.</Words>
      </ScrollView>
      <View style={[s.foot, { paddingBottom: inset.foot + sp[12] }]}><Btn label="Show me the first two" tone="main" size={19} tall={k.log} onPress={onGo} testID="v5-go" /><Btn label="It is fine as it is" tone="plain" onPress={onSkip} testID="v5-skip" /></View>
    </View>
  );
}
function Pairs({ from, part, onDone, onLeave }: { from: Look; part: Part; onDone: (l: Look) => void; onLeave: () => void }) {
  const { phone } = useSight(), least = stepForPhone(phone), start = part === 'words' ? firstPair(from, Math.min(least, 3)) : { part, look: LARGE, low: 0, high: 0 };
  const [steps, setSteps] = useState<readonly Test[]>([start]), t = steps[steps.length - 1], [a, b] = pairOf(t);
  // Every other time the larger one stands on top, so the hand doesn't learn a side.
  const turned = steps.length % 2 === 0, pick = (p: 0 | 1 | null) => { const next = answer(t, p === null ? null : turned ? (p ? 0 : 1) : p); if (isTest(next)) setSteps([...steps, next]); else onDone(next); };
  return <Two key={steps.length} ask={ASK[t.part]} a={turned ? b : a} b={turned ? a : b} part={t.part} same="No difference to me" onPick={pick} onLeave={() => (steps.length > 1 ? setSteps(steps.slice(0, -1)) : onLeave())} />;
}
function Two({ ask, a, b, part, names, same: sameLabel, onPick, onLeave }: { ask: string; a: Look; b: Look; part: Part; names?: readonly [string, string]; same: string; onPick: (p: 0 | 1 | null) => void; onLeave: () => void }) {
  const inset = useInsets(), { skin } = useSight();
  return (
    <Sight skin="refined" look={USUAL}>
      <View style={[fill.fill, { backgroundColor: skin.paper, paddingTop: inset.top }]} testID="v5-two">
        <Head left={<Words title grow="fixed" size={24}>{ask}</Words>} corner={<Round glyph="back" spoken="Go back" onPress={onLeave} testID="v5-back" />} />
        {([a, b] as const).map((look, i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${names?.[i] ?? (i ? 'The lower one' : 'The upper one')}: ${sayAll(look)}`} onPress={() => onPick(i as 0 | 1)} testID={`v5-pick-${i}`} style={({ pressed }) => [s.half, { backgroundColor: skin.panel, borderColor: skin.line, borderRadius: skin.radius }, pressed && { backgroundColor: skin.picked }]}>
            <View pointerEvents="none" style={s.crop}><Sight skin="refined" look={look}><Crop part={part} /></Sight></View>
            <View style={s.this}><Words bold size={17} grow="fixed" color={skin.accent}>{names?.[i] ?? 'This one'}</Words><Glyph name="on" size={20} color={skin.accent} /></View>
          </Pressable>
        ))}
        <View style={[s.same, { paddingBottom: inset.foot }]}><Btn label={sameLabel} tone="plain" onPress={() => onPick(null)} testID="v5-same" /></View>
      </View>
    </Sight>
  );
}
/** A real piece of Form at its true size, chosen for what is being compared. */
function Crop({ part }: { part: Part }) {
  const { skin, look, height, scale } = useSight(), m = MOVES[0], lines = Math.floor((height / 2 - 190) / (34 * scale));
  if (part === 'pictures') return <View style={s.cropFill}><Person move={m.id} pair={look.still} least={60} /><Words size={17} soft>{look.still ? 'Start and lowest point, side by side' : 'One picture, the lowest point'}</Words></View>;
  if (part === 'buttons') return <View style={s.cropFill}><Words bold size={19} grow="control">6 reps</Words><Row style={s.big}><Btn label="Less" onPress={() => undefined} style={look.big && s.bigBtn} /><Btn label="More" onPress={() => undefined} style={look.big && s.bigBtn} /></Row><Btn label="Log set 2" tone="main" tall={look.big ? k.log : k.touch} onPress={() => undefined} /></View>;
  return <View style={s.cropFill}><Title size={part === 'ink' ? 28 : 31}>{part === 'ink' ? m.name : WORKOUT.name}</Title><Words size={18} soft>{part === 'ink' ? `${m.cues[1]}. Rest for 90 seconds.` : m.name}</Words>{part === 'ink' ? null : <Words bold size={17} color={skin.accent}>4 sets of 6</Words>}{lines > 3 ? <><Words size={18}>{m.cues[0]}</Words><Words size={17} soft>{`Last time ${m.last}`}</Words></> : null}</View>;
}
/** What was chosen, in words, each with its own way back. */
function Mine({ look, onChange, onPairs, onBefore, onClose }: { look: Look; onChange: (l: Look) => void; onPairs: () => void; onBefore: () => void; onClose: () => void }) {
  const { skin } = useSight(), inset = useInsets();
  const row = (say: string, on: boolean, next: Look, id: string) => <View key={id} style={s.mine}><Words size={19} style={s.grow}>{say}</Words><Btn label={on ? 'Usual' : 'Change'} spoken={on ? `Put back: ${say}` : `Change: ${say}`} onPress={() => onChange(next)} testID={id} /></View>;
  return (
    <View style={[fill.fill, { backgroundColor: skin.paper, paddingTop: inset.top }]} testID="v5-mine">
      <Head left={<Words size={17} grow="control" soft>Your choices</Words>} corner={<Round glyph="close" spoken="Close" onPress={onClose} testID="v5-close" />} />
      <ScrollView style={fill.fill} contentContainerStyle={s.mineList} showsVerticalScrollIndicator={false}>
        <Title size={32}>How Form looks for you</Title>
        {row(look.size ? `Words: ${SIZE_NAMES[look.size].toLowerCase()}` : 'Words: usual', look.size > 0, { ...look, size: look.size ? 0 : 2 }, 'v5-mine-words')}
        {row(look.dark ? 'Ink: darker' : 'Ink: soft', look.dark, { ...look, dark: !look.dark }, 'v5-mine-ink')}
        {row(look.big ? 'Buttons: bigger' : 'Buttons: usual', look.big, { ...look, big: !look.big }, 'v5-mine-buttons')}
        {row(look.still ? 'Pictures: both positions' : 'Pictures: one position', look.still, { ...look, still: !look.still }, 'v5-mine-pictures')}
      </ScrollView>
      <View style={[s.foot, { paddingBottom: inset.foot + sp[8] }]}>{same(look, USUAL) ? null : <Btn label="Now, or before?" onPress={onBefore} testID="v5-before" />}<Btn label="Compare again" tone="plain" onPress={onPairs} testID="v5-again" /></View>
    </View>
  );
}
const s = StyleSheet.create({
  hello: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: k.gutter, paddingVertical: sp[20], gap: sp[20] }, foot: { paddingHorizontal: k.gutter, paddingTop: sp[8], gap: sp[4] },
  half: { flex: 1, minHeight: 0, marginHorizontal: sp[12], marginBottom: sp[8], paddingHorizontal: sp[16], paddingTop: sp[14], borderWidth: k.hair }, crop: { flex: 1, minHeight: 0, overflow: 'hidden' }, cropFill: { flex: 1, gap: sp[6] }, this: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: sp[4], minHeight: k.row - sp[20] }, same: { paddingHorizontal: k.gutter },
  big: { flexWrap: 'nowrap' }, bigBtn: { flex: 1 }, grow: { flexGrow: 1, flexShrink: 1, flexBasis: 160 }, mineList: { flexGrow: 1, paddingHorizontal: k.gutter, paddingTop: sp[8], paddingBottom: sp[16], gap: sp[16] }, mine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp[8] },
});
