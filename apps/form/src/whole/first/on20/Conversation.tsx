// The conversation, set as a page rather than a stack of bubbles: what you said, what was understood from it, and one next
// question. Earlier turns stay above, for scrolling back to.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { Arrive, Button, Icon, IconButton, Rows, Segments, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { factOf, type Note, type Session, type Turn } from './coach';
import { listen } from './listen';
import { NOTHING, TOPICS, topicsLeft, type Known } from './model';
import { Lit, Meter, Words } from './parts';
import { z } from './tokens';

export function TopBar({ session, onBack, onAbout, top }: { session: Session; onBack: () => void; onAbout: () => void; top: number }) {
  const s = useStyles(), done = TOPICS.length - topicsLeft(session.known).length;
  return <View style={[s.bar, { paddingTop: top + space.s4 }]}>
    <IconButton icon="chevron-left" label={session.past ? 'Back: take back my last answer' : 'Back'} onPress={onBack} testID="on20-back" />
    <Tap testID="on20-about" label={`About you: what I’ve learned so far. ${done} of ${TOPICS.length} things covered`} onPress={onAbout} style={s.about} down={s.aboutDown}><Meter done={done} of={TOPICS.length} /><Txt role="bodyStrong">About you</Txt></Tap>
  </View>;
}

/** What could be worth saying. Each line ticks itself off as it is heard. */
const PROMPTS: readonly (readonly [string, (x: Known) => boolean])[] = [
  ['What you’d like to do, or find easier', (x) => x.wants.length > 0],
  ['Anything that hurts, or is hard for you', (x) => x.sore.length + x.conditions.length + Object.values(x.limits).filter((l) => l && l.can !== 'fine').length > 0],
  ['Strength training you’ve done before', (x) => x.experience !== null],
  ['Where, when and with what you’d train', (x) => x.places.length + x.days.length + (x.gear?.length ?? 0) > 0],
];
export function Prompts({ draft }: { draft: string }) {
  const s = useStyles(), heard = useMemo(() => (draft.trim() ? listen(draft, 'open', NOTHING).known : NOTHING), [draft]);
  return <View style={s.prompts}>{PROMPTS.map(([line, said]) => { const on = said(heard); return <View key={line} style={s.prompt} accessible accessibilityLabel={`${line}${on ? ', heard' : ''}`}>
    <View style={[s.tick, on && s.tickOn]}>{on ? <Icon name="check" box={size.iconSmall} tone="onAction" /> : null}</View><Txt tone={on ? 'ink' : 'soft'} style={s.fill}>{line}</Txt>
  </View>; })}</View>;
}

const MOST_NOTES = 3;
function Notes({ notes, onAbout }: { notes: readonly Note[]; onAbout: (id?: string) => void }) {
  const s = useStyles(), { roomy } = useLook(); if (!notes.length) return null;
  const shown = notes.length > MOST_NOTES + 1 ? notes.slice(0, MOST_NOTES) : notes;
  return <Arrive style={s.notes}><View testID="on20-notes" style={s.notes}>
    <Txt role="meta" tone="soft">I’ve noted</Txt>
    <Rows>{shown.map((n) => <Tap key={n.id} testID={`on20-note-${n.id}`} label={`${n.label}: ${n.value}. Change`} onPress={() => onAbout(n.id)} style={s.note} down={s.aboutDown}>
      <View style={[s.fill, roomy ? null : s.pair]}><Txt tone="soft" style={roomy ? undefined : s.label}>{n.label}</Txt><Txt role="bodyStrong" style={roomy ? undefined : s.fill}>{n.value}</Txt></View><Icon name="chevron-right" tone="soft" box={size.iconSmall} />
    </Tap>)}
      {shown.length < notes.length ? <Tap testID="on20-more-notes" onPress={() => onAbout()} style={s.note} down={s.aboutDown}><Txt tone="action" style={s.fill}>{`And ${notes.length - shown.length} more`}</Txt><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap> : null}</Rows>
  </View></Arrive>;
}

