// The first consultation: a first meeting with a trainer, as an onboarding. The person answers on the light side of the
// table; the trainer's deep side waits at the foot of the screen with a note of what was understood, and rises to fill
// the screen when it is the trainer's turn to speak. It ends in a written summary that becomes the plan. Fictional and
// local: nothing is saved or sent, and no workout starts by itself.
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { FlowContext, useFlow, type Change, type Flow, type Left } from './flow';
import { buildSession, FIRST_ANSWERS, isScreen, listOf, PARTS, ready, route, SAMPLE_ANSWERS, SCREENS, screenOf, type Answers, type ScreenId, type Side } from './model';
import { NotesSheet } from './Notes';
import { QUESTION } from './Questions';
import { Keep, Plan, Summary } from './Record';
import { forgetSession, Session } from './Session';
import type { SourceId } from './sources';
import { fontFiles, gutter, LookContext, useLook, useMakeLook } from './theme';
import { TRAINER, UrgentCare } from './Trainer';
import { noteFor as NOTES_OF, type NoteSpec } from './noteFor';
import { Button, OnDeep, RevealContext, rise, Sheet, SourceBody, T, TextLink, type Overlay } from './ui';
import { dim, space } from './tokens';

const CORNER = 34;

export function Consultation({ initialScreen }: { initialScreen?: string }) {
  const [fontsReady, fontError] = useFonts(fontFiles);
  const [start, ...parts] = (initialScreen ?? '').split('.'), easier = parts.includes('easier'), variant = parts.find((x) => x !== 'easier');
  const first: ScreenId = isScreen(start) ? start : 'welcome';
  const [answers, setAnswers] = useState<Answers>(() => {
    const base = first === 'welcome' || first === 'reading' || first === 'want' ? FIRST_ANSWERS : SAMPLE_ANSWERS;
    if (easier) return { ...base, easier: true };
    if (first === 'careful-pause') return { ...base, worsening: 'yes' };
    return base;
  });
  const look = useMakeLook(answers.easier);
  if (!fontsReady && !fontError) return <View style={[st.root, { backgroundColor: look.c.deep }]} />;
  return (
    <LookContext.Provider value={look}>
      <Meeting first={first} variant={variant} answers={answers} setAnswers={setAnswers} />
    </LookContext.Provider>
  );
}

type Return = { to: ScreenId; start: ScreenId; before: Answers };
/** Questions that belong to another answer: they are asked again only when that answer leaves them open. */
const FOLLOWS: Partial<Record<ScreenId, ScreenId>> = { want: 'sign', place: 'lift', careful: 'careful-check', 'careful-check': 'careful-pause' };
const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
const pick = (a: Answers, keys: string[]): Partial<Answers> => Object.fromEntries(keys.map((k) => [k, a[k as keyof Answers]]));

