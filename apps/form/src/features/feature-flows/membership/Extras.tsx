// The three things form plus adds, each as a small example people can use before deciding anything: ask the coach, move through a
// reviewed squat, check in with a group. One stage holds them, so changing between them never moves the page.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View, type PanResponderGestureState } from 'react-native';
import Reanimated, { cancelAnimation, runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { T, TextCap, useFlowEnv } from '../kit';
import { haptic, motionEasing, springConfig, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { notePress, useChoiceKeys } from '../calm/access';
import { Choice, QuietAction, Undo, W } from '../calm/controls';
import { FigureCredit, Squat } from '../calm/figure/Squat';
import { SQUAT_FRAMES, SQUAT_POINTS } from '../calm/figure/squat-tokens';
import { Arrive, SoftLight, useTone } from '../calm/Room';
import { calm, tones } from '../calm/tokens';
import { Floor } from './Floor';
import { member } from './membership-tokens';

export const EXTRAS = [
  { id: 'review', name: 'Form review', about: 'An example from a recorded set' },
  { id: 'coach', name: 'Coach', about: 'Ask by voice or text. An example:' },
  { id: 'group', name: 'Groups', about: 'A small group in Community. An example:' },
] as const;
type ExtraId = (typeof EXTRAS)[number]['id'];

/** The names of the three, and under them the floor: deep, edge to edge and down to the foot of the page, with one example on it. */
export function Extras({ title, onLook }: { title: string; onLook: () => void }) {
  const { height, gutter } = useFlowEnv();
  const [at, setAt] = useState<ExtraId>('review');
  // Held here, so an example keeps what was done in it while the others are looked at.
  const [ask, setAsk] = useState(0);
  const [mine, setMine] = useState(false);
  const [cheered, setCheered] = useState(false);
  const played = useRef(false);
  const short = height < member.stage.short;
  const about = EXTRAS.find((item) => item.id === at) ?? EXTRAS[0];
  return (
    <View style={s.extras} testID="membership-included">
      <Arrive order={1} style={[s.extrasHead, { paddingHorizontal: gutter }]}>
        <W role="bodyStrong" accessibilityRole="header" aria-level={2}>{title}</W>
        <Tabs title={title} at={at} onPick={(id) => { setAt(id); onLook(); }} />
      </Arrive>
      <Floor name={at}>
        <W role="meta" shade="soft" testID="membership-extra-about">{about.about}</W>
        {at === 'coach' ? <CoachSample at={ask} onAsk={setAsk} /> : at === 'review' ? <ReviewSample key={height} short={short} played={played} />
          : <GroupSample mine={mine} cheered={cheered} onMine={setMine} onCheered={setCheered} />}
      </Floor>
    </View>
  );
}

type Place = Readonly<{ x: number; y: number; width: number; height: number }>;

/** One control with three names. The dark fill slides to the one that is picked. */
function Tabs({ title, at, onPick }: { title: string; at: ExtraId; onPick: (id: ExtraId) => void }) {
  const tone = useTone();
  const { large, compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const keys = useChoiceKeys();
  const [places, setPlaces] = useState<Partial<Record<ExtraId, Place>>>({});
  const to = places[at];
  const [x, y, width, height] = [useSharedValue(0), useSharedValue(0), useSharedValue(0), useSharedValue(0)];
  const placed = useRef(false);
  useEffect(() => {
    if (!to) return;
    const go = (value: number) => (reduce || !placed.current ? value : withSpring(value, calm.slide));
    x.value = go(to.x); y.value = go(to.y); width.value = go(to.width); height.value = go(to.height);
    placed.current = true;
  }, [height, reduce, to, width, x, y]);
  const against = useAnimatedStyle(() => ({ transform: [{ translateX: -x.value }, { translateY: -y.value }] }));
  const fill = useAnimatedStyle(() => ({ width: width.value, height: height.value, transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return (
    <View ref={keys} accessibilityRole="radiogroup" accessibilityLabel={title} style={[s.tabs, large && s.tabsTall, { backgroundColor: tone.lift, borderColor: tone.quietEdge }]}>
      {EXTRAS.map((item) => {
        const on = item.id === at;
        return (
          <Pressable key={item.id} testID={`membership-extra-${item.id}`} accessibilityRole="radio" accessibilityLabel={item.name} accessibilityState={{ checked: on }} aria-checked={on}
            // Measured from the outer edge, while the fill is placed from inside the border.
            onLayout={(event) => { const { x: left, y: top, width: wide, height: tall } = event.nativeEvent.layout; setPlaces((was) => ({ ...was, [item.id]: { x: left - calm.border.control, y: top - calm.border.control, width: wide, height: tall } })); }}
            onPress={(event) => { notePress(event); haptic('selection'); onPick(item.id); }} style={({ pressed }) => [s.tab, compact && s.tabSnug, pressed && s.dim, on && !to && { backgroundColor: tones.deep.top }]}>
            <T role="bodyStrong" style={{ color: on && !to ? tones.deep.text : tone.text }}>{item.name}</T>
          </Pressable>
        );
      })}
      {/* The fill carries its own light copy of the names, so each letter is always readable on what is behind it. */}
      <Reanimated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.tabFill, { backgroundColor: tones.deep.top }, fill]}>
        <Reanimated.View style={[s.tabNames, against]}>
          {EXTRAS.map((item) => {
            const where = places[item.id];
            return where ? <View key={item.id} style={[s.tabName, { left: where.x, top: where.y, width: where.width, height: where.height }]}><T role="bodyStrong" style={{ color: tones.deep.text }}>{item.name}</T></View> : null;
          })}
        </Reanimated.View>
      </Reanimated.View>
    </View>
  );
}

/* ---------------- the coach ---------------- */

const QUESTIONS = [
  { ask: 'Is 60 kg right today?', answer: 'Last week you did 8 reps at 60 kg with two to spare. Stay there and aim for 9.' },
  { ask: 'My knee feels sore', answer: 'Leave the squats today and do your bench press and rows instead. If it’s still sore in a few days, see a doctor or physiotherapist.' },
  { ask: 'I only have 20 minutes', answer: 'Do the squat and the row, three sets of each. That keeps your week on track.' },
] as const;

function CoachSample({ at, onAsk }: { at: number; onAsk: (at: number) => void }) {
  const keys = useChoiceKeys();
  return (
    <View style={s.sample} testID="membership-sample-coach">
      <View style={s.answer} aria-live="polite">
        <Arrive key={at}><W role="sectionTitle" testID="membership-answer">{QUESTIONS[at].answer}</W></Arrive>
      </View>
      <View ref={keys} accessibilityRole="radiogroup" accessibilityLabel="Ask the coach" style={s.asks}>
        {QUESTIONS.map((item, index) => <Choice key={item.ask} label={item.ask} picked={at === index} testID={`membership-ask-${index}`} onPress={() => onAsk(index)} />)}
      </View>
    </View>
  );
}

/* ---------------- form review ---------------- */

const LAST = SQUAT_FRAMES - 1;
/** The lowest moment the example's repetition reached. */
const LOWEST = member.review.lowest;
/** Lets the browser keep upward swipes for scrolling. */
const scrolls = Platform.OS === 'web' ? ({ touchAction: 'pan-y' } as object) : null;
const depthOf = (frame: number) => {
  if (frame < 1) return 'Standing tall';
  const { hip, knee } = SQUAT_POINTS[frame];
  return knee - hip > 0.03 ? 'Hips above the knees' : 'Hips level with the knees';
};

/**
 * One reviewed repetition. It plays through once, then a finger or the arrow keys move it, from standing to the lowest point it reached.
 * “Show me” goes on from there to the depth to aim for, with the repetition itself still faintly there to compare.
 */
function ReviewSample({ short, played }: {
  short: boolean;
  /** It plays by itself once in a visit; after that it waits where it stopped. */
  played: { current: boolean };
}) {
  const tone = useTone();
  const { large } = useFlowEnv();
  const reduce = useReduceMotion();
  /** On a short phone the words stand beside the person, so both are seen at once. */
  const tight = short && !large;
  const least = short ? member.review.sizeShort : member.review.size;
  /** The person stands as tall as the page leaves room for, and keeps that height when the page's actions grow. */
  const [size, setSize] = useState<number>(least);
  const [rests] = useState(reduce || played.current);
  const [frame, setFrame] = useState<number>(rests ? LOWEST : 0);
  const [aim, setAim] = useState(false);
  const [width, setWidth] = useState(0);
  const at = useSharedValue(rests ? LOWEST : 0);
  useAnimatedReaction(() => Math.round(at.value), (next, last) => { if (next !== last) runOnJS(setFrame)(next); });
  useEffect(() => {
    if (rests) return undefined;
    played.current = true;
    at.value = withDelay(calm.arrive.ms, withTiming(LOWEST, { duration: member.review.playMs, easing: motionEasing.inOut }));
    return () => cancelAnimation(at);
  }, [at, played, rests]);
  const set = (next: number) => { cancelAnimation(at); setAim(false); at.value = Math.min(LOWEST, Math.max(0, next)); };
  // A sideways drag on the person moves the squat too; an upward one still scrolls the page.
  const across = useRef(0);
  across.current = width;
  /** Both the person and the line under them can be dragged. A tap on the line goes straight there. */
  const [pan, line] = useMemo(() => {
    const go = (next: number) => { at.value = Math.min(LOWEST, Math.max(0, next)); };
    const span = () => Math.max(1, across.current - member.review.handle);
    const sideways = (move: PanResponderGestureState) => Math.abs(move.dx) > member.review.slop && Math.abs(move.dx) > Math.abs(move.dy);
    let from = 0;
    let dragging = false;
    const take = () => { dragging = true; cancelAnimation(at); setAim(false); };
    return [
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, move) => sideways(move),
        onPanResponderGrant: () => { take(); from = Math.min(LOWEST, at.value); },
        onPanResponderMove: (_event, move) => go(from + (move.dx / span()) * LOWEST),
        onPanResponderTerminationRequest: () => false,
      }),
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        // The knob's middle goes to the finger, all the way to both ends.
        onPanResponderGrant: (event) => { dragging = false; from = (((event.nativeEvent.locationX ?? 0) - member.review.handle / 2) / span()) * LOWEST; },
        onPanResponderMove: (_event, move) => { if (!dragging && sideways(move)) take(); if (dragging) go(from + (move.dx / span()) * LOWEST); },
        onPanResponderRelease: (_event, move) => { if (!dragging && Math.abs(move.dy) <= member.review.slop) { take(); go(from); } },
        // Until it is clearly a sideways drag, an upward swipe still scrolls the page.
        onPanResponderTerminationRequest: () => !dragging,
      }),
    ];
  }, [at]);
  const show = () => {
    haptic('light');
    cancelAnimation(at);
    setAim(!aim);
    at.value = withTiming(aim ? LOWEST : LAST, timingConfig(member.review.showMs, reduce, motionEasing.inOut));
  };
  const step = (by: number) => set(Math.min(LOWEST, frame) + by);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: (Math.min(LOWEST, at.value) / LOWEST) * Math.max(0, width - member.review.handle) }] }));
  const points = SQUAT_POINTS[frame];
  const reached = Math.min(LOWEST, frame);
  const spoken = depthOf(reached);
  const keyboard = Platform.OS === 'web' ? { tabIndex: 0 as const, onKeyDown: (event: { key: string; preventDefault: () => void }) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (by) { event.preventDefault(); step(by); }
    if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); set(event.key === 'Home' ? 0 : LOWEST); }
  } } : null;
  const finding = (
    <View style={[s.finding, (large || tight) && s.findingTall]}>
      <View style={large || tight ? null : s.grow}>
        <W role="bodyStrong" aria-live="polite" testID="membership-review-depth">{aim ? 'Hips level with the knees' : 'This rep stopped a little high'}</W>
        <W role="meta" shade="soft">{aim ? 'The depth to aim for, if it feels comfortable.' : 'Next set, sit a little lower if it feels comfortable.'}</W>
      </View>
      <QuietAction label={aim ? 'My rep' : 'Show me'} accessibilityLabel={aim ? 'Go back to my rep' : 'Show me the depth to aim for'} testID="membership-review-show" onPress={show} style={[s.show, tight && s.start]} />
    </View>
  );
  const person = (
    <View style={[s.figure, tight && s.figureTight, { minHeight: size }]} onLayout={(event) => { const room = Math.min(member.review.sizeMax, Math.floor(event.nativeEvent.layout.height)); setSize((was) => Math.max(was, room)); }} {...pan.panHandlers}>
      <View pointerEvents="none" style={s.picture}><View style={{ width: size * member.review.lit, height: size }}><SoftLight /></View></View>
      {aim ? <View style={[s.picture, s.before, { height: size }]}><Squat frame={LOWEST} height={size} /></View> : null}
      <View style={[s.picture, { height: size }]}><Squat frame={frame} height={size} label={`A person doing a back squat. ${depthOf(frame)}.`} /></View>
      <View pointerEvents="none" style={[s.picture, { height: size }]}>
        <View style={[s.levels, { width: tight ? member.review.widthShort : size * member.review.levels }]}>
          {frame === LAST ? <Level name="Level" at={((points.hip + points.knee) / 2) * size} color={tone.action} side="right" /> : (
            <>
              <Level name="Hips" at={points.hip * size} color={tone.action} side="right" />
              <Level name="Knees" at={points.knee * size} color={tone.soft} side="left" />
            </>
          )}
        </View>
      </View>
    </View>
  );
  return (
    <View style={s.sample} testID="membership-sample-review">
      {tight ? <View style={s.together}><View style={s.grow}>{finding}</View>{person}</View> : large ? <>{finding}{person}</> : person}
      <View>
        <View testID="membership-review-slider" accessible accessibilityRole="adjustable" accessibilityLabel="Move through the rep" accessibilityValue={{ min: 0, max: LOWEST, now: reached, text: spoken }}
          aria-valuemin={0} aria-valuemax={LOWEST} aria-valuenow={reached} aria-valuetext={spoken}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment' ? 1 : -1)} {...keyboard}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)} {...line.panHandlers} style={[s.slider, scrolls]}>
          <View pointerEvents="none" style={[s.track, { backgroundColor: tone.edge }]} />
          <Reanimated.View pointerEvents="none" style={[s.knob, { backgroundColor: tone.main }, knob]} />
        </View>
        {tight ? null : <View style={s.ends} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
          <W role="meta" shade="soft">Standing</W>
          <W role="meta" shade="soft">Lowest point</W>
        </View>}
      </View>
      {tight || large ? null : finding}
      <FigureCredit />
    </View>
  );
}