function Past({ turn }: { turn: Turn }) {
  const s = useStyles();
  return <View style={s.past}><Txt role="meta" tone="soft">{turn.asked.id === 'open' ? 'You began with' : turn.asked.line}</Txt><Lit words={turn.words} lights={turn.lights} /></View>;
}

/** Your last words. Tap them and they can be changed right there; everything is then understood again. */
function LastWords({ turn, onReword }: { turn: Turn; onReword: (words: string) => void }) {
  const s = useStyles(), [edit, setEdit] = useState<string | null>(null), long = turn.words.length > z.long, cut = turn.words.lastIndexOf(' ', z.shown), fixed = turn.passed && turn.words === 'I’d rather not say';
  const save = () => { if (edit?.trim() && edit !== turn.words) onReword(edit); setEdit(null); };
  if (edit !== null) return <View style={s.editing}><Words testID="on20-reword" value={edit} onChange={setEdit} label="Change what you said" autoFocus onSubmit={save} />
    <View style={s.ends}><Button small label="Done" onPress={save} testID="on20-reword-done" /><Button small kind="plain" label="Leave it" onPress={() => setEdit(null)} /></View></View>;
  return <View style={s.said}>
    <Txt role="meta" tone="soft">{fixed ? 'You said' : long ? 'You said. Tap to see it all or change it.' : 'You said. Tap to change it.'}</Txt>
    <Tap testID="on20-last-words" disabled={fixed} label={`You said: ${turn.words}`} hint="Opens your words to change them" onPress={() => setEdit(turn.words)}><Lit words={long ? `${turn.words.slice(0, cut).replace(/[\s,.;]+$/, '')}…` : turn.words} lights={long ? turn.lights.filter((l) => l.end <= cut) : turn.lights} /></Tap>
  </View>;
}

function FactNote({ id, about }: { id: NonNullable<Turn['fact']>; about: string | null }) {
  const s = useStyles(), fact = factOf(id);
  return <View style={s.fact} testID="on20-fact">{about ? <Txt role="meta" tone="soft">{`About “${about}”`}</Txt> : null}<Txt>{fact.line}</Txt><Tap role="link" label={`Source: ${fact.source}`} onPress={() => { void Linking.openURL(fact.url); }} style={s.source}><Txt role="meta" tone="action">{fact.source}</Txt></Tap></View>;
}

/** Questions about safety have fixed answers, chosen and then confirmed. */
function Fixed({ options, onAnswer }: { options: readonly string[]; onAnswer: (x: string) => void }) {
  const s = useStyles(), [at, setAt] = useState<string | null>(null);
  return <View style={s.fixed} accessibilityRole="radiogroup">
    {options.map((o, i) => <Tap key={o} testID={`on20-fixed-${i}`} role="radio" chosen={at === o} label={o} onPress={() => setAt(o)} style={[s.option, at === o && s.optionOn]}><View style={[s.dot, at === o && s.dotOn]} /><Txt role="bodyStrong" style={s.fill}>{o}</Txt></Tap>)}
    <Button label="Confirm" disabled={!at} onPress={() => { if (at) onAnswer(at); }} testID="on20-fixed-confirm" />
  </View>;
}

