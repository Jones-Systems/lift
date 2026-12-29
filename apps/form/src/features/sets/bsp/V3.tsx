// 3. Standard: a sentence you keep true. What Form knows about your body is one short paragraph in your own voice; you change
// a word when it stops being true, and the changed words are the history. Learned from documents that show their edits.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { Icon } from '../../shared/icons';
import { COMMON_PLACES, NOT_A_CAUSE, placeOf, sameDaysLine, signsIn } from './model';
import { Elsewhere, Kept, OnePage, Private, SignPick, SpotSheet, spotOf, useNav, useSigns, type VersionProps } from './parts';
import { size, sp } from './tokens';
import { Btn, Gap, Go, Pill, Rise, Row, Say, Screen, Sheet, Txt, useEnv, useStore, type Tab } from './ui';

type Slot = 'can' | 'where' | 'feel' | 'often' | 'when';
const CHOICE: Record<Slot, { ask: string; options: readonly string[] }> = {
  can: { ask: 'What can you do as usual?', options: ['walk, squat and sleep', 'walk and squat', 'walk', 'do everything'] },
  where: { ask: 'Where is it?', options: COMMON_PLACES.map((p) => placeOf(p).name.toLowerCase()) },
  feel: { ask: 'What does it do?', options: ['aches', 'is stiff', 'is sharp', 'burns', 'catches', 'is quiet'] },
  often: { ask: 'How often?', options: ['every day', 'most days', 'now and then', 'hardly ever'] },
  when: { ask: 'When?', options: ['go down stairs', 'kneel', 'get up', 'sit for long', 'reach up', 'lie on it'] },
};
type Words = Record<Slot, string>;
/** What the sentence said on earlier dates, oldest first. */
const EARLIER: readonly (readonly [string, Words])[] = [
  ['8 December', { can: 'walk', where: 'left knee', feel: 'is sharp', often: 'every day', when: 'go down stairs' }],
  ['15 December', { can: 'walk and squat', where: 'left knee', feel: 'aches', often: 'every day', when: 'go down stairs' }],
  ['22 December', { can: 'walk, squat and sleep', where: 'left knee', feel: 'aches', often: 'most days', when: 'go down stairs' }],
];
const NOW: Words = { can: 'walk, squat and sleep', where: 'left knee', feel: 'aches', often: 'now and then', when: 'go down stairs' };