function Meeting({ first, variant, answers, setAnswers }: { first: ScreenId; variant?: string; answers: Answers; setAnswers: (next: Answers | ((a: Answers) => Answers)) => void }) {
  const { c } = useLook(), insets = useSafeAreaInsets();
  const [screen, setScreen] = useState<ScreenId>(first), [returns, setReturns] = useState<readonly Return[]>([]);
  const [overlay, setOverlay] = useState<Overlay>(null), [last, setLast] = useState<Change>(null);
  const [frame, setFrame] = useState(0), [panel, setPanel] = useState(0);
  const [left, setLeft] = useState<Left | null>(null), [kept, setKept] = useState<Flow['kept']>(null), [review, setReview] = useState(false);
  /** The question just answered, kept in view until the deep side has covered it. */
  const [under, setUnder] = useState<ScreenId | null>(null), { reduce } = useLook();
  const at = screenOf(screen), side = at.side;

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.parent) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
  }, [screen]);

  const go = useCallback((id: ScreenId) => { setOverlay(null); setLast(null); setUnder(!reduce && QUESTION[screen] && TRAINER[id] ? screen : null); setReview(false); setScreen(id); }, [reduce, screen]);
  /** Back from the session: the plan notes where it stopped, and takes on what was said about next time. */
  const leave = (from: Left) => { setLeft(from); if (from.next) { setLast({ where: 'plan', text: from.next.text, undo: { sets: answers.sets }, times: 1 }); setAnswers((a) => ({ ...a, sets: { ...a.sets, ...from.next?.sets } })); } };
  useEffect(() => { if (!under) return undefined; const id = setTimeout(() => setUnder(null), 520); return () => clearTimeout(id); }, [under]);
  const close = useCallback(() => setOverlay(null), []);
  const flow = useMemo<Flow>(() => {
    const order = route(answers), here = order.indexOf(screen), back = returns[returns.length - 1];
    const set = (patch: Partial<Answers>) => setAnswers((a) => ({ ...a, ...patch }));
    return {
      a: answers, screen, set, last, go, review: () => { go('session'); setReview(true); }, close, returning: back?.to ?? null, left, kept, keep: setKept, bottom: insets.bottom, top: insets.top,
      change: (where, text, patch) => {
        const more = last?.where === where;
        setLast({ where, text, undo: { ...pick(answers, Object.keys(patch)), ...(more ? last.undo : null) }, times: more ? last.times + 1 : 1 }); set(patch);
      },
      undo: () => { if (last) { set(last.undo); setLast(null); } },
      next: () => {
        if (!back) { go(order[here + 1] ?? screen); return; }
        // A question reopened from somewhere else goes straight back there, unless the answer left a follow-up open.
        const follow = FOLLOWS[screen];
        if (follow && order.includes(follow) && (follow === 'careful-pause' || ready(follow, answers))) { go(follow); return; }
        setReturns(returns.slice(0, -1)); go(back.to);
        const keys = Object.keys(answers).filter((k) => !same(back.before[k as keyof Answers], answers[k as keyof Answers]));
        if (keys.length && screenOf(back.to).side === 'paper') setLast({ where: back.to, text: back.to === 'plan' ? planChange(back.before, answers) : 'Changed just now', undo: pick(back.before, keys), times: 1 });
      },
      back: () => {
        if (!back) { go(order[Math.max(0, here - 1)] ?? 'welcome'); return; }
        // One step back inside a reopened answer. Leaving it altogether puts back what was there before.
        const lead = (Object.keys(FOLLOWS) as ScreenId[]).find((id) => FOLLOWS[id] === screen);
        if (screen !== back.start && lead) { go(lead); return; }
        setAnswers((a) => ({ ...back.before, easier: a.easier })); setReturns(returns.slice(0, -1)); go(back.to);
      },
      revisit: (id) => { setReturns([...returns, { to: screen, start: id, before: answers }]); go(id); },
      open: setOverlay,
      cite: (ids: readonly SourceId[], use) => setOverlay({ title: ids.length > 1 ? 'Where these come from' : 'Where this comes from', body: <SourceBody ids={ids} use={use} />, testID: 'consult-source' }),
      restart: () => { setAnswers((a) => ({ ...FIRST_ANSWERS, easier: a.easier })); setReturns([]); setLeft(null); setKept(null); forgetSession(); go('welcome'); },
    };
  }, [answers, close, go, insets.bottom, insets.top, kept, last, left, returns, screen, setAnswers]);

  const onFrame = (e: LayoutChangeEvent) => setFrame(e.nativeEvent.layout.height);
  const y = useDeepSide(side, frame, panel);
  const light = QUESTION[screen] ? screen : under, Question = light ? QUESTION[light] : undefined, Trainer = TRAINER[screen], plate = <Plate y={y} frame={frame} />;
  return (
    <FlowContext.Provider value={flow}>
      <View testID="consultation" style={[st.root, { backgroundColor: side === 'paper' ? c.paper : c.wall }]} onLayout={onFrame}>
        <Daylight part={Math.max(0, at.part)} />
        <View style={st.fill} testID={`consult-${screen}`}>
          {Question && light ? <LightTurn key={light} covered={light !== screen} content={<Question />} onPanel={setPanel} plate={plate} /> : null}
          {screen === 'session' ? <Session initial={first === 'session' ? (variant as never) : undefined} review={review} onLeave={leave} />
            : Trainer ? <Rising key="deep" y={y} frame={frame} plate={plate}><OnDeep><Header /><Trainer key={screen} /></OnDeep></Rising>
              : Question ? null
                : <><Header />{screen === 'summary' ? <Summary /> : screen === 'plan' ? <Plan openFirst={variant === 'open' && first === 'plan'} /> : <Keep />}{plate}</>}
        </View>
        <Sheet overlay={overlay} onClose={close} bottom={insets.bottom} />
      </View>
    </FlowContext.Provider>
  );
}
/** Says what a changed answer did to the exercises, in both sessions. */
function planChange(before: Answers, now: Answers): string {
  const ids = (a: Answers) => new Set((['A', 'B'] as const).flatMap((id) => buildSession(id, a).rows.map((r) => r.move.name)));
  const old = ids(before), changed = [...ids(now)].filter((x) => !old.has(x));
  return changed.length ? `New in your plan: ${listOf(changed.slice(0, 2).map((x) => x.toLowerCase()))}${changed.length > 2 ? ` and ${changed.length - 2} more` : ''}` : 'Answer changed. The exercises stay the same';
}

