// Coach, the AI. It docks over whatever is on screen without dimming it, so a change is seen as it happens: at the bottom on
// most screens, and at the top during a workout, where the set and the weight are at the bottom.
import { useEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { L } from '../../../variants/a/theme';
import { pause } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import { Arrive, Button, Chip, Chips, Icon, IconButton, Row, Rows, Txt } from '../../kit';
import { makeStyles, motion, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { useRoom } from '../../place';
import { asksToReport, ReportIcon, ReportLine, useReport } from '../../report/in-place/start';
import { aboutStart } from './about';
import { differences, type Changed } from './changed';
import { answer, opening, sampleWords, type Answer, type Where } from './coachTalk';
import { Composer, Talking } from './Composer';
import { CoachMark } from './Face';
import { LogCard } from './LogCard';
import { sizes } from './tokens';

type Link = NonNullable<Answer['links']>[number];
type Turn = { said?: string; a: Answer; context?: string; changed?: Changed | null; undone?: boolean };
/** A warning, or an answer with a way to get help in it. On a small phone, or with the largest text, it gets the whole panel, so the way is in sight. */
const helps = (a: Answer) => !!a.stop || !!a.links?.some((x) => x.stop);
/** The talk so far, kept while the app is open. It is not one of the facts, so Undo never takes back what was said. */
const talks = new WeakMap<object, Turn[]>();
export const forgetTalk = (owner: object) => talks.delete(owner);
export const talkWith = (owner: object): readonly Turn[] => talks.get(owner) ?? [];

export function Coach() {
  const { s, set, change, undo, go, coach, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), { calm, roomy, narrow, short } = useLook(), height = useWindowDimensions().height - useRoom(), report = useReport(), [about, keepAbout] = mine('coach', aboutStart);
  const under = s.nav.covers.at(-1) ?? s.nav.stacks[s.nav.tab].at(-1)!, at: Where = { name: under.name, p: under.p }, high = at.name === 'workout';
  const [turns, setTurns] = useState<Turn[]>(() => { const first = opening(s, at); return [...(talks.get(coach) ?? []), { a: first, context: first.context }]; }), [all, setAll] = useState(false), [words, setWords] = useState(''), [talking, setTalking] = useState<'sample' | 'silent' | null>(null), scroll = useRef<ScrollView>(null), [come] = useState(() => new Animated.Value(0));
  useEffect(() => { talks.set(coach, turns); }, [coach, turns]);
  useEffect(() => { const run = Animated.timing(come, { toValue: 1, duration: motion.settle, useNativeDriver: false }); run.start(); return () => run.stop(); }, [come]);
  const putBack = () => { undo(); setTurns((was) => { const last = was.findLastIndex((t) => t.changed && !t.undone); return was.map((t, i) => (i === last ? { ...t, undone: true } : t)); }); };
  const canUndo = !!s.notice?.before && turns.findLast((t) => t.changed)?.a.change?.[0] === s.notice.text;
  // Someone who only opened Coach to report something wants the screen under it. After a talk, Coach may be the problem.
  const from = turns.some((t) => t.said) ? 'here' : 'under';
  const say = (said: string) => {
    if (report && asksToReport(said)) { setWords(''); setTalking(null); report.start(from); return; }
    const a = answer(s, said, at, about.notes), next: Turn = { said, a }; setWords(''); setTalking(null);
    if (a.undo) { if (canUndo) putBack(); else next.a = { text: 'There is nothing to put back.' }; }
    if (a.remember) keepAbout({ notes: [...about.notes.filter((x) => x !== a.remember), a.remember] });
    if (a.keep) set(a.keep);
    if (a.change) { next.changed = differences(s, a.change[1](s)); if (next.changed) { change(...a.change); if (a.show) { go(...a.show); coach(true); } } else next.a = { text: 'That changes nothing right now. What else would help?', picks: opening(s, at).picks }; }
    setTurns((was) => [...was, next]);
  };
  // A link can open Coach with words to begin with, or already listening.
  const begin = s.areas.coach?.begin as string | undefined, began = useRef(false);
  useEffect(() => { if (began.current || begin === undefined) return; began.current = true; keepAbout({ begin: undefined }); if (begin === 'talk') setTalking('sample'); else if (begin === 'silent') setTalking('silent'); else if (begin.length > 1) say(begin); });
  // On a small phone in a workout there is only room for what changed and the way back.
  const tight = high && short, newest = turns.at(-1)!, earlier = turns.slice(0, -1).some((t) => t.said) ? <Button small kind="plain" icon={all ? 'chevron-down' : 'chevron-up'} testID="coach-earlier" label={all ? 'Hide earlier' : 'Earlier'} onPress={() => setAll(!all)} style={styles.earlier} /> : null;
  // The largest text leaves no room for it after the words, so the way to get help takes the foot, and typing follows the answers.
  const pinned = short && roomy ? newest.a.links?.find((x) => x.stop) : undefined, composer = <Composer testID="coach" label="Message Coach" placeholder="Ask Coach" value={words} onChange={setWords} onSend={say} onTalk={() => setTalking('sample')} />;
  const follow = (link: Link) => { if (link.start) { coach(false); start(link.start); return; } if (link.pause) set((f) => pause(f, Date.now())); go(...link.to); };
  const shown = all ? turns : turns.slice(-1), last = turns.length - 1, away = calm ? 0 : high ? -260 : 260, room = height - L.viewport.safeTop - L.viewport.safeBottom;
  return <KeyboardAvoidingView pointerEvents="box-none" behavior={Platform.OS === 'ios' && !high ? 'padding' : undefined} style={[styles.over, high && styles.overHigh]} accessibilityViewIsModal role="dialog" aria-modal aria-label="Coach">
    <Animated.View testID="sheet" style={[styles.dock, high ? styles.dockHigh : styles.dockLow, { maxHeight: Math.round(room * (talking || ((short || roomy) && helps(newest.a)) || (short && roomy && newest.changed) ? 1 : high ? (short ? (roomy ? 0.86 : 0.7) : 0.62) : roomy || short ? 0.78 : 0.66)) + L.viewport.safeBottom, opacity: calm ? come : 1, transform: [{ translateY: come.interpolate({ inputRange: [0, 1], outputRange: [away, 0] }) }] }]}>
      <View style={styles.head}>{report && narrow && roomy ? null : <CoachMark />}<View style={styles.grow}><Txt role="bodyStrong" accessibilityRole="header">Coach</Txt><Txt role="caption" tone="soft" accessibilityLabel="An AI, not a person">{roomy || (report && narrow) ? 'An AI' : 'An AI, not a person'}</Txt></View>{roomy || narrow || (report && short) ? <IconButton icon="user-round" label="What Coach knows about you" testID="coach-about" onPress={() => go('about-you')} /> : <Button small kind="quiet" label="About you" testID="coach-about" onPress={() => go('about-you')} />}<ReportIcon tight from={from} /><IconButton icon="x" label="Close Coach" testID="sheet-close" onPress={() => coach(false)} /></View>
      {talking ? <View style={styles.talk}><Talking testID="coach" sample={talking === 'silent' ? '' : sampleWords(s, at)} onSend={say} onClose={() => setTalking(null)} /></View> : <>
        <ScrollView ref={scroll} testID="coach" keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.turns} onContentSizeChange={() => { if (all) scroll.current?.scrollToEnd({ animated: !calm }); else scroll.current?.scrollTo({ y: 0, animated: false }); }}>
          {all ? earlier : null}
          {shown.map((t, i) => { const now = all ? i === last : true; return <Arrive key={all ? i : last} fast rise={now ? 8 : 0} style={styles.turn}>
            {t.said && (all || !(tight && t.changed) && !(short && helps(t.a))) ? <View style={styles.saidRow}>{all || tight ? null : earlier}<View style={styles.mine}><Txt>{t.said}</Txt></View></View> : t.context ? <Txt role="meta" tone="soft">{t.context}</Txt> : null}
            <View accessibilityLiveRegion="polite"><Said a={t.a} /></View>
            {t.changed ? <ChangedCard changed={t.changed} undone={t.undone} onUndo={now && canUndo && !t.undone ? putBack : undefined} /> : null}
            {t.a.logs?.map((x) => <LogCard key={`${x.name}-${x.date}`} {...x} />)}
            {now ? <Ways a={t.undone ? opening(s, at) : t.a} onSay={say} without={pinned} onGo={follow} /> : null}
            {!all && (tight || (short && helps(t.a)) || !t.said) ? earlier : null}
          </Arrive>; })}
          <ReportLine from={from} />
          {pinned ? composer : null}
        </ScrollView>
        <View style={styles.foot}>{pinned ? <Button small kind="stop" label={pinned.label} testID={`coach-link-${pinned.to[0]}`} onPress={() => follow(pinned)} /> : composer}</View>
      </>}
    </Animated.View>
  </KeyboardAvoidingView>;
}
/** Coach's words. A warning is set apart from everything else Coach says. */
function Said({ a }: { a: Answer }) {
  const styles = useStyles();
  if (a.stop) return <View testID="coach-stop" style={[styles.stop, a.stop === 'see' && styles.see]}><Icon name="shield-check" tone={a.stop === 'now' ? 'stop' : 'care'} /><Txt role="bodyStrong" tone={a.stop === 'now' ? 'stop' : 'care'} style={styles.grow}>{a.text}</Txt></View>;
  return <><Txt role="bodyStrong">{a.text}</Txt>{a.lines?.length ? <View style={styles.list}>{a.lines.map((x) => <View key={x} style={styles.item}><View style={styles.bullet} /><Txt style={styles.grow}>{x}</Txt></View>)}</View> : null}</>;
}
/** What changed, before and after, with the way to put it back. */
function ChangedCard({ changed, undone, onUndo }: { changed: Changed; undone?: boolean; onUndo?: () => void }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View testID="notice" style={[styles.changed, undone && styles.undone]}>
    <View style={styles.changedHead}><Icon name={undone ? 'undo-2' : 'circle-check'} tone={undone ? 'soft' : 'action'} /><Txt role="bodyStrong" style={roomy ? styles.changedName : styles.grow}>{undone ? 'Put back as it was' : changed.title}</Txt>{onUndo ? <Button small kind="quiet" icon="undo-2" label="Undo" testID="undo" onPress={onUndo} style={styles.light} /> : null}</View>
    {undone ? null : changed.rows.map((row) => <View key={row.label} accessible accessibilityLabel={`${row.label}: ${row.was ? `was ${row.was}, now ` : ''}${row.now}`} style={[styles.change, roomy && styles.changeTall]}><Txt role="meta" tone="soft" style={roomy ? undefined : sizes.diffLabel}>{row.label}</Txt><View style={styles.values}>{row.was ? <><Txt tone="soft" digits style={styles.was}>{row.was}</Txt><Icon name="arrow-right" tone="soft" box={size.iconSmall} /></> : null}<Txt role="bodyStrong" digits style={styles.now}>{row.now}</Txt></View></View>)}
  </View>;
}
/** Answers to tap. Movements come with their picture. Typing and talking stay open below. */
function Ways({ a, without, onSay, onGo }: { a: Answer; /** Shown somewhere else already. */ without?: Link; onSay: (words: string) => void; onGo: (link: Link) => void }) {
  const styles = useStyles(), pictures = a.picks?.some((x) => x.id), links = (a.links ?? []).filter((x) => x !== without);
  return <>{a.picks?.length ? pictures ? <Rows label="Answers">{a.picks.map((x) => <Row key={x.say} testID={x.id ? `coach-pick-${x.id}` : undefined} left={x.id ? <Pic id={x.id} box={size.target} /> : undefined} title={x.label} sub={x.sub} plain onPress={() => onSay(x.say)} />)}</Rows> : <Chips label="Answers">{a.picks.map((x) => <Chip key={x.say} label={x.label} onPress={() => onSay(x.say)} />)}</Chips> : null}
    {links.length ? <View style={styles.links}>{links.map((x) => <Button key={x.label} small kind={x.stop ? 'stop' : 'quiet'} label={x.label} testID={`coach-link-${x.to[0]}`} onPress={() => onGo(x)} style={styles.way} />)}</View> : null}</>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, overHigh: { justifyContent: 'flex-start' }, grow: { flex: 1, minWidth: 0 },
  dock: { backgroundColor: c.page, borderColor: c.line, shadowColor: c.ink, ...sizes.lifted }, dockLow: { borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, borderTopWidth: size.line, paddingBottom: L.viewport.safeBottom }, dockHigh: { borderBottomLeftRadius: size.radius, borderBottomRightRadius: size.radius, paddingTop: L.viewport.safeTop - space.s8, paddingBottom: space.s4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: size.gutter, paddingRight: space.s12, paddingVertical: space.s12 }, scroll: { flexGrow: 0, flexShrink: 1 }, turns: { paddingHorizontal: size.gutter, paddingBottom: space.s12, gap: space.s24 }, turn: { gap: space.s12 }, earlier: { alignSelf: 'flex-start', paddingHorizontal: 0 }, saidRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 },
  mine: { marginLeft: 'auto' as const, ...sizes.mine, backgroundColor: c.chosen, borderRadius: size.card, paddingHorizontal: space.s16, paddingVertical: space.s12 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s8, paddingBottom: space.s8 }, talk: { paddingHorizontal: space.s12, paddingBottom: space.s12, flexShrink: 1 },
  list: { gap: space.s8, paddingTop: space.s8 }, item: { flexDirection: 'row', gap: space.s12 }, bullet: { ...sizes.bullet, backgroundColor: c.action, marginTop: space.s8 },
  stop: { flexDirection: 'row', gap: space.s12, backgroundColor: c.stopSoft, borderRadius: size.card, padding: space.s16 }, see: { backgroundColor: c.careSoft },
  changed: { backgroundColor: c.stage, borderRadius: size.card, paddingVertical: space.s12, paddingHorizontal: space.s16, gap: space.s8 }, undone: { backgroundColor: c.quiet }, changedHead: { flexDirection: 'row', flexWrap: roomy ? 'wrap' : 'nowrap', alignItems: 'center', gap: space.s8, minHeight: size.buttonSmall }, light: { backgroundColor: c.panel }, changedName: { flexGrow: 1, flexShrink: 1, flexBasis: '70%' as const },
  change: { flexDirection: 'row', gap: space.s12, alignItems: 'baseline' as const }, changeTall: { flexDirection: 'column', gap: 0, alignItems: 'flex-start' as const }, values: { flex: roomy ? undefined : 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s8 }, was: { textDecorationLine: 'line-through' as const }, now: { flexShrink: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, way: { maxWidth: '100%' },
}));
