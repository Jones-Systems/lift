// Coach. Your side and Coach's side: what you said, and how things were, run down the colored half. What Coach says, and how things are
// now, stand on the other. It rises from the menu, so the page behind it is seen changing. In a workout it comes from the top instead.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, KeyboardAvoidingView, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { aboutStart } from '../../whole/areas/people/about';
import { differences, type Changed } from '../../whole/areas/people/changed';
import { replyAbout } from '../../whole/areas/body/heard';
import { answer, opening, sampleWords, type Answer, type Where } from '../../whole/areas/people/coachTalk';
import { Composer, Talking } from '../../whole/areas/people/Composer';
import { LogCard } from '../../whole/areas/people/LogCard';
import { pause, plural } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { lift } from '../shared/tokens';
import { Steady, Word } from './parts';
import { useSeam } from './Stand';
import { k, SAFE, sizes, tone } from './tokens';

type Link = NonNullable<Answer['links']>[number];
type Turn = { said?: string; a: Answer; context?: string; changed?: Changed | null; undone?: boolean };
/** A warning, or an answer with a way to get help in it, gets all the room there is. */
const helps = (a: Answer) => !!a.stop || !!a.asks || !!a.links?.some((x) => x.stop);
/** The talk so far, kept while the app is open. Undo never takes back what was said. */
const talks = new WeakMap<object, Turn[]>();
export const forgetTalk = (owner: object) => talks.delete(owner);