/** Whose turn it is: the deep side's top edge, in points from the top of the frame. */
function useDeepSide(side: Side, frame: number, panel: number): SharedValue<number> {
  const { reduce } = useLook(), edge = side === 'deep' ? -CORNER : side === 'paper' ? frame + 8 : frame - panel;
  const y = useSharedValue(side === 'deep' ? -CORNER : 2000), wasSide = useRef(side);
  useEffect(() => {
    if (!frame || (side === 'light' && !panel)) return;
    const turn = wasSide.current !== side;
    wasSide.current = side;
    y.value = y.value === 2000 && side !== 'deep' ? edge : withTiming(edge, { duration: reduce ? 0 : turn ? 400 : 150, easing: rise });
  }, [edge, frame, panel, reduce, side, y]);
  return y;
}
/** The deep side itself. It lies over the light page, so the page is covered as it rises and uncovered as it sinks. */
function Plate({ y, frame }: { y: SharedValue<number>; frame: number }) {
  const { c } = useLook(), moved = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Reanimated.View pointerEvents="none" style={[st.deep, { backgroundColor: c.deep, height: frame + CORNER * 2 }, moved]}><DeepLight /></Reanimated.View>;
}
/** A page written on the deep side: it is there to be read wherever the green already is, and stays still while the edge passes. */
function Rising({ y, frame, plate, children }: { y: SharedValue<number>; frame: number; plate: ReactNode; children: ReactNode }) {
  const edge = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] })), still = useAnimatedStyle(() => ({ transform: [{ translateY: -y.value }] }));
  return <>{plate}<Reanimated.View style={[st.rising, { height: frame + CORNER }, edge]}><Reanimated.View style={[{ height: frame }, still]}>{children}</Reanimated.View></Reanimated.View></>;
}

/** A patch of warm daylight that crosses the room as the meeting goes on. */
function Daylight({ part }: { part: number }) {
  const { c, reduce, width, easier } = useLook();
  const x = useSharedValue(part);
  useEffect(() => { x.value = withTiming(part, { duration: reduce ? 0 : 1400, easing: rise }); }, [part, reduce, x]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: -width * 0.9 + x.value * width * 0.32 }, { translateY: -60 + x.value * 26 }] }));
  if (easier) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.wall }]}>
      <Reanimated.View style={[{ width: width * 2, height: dim.consultation.daylight.height }, moved]}>
        <Svg width="100%" height="100%"><Defs><RadialGradient id="day" cx="50%" cy="42%" rx="50%" ry="50%"><Stop offset="0" stopColor={c.light} stopOpacity={1} /><Stop offset="0.55" stopColor={c.light} stopOpacity={0.55} /><Stop offset="1" stopColor={c.light} stopOpacity={0} /></RadialGradient></Defs><Rect width="100%" height="100%" fill="url(#day)" /></Svg>
      </Reanimated.View>
    </View>
  );
}
function DeepLight() {
  const { c, easier } = useLook();
  if (easier) return null;
  return (
    <Svg width="100%" height="100%"><Defs><RadialGradient id="lamp" cx="82%" cy="6%" rx="95%" ry="62%"><Stop offset="0" stopColor="#2c6b5d" stopOpacity={0.95} /><Stop offset="0.5" stopColor={c.deepLift} stopOpacity={0.6} /><Stop offset="1" stopColor={c.deep} stopOpacity={0} /></RadialGradient></Defs><Rect width="100%" height="100%" fill="url(#lamp)" /></Svg>
  );
}

