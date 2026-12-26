// A lively paper miniature of the screen someone came from, whose parts can be tapped, plus the pieces the later steps share: a
// cut-out picture of one part, paper that settles from the way you are heading, and a nod from the base when a piece is touched.
// It is drawn by us from the app's own colours and figure; it is never a capture of the person's screen.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { clipForMovement } from '../../shared/figure/exercises';
import { Icon } from '../../shared/icons';
import { PaperFigure } from '../../shared/illustration';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { Ladybug, LADYBUG_RATIO } from '../friendly/Ladybug';
import { useChoiceKeys } from '../friendly/access';
import { friendly } from '../friendly/tokens';
import { GradientFill, T } from '../kit';
import { flow } from '../tokens';
import { PARTS, SCREEN_NAME, type PartId } from './noteModel';
import { report } from './report-tokens';

const m = report.mini;
const motion = report.motion;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

/* ---------------- shared by the steps ---------------- */

/** What a step knows about the page it is on. */
export const StepScene = createContext<Readonly<{
  /** Which way the person is heading: 1 on, -1 back. */
  dir: 1 | -1;
  /** This step is on its way out. */
  leaving: boolean;
  /** When the words of the step before are out of the way, so that words never lie on words. */
  clearAt: number;
  /** Bring a piece of the step clear of the hill. */
  show: (piece: View | null) => void;
  /** Goes round the step's heading, where reading carries on after a change of step. */
  heading: RefObject<View | null> | null;
}>>({ dir: 1, leaving: false, clearAt: 0, show: () => undefined, heading: null });

/** How long a piece that has just been laid down still has to wait for that. Everything can be tapped all the while. */
export function useClear(): number {
  const { clearAt } = useContext(StepScene);
  const [wait] = useState(() => Math.max(0, clearAt - Date.now()));
  return wait;
}

/** A step on its way out gives up its test ids, so an id always means the step that is showing. */
export function useTag(): (id: string) => string | undefined {
  const { leaving } = useContext(StepScene);
  return (id) => (leaving ? undefined : id);
}