/** Words that can be tapped still break across lines like any other words. */
const INLINE = { display: 'inline' } as unknown as TextStyle;
/** The paragraph itself. Words that can change are underlined; words that did change since `was` sit on a quiet tint. */
function Said({ words, was, at, onSlot, onOperation, shoulder = true }: { onOperation?: () => void; words: Partial<Words>; was?: Words; at?: Slot | null; onSlot?: (s: Slot) => void; shoulder?: boolean }) {
  const { skin } = useEnv();
  const W = ({ id, empty }: { id: Slot; empty: string }) => { const text = words[id], changed = was && was[id] !== text; return (
    <Text accessibilityRole={onSlot ? 'link' : undefined} accessibilityLabel={onSlot ? `${text ?? empty}. Change` : undefined} testID={onSlot ? `v3-word-${id}` : undefined} onPress={onSlot ? () => onSlot(id) : undefined} style={[INLINE, onSlot ? { color: skin.action, textDecorationLine: 'underline', textDecorationColor: skin.markSoft } : null, (changed || at === id) && { backgroundColor: skin.markFaint }, !text && { color: skin.soft }]}>{text ?? empty}</Text>); };
  const quiet = words.feel === 'is quiet';
  return <Txt kind="title" accessibilityRole="text" style={s.said}>I can <W id="can" empty="…" /> as usual. My <W id="where" empty="where?" /> <W id="feel" empty="does what?" />{quiet ? '.' : <> <W id="often" empty="how often?" /> when I <W id="when" empty="when?" />.</>}{shoulder ? <> My right shoulder was <Text accessibilityRole="link" testID="v3-operation" onPress={onOperation} style={[INLINE, { color: skin.action, textDecorationLine: 'underline', textDecorationColor: skin.markSoft }]}>operated on in 2014</Text>, so I keep overhead lifting light.</> : null}</Txt>;
}
export function V3({ start, show }: VersionProps) {
  const { skin } = useEnv(), store = useStore((d) => { if (start === 'empty') d.spots = d.spots.filter((x) => x.kind === 'always'); }), nav = useNav(start === 'new' ? 'signs' : start === 'story' ? 'earlier' : start === 'summary' ? 'tell' : 'home', show), [tab, setTab] = useState<Tab>('coach');
  const [words, setWords] = useState<Words>(start === 'later' ? { ...NOW, feel: 'is quiet' } : NOW), [slot, setSlot] = useState<Slot | null>(null), [draft, setDraft] = useState<Partial<Words>>({ can: 'walk' }), [week, setWeek] = useState(1), [still, setStill] = useState(false), [extra, setExtra] = useState<string[]>([]), [edit, setEdit] = useState(false), [undoTo, setUndoTo] = useState<Words | null>(null), [open, setOpen] = useState(false);
  const signs = useSigns(store, 'said', () => { setSlot(null); nav.home('home'); }, start === 'warning' ? 'numb' : null), knee = spotOf(store, 'knee');
  const say = (text: string) => { const found = signsIn(text); if (found.length) { signs.ask(found[0]); return false; } return true; };
  const change = (id: Slot, value: string) => { if (value === words[id]) { setSlot(null); return; } setUndoTo(words); setWords({ ...words, [id]: value }); setStill(false); setSlot(null); };
  if (signs.screen) return signs.screen;
  if (nav.at === 'page') return <OnePage store={store} back="Back" onBack={nav.back} />;
  if (nav.at === 'signs') return <Screen back="Coach" onBack={() => nav.home('home')}><Gap h={2} /><SignPick onSign={signs.ask} onNone={() => nav.go('write')} /></Screen>;
  if (nav.at === 'write') {
    const order: Slot[] = ['where', 'feel', 'often', 'when'], next = slot ?? order.find((x) => !draft[x]) ?? null, full = order.every((x) => draft[x]);
    return (
      <Screen back="Back" onBack={nav.back} footer={full ? <Btn label="That’s right" testID="v3-save" onPress={() => { setExtra([...extra, `My ${draft.where} ${draft.feel} ${draft.often} when I ${draft.when}.`]); setDraft({ can: 'walk' }); nav.home('home'); }} /> : null}>
        <Gap h={3} /><Txt kind="title" accessibilityRole="text" style={s.said}>My {order.map((x, i) => <Text key={x} onPress={() => setSlot(x)} style={[{ color: draft[x] ? skin.action : skin.soft }, next === x && { backgroundColor: skin.markFaint }]}>{i === 3 ? 'when I ' : ''}{draft[x] ?? ['where?', 'does what?', 'how often?', 'do what?'][i]}{i < 3 ? ' ' : draft[x] ? '.' : ''}</Text>)}</Txt><Gap h={6} />
        {next ? <Rise key={next}><Txt kind="strong">{CHOICE[next].ask}</Txt><Gap h={3} /><Row wrap>{CHOICE[next].options.filter((o) => o !== 'is quiet').map((o) => <Pill key={o} label={o} onPress={() => { setDraft({ ...draft, [next]: o }); setSlot(null); }} />)}</Row></Rise> : <Private />}
      </Screen>
    );
  }
  if (nav.at === 'earlier') {
    const all: (readonly [string, Words])[] = [...EARLIER, ['Today', words]], [name, now] = all[week], was = week ? all[week - 1][1] : undefined, changed = was ? (Object.keys(now) as Slot[]).filter((k) => now[k] !== was[k]) : [];
    return (
      <Screen back="Coach" onBack={() => nav.home('home')} title="How it has changed">
        <Gap h={3} /><Row wrap>{all.map(([n], i) => <Pill key={n} role="radio" selected={i === week} label={n.replace('ember', '')} onPress={() => setWeek(i)} testID={`v3-week-${i}`} style={s.week} />)}</Row><Gap h={6} />
        <Rise key={week}><Said words={now} was={was} shoulder={false} /><Gap h={5} />{changed.length ? changed.map((k) => <Txt key={k} kind="lead">“{was![k]}” became “{now[k]}”</Txt>) : <Txt kind="lead">{week ? 'Nothing changed that week.' : `The first time you wrote it, on ${name}.`}</Txt>}</Rise><Gap h={5} />
        <Go label="What was going on around it" icon={open ? 'chevron-up' : 'chevron-down'} onPress={() => setOpen(!open)} testID="v3-around" />{open && knee ? <Rise><Txt>{sameDaysLine(knee.days, 'lunges')}</Txt><Gap h={1} /><Txt tone="soft">{NOT_A_CAUSE}</Txt></Rise> : null}
      </Screen>
    );
  }
  if (nav.at === 'tell') return (
    <Screen back="Coach" onBack={() => nav.home('home')} footer={<Btn label="Make it one page" onPress={() => nav.go('page')} testID="v3-page" />}>
      <Gap h={2} /><Txt kind="strong" tone="action">Read this out to your physio</Txt><Gap h={3} /><Said words={words} shoulder={false} /><Gap h={3} /><Txt kind="lead">On 8 December I wrote that it “{EARLIER[0][1].feel}”, “{EARLIER[0][1].often}”.</Txt><Gap h={3} /><Txt kind="lead">I’ve left out lunges since 20 December and squat with 30 kg instead of 40.</Txt><Gap h={3} /><Txt kind="lead">I’d like to ask: {store.data.questions[0].text}</Txt>
    </Screen>
  );
  if (tab !== 'coach') return <Elsewhere tab={tab} onTab={setTab} link="What Form knows about your body" onLink={() => setTab('coach')} />;
  const empty = !knee;
  return (
    <Screen tab={tab} onTab={setTab} bg={skin.paper} testID="v3-home" over={slot ? <Sheet title={CHOICE[slot].ask} onClose={() => setSlot(null)} testID="v3-pick"><Row wrap>{CHOICE[slot].options.map((o) => <Pill key={o} role="radio" selected={o === words[slot]} label={o} onPress={() => change(slot, o)} testID={`v3-opt-${o.replace(/\W+/g, '-')}`} />)}</Row><Gap h={4} /><Say placeholder="In your own words" testID="v3-own" onSend={(x) => { if (say(x)) change(slot, x); }} /></Sheet> : edit ? <SpotSheet store={store} id="shoulder" at="said" onClose={() => setEdit(false)} /> : null}>
      <Txt tone="soft">What Form knows about your body</Txt><Gap h={4} />
      {empty ? <Txt kind="title" accessibilityRole="text" style={s.said}>I can do everything as usual. My right shoulder was operated on in 2014, so I keep overhead lifting light.</Txt> : <Said words={words} at={slot} onSlot={setSlot} onOperation={() => setEdit(true)} />}{extra.map((x) => <Rise key={x}><Txt kind="title" accessibilityRole="text" style={s.said}>{x}</Txt></Rise>)}
      {undoTo ? <Rise><View style={s.undo}><Txt kind="small">Changed. The old words are kept.</Txt><Pressable testID="v3-undo" accessibilityRole="button" onPress={() => { setWords(undoTo); setUndoTo(null); }} style={s.undoBtn}><Txt kind="smallStrong" tone="action">Undo</Txt></Pressable></View></Rise> : null}<Kept store={store} at="said" /><Gap h={5} />
      {empty ? <Btn tone="quiet" label="Something’s different" onPress={() => nav.go('signs')} testID="v3-new" /> : words.feel === 'is quiet' ? <Rise><Txt kind="lead">Quiet for two weeks. Shall this become a note about the past?</Txt><Gap h={3} /><Row wrap><Btn label="Yes, it’s settled" testID="v3-settle" onPress={() => { store.act('said', 'Settled. Form keeps it in your past', (d) => { d.spots = d.spots.filter((x) => x.id !== 'knee'); }); }} /><Btn tone="quiet" label="Not yet" onPress={() => change('feel', 'aches')} /></Row></Rise>
        : still ? <Rise><Row><Icon name="check" size={size.icon} color={skin.action} /><Txt kind="lead">Still true. Form will ask again next Tuesday.</Txt></Row></Rise> : <Row><Btn label="Still true" onPress={() => { setStill(true); setUndoTo(null); }} testID="v3-still" /><Txt tone="soft" style={s.fill}>or tap a word to change it</Txt></Row>}
      <View style={s.fill} /><Gap h={6} />
      <Row wrap gap={5}><Go label="How it has changed" onPress={() => { setWeek(1); nav.go('earlier'); }} testID="v3-earlier" /><Go label="Tell a physio" onPress={() => nav.go('tell')} testID="v3-tell" /><Go label="Add a sentence" icon="plus" onPress={() => nav.go('signs')} testID="v3-new-2" /></Row>
      <Say placeholder="Or just say what’s going on" testID="v3-say" onSend={(x) => { if (say(x)) { setUndoTo(null); setExtra([...extra, x.endsWith('.') ? x : `${x}.`]); } }} />
    </Screen>
  );
}
const s = StyleSheet.create({ fill: { flex: 1 }, week: { paddingHorizontal: sp(3.75) }, said: { lineHeight: sp(10.5) }, undo: { flexDirection: 'row', alignItems: 'center', gap: sp(2), minHeight: size.target }, undoBtn: { minHeight: size.target, justifyContent: 'center', paddingHorizontal: sp(2) } });
