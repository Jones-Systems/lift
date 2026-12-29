// The three things form plus adds, each as a small example people can use before deciding anything: ask the coach, move through a
// reviewed squat, check in with a group. One stage holds them, so changing between them never moves the page.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Reanimated, { cancelAnimation, interpolateColor, runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { typeStyles } from '../../../variants/a/theme';
import { GradientFill, T, useFlowEnv, useTextPoints } from '../kit';
import { haptic, motionEasing, springConfig, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useChoiceKeys } from '../calm/access';
import { Choice, QuietAction, Undo, W } from '../calm/controls';
import { FigureCredit, Squat } from '../calm/figure/Squat';
import { SQUAT_FRAMES, SQUAT_POINTS } from '../calm/figure/squat-tokens';
import { Arrive, On, useTone } from '../calm/Room';
import { calm, tones } from '../calm/tokens';
import { member } from './membership-tokens';

export const EXTRAS = [
  { id: 'review', name: 'Form review', about: 'Go back over your recorded sets. An example:', brief: 'An example from a recorded set' },
  { id: 'coach', name: 'Coach', about: 'Ask by voice or text. An example:', brief: 'Ask by voice or text. An example:' },
  { id: 'group', name: 'Groups', about: 'Train alongside a small group in Community. An example:', brief: 'A small group in Community. An example:' },
] as const;
type ExtraId = (typeof EXTRAS)[number]['id'];

/** The names of the three, and under them the floor: deep, edge to edge and down to the foot of the page, with one example on it. */
export function Extras({ title }: { title: string }) {
  const { height, large, gutter } = useFlowEnv();
  const [at, setAt] = useState<ExtraId>('review');
  // Held here, so an example keeps what was done in it while the others are looked at.
  const [ask, setAsk] = useState(0);
  const [mine, setMine] = useState(false);
  const [cheered, setCheered] = useState(false);
  const short = height < member.stage.short;
  const c = tones.deep;
  const about = EXTRAS.find((item) => item.id === at) ?? EXTRAS[0];
  /** With room to spare, the words stand beside the person instead of above. */
  const beside = at === 'review' && !short && !large;
  return (
    <View style={s.extras} testID="membership-included">
      <Arrive order={1} style={[s.extrasHead, { paddingHorizontal: gutter }]}>
        <W role="bodyStrong" accessibilityRole="header" aria-level={2}>{title}</W>
        <Tabs title={title} at={at} onPick={setAt} />
      </Arrive>
      <View style={[s.floor, { backgroundColor: c.foot }]}>
        <View style={s.floorLight} pointerEvents="none" aria-hidden><GradientFill stops={[[0, c.top, 1], [1, c.foot, 1]]} /></View>
        <On tone="deep">
          <Arrive key={at} style={[s.stage, short && s.stageShort, { paddingHorizontal: gutter }]}>
            {beside ? null : <W role="meta" shade="soft" testID="membership-extra-about">{short ? about.brief : about.about}</W>}
            {at === 'coach' ? <CoachSample at={ask} onAsk={setAsk} /> : at === 'review' ? <ReviewSample short={short} about={beside ? about.about : null} />
              : <GroupSample mine={mine} cheered={cheered} onMine={setMine} onCheered={setCheered} />}
          </Arrive>
        </On>
      </View>
    </View>
  );
}