export function Coach({ above }: { /** Where the menu ends, so it stays in reach. */ above: number }) {
  const { s, set, change, undo, go, coach, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), { calm, roomy, short, narrow } = useLook(), { height } = useWindowDimensions(), { edge, gap, width } = useSeam(), [about, keepAbout] = mine('coach', aboutStart), side = Math.round(width * k.coachSide);
  const under = s.nav.covers.at(-1) ?? s.nav.stacks[s.nav.tab].at(-1)!, at: Where = { name: under.name, p: under.p }, high = at.name === 'workout';
  const [turns, setTurns] = useState<Turn[]>(() => { const first = opening(s, at); return [...(talks.get(coach) ?? []), { a: first, context: first.context }]; }), [all, setAll] = useState(false), [words, setWords] = useState(''), [talking, setTalking] = useState<'sample' | 'silent' | null>(null), scroll = useRef<ScrollView>(null), [come] = useState(() => new Animated.Value(0));
  useEffect(() => { talks.set(coach, turns); }, [coach, turns]);
  useEffect(() => { const run = Animated.timing(come, { toValue: 1, duration: calm ? 1 : motion.settle, useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, come]);
  const putBack = () => { undo(); setTurns((was) => { const last = was.findLastIndex((t) => t.changed && !t.undone); return was.map((t, i) => (i === last ? { ...t, undone: true } : t)); }); };
  const canUndo = !!s.notice?.before && turns.findLast((t) => t.changed)?.a.change?.[0] === s.notice.text;
  const say = (said: string) => {
    const a = answer(s, replyAbout(said, turns.at(-1)!.a.asks), at, about.notes), next: Turn = { said, a }; setWords(''); setTalking(null);
    if (a.undo) { if (canUndo) putBack(); else next.a = { text: 'There is nothing to put back.' }; }
    if (a.remember) keepAbout({ notes: [...about.notes.filter((x) => x !== a.remember), a.remember] });
    if (a.keep) set(a.keep);
    if (a.change) { next.changed = differences(s, a.change[1](s)); if (next.changed) { change(...a.change); if (a.show) { go(...a.show); coach(true); } } else next.a = { text: 'That changes nothing right now. What else would help?', picks: opening(s, at).picks }; }
    setTurns((was) => [...was, next]);
  };
  // A link can open Coach with words to begin with, or already listening.
  const begin = s.areas.coach?.begin as string | undefined, began = useRef(false);
  useEffect(() => { if (began.current || begin === undefined) return; began.current = true; keepAbout({ begin: undefined }); if (begin === 'talk') setTalking('sample'); else if (begin === 'silent') setTalking('silent'); else if (begin.length > 1) say(begin); });
  const follow = (link: Link) => { if (link.start) { coach(false); start(link.start); return; } if (link.pause) set((f) => pause(f, Date.now())); go(...link.to); };
  /** With little room, the way to get help stands at the foot, in view from the start, and the place to type moves up under the answer. */
  const pinned = (short || roomy) && !turns.at(-1)!.undone ? turns.at(-1)!.a.links?.find((x) => x.stop) : undefined, composer = <Composer testID="coach" label="Message Coach" placeholder="Ask Coach" value={words} onChange={setWords} onSend={say} onTalk={() => setTalking('sample')} />;
  /** With little room, the answers to a question about a sore leg stand at the foot, in view from the start. */ const replies = (short || roomy) && turns.at(-1)!.a.asks ? turns.at(-1)!.a.picks : undefined;
  const newest = turns.at(-1)!, older = turns.slice(0, -1).some((t) => t.said), shown = all ? turns : turns.slice(-1), last = turns.length - 1, close = high && short, foot = high ? 0 : above, room = height - SAFE.top - foot, most = Math.round(room * (talking || (short && (roomy || helps(newest.a))) ? 1 : high ? (roomy ? 1 : k.coachMost) : short || roomy ? 1 : k.coachTight)) + (high ? SAFE.top : 0);
  const back = (t: Turn, now: boolean) => (t.changed && now && canUndo && !t.undone ? <Button small kind="quiet" icon="undo-2" label="Undo" testID="undo" onPress={putBack} style={styles.start} /> : null);
  const mute = { left: edge }, one = (t: Turn, i: number) => { const now = all ? i === last : true, terse = close && !!t.changed, ways = now ? (t.undone ? opening(s, at) : t.a) : null;
    return <Arrive key={all ? i : last} fast rise={now ? 8 : 0}>
      <Pair side={side} left={roomy && short && t.changed ? null : t.said ? <Txt role="bodyStrong" testID="coach-said">{t.said}</Txt> : t.context ? <Txt role="bodyStrong">{t.context}</Txt> : null} tight={terse}>
        <View accessibilityLiveRegion="polite" testID={t.a.stop ? 'coach-stop' : undefined} style={styles.said}>{t.a.stop ? <Icon name="shield-check" tone={t.a.stop === 'now' ? 'stop' : 'care'} /> : null}<Txt role={short || roomy || t.a.stop || t.a.text.length > 90 ? 'bodyStrong' : 'sectionTitle'} tone={t.a.stop ? (t.a.stop === 'now' ? 'stop' : 'care') : 'ink'}>{t.undone ? 'Put back as it was.' : t.a.text}</Txt>{t.a.lines?.map((x) => <Txt key={x}>{x}</Txt>)}{roomy ? back(t, now) : null}</View></Pair>
      {t.changed && !t.undone ? <View testID="notice">{t.changed.rows.map((row) => <Was key={row.label} side={side} {...row} now={counted(row)} />)}</View> : null}
      <Pair side={side} tight>{roomy ? null : back(t, now)}
        {t.a.logs?.map((x) => <LogCard plain key={`${x.name}-${x.date}`} {...x} />)}
        {(replies ? undefined : ways?.picks)?.map((x) => <Tap key={x.say} testID={x.id ? `coach-pick-${x.id}` : undefined} label={[x.label, x.sub].filter(Boolean).join('. ')} onPress={() => say(x.say)} down={styles.down} style={styles.pick}>{x.id ? <Pic id={x.id} box={size.target} plain /> : null}<View style={styles.grow}><Txt role="bodyStrong" tone="action">{x.label}</Txt>{x.sub ? <Txt role="meta" tone="soft">{x.sub}</Txt> : null}</View></Tap>)}
        {now && ways?.links?.some((x) => x !== pinned) ? <View style={styles.links}>{ways.links.filter((x) => x !== pinned).map((x) => <Button key={x.label} small kind={x.stop ? 'stop' : 'quiet'} label={x.label} testID={`coach-link-${x.to[0]}`} onPress={() => follow(x)} style={styles.start} />)}</View> : null}</Pair>
    </Arrive>; };
  return <KeyboardAvoidingView pointerEvents="box-none" behavior={Platform.OS === 'ios' && !high ? 'padding' : undefined} keyboardVerticalOffset={-foot} style={[styles.over, { bottom: foot }, high && styles.overHigh]} /* The menu, and the page it changes, stay in reach. */ accessibilityViewIsModal={high} role="dialog" aria-modal={high} aria-label="Coach">
    <Animated.View testID="sheet" style={[styles.dock, lift.high, high ? styles.dockHigh : styles.dockLow, { maxHeight: most, opacity: come, transform: [{ translateY: come.interpolate({ inputRange: [0, 1], outputRange: [calm ? 0 : high ? -k.sheetRise : k.sheetRise, 0] }) }] }]}>
      <View style={[styles.inside, high ? styles.dockHigh : styles.dockLow]}>{roomy || talking ? null : <View pointerEvents="none" style={[styles.half, { width: side }]} />}
      <View style={[styles.head, { paddingLeft: edge }, high && styles.headHigh]}><View style={roomy ? styles.grow : { width: side - edge - space.s8 }}><Steady to={k.big}><Txt role="sectionTitle" accessibilityRole="header">Coach</Txt></Steady><Steady to={1.2}><Txt role="caption" accessibilityLabel="An AI, not a person">{roomy || narrow ? 'An AI' : 'An AI, not a person'}</Txt></Steady></View>
        {roomy ? null : <View style={styles.grow}><Word testID={older ? 'coach-earlier' : 'coach-about'} label={older ? (all ? 'Hide earlier' : 'Earlier') : 'About you'} spoken={older ? undefined : 'What Coach knows about you'} onPress={() => (older ? setAll(!all) : go('about-you'))} style={[styles.link, { paddingLeft: gap }]} /></View>}
        {roomy || older ? <IconButton bare icon="user-round" label="What Coach knows about you" testID="coach-about" onPress={() => go('about-you')} /> : null}<IconButton bare icon="x" label="Close Coach" testID="sheet-close" onPress={() => coach(false)} /></View>
      {talking ? <View style={styles.talk}><Talking testID="coach" sample={talking === 'silent' ? '' : sampleWords(s, at)} onSend={say} onClose={() => setTalking(null)} /></View> : <>
        <ScrollView ref={scroll} testID="coach" keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.turns} onContentSizeChange={() => { if (all) scroll.current?.scrollToEnd({ animated: !calm }); else scroll.current?.scrollTo({ y: 0, animated: false }); }}>
          {roomy && older ? <Word testID="coach-earlier" label={all ? 'Hide earlier' : 'Earlier'} onPress={() => setAll(!all)} style={mute} /> : null}
          {shown.map(one)}{pinned || replies ? <View style={{ paddingHorizontal: edge }}>{composer}</View> : null}
        </ScrollView>
        <View style={[styles.foot, { paddingHorizontal: edge }]}>{replies ? <View style={styles.replies}>{replies.map((x) => <Button key={x.say} small kind="quiet" label={x.label} onPress={() => say(x.say)} style={styles.reply} />)}</View> : pinned ? <Button kind="stop" label={pinned.label} testID={`coach-link-${pinned.to[0]}`} onPress={() => follow(pinned)} /> : composer}</View></>}</View>
    </Animated.View>
  </KeyboardAvoidingView>;
}
/** Yours on the left, Coach's on the right. With the largest words yours comes first, in the same color. */
function Pair({ side, left, children, tight }: { side: number; left?: ReactNode; children?: ReactNode; tight?: boolean }) {
  const styles = useStyles(), { roomy } = useLook(), { edge, gap } = useSeam();
  if (roomy) return <View style={{ paddingHorizontal: edge }}>{left ? <View style={[styles.mine, { marginHorizontal: -edge, paddingHorizontal: edge }]}>{left}</View> : null}{children}</View>;
  return <View style={[styles.row, tight ? null : styles.gapTop]}><View style={{ width: side, paddingLeft: edge, paddingRight: space.s8 }}>{left}</View><View style={[styles.grow, { paddingLeft: gap, paddingRight: edge }]}>{children}</View></View>;
}
/** One thing that changed: as it was on your side, as it is now on the other. */
/** A bare count says what it counts: "19 sets". */
const counted = ({ label, now }: { label: string; now: string }) => (/^\d+$/.test(now) && COUNTS[label] ? plural(Number(now), COUNTS[label]) : now), COUNTS: Record<string, string> = { Sets: 'set', Movements: 'movement' };
function Was({ side, label, was, now }: { side: number; label: string; was?: string; now: string }) {
  const styles = useStyles(), { roomy } = useLook(), { edge, gap } = useSeam();
  if (roomy) return <View accessible accessibilityLabel={`${label}: ${was ? `was ${was}, now ` : ''}${now}`} style={[styles.row, styles.wasWide, { paddingHorizontal: edge }]}><Txt>{label}</Txt>{was ? <><Txt tone="soft" digits>{was}</Txt><Icon name="arrow-right" tone="soft" box={size.iconSmall} /></> : null}<Txt role="bodyStrong" digits>{now}</Txt></View>;
  return <View accessible accessibilityLabel={`${label}: ${was ? `was ${was}, now ` : ''}${now}`} style={[styles.row, styles.was]}><View style={{ width: side, paddingLeft: edge, paddingRight: space.s8 }}><Txt role="meta">{label}</Txt>{was ? <Txt digits>{was}</Txt> : null}</View><View style={[styles.grow, { paddingLeft: gap, paddingRight: edge }]}><Txt role={was && now.length < 12 ? 'value' : 'bodyStrong'} digits>{now}</Txt></View></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  replies: { flexDirection: 'row', gap: space.s8 }, reply: { flexGrow: 1, flexShrink: 1, paddingHorizontal: space.s8 },
  over: { position: 'absolute', top: 0, left: 0, right: 0, justifyContent: 'flex-end' }, overHigh: { justifyContent: 'flex-start' }, grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, link: { alignSelf: 'flex-start' },
  dock: { backgroundColor: c.page }, inside: { overflow: 'hidden', flexShrink: 1 }, dockLow: sizes.sheet, dockHigh: sizes.block, half: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: tone.work },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: k.row, paddingRight: space.s8, paddingTop: space.s8, backgroundColor: roomy ? tone.work : undefined }, headHigh: { paddingTop: SAFE.top }, scroll: { flexGrow: 0, flexShrink: 1 }, turns: { paddingBottom: space.s12 },
  row: { flexDirection: 'row' }, gapTop: { paddingTop: space.s12 }, mine: { backgroundColor: tone.work, paddingBottom: space.s12, marginBottom: space.s12 }, said: { gap: space.s8, paddingBottom: space.s8 }, was: { alignItems: 'flex-end', paddingVertical: space.s4 }, wasWide: { flexWrap: 'wrap', alignItems: 'center', columnGap: space.s12 },
  pick: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s4 }, down: { backgroundColor: tone.control }, links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, paddingTop: space.s8 }, foot: { paddingTop: space.s8, paddingBottom: space.s12 }, talk: { paddingHorizontal: space.s12, paddingBottom: space.s12, flexShrink: 1 },
}));
