// Coach, over the lower part of any page. It reads like a conversation in print: your words set to the right, Coach's in larger type, and
// what it can do next as words to tap. What it changes shows in the page above, with Undo.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { aboutStart } from '../../whole/areas/people/about';
import { differences, type Changed } from '../../whole/areas/people/changed';
import { replyAbout } from '../../whole/areas/body/heard';
import { answer, opening, sampleWords, type Answer, type Where } from '../../whole/areas/people/coachTalk';
import { longDay, shortDate } from '../../whole/core/dates';
import { nameOf, pause } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { Arrive, Field, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { withHelp, yesNo } from '../shared/care';
import { Act, Link, Links, Row, Rule, Serif, SetTable, useGutter } from './parts';
import { clear, hair, k, line, rail } from './tokens';

type Turn = { said?: string; a: Answer; changed?: Changed | null; undone?: boolean };
/** What was said so far, while the app is open. Undo never takes it back. */
const talks = new WeakMap<object, Turn[]>();
export function Coach() {
  const { s, set, change, undo, go, coach, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), edge = useGutter(), { bottom } = useSpot(), { height } = useWindowDimensions(), { calm, short, roomy } = useLook(), [about, keepAbout] = mine('coach', aboutStart), under = s.nav.covers.at(-1) ?? s.nav.stacks[s.nav.tab].at(-1)!, at: Where = { name: under.name === 'ready' ? 'day' : under.name, p: under.p };
  const [turns, setTurns] = useState<Turn[]>(() => [...(talks.get(coach) ?? []), { a: opening(s, at) }]), [words, setWords] = useState(''), [talking, setTalking] = useState(false), scroll = useRef<ScrollView>(null), asked = useRef(0), newest = turns.at(-1)!, urgent = newest.a.links?.filter((x) => x.stop) ?? [], /** With little room, the answers stand at the foot, in view from the start. */ asks = newest.a.asks && (short || roomy) ? newest.a.picks!.map((x) => ({ say: x.say, word: x.label })) : urgent.length ? yesNo((newest.a.picks ?? []).map((x) => x.say)) : null, first = turns.length < 2, most = Math.round(height * (short || roomy ? 0.82 : 0.62));
  useEffect(() => { talks.set(coach, turns.filter((t) => t.said)); }, [coach, turns]);
  const putBack = () => { undo(); setTurns((was) => { const last = was.findLastIndex((t) => t.changed && !t.undone); return was.map((t, i) => (i === last ? { ...t, undone: true } : t)); }); }, canUndo = !!s.notice?.before && turns.findLast((t) => t.changed)?.a.change?.[0] === s.notice.text;
  const say = (said: string) => {
    if (!said.trim()) return; const a = withHelp(said, answer(s, replyAbout(said, newest.a.asks), at, about.notes)), next: Turn = { said, a }; setWords(''); setTalking(false);
    if (a.undo) { if (canUndo) putBack(); else next.a = { text: 'There is nothing to put back.' }; }
    if (a.remember) keepAbout({ notes: [...about.notes.filter((x) => x !== a.remember), a.remember] });
    if (a.keep) set(a.keep);
    if (a.change) { next.changed = differences(s, a.change[1](s)); if (next.changed) { change(...a.change); if (a.show) { go(...a.show); coach(true); } } else next.a = { text: 'That changes nothing right now. What else would help?', picks: opening(s, at).picks }; }
    setTurns((was) => [...was, next]);
  };
  const begin = s.areas.coach?.begin as string | undefined, began = useRef(false);
  useEffect(() => { if (began.current || begin === undefined) return; began.current = true; keepAbout({ begin: undefined }); if (begin === 'talk' || begin === 'silent') setTalking(true); else if (begin.length > 1) say(begin); });
  const follow = (link: NonNullable<Answer['links']>[number]) => { if (link.start) { coach(false); start(link.start); return; } if (link.pause) set((f) => pause(f, Date.now())); go(...link.to); };
  return <View testID="coach" style={[styles.all, first && !talking ? { maxHeight: most } : { height: most }]}>
    <View style={[styles.head, { paddingLeft: edge }]}><View style={styles.grow}><Txt role="bodyStrong" accessibilityRole="header">Coach</Txt><Txt role="caption" tone="soft">An AI, not a person</Txt></View><Link testID="coach-about" label={roomy ? 'You' : 'What it knows'} spoken="What Coach knows about you" onPress={() => go('about-you')} /><IconButton bare icon="x" label="Close Coach" testID="sheet-close" onPress={() => coach(false)} /></View>
    {talking ? <Talking sample={begin === 'silent' ? '' : sampleWords(s, at)} onSend={say} onType={() => setTalking(false)} /> : <>
      <ScrollView ref={scroll} style={first ? styles.fits : styles.grow} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.talk, { paddingHorizontal: edge }]} onContentSizeChange={() => { if (!first) scroll.current?.scrollTo({ y: asked.current, animated: !calm }); }}>
        {turns.map((t, i) => { const now = i === turns.length - 1, { a } = t; return <View key={i} style={styles.turn} onLayout={(e) => { if (now) { asked.current = Math.max(0, e.nativeEvent.layout.y - space.s8); if (!first) scroll.current?.scrollTo({ y: asked.current, animated: !calm }); } }}>{t.said ? <View style={styles.you}><Txt>{t.said}</Txt></View> : null}
          <Arrive fast rise={6} style={styles.reply}>{a.stop ? <View testID="coach-stop" style={[styles.stop, a.stop === 'see' && styles.see]}><Serif as="name" tone={a.stop === 'now' ? 'stop' : 'care'}>{a.text}</Serif></View> : <Serif as={a.text.length > 130 || short ? 'step' : 'cue'} cap={1.4} accessibilityLiveRegion="polite">{a.text}</Serif>}
            {a.lines?.map((x) => <Txt key={x} style={styles.lineOf}>{x}</Txt>)}
            {a.logs?.map((log) => <View key={`${log.name}${log.date}`} style={styles.log}><Txt role="bodyStrong">{`${longDay(log.date)}, ${shortDate(log.date)}`}</Txt>{log.moves.map((m, n) => <View key={`${m.id}${n}`}><Txt tone="soft">{nameOf(m.id)}</Txt><SetTable id={m.id} sets={m.sets} /></View>)}</View>)}
            {t.changed ? <View style={styles.changed}><Txt role="bodyStrong">{t.undone ? 'Put back as it was' : t.changed.title}</Txt>{t.undone ? null : t.changed.rows.map((r) => <View key={r.label} accessible accessibilityLabel={`${r.label}: ${r.was ? `was ${r.was}, now ` : ''}${r.now}`} style={styles.diff}><Txt role="meta" tone="soft">{r.label}</Txt>{r.was ? <Txt tone="soft" digits style={styles.was}>{r.was}</Txt> : null}<Txt role="bodyStrong" digits>{r.now}</Txt></View>)}{now && canUndo && !t.undone ? <Link testID="coach-undo" label="Put it back" onPress={putBack} /> : null}</View> : null}
            {now && !asks ? <Ways a={t.undone ? opening(s, at) : a} onSay={say} onGo={follow} /> : null}</Arrive></View>; })}</ScrollView>
      {urgent.length ? <View style={[styles.urgent, { paddingHorizontal: edge }]}>{urgent.map((x) => <Act key={x.label} kind="stop" label={x.label} testID={`coach-link-${x.to[0]}`} onPress={() => follow(x)} />)}</View> : null}
      <View style={[styles.foot, newest.a.asks && styles.answers, { paddingHorizontal: edge, paddingBottom: bottom + space.s4 }]}>{asks ? asks.map((x) => <Act key={x.word} fill={!newest.a.asks} kind="line" label={x.word} spoken={x.say} testID={`coach-${x.word.toLowerCase().replace(' ', '-')}`} onPress={() => say(x.say)} style={newest.a.asks ? styles.answer : undefined} />) : <><View style={styles.grow}><Field hideLabel label="Tell Coach" placeholder={roomy ? 'Type' : 'Ask, or say what to change'} value={words} onChangeText={setWords} onSubmitEditing={() => say(words)} testID="coach-input" style={styles.input} /></View>{words.trim() ? <Link testID="coach-send" label="Send" onPress={() => say(words)} /> : <Link testID="coach-mic" label="Talk" onPress={() => setTalking(true)} />}</>}</View></>}</View>;
}
function Ways({ a, onSay, onGo }: { a: Answer; onSay: (words: string) => void; onGo: (link: NonNullable<Answer['links']>[number]) => void }) {
  const pictures = a.picks?.some((x) => x.id), links = (a.links ?? []).filter((x) => !x.stop), styles = useStyles();
  return <>{a.picks?.length ? pictures ? <View><Rule ink />{a.picks.map((x) => <Row key={x.say} testID={x.id ? `coach-pick-${x.id}` : undefined} left={x.id ? <Pic id={x.id} box={k.pic} playing={false} plain /> : undefined} title={x.label} sub={x.sub} onPress={() => onSay(x.say)} />)}</View> : <View style={styles.picks}>{a.picks.map((x, i) => <Tap key={x.say} testID={`say-${i}`} label={x.label} onPress={() => onSay(x.say)} style={styles.pick}><Txt role="bodyStrong" tone="action">{x.label}</Txt></Tap>)}</View> : null}{links.length ? <Links>{links.map((x) => <Link key={x.label} label={x.label} testID={`coach-link-${x.to[0]}`} onPress={() => onGo(x)} />)}</Links> : null}</>;
}
/** Talking: a line that moves with the voice, and the words as they arrive, large. They can be fixed before they go. Sample words; nothing is recorded. */
export function Talking({ sample, onSend, onType }: { sample: string; onSend: (words: string) => void; onType: () => void }) {
  const styles = useStyles(), edge = useGutter(), { bottom } = useSpot(), { calm } = useLook(), all = sample.split(' ').filter(Boolean), [n, setN] = useState(0), [beat, setBeat] = useState(0), [text, setText] = useState<string | null>(null), full = all.length > 0 && n >= all.length, heard = text ?? all.slice(0, n).join(' '), silent = !all.length && beat > 30;
  useEffect(() => { if (full) return undefined; const timer = setInterval(() => setN((x) => Math.min(all.length, x + 1)), 420); return () => clearInterval(timer); }, [all.length, full]);
  useEffect(() => { if (full) return undefined; const timer = setInterval(() => setBeat((x) => x + 1), 90); return () => clearInterval(timer); }, [full]);
  const loud = n > 0 && !full && !calm;
  return <View testID="coach-talking" style={[styles.speak, { paddingHorizontal: edge, paddingBottom: bottom + space.s8 }]}><View style={styles.grow}><Txt tone={silent ? 'care' : 'soft'} accessibilityLiveRegion="polite">{silent ? 'We hear nothing. Hold the phone closer.' : full ? 'Tap the words to fix them.' : n ? 'We can hear you.' : 'Listening.'}</Txt>{full ? <Field hideLabel multiline label="What you said" value={heard} onChangeText={setText} testID="coach-words" style={styles.input} /> : <Serif as="lead" cap={1.3}>{heard || ' '}</Serif>}</View>
    <View aria-hidden style={styles.wave}>{Array.from({ length: 40 }, (_, i) => <View key={i} style={[styles.bar, { height: loud ? line.mid + Math.abs(Math.sin(beat * 0.7 + i * 0.9) * Math.sin(beat * 0.23 + i * 0.31)) * (k.wave - line.mid) : line.mid }]} />)}</View>
    <Txt role="caption" tone="soft">Sample words. Nothing is recorded.</Txt><View style={styles.sends}><Act fill kind="line" testID="coach-type" label="Type" onPress={onType} />{full && heard.trim() ? <Act fill testID="coach-heard" label="Send" onPress={() => onSend(heard)} /> : null}</View></View>;
}
const useStyles = makeStyles(({ c }) => ({
  all: { maxHeight: '100%' as const }, fits: { flexGrow: 0, flexShrink: 1 }, grow: { flex: 1, minWidth: 0 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingRight: space.s8, paddingTop: space.s8 }, talk: { paddingVertical: space.s12, gap: space.s24, flexGrow: 1 }, turn: { gap: space.s16 }, reply: { gap: space.s8 },
  you: { alignSelf: 'flex-end', maxWidth: '82%' as const, borderRightWidth: line.heavy, borderRightColor: c.action, paddingRight: space.s12 }, lineOf: { borderLeftWidth: line.thin, borderLeftColor: rail, paddingLeft: space.s12 }, log: { borderTopWidth: line.thin, borderTopColor: rail, paddingTop: space.s8 }, stop: { borderLeftWidth: line.heavy, borderLeftColor: c.stop, paddingLeft: space.s12 }, see: { borderLeftColor: c.care },
  changed: { borderTopWidth: line.thin, borderTopColor: c.ink, paddingTop: space.s8 }, diff: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' as const, columnGap: space.s8 }, was: { textDecorationLine: 'line-through' as const }, picks: { borderTopWidth: line.thin, borderTopColor: hair }, pick: { minHeight: k.small, justifyContent: 'center', borderBottomWidth: line.thin, borderBottomColor: hair, paddingVertical: space.s8 },
  answers: { gap: space.s8 }, answer: { flexGrow: 1, flexShrink: 1, paddingHorizontal: space.s8 }, urgent: { gap: space.s8, paddingTop: space.s8 }, foot: { flexDirection: 'row', alignItems: 'center', gap: space.s16, paddingTop: space.s8 }, input: { backgroundColor: clear, borderWidth: 0, borderBottomWidth: line.mid, borderColor: c.ink, borderRadius: 0, paddingHorizontal: 0 },
  speak: { flex: 1, paddingTop: space.s16, gap: space.s12 }, wave: { height: k.wave, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, bar: { width: line.mid, backgroundColor: c.action }, sends: { flexDirection: 'row', gap: space.s12 },
}));