/** Paper laid down: it slides in from the way you are heading, a little lifted, and settles. */
export function Settle({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const { dir } = useContext(StepScene);
  const wait = useClear();
  const laid = useSharedValue(reduce ? 1 : 0);
  const seen = useSharedValue(reduce || !wait ? 1 : 0);
  useEffect(() => {
    if (reduce) { laid.value = 1; seen.value = 1; return undefined; }
    laid.value = withDelay(wait + index * motion.step, withSpring(1, motion.lay));
    if (wait) seen.value = withDelay(wait + index * motion.wordsStep, withTiming(1, { duration: motion.wordsMs }));
    return () => { cancelAnimation(laid); cancelAnimation(seen); seen.value = 1; };
  }, [index, laid, reduce, seen, wait]);
  const lay = useAnimatedStyle(() => {
    const left = 1 - laid.value;
    return { opacity: seen.value, transform: [{ translateX: left * dir * motion.travel }, { translateY: -left * motion.lift }, { rotate: `${left * dir * motion.tilt}deg` }] };
  });
  return <Reanimated.View style={[style, lay]}>{children}</Reanimated.View>;
}

/** A nod from the base, like grass, each time `count` changes while the piece is `active`. */
export function useNod(count: number, angle: number = motion.nodAngle, active = true) {
  const reduce = useReduceMotion();
  const bend = useSharedValue(0);
  const seen = useRef(count);
  useEffect(() => {
    if (count === seen.current) return;
    seen.current = count;
    if (reduce || !active) return;
    bend.value = withSequence(withTiming(angle, { duration: motion.nodMs, easing: Easing.out(Easing.quad) }), withSpring(0, motion.nod));
  }, [active, angle, bend, count, reduce]);
  useEffect(() => () => cancelAnimation(bend), [bend]);
  return useAnimatedStyle(() => ({ transform: [{ rotate: `${bend.value}deg` }] }));
}

export type Rect = Readonly<{ x: number; y: number; w: number; h: number }>;

/** The ladybug's place on a picture: on its top edge, towards the outer corner. */
export const perchOn = (picture: Rect) => ({
  x: picture.x + picture.w * report.picture.bugX, y: picture.y + report.picture.bugY, size: report.picture.bug, facing: 'left' as const,
});

/** The picture as the step before left it: where it was and, when the ladybug sat on it, how large the ladybug was. */
export type Coming = Readonly<{ from: Rect; rider: number | null; onRest: () => void }>;

/**
 * Brings the picture along from where it was on the step before, so it is plainly the same piece of paper. It hangs from the ladybug's
 * place on its edge, and the ladybug sits there all the way: the two are one piece until they come to rest.
 */
export function Carry({ coming, at, bug = report.picture.bug, children }: {
  coming: Coming | null; at: Rect | null; children: ReactNode;
  /** The ladybug's size where the picture comes to rest. */
  bug?: number;
}) {
  const reduce = useReduceMotion();
  // On the step that is leaving, the picture has already gone ahead.
  const { leaving } = useContext(StepScene);
  const travelling = !!coming && !reduce;
  const t = useSharedValue(travelling ? 0 : 1);
  const ready = at !== null;
  const rest = useRef(coming?.onRest);
  useEffect(() => {
    if (!travelling || !ready) return undefined;
    const done = () => rest.current?.();
    t.value = withTiming(1, { duration: motion.carryMs, easing: Easing.bezier(0.35, 0, 0.2, 1) }, (finished) => { if (finished) scheduleOnRN(done); });
    return () => cancelAnimation(t);
  }, [ready, t, travelling]);
  const start = coming ? perchOn(coming.from) : null;
  const end = at ? perchOn(at) : null;
  const dx = start && end ? start.x - end.x : 0;
  const dy = start && end ? start.y - end.y : 0;
  const scale = coming && at ? coming.from.w / at.w : 1;
  // From the middle of the picture to the ladybug's place on it.
  const px = at ? at.w * (report.picture.bugX - 0.5) : 0;
  const py = at ? report.picture.bugY - at.h / 2 : 0;
  // Unseen for the one frame before its place is known, so it never jumps.
  const seen = leaving || (travelling && !ready) ? 0 : 1;
  const ride = useAnimatedStyle(() => ({ opacity: seen, transform: [{ translateX: dx * (1 - t.value) }, { translateY: dy * (1 - t.value) }] }));
  const size = useAnimatedStyle(() => {
    const small = (scale - 1) * (1 - t.value);
    return { transform: [{ translateX: -px * small }, { translateY: -py * small }, { scale: 1 + small }] };
  });
  const rider = coming?.rider ?? null;
  const high = bug * LADYBUG_RATIO;
  const sits = useAnimatedStyle(() => {
    const big = rider ? 1 + (rider / bug - 1) * (1 - t.value) : 1;
    return { transform: [{ translateY: (high * (1 - big)) / 2 }, { scale: big }] };
  });
  return (
    <Reanimated.View style={[s.carry, ride]}>
      <Reanimated.View style={size}>{children}</Reanimated.View>
      {rider && at ? (
        <Reanimated.View {...hidden} style={[s.rider, { left: at.w * report.picture.bugX - bug / 2, top: report.picture.bugY - high }, sits]}><Ladybug size={bug} facing="left" /></Reanimated.View>
      ) : null}
    </Reanimated.View>
  );
}

/* ---------------- the miniature ---------------- */

export type MiniLayout = Readonly<{ k: number; width: number; height: number; parts: Record<PartId, Rect> }>;

/** The largest miniature that fits a space, never so small that a part drops under 48 points. The figure's panel takes up the difference. */
export function fitMini(width: number, height: number): MiniLayout {
  const k = Math.max(m.minScale, Math.min(width / m.width, height / m.height, m.maxScale));
  const spare = Math.max(m.minSpare, Math.min(m.maxSpare, height / k - m.height));
  const place = (box: { x: number; y: number; w: number; h: number }, down = 0, taller = 0): Rect => ({
    x: box.x * k, y: (box.y + down) * k, w: box.w * k, h: (box.h + taller) * k,
  });
  return {
    k, width: m.width * k, height: (m.height + spare) * k,
    parts: {
      timer: place(m.timer), figure: place(m.figure, 0, spare), sets: place(m.sets, spare), weight: place(m.weight, spare), button: place(m.button, spare),
    },
  };
}

/** A point on the upright miniature, moved to where it is once the miniature is tilted about its middle. */
export function onTilt(layout: MiniLayout, x: number, y: number): { x: number; y: number } {
  const turn = (m.tilt * Math.PI) / 180;
  const cx = layout.width / 2;
  const cy = layout.height / 2;
  return { x: cx + (x - cx) * Math.cos(turn) - (y - cy) * Math.sin(turn), y: cy + (x - cx) * Math.sin(turn) + (y - cy) * Math.cos(turn) };
}

export function MiniScreen({ layout, selected, onSelect, landed }: {
  layout: MiniLayout; selected: PartId | null; onSelect: (part: PartId) => void;
  /** Goes up each time the ladybug lands; the part under it nods. */
  landed: number;
}) {
  const tag = useTag();
  const { k } = layout;
  const keys = useChoiceKeys();
  return (
    <View ref={keys} testID={tag('margin-mini')} accessibilityRole="radiogroup" accessibilityLabel={`${SCREEN_NAME}. Which part went wrong?`}
      style={[s.phone, { width: layout.width, height: layout.height, borderRadius: m.radius * k, borderWidth: m.rim * k, transform: [{ rotate: `${m.tilt}deg` }] }]}>
      <View style={[s.phoneInner, { left: -m.rim * k, top: -m.rim * k, width: layout.width, height: layout.height }]}>
        <View {...hidden} style={[s.miniTitle, { left: m.titleX * k, top: m.titleY * k, gap: m.titleGap }]}>
          <MiniText display size={m.titleSize} k={k}>Back squat</MiniText>
          <MiniText soft size={m.metaSize} k={k}>Rest, then set 3</MiniText>
        </View>
        {PARTS.map((part, index) => (
          <MiniPart key={part.id} id={part.id} name={part.name} rect={layout.parts[part.id]} index={index} chosen={selected === part.id} landed={landed}
            onPress={() => onSelect(part.id)}>
            <PartArt id={part.id} k={k} rect={layout.parts[part.id]} playing={selected === part.id} />
          </MiniPart>
        ))}
      </View>
    </View>
  );
}

function MiniPart({ id, name, rect, index, chosen, landed, onPress, children }: {
  id: PartId; name: string; rect: Rect; index: number; chosen: boolean; landed: number; onPress: () => void; children: ReactNode;
}) {
  const tag = useTag();
  const [taps, setTaps] = useState(0);
  const touched = useNod(taps, motion.nodAngle * (index % 2 ? -1 : 1));
  const steppedOn = useNod(landed, motion.nodLand, chosen);
  // One small ripple down the screen as it arrives: these pieces can be touched.
  const wave = useWave(index);
  const round = id === 'timer';
  return (
    <Reanimated.View style={[s.part, { left: rect.x, top: rect.y, width: rect.w, height: rect.h }, touched]}>
      <Reanimated.View style={[s.base, s.fill, steppedOn]}>
        <Reanimated.View style={[s.base, s.fill, wave]}>
          <Pressable testID={tag(`margin-part-${id}`)} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ checked: chosen }} aria-checked={chosen}
            onPress={() => { haptic('selection'); setTaps((n) => n + 1); onPress(); }} style={({ pressed }) => [s.fill, s.centre, pressed && s.pressed]}>
            <View {...hidden} style={s.centre}>{children}</View>
            {chosen ? <View {...hidden} style={[s.chosen, { borderRadius: round ? rect.h : m.panelRadius * (rect.w / m.figure.w) }]} /> : null}
          </Pressable>
        </Reanimated.View>
      </Reanimated.View>
    </Reanimated.View>
  );
}

