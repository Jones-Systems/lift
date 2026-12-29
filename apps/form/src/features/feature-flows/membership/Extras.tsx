// The three things form plus adds, each as a small example people can use before deciding anything: ask the coach, move through a
// reviewed squat, check in with a group. One stage holds them, so changing between them never moves the page.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, ScrollView, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Reanimated, { cancelAnimation, runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { GradientFill, T, useFlowEnv } from '../kit';
import { haptic, motionEasing, springConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useChoiceKeys } from '../calm/access';
import { Choice, QuietAction, titleFace, Undo, W } from '../calm/controls';
import { Squat } from '../calm/figure/Squat';
import { SQUAT_FRAMES, SQUAT_POINTS } from '../calm/figure/squat-tokens';
import { Arrive, On, useTone } from '../calm/Room';
import { calm, tones } from '../calm/tokens';
import { member } from './membership-tokens';

export const EXTRAS = [
  { id: 'coach', name: 'Coach', about: 'Ask your coach by voice or text.' },
  { id: 'review', name: 'Form review', about: 'Go back over your recorded sets.' },
  { id: 'group', name: 'Groups', about: 'Train alongside a small group in Community.' },
] as const;
type ExtraId = (typeof EXTRAS)[number]['id'];

export function Extras({ title }: { title: string }) {
  const { height, large, compact } = useFlowEnv();
  const [at, setAt] = useState<ExtraId>('coach');
  const keys = useChoiceKeys();
  const short = height < member.stage.short;
  const c = tones.deep;
  return (
    <Arrive order={1} style={s.extras} testID="membership-included">
      <W role="sectionTitle" accessibilityRole="header" aria-level={2}>{title}</W>
      <View ref={keys} accessibilityRole="radiogroup" accessibilityLabel={title} style={[s.tabs, large && s.tabsTall]}>
        {EXTRAS.map((item) => <Tab key={item.id} name={item.name} on={item.id === at} snug={compact} testID={`membership-extra-${item.id}`} onPress={() => setAt(item.id)} />)}
      </View>
      <View style={[s.stage, { minHeight: short ? member.stage.minHeightShort : member.stage.minHeight }]}>
        <GradientFill stops={[[0, c.top, 1], [1, c.foot, 1]]} radius={calm.radius.sheet} />
        <On tone="deep">
          <Arrive key={at} style={s.stageFill}>
            <W role="meta" shade="soft" testID="membership-extra-about">{`${EXTRAS.find((item) => item.id === at)?.about} An example:`}</W>
            {at === 'coach' ? <CoachSample /> : at === 'review' ? <ReviewSample short={short} /> : <GroupSample />}
          </Arrive>
        </On>
      </View>
    </Arrive>
  );
}

function Tab({ name, on, snug, onPress, testID }: { name: string; on: boolean; snug: boolean; onPress: () => void; testID: string }) {
  const tone = useTone();
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.tab, snug && s.tabSnug, { backgroundColor: on ? tones.deep.top : pressed ? tone.liftPressed : tone.lift }]}>
      <T role="bodyStrong" style={{ color: on ? tones.deep.text : tone.text }}>{name}</T>
    </Pressable>
  );
}

/* ---------------- the coach ---------------- */

const QUESTIONS = [
  { ask: 'Is 60 kg right today?', answer: 'Last week you did 8 reps at 60 and had two left. Stay at 60 and aim for 9.' },
  { ask: 'My knee feels sore', answer: 'Leave the squats today and do your bench press and rows instead. If it’s still sore in a few days, have someone look at it.' },
  { ask: 'I only have 20 minutes', answer: 'Do the squat and the row, three sets of each. That keeps your week on track.' },
] as const;