/** The height of a joint, drawn across the picture and named at its end. */
function Level({ name, at, color, side }: { name: string; at: number; color: string; side: 'left' | 'right' }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.level, { top: at }]}>
      <View style={[s.guide, { backgroundColor: color }]} />
      <TextCap.Provider value={calm.pictureText}><T role="caption" style={[s.levelName, side === 'left' ? s.levelLeft : s.levelRight, { color }]}>{name}</T></TextCap.Provider>
    </View>
  );
}

/* ---------------- a small group ---------------- */

const { group } = member;

function GroupSample({ mine, cheered, onMine, onCheered }: { mine: boolean; cheered: boolean; onMine: (mine: boolean) => void; onCheered: (cheered: boolean) => void }) {
  const count = group.before + (mine ? 1 : 0);
  return (
    <View style={[s.sample, s.group]} testID="membership-sample-group">
      <View style={s.answerWords}>
        <W role="sectionTitle" aria-live="polite" testID="membership-group-count">{`${count} of ${group.size} have trained this week`}</W>
        <View style={s.bars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: group.size }, (_, index) => <Bar key={index} order={index} on={index < count} />)}
        </View>
        {mine ? <Undo testID="membership-group-mine" text="You’re counted for this week." onUndo={() => onMine(false)} />
          : <QuietAction label="I trained today" testID="membership-group-check" returns onPress={() => onMine(true)} style={s.start} />}
      </View>
      <View style={s.message}>
        <W>“Back after two weeks away. It felt good to lift again.”</W>
        {cheered ? <Undo testID="membership-group-cheered" text="You said “Good to have you back”." onUndo={() => onCheered(false)} />
          : <QuietAction label="Say “Good to have you back”" testID="membership-group-cheer" returns onPress={() => onCheered(true)} style={s.start} />}
      </View>
    </View>
  );
}