function useWave(index: number) {
  const reduce = useReduceMotion();
  const bend = useSharedValue(0);
  useEffect(() => {
    if (reduce) return undefined;
    bend.value = withDelay(motion.waveDelay + index * motion.waveStep, withSequence(
      withTiming(index % 2 ? -motion.wave : motion.wave, { duration: motion.nodMs * 2, easing: Easing.out(Easing.quad) }), withSpring(0, motion.nod),
    ));
    return () => cancelAnimation(bend);
  }, [bend, index, reduce]);
  return useAnimatedStyle(() => ({ transform: [{ rotate: `${bend.value}deg` }] }));
}

/** Words drawn on the miniature. They belong to the picture, so they follow its scale, but never drop under 13 points. */
function MiniText({ children, size, k, display, soft, tone }: { children: string; size: number; k: number; display?: boolean; soft?: boolean; tone?: string }) {
  const fontSize = Math.max(report.minText, size * k);
  return (
    <T fixed role={display ? 'sectionTitle' : 'bodyStrong'}
      style={[{ fontSize, lineHeight: fontSize * 1.2 }, soft ? s.soft : null, tone ? { color: tone } : null]}>{children}</T>
  );
}

/* ---------------- the parts, drawn ---------------- */

/** One part of the screen at scale `k`. `cut` draws the shorter version that fits a small picture. */
export function PartArt({ id, k, rect, playing, cut }: { id: PartId; k: number; rect?: Rect; playing?: boolean; cut?: boolean }) {
  switch (id) {
    case 'timer': return <TimerArt k={k} still={cut} />;
    case 'figure': return <FigureArt k={k} width={rect?.w} height={rect?.h} playing={!!playing} still={cut} />;
    case 'sets': return <SetsArt k={k} cut={cut} />;
    case 'weight': return <WeightArt k={k} cut={cut} />;
    case 'button': return <DoneArt k={k} width={cut ? undefined : rect?.w} />;
  }
}