function CoachSample() {
  const { gutter } = useFlowEnv();
  const [at, setAt] = useState(0);
  const keys = useChoiceKeys();
  return (
    <View style={s.sample} testID="membership-sample-coach">
      <View style={s.answer} aria-live="polite">
        <Arrive key={at} style={s.answerWords}>
          <W role="meta" shade="action">{QUESTIONS[at].ask}</W>
          <W role="sectionTitle" style={s.answerText}>{QUESTIONS[at].answer}</W>
        </Arrive>
      </View>
      <View ref={keys} accessibilityRole="radiogroup" accessibilityLabel="Ask the coach">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -member.stage.padding }} contentContainerStyle={[s.asks, { paddingHorizontal: gutter }]}>
          {QUESTIONS.map((item, index) => <Choice key={item.ask} label={item.ask} picked={at === index} testID={`membership-ask-${index}`} onPress={() => setAt(index)} />)}
        </ScrollView>
      </View>
    </View>
  );
}

/* ---------------- form review ---------------- */

const LAST = SQUAT_FRAMES - 1;
const depthOf = (frame: number) => {
  if (frame < 1) return 'Standing tall';
  const { hip, knee } = SQUAT_POINTS[frame];
  return knee - hip > 0.03 ? 'Hips above the knees' : 'Hips level with the knees';
};

/** One reviewed repetition. It plays through once, then a finger or the arrow keys move it. */
function ReviewSample({ short }: { short: boolean }) {
  const tone = useTone();
  const reduce = useReduceMotion();
  const size = short ? member.review.sizeShort : member.review.size;
  const [frame, setFrame] = useState<number>(reduce ? member.review.start : 0);
  const [width, setWidth] = useState(0);
  const at = useSharedValue(reduce ? member.review.start : 0);
  useAnimatedReaction(() => Math.round(at.value), (next, last) => { if (next !== last) runOnJS(setFrame)(next); });
  useEffect(() => {
    if (reduce) return undefined;
    const go = { duration: member.review.playMs, easing: motionEasing.inOut };
    at.value = withDelay(calm.arrive.ms, withSequence(withTiming(LAST, go), withTiming(member.review.start, { ...go, duration: go.duration / 2 })));
    return () => cancelAnimation(at);
  }, [at, reduce]);
  const set = (next: number) => { cancelAnimation(at); at.value = Math.min(LAST, Math.max(0, next)); };
  const drag = (event: GestureResponderEvent) => { if (width) set(((event.nativeEvent.locationX ?? 0) / width) * LAST); };
  // A sideways drag on the person moves the squat too; an upward one still scrolls the page.
  const across = useRef(0);
  across.current = width;
  const pan = useMemo(() => {
    let from = 0;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_event, move) => Math.abs(move.dx) > member.review.slop && Math.abs(move.dx) > Math.abs(move.dy),
      onPanResponderGrant: () => { cancelAnimation(at); from = at.value; },
      onPanResponderMove: (_event, move) => { if (across.current) at.value = Math.min(LAST, Math.max(0, from + (move.dx / across.current) * LAST)); },
      onPanResponderTerminationRequest: () => false,
    });
  }, [at]);
  const step = (by: number) => set(frame + by);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: (at.value / LAST) * Math.max(0, width - member.review.handle) }] }));
  const points = SQUAT_POINTS[frame];
  const keyboard = Platform.OS === 'web' ? { tabIndex: 0 as const, onKeyDown: (event: { key: string; preventDefault: () => void }) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (by) { event.preventDefault(); step(by); }
  } } : null;
  return (
    <View style={s.sample} testID="membership-sample-review">
        <View style={s.figure} {...pan.panHandlers}>
          <Squat frame={frame} height={size} label={`A person doing a back squat. ${depthOf(frame)}.`} />
          <Level name="Hips" at={points.hip * size} color={tone.action} side="right" />
          <Level name="Knees" at={points.knee * size} color={tone.soft} side="left" />
        </View>
      <W role="bodyStrong" aria-live="polite" testID="membership-review-depth" style={s.centred}>{depthOf(frame)}</W>
      <View testID="membership-review-slider" accessible accessibilityRole="adjustable" accessibilityLabel="Move through the squat" accessibilityValue={{ min: 0, max: LAST, now: frame, text: depthOf(frame) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment' ? 1 : -1)} {...keyboard}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
        onResponderGrant={drag} onResponderMove={drag} style={s.slider}>
        <View pointerEvents="none" style={[s.track, { backgroundColor: tone.edge }]} />
        <Reanimated.View pointerEvents="none" style={[s.knob, { backgroundColor: tone.main }, knob]} />
      </View>
    </View>
  );
}

/** The height of a joint, drawn across the picture and named at its end. */
function Level({ name, at, color, side }: { name: string; at: number; color: string; side: 'left' | 'right' }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.level, { top: at }]}>
      <View style={[s.guide, { backgroundColor: color }]} />
      <T fixed role="caption" style={[s.levelName, side === 'left' ? s.levelLeft : s.levelRight, { color }]}>{name}</T>
    </View>
  );
}

