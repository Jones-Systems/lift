// The first consultation: a first meeting with a trainer, as an onboarding. The person answers on the light side of the
// table; the trainer's deep side waits at the foot of the screen with a note of what was understood, and rises to fill
// the screen when it is the trainer's turn to speak. It ends in a written summary that becomes the plan. Fictional and
// local: nothing is saved or sent, and no workout starts by itself.
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { FlowContext, useFlow, type Change, type Flow } from './flow';
import { FIRST_ANSWERS, isScreen, PARTS, ready, route, SAMPLE_ANSWERS, screenOf, type Answers, type ScreenId } from './model';
import { NotesSheet } from './Notes';
import { QUESTION } from './Questions';
import { Keep, Plan, Summary } from './Record';
import { Session } from './Session';
import type { SourceId } from './sources';
import { fontFiles, gutter, LookContext, useLook, useMakeLook } from './theme';
import { TRAINER } from './Trainer';
import { Button, OnDeep, RevealContext, settle, Sheet, SourceBody, T, TextLink, type Overlay } from './ui';

const CORNER = 34;

export function Consultation({ initialScreen }: { initialScreen?: string }) {
  const [fontsReady, fontError] = useFonts(fontFiles);
  const [start, variant] = (initialScreen ?? '').split('.');
  const first: ScreenId = isScreen(start) ? start : 'welcome';
  const [answers, setAnswers] = useState<Answers>(() => {
    const base = first === 'welcome' || first === 'reading' || first === 'want' ? FIRST_ANSWERS : SAMPLE_ANSWERS;
    if (variant === 'easier') return { ...base, easier: true };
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

function Meeting({ first, variant, answers, setAnswers }: { first: ScreenId; variant?: string; answers: Answers; setAnswers: (next: Answers | ((a: Answers) => Answers)) => void }) {
  const { c, reduce, easier } = useLook(), insets = useSafeAreaInsets();
  const [screen, setScreen] = useState<ScreenId>(first), [returning, setReturning] = useState<ScreenId | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null), [last, setLast] = useState<Change>(null);
  const [frame, setFrame] = useState(0), [panel, setPanel] = useState(0);
  const at = screenOf(screen), side = at.side;

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.parent) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
  }, [screen]);

  const go = useCallback((id: ScreenId) => { setOverlay(null); setScreen(id); }, []);
  const close = useCallback(() => setOverlay(null), []);
  const flow = useMemo<Flow>(() => {
    const order = route(answers), here = order.indexOf(screen);
    const set = (patch: Partial<Answers>) => setAnswers((a) => ({ ...a, ...patch }));
    return {
      a: answers, screen, set, last, go, close, returning, bottom: insets.bottom, top: insets.top,
      change: (where, text, patch) => { setLast({ where, text, before: answers }); set(patch); },
      undo: () => { if (last) { setAnswers(last.before); setLast(null); } },
      next: () => {
        const following = order[here + 1] ?? screen;
        // A question reopened from the summary goes straight back to it, unless the answer raised a follow-up.
        if (returning && !(screen === 'careful' && following === 'careful-check') && !(screen === 'careful-check' && following === 'careful-pause')) { setReturning(null); go(returning); return; }
        go(following);
      },
      back: () => {
        if (returning) { setReturning(null); go(returning); return; }
        go(order[Math.max(0, here - 1)] ?? 'welcome');
      },
      revisit: (id) => { setLast({ where: 'summary', text: '', before: answers }); setReturning(screen === 'plan' ? 'plan' : screenOf(screen).part < 4 ? screen : 'summary'); go(id); },
      open: setOverlay,
      cite: (ids: readonly SourceId[], use) => setOverlay({ title: ids.length > 1 ? 'Where these come from' : 'Where this comes from', body: <SourceBody ids={ids} use={use} />, testID: 'consult-source' }),
      restart: () => { setAnswers(FIRST_ANSWERS); setLast(null); setReturning(null); go('welcome'); },
    };
  }, [answers, close, go, insets.bottom, insets.top, last, returning, screen, setAnswers]);

  // Whose turn it is: the deep side's top edge, in points from the top of the frame.
  const edge = side === 'deep' ? -CORNER : side === 'paper' ? frame + 8 : frame - panel;
  const y = useSharedValue(side === 'deep' ? -CORNER : 2000), wasSide = useRef(side);
  useEffect(() => {
    if (!frame || (side === 'light' && !panel)) return;
    const turn = wasSide.current !== side;
    wasSide.current = side;
    y.value = y.value === 2000 && side !== 'deep' ? edge : withTiming(edge, { duration: reduce ? 0 : turn ? 400 : 150, easing: settle });
  }, [edge, frame, panel, reduce, side, y]);
  const deepSide = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  const onFrame = (e: LayoutChangeEvent) => setFrame(e.nativeEvent.layout.height);
  const Question = QUESTION[screen], Trainer = TRAINER[screen];
  const wide = Math.max(0, at.part);
  return (
    <FlowContext.Provider value={flow}>
      <View testID="consultation" style={[st.root, { backgroundColor: side === 'paper' ? c.paper : c.wall }]} onLayout={onFrame}>
        {easier ? null : <Daylight part={wide} />}
        <Reanimated.View pointerEvents="none" style={[st.deep, { backgroundColor: c.deep, height: frame + CORNER * 2 }, deepSide]}><DeepLight /></Reanimated.View>
        <View style={st.fill} testID={`consult-${screen}`}>
          {screen === 'session' ? <Session initial={first === 'session' ? (variant as never) : undefined} /> : (
            <OnDeep deep={side === 'deep'}>
              <Header />
              {Question ? <LightTurn key={screen} content={<Question />} onPanel={setPanel} /> : null}
              {Trainer ? <Trainer key={screen} /> : null}
              {screen === 'summary' ? <Summary /> : screen === 'plan' ? <Plan openFirst={variant === 'open' && first === 'plan'} /> : screen === 'keep' ? <Keep /> : null}
            </OnDeep>
          )}
        </View>
        <Sheet overlay={overlay} onClose={close} bottom={insets.bottom} />
      </View>
    </FlowContext.Provider>
  );
}