/** One person's week. It fills from the left as it is counted. */
function Bar({ on, order }: { on: boolean; order: number }) {
  const tone = useTone();
  const reduce = useReduceMotion();
  const full = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    const wait = first.current && !reduce ? order * calm.arrive.step : 0;
    first.current = false;
    full.value = withDelay(wait, withSpring(on ? 1 : 0, springConfig('gentle', reduce)));
    return () => cancelAnimation(full);
  }, [full, on, order, reduce]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: full.value }] }));
  return <View style={[s.bar, { backgroundColor: tone.lift }]}><Reanimated.View style={[s.barFill, { backgroundColor: tone.action }, fill]} /></View>;
}

const s = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  extras: { flexGrow: 1, gap: calm.space.base },
  extrasHead: { gap: calm.space.near },
  tabs: { flexDirection: 'row', borderRadius: calm.radius.sheet, borderCurve: 'continuous', borderWidth: calm.border.control, padding: member.tab.inset },
  tabsTall: { flexDirection: 'column' },
  tabFill: { position: 'absolute', left: 0, top: 0, borderRadius: calm.radius.sheet, borderCurve: 'continuous', overflow: 'hidden' },
  tabNames: { position: 'absolute', left: 0, top: 0 },
  tabName: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: calm.opacity.pressed },
  tabSnug: { paddingHorizontal: member.tab.paddingXSnug },
  tab: { flexGrow: 1, minHeight: member.tab.minHeight, paddingHorizontal: member.tab.paddingX, paddingVertical: calm.space.small, borderRadius: calm.radius.sheet, alignItems: 'center', justifyContent: 'center' },
  sample: { flexGrow: 1, gap: calm.space.small, justifyContent: 'space-between' },
  answer: { flexGrow: 1, justifyContent: 'center', paddingVertical: calm.space.base },
  answerWords: { gap: calm.space.near },
  asks: { gap: calm.space.small },
  figure: { alignSelf: 'stretch', flexGrow: 1 },
  figureTight: { flexGrow: 0, width: member.review.widthShort },
  together: { flexDirection: 'row', alignItems: 'center', gap: calm.space.near },
  picture: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' },
  before: { opacity: member.review.before },
  levels: { flex: 1 },
  level: { position: 'absolute', left: 0, right: 0 },
  guide: { height: member.review.guide, opacity: calm.opacity.pressed },
  levelName: { position: 'absolute' },
  levelLeft: { left: 0, top: calm.space.tight },
  levelRight: { right: 0, bottom: calm.space.tight },
  slider: { minHeight: calm.target, justifyContent: 'center' },
  track: { height: member.review.track, borderRadius: member.review.track },
  ends: { flexDirection: 'row', justifyContent: 'space-between', gap: calm.space.base, marginTop: -calm.space.small },
  knob: { position: 'absolute', width: member.review.handle, height: member.review.handle, borderRadius: calm.radius.pill },
  finding: { flexDirection: 'row', alignItems: 'center', gap: calm.space.near },
  findingTall: { flexDirection: 'column', alignItems: 'stretch' },
  show: { paddingHorizontal: member.review.showX },
  start: { alignSelf: 'flex-start' },
  bars: { flexDirection: 'row', gap: group.gap },
  bar: { flex: 1, height: group.bar, borderRadius: group.bar, overflow: 'hidden' },
  barFill: { width: '100%', height: '100%', borderRadius: group.bar, transformOrigin: 'left' },
  group: { justifyContent: 'center', gap: calm.space.far },
  message: { gap: calm.space.small },
});