/* ---------------- a small group ---------------- */

const { group } = member;

function GroupSample() {
  const [mine, setMine] = useState(false);
  const [cheered, setCheered] = useState(false);
  const count = group.before + (mine ? 1 : 0);
  return (
    <View style={s.sample} testID="membership-sample-group">
      <View style={s.answerWords}>
        <W role="sectionTitle" aria-live="polite" testID="membership-group-count" style={s.answerText}>{`${count} of ${group.size} have trained this week`}</W>
        <View style={s.bars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: group.size }, (_, index) => <Bar key={index} order={index} on={index < count} />)}
        </View>
        {mine ? <Undo testID="membership-group-mine" text="You’re counted for this week." onUndo={() => setMine(false)} />
          : <QuietAction label="I trained today" testID="membership-group-check" onPress={() => setMine(true)} style={s.start} />}
      </View>
      <View style={s.message}>
        <W>“Back after two weeks away. It felt good to lift again.”</W>
        {cheered ? <Undo testID="membership-group-cheered" text="You said “Good to have you back”." onUndo={() => setCheered(false)} />
          : <QuietAction label="Say “Good to have you back”" testID="membership-group-cheer" onPress={() => setCheered(true)} style={s.start} />}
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
  extras: { gap: calm.space.near },
  tabs: { flexDirection: 'row', gap: calm.space.small },
  tabsTall: { flexWrap: 'wrap' },
  tabSnug: { paddingHorizontal: member.tab.paddingXSnug },
  tab: { flexGrow: 1, minHeight: member.tab.minHeight, paddingHorizontal: member.tab.paddingX, paddingVertical: calm.space.small, borderRadius: calm.radius.pill, alignItems: 'center', justifyContent: 'center' },
  stage: { borderRadius: calm.radius.sheet, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: tones.deep.foot },
  stageFill: { flexGrow: 1, padding: member.stage.padding, gap: calm.space.near },
  sample: { flexGrow: 1, gap: calm.space.near, justifyContent: 'space-between' },
  answer: { flexGrow: 1, minHeight: member.answer.minHeight, justifyContent: 'center' },
  answerWords: { gap: calm.space.small },
  answerText: titleFace('sectionTitle') ?? {},
  asks: { gap: calm.space.small },
  figure: { alignSelf: 'stretch', alignItems: 'center' },
  level: { position: 'absolute', left: 0, right: 0 },
  guide: { height: member.review.guide, opacity: calm.opacity.pressed },
  levelName: { position: 'absolute' },
  levelLeft: { left: 0, top: calm.space.tight },
  levelRight: { right: 0, bottom: calm.space.tight },
  centred: { textAlign: 'center' },
  slider: { minHeight: calm.target, justifyContent: 'center' },
  track: { height: member.review.track, borderRadius: member.review.track },
  knob: { position: 'absolute', width: member.review.handle, height: member.review.handle, borderRadius: calm.radius.pill },
  start: { alignSelf: 'flex-start' },
  bars: { flexDirection: 'row', gap: group.gap },
  bar: { flex: 1, height: group.bar, borderRadius: group.bar, overflow: 'hidden' },
  barFill: { width: '100%', height: '100%', borderRadius: group.bar, transformOrigin: 'left' },
  message: { gap: calm.space.small },
});
