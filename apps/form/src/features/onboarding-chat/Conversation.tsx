// The conversation, set as a page rather than a stack of bubbles: what you said, what was understood from it, and one next
// question. Earlier turns stay above, for scrolling back to.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../variants/a/art';
import { t } from '../../variants/a/theme';
import { faceArt } from '../../variants/d/body/stillAssets';
import { k, skin, worldPalette } from '../../variants/d/tokens';
import { Link, Pebble, Pill, Push, Rise, RoundButton, Txt, useCalm } from '../../variants/d/ui';
import { factOf, type Note, type Session, type Turn } from './coach';
import { listen } from './listen';
import { NOTHING, TOPICS, topicsLeft, type Known } from './model';
import { Field, Lit, Meter } from './parts';
import { c, hue } from './tokens';

export function TopBar({ session, onBack, onAbout, top }: { session: Session; onBack?: () => void; onAbout: () => void; top: number }) {
  const left = topicsLeft(session.known).length, done = TOPICS.length - left;
  return (
    <View style={[s.bar, { paddingTop: top + t.space.s4 }]}>
      {onBack ? <RoundButton tone="quiet" icon="chevron-left" label="Back: take back my last answer" onPress={onBack} testID="on20-back" /> : <View style={s.barGap} />}
      <Pressable testID="on20-about" accessibilityRole="button" accessibilityLabel={`About you: what I’ve learned so far. ${done} of ${TOPICS.length} things covered`} onPress={onAbout} style={({ pressed }) => [s.about, pressed && s.pressed]}>
        <Meter done={done} of={TOPICS.length} /><Txt role="bodyStrong">About you</Txt>
      </Pressable>
    </View>
  );
}

/** What could be worth saying. Each line ticks itself off as it is heard. */
const PROMPTS: readonly (readonly [string, (x: Known) => boolean])[] = [
  ['What you’d like to do, or find easier', (x) => x.wants.length > 0],
  ['Anything that hurts, or is hard for you', (x) => x.sore.length + x.conditions.length + Object.values(x.limits).filter((l) => l && l.can !== 'fine').length > 0],
  ['Strength training you’ve done before', (x) => x.experience !== null],
  ['Where, when and with what you’d train', (x) => x.places.length + x.days.length + (x.gear?.length ?? 0) > 0],
];
export function Prompts({ draft }: { draft: string }) {
  const heard = useMemo(() => (draft.trim() ? listen(draft, 'open', NOTHING).known : NOTHING), [draft]);
  return (
    <View style={s.prompts}>
      {PROMPTS.map(([line, said]) => { const on = said(heard); return (
        <View key={line} style={s.prompt} accessible accessibilityLabel={`${line}${on ? ', heard' : ''}`}>
          <View style={[s.tick, on && s.tickOn]}>{on ? <Icon name="check" size={k.iconSmall} color={skin.onAction} /> : null}</View><Txt role="body" style={[s.fill, on ? null : s.soft]}>{line}</Txt>
        </View>
      ); })}
    </View>
  );
}

const MOST_NOTES = 5;
function Notes({ notes, onAbout }: { notes: readonly Note[]; onAbout: (id?: string) => void }) {
  if (!notes.length) return null;
  const shown = notes.length > MOST_NOTES + 1 ? notes.slice(0, MOST_NOTES) : notes;
  return (
    <View style={s.notes} testID="on20-notes">
      <Txt role="caption" style={s.soft}>I’ve noted</Txt>
      {shown.map((n, i) => (
        <Rise key={n.id} order={i}><Pressable testID={`on20-note-${n.id}`} accessibilityRole="button" accessibilityLabel={`${n.label}: ${n.value}. Change`} onPress={() => onAbout(n.id)} style={({ pressed }) => [s.note, pressed && s.faded]}>
          <Txt role="body" style={s.fill}><Txt role="body" style={s.soft}>{`${n.label}  `}</Txt><Txt role="bodyStrong">{n.value}</Txt></Txt><Icon name="chevron-right" size={k.iconSmall} color={skin.soft} />
        </Pressable></Rise>
      ))}
      {shown.length < notes.length ? <Link label={`And ${notes.length - shown.length} more`} onPress={() => onAbout()} testID="on20-more-notes" /> : null}
    </View>
  );
}