/** A patch of warm daylight that crosses the room as the meeting goes on. */
function Daylight({ part }: { part: number }) {
  const { c, reduce, width } = useLook();
  const x = useSharedValue(part);
  useEffect(() => { x.value = withTiming(part, { duration: reduce ? 0 : 1400, easing: settle }); }, [part, reduce, x]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: -width * 0.9 + x.value * width * 0.32 }, { translateY: -60 + x.value * 26 }] }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.wall }]}>
      <Reanimated.View style={[{ width: width * 2, height: 760 }, moved]}>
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

function Header() {
  const { c, reduce, large, width } = useLook(), f = useFlow(), at = screenOf(f.screen), tidy = large || width < 350, deep = at.side === 'deep';
  const order = route(f.a).filter((id) => screenOf(id).part >= 0), done = (order.indexOf(f.screen) + 1) / order.length;
  const fill = useSharedValue(done), tone = useSharedValue(deep ? 1 : 0);
  useEffect(() => { fill.value = withTiming(done, { duration: reduce ? 0 : 520, easing: settle }); tone.value = withTiming(deep ? 1 : 0, { duration: reduce ? 0 : 300 }); }, [deep, done, fill, reduce, tone]);
  const bar = useAnimatedStyle(() => ({ width: `${Math.max(2, fill.value * 100)}%`, backgroundColor: interpolateColor(tone.value, [0, 1], [c.green, c.glow]) }));
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(tone.value, [0, 1], [c.faint, c.deepLine]) }));
  if (f.screen === 'welcome') return null;
  const ink = deep ? c.onDeep : c.ink;
  return (
    <View style={[st.header, { paddingTop: f.top + 8 }]}>
      <View style={st.headerRow}>
        <Pressable testID="consult-back" accessibilityRole="button" accessibilityLabel={f.returning ? 'Back to where you were' : 'Back'} onPress={f.back} style={st.headerButton}><Icon name="arrow-left" size="standard" color={ink} /></Pressable>
        <View style={st.fill} accessible accessibilityRole="header">
          <T role="label" tone={at.part < 0 ? 'soft' : 'ink'} numberOfLines={1} style={st.center} maxFontSizeMultiplier={1.4}>{at.part < 0 ? 'Before we begin' : f.returning ? (tidy ? 'One answer' : 'Changing one answer') : `Part ${at.part + 1} of 5${tidy ? '' : ` · ${PARTS[at.part as 0]}`}`}</T>
        </View>
        <Pressable testID="consult-notes" accessibilityRole="button" accessibilityLabel="Meeting notes" onPress={() => f.open({ title: 'Meeting notes', body: <NotesSheet />, testID: 'consult-notes-sheet' })} style={st.notesButton}><T role="label" tone="green" maxFontSizeMultiplier={1.3} style={st.under}>Notes</T></Pressable>
      </View>
      <Reanimated.View style={[st.track, track]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(done * 100) }}><Reanimated.View style={[st.trackFill, bar]} /></Reanimated.View>
    </View>
  );
}