const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);

/** The rest timer: the ring runs round to the time left once, then holds. */
function TimerArt({ k, still }: { k: number; still?: boolean }) {
  const reduce = useReduceMotion();
  const size = m.ring * k;
  const r = (size - m.ringWidth * k) / 2;
  const round = 2 * Math.PI * r;
  const left = useSharedValue(still || reduce ? motion.ringLeft : 1);
  useEffect(() => {
    if (still || reduce) { left.value = motion.ringLeft; return undefined; }
    left.value = withTiming(motion.ringLeft, { duration: motion.ringMs, easing: Easing.out(Easing.cubic) });
    return () => cancelAnimation(left);
  }, [left, reduce, still]);
  const run = useAnimatedProps(() => ({ strokeDashoffset: round * (1 - left.value) }));
  return (
    <View style={[s.centre, s.ring, { width: size, height: size }]}>
      <View style={s.under}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} fill={friendly.color.white} stroke={report.color.track} strokeWidth={m.ringWidth * k} />
          <AnimatedCircle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={friendly.color.action} strokeWidth={m.ringWidth * k} strokeLinecap="round"
            strokeDasharray={`${round} ${round}`} animatedProps={run} rotation={-90} origin={`${size / 2}, ${size / 2}`} />
        </Svg>
      </View>
      <MiniText size={m.timeSize} k={k}>0:42</MiniText>
    </View>
  );
}

/** The paper figure squats on its mat for a couple of reps, then stands. Choosing it asks for one more. */
function FigureArt({ k, width, height, playing, still }: { k: number; width?: number; height?: number; playing: boolean; still?: boolean }) {
  const reduce = useReduceMotion();
  const cycleMs = clipForMovement('squat').cycleMs;
  const reps = useSharedValue(0);
  useRep(reps, still || reduce ? 0 : motion.reps, cycleMs, playing && !reduce);
  const w = width ?? m.figureSize * k;
  const h = height ?? m.figureSize * k;
  const size = Math.min(w, h * 1.03);
  const sun = h * 0.3;
  return (
    <View style={[s.panel, { width: w, height: h, borderRadius: m.panelRadius * k }]}>
      <View style={s.under}>
        <Svg width={w} height={h}>
          <Circle cx={w * 0.83} cy={h * 0.3} r={sun} fill={report.color.panelSun} opacity={report.opacity.sunDisc} />
          <Path d={`M0 ${h * 0.8} C ${w * 0.2} ${h * 0.66} ${w * 0.42} ${h * 0.7} ${w * 0.6} ${h * 0.78} S ${w * 0.9} ${h * 0.8} ${w} ${h * 0.7} V ${h} H 0 Z`} fill={report.color.panelHill} />
          <Ellipse cx={w / 2} cy={h * 0.95} rx={size * 0.5} ry={h * 0.045} fill={friendly.color.shade} />
        </Svg>
      </View>
      <View style={s.figure}>
        <PaperFigure movement="squat" state="demo" size={size} progress={reps} decorative />
      </View>
    </View>
  );
}