function Past({ turn }: { turn: Turn }) {
  return <View style={s.past}><Txt role="meta" style={s.soft}>{turn.asked.id === 'open' ? 'You began with' : turn.asked.line}</Txt><Lit words={turn.words} lights={turn.lights} /></View>;
}

/** Your last words. Tap them and they can be changed right there; everything is then understood again. */
function LastWords({ turn, onReword }: { turn: Turn; onReword: (words: string) => void }) {
  const [edit, setEdit] = useState<string | null>(null), [whole, setWhole] = useState(false), long = turn.words.length > 170;
  const fixed = turn.passed && turn.words === 'I’d rather not say';
  if (edit !== null) return (
    <View style={s.editing}>
      <Field testID="on20-reword" value={edit} onChange={setEdit} label="Change what you said" autoFocus onSubmit={() => { onReword(edit); setEdit(null); }} />
      <View style={s.editEnd}><Push small label="Done" onPress={() => { if (edit.trim() && edit !== turn.words) onReword(edit); setEdit(null); }} testID="on20-reword-done" /><Link label="Leave it" onPress={() => setEdit(null)} /></View>
    </View>
  );
  return (
    <View style={s.said}>
      <Txt role="caption" style={s.soft}>You said</Txt>
      <Pressable testID="on20-last-words" disabled={fixed} accessibilityRole={fixed ? undefined : 'button'} accessibilityLabel={`You said: ${turn.words}`} accessibilityHint={fixed ? undefined : 'Opens your words to change them'} onPress={() => setEdit(turn.words)}>
        <Lit words={turn.words} lights={turn.lights} lines={long && !whole ? c.wordsMost : undefined} />
      </Pressable>
      {long ? <Link label={whole ? 'Show less' : 'Show all of it'} onPress={() => setWhole(!whole)} expanded={whole} /> : null}
    </View>
  );
}

function FactNote({ id }: { id: NonNullable<Turn['fact']> }) {
  const fact = factOf(id);
  return <View style={s.fact} testID="on20-fact"><Txt role="body">{fact.line}</Txt><Pressable accessibilityRole="link" accessibilityLabel={`Source: ${fact.source}`} onPress={() => { void Linking.openURL(fact.url); }} style={({ pressed }) => [s.source, pressed && s.faded]}><Txt role="meta" style={s.link}>{fact.source}</Txt></Pressable></View>;
}

/** Questions about safety have fixed answers, chosen and then confirmed. */
function Fixed({ options, onAnswer }: { options: readonly string[]; onAnswer: (x: string) => void }) {
  const [at, setAt] = useState<string | null>(null);
  return (
    <View style={s.fixed} accessibilityRole="radiogroup">
      {options.map((o) => <Pressable key={o} testID={`on20-fixed-${options.indexOf(o)}`} accessibilityRole="radio" accessibilityState={{ checked: at === o }} onPress={() => setAt(o)} style={({ pressed }) => [s.option, at === o && s.optionOn, pressed && s.faded]}><View style={[s.dot, at === o && s.dotOn]} /><Txt role="bodyStrong" style={s.fill}>{o}</Txt></Pressable>)}
      <Push label="Confirm" disabled={!at} onPress={() => { if (at) onAnswer(at); }} testID="on20-fixed-confirm" style={s.confirm} />
    </View>
  );
}