/** The name turns light only as the dark fill arrives under it, so it can be read all the way through. */
function TabName({ name, place, on, x, y }: { name: string; place?: Place; on: boolean; x: SharedValue<number>; y: SharedValue<number> }) {
  const tone = useTone();
  const { emulated } = useFlowEnv();
  const points = useTextPoints('bodyStrong');
  const ink = useAnimatedStyle(() => {
    const under = place ? 1 - Math.min(1, Math.abs(x.value - place.x) / place.width + Math.abs(y.value - place.y) / place.height) : on ? 1 : 0;
    return { color: interpolateColor(under, [member.tab.turnFrom, member.tab.turnTo], [tone.text, tones.deep.text]) };
  });
  return <Reanimated.Text allowFontScaling={!emulated} style={[typeStyles.bodyStrong, points, ink]}>{name}</Reanimated.Text>;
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
  const fill = useAnimatedStyle(() => ({ width: width.value, height: height.value, transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return (
    <View ref={keys} accessibilityRole="radiogroup" accessibilityLabel={title} style={[s.tabs, large && s.tabsTall, { backgroundColor: tone.lift, borderColor: tone.quietEdge }]}>
      <Reanimated.View pointerEvents="none" style={[s.tabFill, { backgroundColor: tones.deep.top }, fill]} />
      {EXTRAS.map((item) => {
        const on = item.id === at;
        return (
          <Pressable key={item.id} testID={`membership-extra-${item.id}`} accessibilityRole="radio" accessibilityLabel={item.name} accessibilityState={{ checked: on }} aria-checked={on}
            onLayout={(event) => { const { x: left, y: top, width: wide, height: tall } = event.nativeEvent.layout; setPlaces((was) => ({ ...was, [item.id]: { x: left, y: top, width: wide, height: tall } })); }}
            onPress={() => { haptic('selection'); onPick(item.id); }} style={({ pressed }) => [s.tab, compact && s.tabSnug, pressed && s.dim, on && !to && { backgroundColor: tones.deep.top }]}>
            <TabName name={item.name} place={places[item.id]} on={on} x={x} y={y} />
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- the coach ---------------- */

const QUESTIONS = [
  { ask: 'Is 60 kg right today?', answer: 'Last week you did 8 reps at 60 kg with two to spare. Stay there and aim for 9.' },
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
const depthOf = (frame: number) => {
  if (frame < 1) return 'Standing tall';
  const { hip, knee } = SQUAT_POINTS[frame];
  return knee - hip > 0.03 ? 'Hips above the knees' : 'Hips level with the knees';
};

/** One reviewed repetition. It plays through once, then a finger or the arrow keys move it. */
function ReviewSample({ short, about }: { short: boolean; about: string | null }) {
  const tone = useTone();
  const { large } = useFlowEnv();
  const reduce = useReduceMotion();
  const least = short ? member.review.sizeShort : member.review.size;
  /** On a short phone the words stand beside the person, so both are seen at once. */
  const tight = short && !large;
  /** The person stands as tall as the page leaves room for. */
  const [room, setRoom] = useState<number>(least);
  const size = Math.min(member.review.sizeMax, Math.max(least, room));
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
  // The knob's middle goes to the finger, all the way to both ends.
  const drag = (event: GestureResponderEvent) => { if (width) set((((event.nativeEvent.locationX ?? 0) - member.review.handle / 2) / (width - member.review.handle)) * LAST); };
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
  /** Moves the person from where this repetition stopped to the depth it was meant to reach, and back. */
  const shown = frame > member.review.start + 1;
  const show = () => {
    haptic('light');
    cancelAnimation(at);
    at.value = withTiming(shown ? member.review.start : LAST, timingConfig(member.review.showMs, reduce, motionEasing.inOut));
  };
  const step = (by: number) => set(frame + by);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: (at.value / LAST) * Math.max(0, width - member.review.handle) }] }));
  const points = SQUAT_POINTS[frame];
  const keyboard = Platform.OS === 'web' ? { tabIndex: 0 as const, onKeyDown: (event: { key: string; preventDefault: () => void }) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (by) { event.preventDefault(); step(by); }
    if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); set(event.key === 'Home' ? 0 : LAST); }
  } } : null;
  const finding = (
    <View style={[s.finding, (large || tight) && s.findingTall]}>
      <View style={large || tight ? null : s.grow}>
        <W role="bodyStrong" aria-live="polite" testID="membership-review-depth">{shown ? 'Level with the knees' : 'This rep stopped a little high'}</W>
        <W role="meta" shade="soft">{shown ? 'This is the depth to aim for, if it feels comfortable.' : 'Next set, sit slightly lower if it feels comfortable.'}</W>
      </View>
      <QuietAction label={shown ? 'My rep' : 'Show me'} accessibilityLabel={shown ? 'Show my rep again' : 'Show me the depth to aim for'} testID="membership-review-show" onPress={show} style={[s.show, tight && s.start]} />
    </View>
  );
  const person = (
    <View style={[s.figure, tight && s.figureTight, { minHeight: least }]} onLayout={(event) => setRoom(Math.floor(event.nativeEvent.layout.height))} {...pan.panHandlers}>
      {about ? <W role="meta" shade="soft" style={s.about} testID="membership-extra-about">{about}</W> : null}
      <View style={[s.picture, { height: size }, !!about && s.pictureAside]}>
        <Squat frame={frame} height={size} label={`A person doing a back squat. ${depthOf(frame)}.`} />
      </View>
      <View pointerEvents="none" style={[s.levels, { height: size }]}>
        <Level name="Hips" at={points.hip * size} color={tone.action} side="right" />
        <Level name="Knees" at={points.knee * size} color={tone.soft} side="left" />
      </View>
    </View>
  );
  return (
    <View style={s.sample} testID="membership-sample-review">
      {tight ? <View style={s.together}><View style={s.grow}>{finding}</View>{person}</View> : person}
      <View testID="membership-review-slider" accessible accessibilityRole="adjustable" accessibilityLabel="Move through the squat" accessibilityValue={{ min: 0, max: LAST, now: frame, text: depthOf(frame) }} aria-valuemin={0} aria-valuemax={LAST} aria-valuenow={frame} aria-valuetext={depthOf(frame)}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment' ? 1 : -1)} {...keyboard}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
        onResponderGrant={drag} onResponderMove={drag} style={s.slider}>
        <View pointerEvents="none" style={[s.track, { backgroundColor: tone.edge }]} />
        <View pointerEvents="none" style={[s.stop, { backgroundColor: tone.text, left: (member.review.start / LAST) * Math.max(0, width - member.review.handle) + (member.review.handle - member.review.stop) / 2 }]} />
        <Reanimated.View pointerEvents="none" style={[s.knob, { backgroundColor: tone.main }, knob]} />
      </View>
      {tight ? null : finding}
      <FigureCredit />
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

function GroupSample({ mine, cheered, onMine, onCheered }: { mine: boolean; cheered: boolean; onMine: (mine: boolean) => void; onCheered: (cheered: boolean) => void }) {
  const count = group.before + (mine ? 1 : 0);
  return (
    <View style={s.sample} testID="membership-sample-group">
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
  tabFill: { position: 'absolute', left: 0, top: 0, borderRadius: calm.radius.sheet, borderCurve: 'continuous' },
  dim: { opacity: calm.opacity.pressed },
  tabSnug: { paddingHorizontal: member.tab.paddingXSnug },
  tab: { flexGrow: 1, minHeight: member.tab.minHeight, paddingHorizontal: member.tab.paddingX, paddingVertical: calm.space.small, borderRadius: calm.radius.sheet, alignItems: 'center', justifyContent: 'center' },
  floor: { flexGrow: 1, borderTopLeftRadius: member.stage.radius, borderTopRightRadius: member.stage.radius, borderCurve: 'continuous', overflow: 'hidden' },
  floorLight: { ...StyleSheet.absoluteFill },
  stage: { flexGrow: 1, paddingTop: member.stage.paddingTop, paddingBottom: calm.space.base, gap: calm.space.near },
  stageShort: { paddingTop: calm.space.base, gap: calm.space.small },
  sample: { flexGrow: 1, gap: calm.space.small, justifyContent: 'space-between' },
  answer: { flexGrow: 1, justifyContent: 'center', paddingVertical: calm.space.base },
  answerWords: { gap: calm.space.near },
  asks: { gap: calm.space.small },
  figure: { alignSelf: 'stretch', flexGrow: 1 },
  figureTight: { flexGrow: 0, width: member.review.widthShort },
  together: { flexDirection: 'row', alignItems: 'center', gap: calm.space.near },
  about: { maxWidth: member.review.about },
  picture: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' },
  pictureAside: { left: member.review.aside },
  levels: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  level: { position: 'absolute', left: 0, right: 0 },
  guide: { height: member.review.guide, opacity: calm.opacity.pressed },
  levelName: { position: 'absolute' },
  levelLeft: { left: 0, top: calm.space.tight },
  levelRight: { right: 0, bottom: calm.space.tight },
  slider: { minHeight: calm.target, justifyContent: 'center' },
  track: { height: member.review.track, borderRadius: member.review.track },
  stop: { position: 'absolute', width: member.review.stop, height: member.review.stopHeight, borderRadius: member.review.stop },
  knob: { position: 'absolute', width: member.review.handle, height: member.review.handle, borderRadius: calm.radius.pill },
  finding: { flexDirection: 'row', alignItems: 'center', gap: calm.space.near },
  findingTall: { flexDirection: 'column', alignItems: 'stretch' },
  show: { paddingHorizontal: member.review.showX },
  start: { alignSelf: 'flex-start' },
  bars: { flexDirection: 'row', gap: group.gap },
  bar: { flex: 1, height: group.bar, borderRadius: group.bar, overflow: 'hidden' },
  barFill: { width: '100%', height: '100%', borderRadius: group.bar, transformOrigin: 'left' },
  message: { gap: calm.space.small },
});