/** The person's turn: a question on the light side, the trainer's note and Continue at the foot. */
function LightTurn({ content, onPanel }: { content: ReactNode; onPanel: (height: number) => void }) {
  const { large, height, reduce } = useLook(), f = useFlow();
  const spec = NOTES_OF(f), missing = ready(f.screen, f.a), tight = large || height < 620;
  const skippable = SKIP[f.screen];
  const note = <Note key={spec.note} {...spec} brief={!tight && height < 740} />;
  const scroll = useRef<ScrollView | null>(null), offset = useRef(0), foot = useRef<View | null>(null);
  const reveal = useCallback((view: View | null) => {
    setTimeout(() => view?.measureInWindow((_x, top, _w, tall) => foot.current?.measureInWindow((_fx, limit) => {
      const hidden = top + tall + 12 - limit;
      if (hidden > 0) scroll.current?.scrollTo({ y: offset.current + hidden, animated: !reduce });
    })), 60);
  }, [reduce]);
  return (
    <>
      <ScrollView ref={scroll} onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={32} testID="consult-scroll" style={st.fill} contentContainerStyle={[st.scroll, tight && { paddingBottom: 12 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <RevealContext.Provider value={reveal}>{content}</RevealContext.Provider>
      </ScrollView>
      <OnDeep>
        <View ref={foot} style={[st.panel, { paddingBottom: f.bottom + 14 }]} onLayout={(e) => onPanel(e.nativeEvent.layout.height)} testID="consult-panel">
          {tight ? <NoteLine key={spec.note} {...spec} /> : <View style={st.note} accessibilityLiveRegion="polite">{note}</View>}
          <Button testID="consult-continue" label={missing ?? (f.returning ? 'Done' : 'Continue')} disabled={!!missing} onPress={f.next} />
          {skippable && missing ? <Button testID="consult-skip" kind="quiet" label="Skip this question" onPress={() => { f.set(skippable); f.next(); }} /> : null}
        </View>
      </OnDeep>
    </>
  );
}
/** Where there is little room the note keeps to one line, always in view, and opens in full. */
function NoteLine({ kicker, note, why, source, use }: NoteSpec) {
  const { c } = useLook(), f = useFlow();
  return (
    <Pressable testID="consult-note-open" accessibilityRole="button" accessibilityLabel={`${kicker}. ${note} Read in full`} accessibilityLiveRegion="polite" style={st.noteLine}
      onPress={() => f.open({ title: kicker, testID: 'consult-source', body: <><T role="voice">{note}</T>{why ? <T role="body" tone="soft">{why}</T> : null}{source ? <SourceBody ids={[source]} use={use} /> : null}</> })}>
      <View style={st.fill}><T role="label" tone="glow">{kicker}</T><T role="note" testID="consult-note" numberOfLines={1}>{note}</T></View>
      <Icon name="chevron-up" size="standard" color={c.glow} />
    </Pressable>
  );
}

const SKIP: Partial<Record<ScreenId, Partial<Answers>>> = {
  careful: { areas: [], areasDone: 'skipped', worsening: null }, health: { health: 'skipped' }, age: { age: 'skipped' },
};

import { noteFor as NOTES_OF, type NoteSpec } from './noteFor';
/** What was understood, written out in the trainer's hand: the first line is wiped in from the left. */
function Note({ kicker, note, why, source, use, brief }: NoteSpec & { brief?: boolean }) {
  const { reduce } = useLook(), f = useFlow();
  const at = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { at.value = reduce ? 1 : withTiming(1, { duration: 420, easing: settle }); }, [at, reduce]);
  const written = useAnimatedStyle(() => ({ opacity: 0.35 + at.value * 0.65, transform: [{ translateX: (1 - at.value) * -14 }] }));
  return (
    <Reanimated.View style={[st.noteBody, written]}>
      <View style={st.kicker}><T role="label" tone="glow">{kicker}</T></View>
      <T role="note" testID="consult-note">{note}</T>
      {why && !brief ? <T role="detail" tone="soft">{why}</T> : null}
      {source || (why && brief) ? <TextLink testID="consult-note-source" label={brief && why ? 'Why this matters' : 'Where this comes from'}
        onPress={() => f.open({ title: brief && why ? 'Why this matters' : 'Where this comes from', testID: 'consult-source', body: <>{brief && why ? <T role="voice">{why}</T> : null}{source ? <SourceBody ids={[source]} use={use} /> : null}</> })} /> : null}
    </Reanimated.View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', ...(Platform.OS === 'web' ? ({ overflow: 'clip' } as object) : null) }, fill: { flex: 1 }, center: { textAlign: 'center' },
  deep: { position: 'absolute', left: 0, right: 0, top: 0, borderTopLeftRadius: CORNER, borderTopRightRadius: CORNER, overflow: 'hidden' },
  header: { paddingHorizontal: 10, paddingBottom: 6 }, headerRow: { flexDirection: 'row', alignItems: 'center' }, headerButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  notesButton: { minWidth: 58, height: 48, alignItems: 'center', justifyContent: 'center' }, under: { textDecorationLine: 'underline' },
  track: { height: 4, borderRadius: 2, marginHorizontal: gutter - 10, overflow: 'hidden' }, trackFill: { height: 4, borderRadius: 2 },
  scroll: { paddingTop: 14, paddingBottom: 26 },
  panel: { paddingTop: 18, paddingHorizontal: gutter, gap: 12 }, note: { minHeight: 78 }, noteBody: { gap: 5 }, kicker: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  noteLine: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, marginTop: -6 },
});