/** `still` draws the header of a page that is being covered: no longer to be pressed or read out. */
function Header({ still }: { still?: boolean }) {
  const { c, reduce, large, width } = useLook(), f = useFlow(), at = screenOf(f.screen), tidy = large || width < 350, deep = at.side === 'deep' && !still;
  // Measured along the whole meeting, so a follow-up question never moves the line back.
  const order = SCREENS.filter((x) => x.part >= 0), done = (order.findIndex((x) => x.id === f.screen) + 1) / order.length;
  const step = 1 / order.length, fill = useSharedValue(reduce ? done : Math.max(0, done - step));
  useEffect(() => { fill.value = withTiming(done, { duration: reduce ? 0 : 520, easing: rise }); }, [done, fill, reduce]);
  const bar = useAnimatedStyle(() => ({ width: `${Math.max(2, fill.value * 100)}%` }));
  if (f.screen === 'welcome') return null;
  const ink = deep ? c.onDeep : c.ink;
  return (
    <View style={[st.header, { paddingTop: f.top + 8 }]}>
      <View style={st.headerRow}>
        <Pressable testID={still ? undefined : 'consult-back'} accessibilityRole="button" accessibilityLabel={f.returning ? 'Back to where you were' : 'Back'} onPress={f.back} style={st.headerButton}><Icon name="arrow-left" size="standard" color={ink} /></Pressable>
        <View style={st.fill} accessible accessibilityRole="header">
          <T role="label" tone={at.part < 0 ? 'soft' : 'ink'} numberOfLines={1} style={st.center} maxFontSizeMultiplier={1.4}>{at.part < 0 ? 'Before we begin' : f.left && at.side === 'paper' ? 'Your plan' : f.returning ? (tidy ? 'One answer' : 'Changing one answer') : `Part ${at.part + 1} of 5${tidy ? '' : ` · ${f.screen === 'plan' || f.screen === 'keep' ? 'Your plan' : PARTS[at.part as 0]}`}`}</T>
        </View>
        <Pressable testID={still ? undefined : 'consult-notes'} accessibilityRole="button" accessibilityLabel="Meeting notes" onPress={() => f.open({ title: 'Meeting notes', body: <NotesSheet />, testID: 'consult-notes-sheet' })} style={st.notesButton}><T role="label" tone="green" maxFontSizeMultiplier={1.3} style={st.under}>Notes</T></Pressable>
      </View>
      <View style={[st.track, { backgroundColor: deep ? c.deepLine : c.faint }]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(done * 100) }}><Reanimated.View style={[st.trackFill, { backgroundColor: deep ? c.glow : c.green }, bar]} /></View>
    </View>
  );
}

/** The person's turn: a question on the light side, the trainer's note and Continue at the foot. */
function LightTurn({ content, covered, onPanel, plate }: { content: ReactNode; covered: boolean; onPanel: (height: number) => void; plate: ReactNode }) {
  const { large, height, reduce, easier } = useLook(), f = useFlow(), tall = useRef(0);
  const spec = NOTES_OF(f), missing = ready(f.screen, f.a), tight = large || easier || height < 740;
  const skippable = SKIP[f.screen], short = tight && !!missing && !!skippable, only = short && f.screen === 'health';
  const scroll = useRef<ScrollView | null>(null), offset = useRef(0), foot = useRef<View | null>(null);
  const reveal = useCallback((view: View | null) => {
    setTimeout(() => view?.measureInWindow((_x, top, _w, tall) => foot.current?.measureInWindow((_fx, limit) => {
      const hidden = top + tall + 12 - limit;
      if (hidden > 0) scroll.current?.scrollTo({ y: offset.current + hidden, animated: !reduce });
    })), 60);
  }, [reduce]);
  return (
    <>
      <Header still={covered} />
      <ScrollView ref={scroll} pointerEvents={covered ? 'none' : 'auto'} aria-hidden={covered} accessibilityElementsHidden={covered} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'} onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={32} testID={covered ? undefined : 'consult-scroll'} style={st.fill} contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <RevealContext.Provider value={reveal}>{content}</RevealContext.Provider>
      </ScrollView>
      {covered ? <View style={{ height: tall.current }} /> : plate}
      {covered ? null : <OnDeep>
        <View ref={foot} style={[st.panel, { paddingBottom: f.bottom + 14 }]} onLayout={(e) => { tall.current = e.nativeEvent.layout.height; onPanel(tall.current); }} testID="consult-panel">
          {only ? null : tight ? <NoteLine key={spec.note} {...spec} lines={spec.urgent ? (large ? 3 : undefined) : large || height < 620 ? 1 : 2} /> : <View style={st.note} accessibilityLiveRegion="polite"><Note key={spec.note} {...spec} /></View>}
          {short ? null : <Button testID="consult-continue" label={missing ?? (f.returning ? 'Done' : 'Continue')} disabled={!!missing} onPress={f.next} />}
          {skippable && missing ? <Button testID="consult-skip" kind="quiet" label="Skip this question" onPress={() => { f.set(skippable); f.next(); }} /> : null}
        </View>
      </OnDeep>}
    </>
  );
}
const urgentSheet: Overlay = { title: 'Get help now', body: <UrgentCare />, testID: 'consult-urgent-sheet' };
const UrgentLink = () => { const f = useFlow(); return <TextLink testID="consult-urgent" icon="info" label="When to get urgent care" onPress={() => f.open(urgentSheet)} />; };