/** Plays `first` reps once on arrival, and one more each time `again` turns true. */
function useRep(reps: SharedValue<number>, first: number, cycleMs: number, again: boolean) {
  useEffect(() => {
    const count = again ? 1 : first;
    if (!count) { reps.value = 0; return undefined; }
    reps.value = 0;
    reps.value = withTiming(count, { duration: count * cycleMs, easing: Easing.linear });
    return () => cancelAnimation(reps);
  }, [again, cycleMs, first, reps]);
}

/** Sets as stepping stones: two done, the one that is next, one to come. */
function SetsArt({ k, cut }: { k: number; cut?: boolean }) {
  const size = m.stone * k;
  const stones = cut ? [2, 3] : [1, 2, 3, 4];
  return (
    <View style={[s.row, { gap: m.stoneGap * k }]}>
      {stones.map((set, index) => (
        <View key={set} style={[s.row, { gap: m.stoneGap * k }]}>
          {index > 0 ? <View style={[s.bridge, { width: m.bridge * k, height: m.bridgeHeight * k }, set <= 3 && s.bridgeDone]} /> : null}
          <View style={[s.stone, { width: size, height: size }, set < 3 ? s.stoneDone : set === 3 ? [s.stoneNow, { borderWidth: m.stoneRing }] : s.stoneLater]}>
            {set < 3 ? <Icon name="check" size={size * 0.55} color={friendly.color.onAction} /> : <MiniText size={m.stoneText} k={k}>{`${set}`}</MiniText>}
          </View>
        </View>
      ))}
    </View>
  );
}

function WeightArt({ k, cut }: { k: number; cut?: boolean }) {
  const pill = (value: string, unit: string, second: boolean) => (
    <View style={[s.pill, second ? s.pillReps : s.pillWeight, {
      height: m.pillHeight * k, paddingHorizontal: m.pillGap * 1.6 * k, gap: m.pillGap * 0.5 * k,
      borderRadius: (second ? m.pillRadiusB : m.pillRadiusA) * k,
    }, !cut && s.pillWide]}>
      <MiniText size={m.pillText} k={k}>{value}</MiniText>
      <MiniText soft size={m.pillUnit} k={k}>{unit}</MiniText>
    </View>
  );
  return (
    <View style={[cut ? s.stackedPills : s.row, { gap: m.pillGap * (cut ? 0.6 : 1) * k }, !cut && { width: m.weight.w * 0.94 * k }]}>
      {pill('60', 'kg', false)}
      {pill('8', 'reps', true)}
    </View>
  );
}

function DoneArt({ k, width }: { k: number; width?: number }) {
  const w = width ? width * 0.94 : m.doneHeight * 2.3 * k;
  return (
    <View style={[s.done, s.centre, { width: w, height: m.doneHeight * k, borderRadius: m.doneRadius * k }]}>
      <GradientFill stops={flow.gradient.action} radius={m.doneRadius * k} />
      <View style={s.over}><MiniText size={m.doneText} k={k} tone={friendly.color.onAction}>Done</MiniText></View>
    </View>
  );
}

/* ---------------- the cut-out picture ---------------- */