export function Conversation({ session, draft, typing, onDraft, onFixed, onPass, onAbout, onReword, onHealth, onName, onUnits, onReview, onUrgent }: {
  session: Session; draft: string; /** The keyboard is up, so the question should stay in view. */ typing: boolean; onDraft: (x: string) => void; onFixed: (x: string) => void; onPass: () => void; onAbout: (id?: string) => void; onReword: (words: string) => void; onHealth: () => void; onName: (name: string) => void; onUnits: () => void; onReview: () => void; onUrgent: () => void;
}) {
  const s = useStyles(), { calm, scale } = useLook(), { turns, ask, known } = session, last = turns[turns.length - 1], scroll = useRef<ScrollView | null>(null), [from, setFrom] = useState(0), [question, setQuestion] = useState(0), [room, setRoom] = useState(0), placed = useRef({ turns: -1, until: 0 }), asks = useRef('');
  // The newest turn starts at the top of the page, as far as its question still shows; older ones are a scroll away. While
  // you type, the question leads. Heights arrive one by one, so the place is found again for a
  // moment after each turn, unless someone has already touched the page.
  useEffect(() => {
    const key = `${turns.length}:${ask.id}:${typing}:${room}`; if (asks.current !== key) { asks.current = key; placed.current.until = Date.now() + 2500; }
    if (!question || Date.now() > placed.current.until) return;
    const y = ask.id === 'open' && !turns.length ? (typing ? question - space.s12 : 0) : typing ? from + question - space.s12 : Math.max(from, from + question - Math.max(room * z.askAt, room - z.askRoom * scale));
    scroll.current?.scrollTo({ y, animated: !calm && placed.current.turns >= 0 }); placed.current.turns = turns.length;
  }, [from, question, room, typing, turns.length, ask.id, calm, scale]);
  const mine = () => { placed.current.until = 0; }, touch = { onTouchStart: mine, onPointerDown: mine, onWheel: mine };
  const [name, setName] = useState(known.name);
  useEffect(() => setName(known.name), [known.name]);
  if (ask.id === 'open' && !last) return <ScrollView ref={scroll} {...touch} onLayout={(e) => setRoom(e.nativeEvent.layout.height)} style={s.fill} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} testID="on20-open">
    <View style={s.nameRow}><Txt role="pageTitle">Hello,</Txt><View style={s.name}><Words role="pageTitle" value={name} onChange={setName} onBlur={() => onName(name)} onSubmit={() => onName(name)} label="Your name" placeholder="your name" testID="on20-name" /></View></View>
    <Txt role="meta" tone="soft">{known.nameFrom && known.nameFrom !== 'said' ? `Your name came from ${known.nameFrom}. Tap it to change it.` : known.name ? 'Tap your name to change it.' : 'What shall I call you? You can also tell me later.'}</Txt>
    <Txt style={s.intro}>I’m your coach, and I’m an AI. Tell me what you can, and I’ll ask about the rest.</Txt>
    <View onLayout={(e) => setQuestion(e.nativeEvent.layout.y)}><Txt role="sectionTitle" accessibilityRole="header" testID="on20-question">{ask.line}</Txt></View>
    <Txt tone="soft" style={s.small}>Talk or type, in any order. It helps to mention:</Txt>
    <Prompts draft={draft} />
  </ScrollView>;
  return <ScrollView ref={scroll} {...touch} style={s.fill} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} onLayout={(e) => setRoom(e.nativeEvent.layout.height)} testID="on20-conversation">
    {turns.slice(0, -1).map((turn) => <Past key={turn.id} turn={turn} />)}
    <View onLayout={(e) => setFrom(e.nativeEvent.layout.y)} style={{ minHeight: room - space.s24 }}>
      {last ? <>
        <LastWords key={`${last.id}:${last.words}`} turn={last} onReword={onReword} />
        <Notes key={`n${last.id}:${last.words}`} notes={last.notes} onAbout={onAbout} />
        <Txt accessibilityLiveRegion="polite" testID="on20-reply" style={s.reply}>{last.reply}</Txt>
        {last.fact ? <FactNote id={last.fact} about={last.about} /> : null}
      </> : null}
      <View onLayout={(e) => setQuestion(e.nativeEvent.layout.y)} style={s.ask}>
        {session.done ? <>
          <Txt role="sectionTitle" accessibilityRole="header" testID="on20-question">{known.name ? `Thank you, ${known.name}. That’s everything I need.` : 'Thank you. That’s everything I need.'}</Txt>
          <Txt tone="soft">Before I make your plan, please check what I’ve understood about your health and how you move.</Txt>
          <Button label="Check it with me" onPress={onReview} style={s.more} testID="on20-review" />
        </> : <>
          <Txt role="sectionTitle" accessibilityRole="header" testID="on20-question">{ask.line}</Txt>
          {ask.items ? <View style={s.items}>{ask.items.map((x) => <View key={x} style={s.item}><View style={s.bullet} /><Txt style={s.fill}>{x}</Txt></View>)}</View> : null}
          <Txt tone="soft">{ask.why}</Txt>
          {ask.id === 'numbers' ? <><Segments label="I’ll read weight in" testID="on20-units" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilos' }]} value={session.units} onChange={(u) => { if (u !== session.units) onUnits(); }} /><Button kind="quiet" icon="heart" label="Use Apple Health" onPress={onHealth} testID="on20-health" /></> : null}
          {ask.fixed ? <Fixed key={`${turns.length}`} options={ask.fixed} onAnswer={onFixed} /> : null}
          {!ask.fixed && ask.examples.length ? <View style={s.examples}><Txt role="meta" tone="soft">You could say</Txt>{ask.examples.map((x, i) => <Tap key={x} testID={`on20-example-${i}`} label={`Put “${x}” in the box`} onPress={() => onDraft(x)} style={s.example}><Txt tone="action">{`“${x}”`}</Txt></Tap>)}</View> : null}
          {ask.id === 'worse' || ask.id === 'cleared' || ask.id === 'health' ? <Button small kind="plain" label="When to get help now" onPress={onUrgent} testID="on20-urgent-open" style={s.start} /> : null}
          {ask.canPass ? <Button small kind="plain" label="I’d rather not say" onPress={onPass} testID="on20-pass" style={s.start} /> : null}
        </>}
      </View>
    </View>
  </ScrollView>;
}