/** Where there is little room the note keeps to a line or two, always in view, and opens in full. */
function NoteLine({ kicker, note, why, source, use, urgent, lines }: NoteSpec & { /** Safety words are never shortened. */ lines?: number }) {
  const { c } = useLook(), f = useFlow();
  return (
    <>
      <Pressable testID="consult-note-open" accessibilityRole="button" accessibilityLabel={`${kicker}. ${note} Read in full`} accessibilityLiveRegion="polite" style={st.noteLine}
        onPress={() => f.open({ title: kicker, testID: 'consult-source', body: <><T role="voice">{note}</T>{why ? <T role="body" tone="soft">{why}</T> : null}{source ? <SourceBody ids={[source]} use={use} /> : null}</> })}>
        <View style={st.fill}><T role="label" tone="glow">{kicker}</T><T role="note" testID="consult-note" numberOfLines={lines}>{note}</T></View>
        <Icon name="chevron-up" size="standard" color={c.glow} />
      </Pressable>
      {urgent ? <UrgentLink /> : null}
    </>
  );
}

const SKIP: Partial<Record<ScreenId, Partial<Answers>>> = {
  careful: { areas: [], areasDone: 'skipped', worsening: null }, 'careful-check': { worsening: 'skipped' }, health: { health: 'skipped' }, age: { age: 'skipped' },
};

/** What was understood, written out in the trainer's hand: wiped in from the left once the panel has made room for it. */
function Note({ kicker, note, why, source, use, urgent }: NoteSpec) {
  const { reduce } = useLook(), f = useFlow();
  const at = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { at.value = reduce ? 1 : withDelay(70, withTiming(1, { duration: 340, easing: rise })); }, [at, reduce]);
  const written = useAnimatedStyle(() => ({ opacity: at.value, transform: [{ translateX: (1 - at.value) * -14 }] }));
  return (
    <Reanimated.View style={[st.noteBody, written]}>
      <T role="label" tone="glow">{kicker}</T>
      <T role="note" testID="consult-note">{note}</T>
      {why ? <T role="detail" tone="soft">{why}</T> : null}
      {urgent ? <UrgentLink /> : null}
      {source ? <TextLink testID="consult-note-source" label="Where this comes from" onPress={() => f.cite([source], use)} /> : null}
    </Reanimated.View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', ...(Platform.OS === 'web' ? ({ overflow: 'clip' } as object) : null) }, fill: { flex: 1 }, center: { textAlign: 'center' },
  deep: { position: 'absolute', left: 0, right: 0, top: 0, borderTopLeftRadius: CORNER, borderTopRightRadius: CORNER, overflow: 'hidden' },
  rising: { position: 'absolute', left: 0, right: 0, top: 0, borderTopLeftRadius: CORNER, borderTopRightRadius: CORNER, overflow: 'hidden' },
  header: { paddingHorizontal: space.s10, paddingBottom: space.s6 }, headerRow: { flexDirection: 'row', alignItems: 'center' }, headerButton: { width: dim.consultation.headerButton.width, height: dim.consultation.headerButton.height, alignItems: 'center', justifyContent: 'center' },
  notesButton: { minWidth: dim.consultation.notesButton.minWidth, height: dim.consultation.notesButton.height, alignItems: 'center', justifyContent: 'center' }, under: { textDecorationLine: 'underline' },
  track: { height: dim.consultation.track.height, borderRadius: dim.consultation.track.borderRadius, marginHorizontal: gutter - 10, overflow: 'hidden' }, trackFill: { height: dim.consultation.trackFill.height, borderRadius: dim.consultation.trackFill.borderRadius },
  scroll: { paddingTop: space.s14, paddingBottom: space.s26 },
  panel: { paddingTop: space.s18, paddingHorizontal: gutter, gap: space.s12 }, note: { minHeight: dim.consultation.note.minHeight }, noteBody: { gap: dim.consultation.noteBody.gap },
  noteLine: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: dim.consultation.noteLine.minHeight, marginTop: dim.consultation.noteLine.marginTop },
});