/** A small paper picture of one part, or of the whole screen when no part was picked. Never carries meaning alone. */
export function PartPicture({ part, width, height, k, tilt = report.picture.tilt }: { part: PartId | null; width: number; height: number; k: number; tilt?: number }) {
  return (
    <View {...hidden} style={[s.picture, report.pictureRadius, { width, height, transform: [{ rotate: `${tilt}deg` }] }]}>
      {part === null ? <WholeScreen size={height * 0.86} /> : part === 'figure'
        ? <FigureArt k={k} width={width} height={height} playing={false} still />
        : <PartArt id={part} k={k} cut />}
    </View>
  );
}

/** The whole screen as a thumbnail, for a problem somewhere else in the app. */
function WholeScreen({ size }: { size: number }) {
  const c = friendly.color;
  return (
    <Svg width={size * 0.7} height={size} viewBox="0 0 70 100">
      <Path d="M12 3 H57 C64 3 67 7 67 13 V87 C67 94 63 97 56 97 H13 C6 97 3 93 3 86 V13 C3 6 6 3 12 3 Z" fill={c.white} stroke={c.aqua} strokeWidth={3} />
      <Circle cx={53} cy={17} r={8} fill={c.white} stroke={c.action} strokeWidth={3.4} />
      <Path d="M11 14 H34" stroke={c.ink} strokeWidth={5} strokeLinecap="round" />
      <Path d="M10 34 C10 30 12 29 16 29 H55 C59 29 60 31 60 35 V55 C60 59 58 60 54 60 H16 C12 60 10 58 10 54 Z" fill={c.sunSoft} />
      <Circle cx={48} cy={39} r={7} fill={c.sun} />
      <Path d="M10 54 C22 46 32 48 42 52 S55 54 60 50 V55 C60 59 58 60 54 60 H16 C12 60 10 58 10 54 Z" fill={c.hillMid} />
      <Circle cx={18} cy={70} r={4.4} fill={c.action} /><Circle cx={31} cy={70} r={4.4} fill={c.action} /><Circle cx={44} cy={70} r={4.4} fill={c.aqua} />
      <Path d="M15 86 H55" stroke={c.action} strokeWidth={10} strokeLinecap="round" />
    </Svg>
  );
}

const s = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  under: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  over: { zIndex: 1 },
  carry: { zIndex: 2 },
  rider: { position: 'absolute', pointerEvents: 'none' },
  soft: { color: friendly.color.secondary },

  phone: { backgroundColor: report.color.screen, borderColor: friendly.color.cut, borderCurve: 'continuous', boxShadow: friendly.shadow.lifted },
  phoneInner: { position: 'absolute' },
  miniTitle: { position: 'absolute', pointerEvents: 'none' },
  part: { position: 'absolute', transformOrigin: 'bottom' },
  base: { transformOrigin: 'bottom' },
  pressed: { transform: [{ scale: report.motion.press }] },
  chosen: {
    position: 'absolute', top: m.chosenInset, bottom: m.chosenInset, left: m.chosenInset, right: m.chosenInset,
    borderWidth: m.chosenWidth, borderColor: report.color.chosen, borderCurve: 'continuous', pointerEvents: 'none',
  },

  ring: { borderRadius: friendly.radius.pill, boxShadow: friendly.shadow.paper },
  panel: { overflow: 'hidden', backgroundColor: report.color.panel, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'flex-end' },
  figure: { zIndex: 1 },
  bridge: { borderRadius: friendly.radius.pill, backgroundColor: report.color.track },
  bridgeDone: { backgroundColor: friendly.color.grass },
  stone: { borderRadius: friendly.radius.pill, alignItems: 'center', justifyContent: 'center' },
  stoneDone: { backgroundColor: friendly.color.action },
  stoneNow: { backgroundColor: friendly.color.white, borderColor: friendly.color.action },
  stoneLater: { backgroundColor: friendly.color.hillMid },
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' },
  pillWide: { flex: 1 },
  pillWeight: { backgroundColor: friendly.color.blueSoft },
  pillReps: { backgroundColor: friendly.color.coralSoft },
  stackedPills: { alignItems: 'center' },
  done: { backgroundColor: friendly.color.action, borderCurve: 'continuous', boxShadow: friendly.shadow.paper },

  picture: {
    overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: friendly.color.white, borderCurve: 'continuous',
    boxShadow: friendly.shadow.paper,
  },
});