export function Conversation({ session, draft, typing, onDraft, onFixed, onPass, onAbout, onReword, onHealth, onName, onUnits, onReview, onUrgent }: {
  session: Session; draft: string; /** The keyboard is up, so the question should stay in view. */ typing: boolean; onDraft: (x: string) => void; onFixed: (x: string) => void; onPass: () => void; onAbout: (id?: string) => void; onReword: (words: string) => void; onHealth: () => void; onName: (name: string) => void; onUnits: () => void; onReview: () => void; onUrgent: () => void;
}) {
  const calm = useCalm(), { turns, ask, known } = session, last = turns[turns.length - 1], scroll = useRef<ScrollView | null>(null), [from, setFrom] = useState(0), [question, setQuestion] = useState(0), [room, setRoom] = useState(0), placed = useRef(-1);
  // The newest turn starts at the top of the page; older ones are a scroll away. While you type, the question leads.
  const settle = (y: number) => scroll.current?.scrollTo({ y, animated: !calm && placed.current >= 0 });
  useEffect(() => { if (from && placed.current !== turns.length) { settle(from); placed.current = turns.length; } }, [from, turns.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (typing && question) settle(from + question - t.space.s12); }, [typing, room]); // eslint-disable-line react-hooks/exhaustive-deps
  const [name, setName] = useState(known.name);
  useEffect(() => setName(known.name), [known.name]);
  if (ask.id === 'open' && !last) return (
    <ScrollView style={s.fill} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} testID="on20-open">
      <View style={s.hello}>
        <Pebble size={k.coachBig} seed={1} color={worldPalette.sun.sky[1]}><Image source={faceArt} style={s.bigFace} accessible={false} /></Pebble>
        <View style={s.fill}>
          <View style={s.nameRow}><Txt role="pageTitle">Hello,</Txt><View style={s.name}><Field role="pageTitle" value={name} onChange={setName} onBlur={() => onName(name)} onSubmit={() => onName(name)} label="Your name" testID="on20-name" /></View></View>
          <Txt role="meta" style={s.soft}>{known.nameFrom && known.nameFrom !== 'said' ? `Your name came from ${known.nameFrom}. Tap it to change it.` : 'Tap your name to change it.'}</Txt>
        </View>
      </View>
      <Txt role="body" style={s.intro}>I’m your coach, an AI one. Tell me what you can, and I’ll ask about the rest.</Txt>
      <Txt role="sectionTitle" accessibilityRole="header" testID="on20-question">{ask.line}</Txt>
      <Txt role="body" style={s.soft}>You can talk or type, in any order. It helps to mention:</Txt>
      <Prompts draft={draft} />
    </ScrollView>
  );
  return (
    <ScrollView ref={scroll} style={s.fill} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} onLayout={(e) => setRoom(e.nativeEvent.layout.height)} testID="on20-conversation">
      {turns.slice(0, -1).map((turn) => <Past key={turn.id} turn={turn} />)}
      <View onLayout={(e) => setFrom(e.nativeEvent.layout.y)} style={{ minHeight: room - t.space.s24 }}>
        {last ? (
          <>
            <LastWords key={`${last.id}:${last.words}`} turn={last} onReword={onReword} />
            <Notes key={`n${last.id}:${last.words}`} notes={last.notes} onAbout={onAbout} />
            <View style={s.coach} accessibilityLiveRegion="polite">
              <Pebble size={c.face} seed={1} color={worldPalette.sun.sky[1]}><Image source={faceArt} style={s.face} accessible={false} /></Pebble>
              <Txt role="body" style={s.fill} testID="on20-reply">{last.reply}</Txt>
            </View>
            {last.fact ? <FactNote id={last.fact} /> : null}
          </>
        ) : null}
        <View onLayout={(e) => setQuestion(e.nativeEvent.layout.y)} style={s.ask}>
          {session.done ? (
            <>
              <Txt role="sectionTitle" accessibilityRole="header" testID="on20-question">{known.name ? `Thank you, ${known.name}. That’s everything I need.` : 'Thank you. That’s everything I need.'}</Txt>
              <Txt role="body" style={s.soft}>Before I make your plan, please check what I’ve understood about your health and how you move.</Txt>
              <Push label="Check it with me" onPress={onReview} style={s.confirm} testID="on20-review" />
            </>
          ) : (
            <>
              <Txt role="sectionTitle" accessibilityRole="header" testID="on20-question">{ask.line}</Txt>
              {ask.items ? <View style={s.items}>{ask.items.map((x) => <View key={x} style={s.item}><View style={s.bullet} /><Txt role="body" style={s.fill}>{x}</Txt></View>)}</View> : null}
              <Txt role="body" style={s.soft}>{ask.why}</Txt>
              {ask.id === 'numbers' ? <Push tone="quiet" label="Use Apple Health" onPress={onHealth} style={s.confirm} testID="on20-health" /> : null}
              {ask.id === 'numbers' ? <View style={s.units}><Txt role="meta" style={s.soft}>I’ll read weight in</Txt><Pill label="Pounds" selected={session.units === 'lb'} onPress={() => { if (session.units !== 'lb') onUnits(); }} /><Pill label="Kilos" selected={session.units === 'kg'} onPress={() => { if (session.units !== 'kg') onUnits(); }} testID="on20-kilos" /></View> : null}
              {ask.fixed ? <Fixed key={`${turns.length}`} options={ask.fixed} onAnswer={onFixed} /> : null}
              {!ask.fixed && ask.examples.length ? (
                <View style={s.examples}><Txt role="caption" style={s.soft}>You could say</Txt>{ask.examples.map((x) => <Pressable key={x} testID={`on20-example-${ask.examples.indexOf(x)}`} accessibilityRole="button" accessibilityLabel={`Put “${x}” in the box`} onPress={() => onDraft(x)} style={({ pressed }) => [s.example, pressed && s.faded]}><Txt role="body" style={s.link}>{`“${x}”`}</Txt></Pressable>)}</View>
              ) : null}
              {ask.id === 'worse' || ask.id === 'cleared' || ask.id === 'health' ? <Link label="When to get help now" onPress={onUrgent} testID="on20-urgent-open" /> : null}
              {ask.canPass ? <Link label="I’d rather not say" onPress={onPass} testID="on20-pass" /> : null}
            </>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, soft: { color: skin.soft }, link: { color: skin.action }, faded: { opacity: k.faded }, pressed: { transform: [{ scale: k.pressed }] },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: t.space.s16, paddingBottom: t.space.s8, backgroundColor: skin.panel }, barGap: { width: k.play }, about: { minHeight: k.play, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s8, paddingHorizontal: t.space.s16, borderRadius: k.radius, backgroundColor: skin.quiet },
  page: { paddingHorizontal: k.gutter, paddingBottom: t.space.s24 }, hello: { flexDirection: 'row', alignItems: 'center', gap: t.space.s16, marginTop: t.space.s8 }, bigFace: { width: k.coachFace, height: k.coachFace }, nameRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space.s8 }, name: { flexGrow: 1, flexBasis: k.thumb, borderBottomWidth: c.underline, borderBottomColor: skin.quietLip }, intro: { marginTop: t.space.s16, marginBottom: t.space.s16 },
  prompts: { marginTop: t.space.s12, gap: t.space.s12 }, prompt: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12 }, tick: { width: c.tick, height: c.tick, borderRadius: k.radius, borderWidth: c.line, borderColor: skin.soft, alignItems: 'center', justifyContent: 'center' }, tickOn: { backgroundColor: skin.action, borderColor: skin.action },
  past: { gap: t.space.s2, paddingVertical: t.space.s12, borderBottomWidth: c.rule, borderBottomColor: skin.line }, said: { gap: t.space.s2, paddingTop: t.space.s12 }, editing: { marginTop: t.space.s12, backgroundColor: hue.field, borderRadius: t.space.s16, borderWidth: c.heavy, borderColor: skin.action, padding: t.space.s16, gap: t.space.s12 }, editEnd: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s20 },
  notes: { marginTop: t.space.s14 }, note: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: k.play, paddingVertical: t.space.s8, borderBottomWidth: c.rule, borderBottomColor: skin.line },
  coach: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, marginTop: t.space.s16 }, face: { width: c.faceArt, height: c.faceArt }, fact: { marginTop: t.space.s12, paddingHorizontal: t.space.s16, paddingTop: t.space.s12, borderRadius: k.blob, backgroundColor: skin.quiet }, source: { minHeight: k.play, justifyContent: 'center' },
  ask: { marginTop: t.space.s20, gap: t.space.s8 }, items: { flexDirection: 'row', flexWrap: 'wrap', rowGap: t.space.s4 }, item: { flexBasis: '50%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: t.space.s8 }, bullet: { width: k.pageDot, height: k.pageDot, borderRadius: k.radius, backgroundColor: skin.quietLip },
  units: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s8 }, examples: { marginTop: t.space.s4 }, example: { minHeight: k.play, justifyContent: 'center' },
  fixed: { gap: t.space.s8, marginTop: t.space.s4 }, option: { minHeight: k.button, flexDirection: 'row', alignItems: 'center', gap: t.space.s12, paddingHorizontal: t.space.s16, paddingVertical: t.space.s8, borderRadius: k.blob, borderWidth: c.line, borderColor: skin.quietLip, backgroundColor: hue.field }, optionOn: { borderColor: skin.action, backgroundColor: skin.quiet }, dot: { width: c.tick, height: c.tick, borderRadius: k.radius, borderWidth: c.line, borderColor: skin.soft }, dotOn: { borderWidth: c.gap, borderColor: skin.action }, confirm: { marginTop: t.space.s8 },
});