const useStyles = makeStyles(({ c, roomy }) => ({
  fill: { flex: 1, minWidth: 0 }, small: { marginTop: space.s8 }, start: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: size.gutter, paddingBottom: space.s8, backgroundColor: c.page }, about: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s16, borderRadius: size.radius, backgroundColor: c.quiet }, aboutDown: { backgroundColor: c.quietDown },
  page: { paddingHorizontal: size.gutter, paddingBottom: space.s24 }, nameRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s8, marginTop: space.s8 }, name: { flexGrow: 1, flexBasis: size.mini, borderBottomWidth: z.edge, borderBottomColor: c.stageDeep, marginBottom: space.s8 }, intro: { marginVertical: space.s16 },
  prompts: { marginTop: space.s16, gap: space.s12 }, prompt: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, tick: { ...z.tick, borderWidth: z.line, borderColor: c.soft, alignItems: 'center', justifyContent: 'center' }, tickOn: { backgroundColor: c.action, borderColor: c.action },
  past: { gap: space.s4, paddingVertical: space.s12, borderBottomWidth: size.line, borderBottomColor: c.line }, said: { gap: space.s4, paddingTop: space.s12 }, editing: { marginTop: space.s12, backgroundColor: c.panel, borderRadius: size.card, borderWidth: z.edge, borderColor: c.action, padding: space.s16, gap: space.s12 }, ends: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s12 },
  notes: { marginTop: space.s8, gap: space.s8 }, note: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target, paddingHorizontal: space.s16, paddingVertical: space.s8 }, pair: { flexDirection: 'row', gap: space.s12 }, label: z.label,
  reply: { marginTop: space.s20 }, fact: { marginTop: space.s16, paddingHorizontal: space.s16, paddingTop: space.s12, borderRadius: size.card, backgroundColor: c.stage }, source: { minHeight: size.target, justifyContent: 'center' },
  ask: { marginTop: space.s24, gap: space.s12 }, more: { marginTop: space.s8 }, items: { flexDirection: roomy ? 'column' : 'row', flexWrap: 'wrap', rowGap: space.s4 }, item: { flexBasis: roomy ? 'auto' : '50%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, bullet: { ...z.bullet, backgroundColor: c.soft },
  examples: { marginTop: space.s4 }, example: { minHeight: size.target, justifyContent: 'center' },
  fixed: { gap: space.s8 }, option: { minHeight: size.button, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s16, paddingVertical: space.s12, borderRadius: size.card, borderWidth: z.line, borderColor: c.line, backgroundColor: c.panel }, optionOn: { borderColor: c.action, backgroundColor: c.chosen }, dot: { ...z.tick, borderWidth: z.line, borderColor: c.soft }, dotOn: { borderWidth: z.dotOn, borderColor: c.action },
}));
