// Film a set, before any camera: one scene that shows how to set the phone up. It is a side view of the room, and the
// three tips are three moments of the same story: books slide under the phone until it is hip high, the lifter takes
// three big steps back until the picture holds them head to feet, and the phone swings round to their side. The story
// follows the finger and settles on a tip; nothing fades. The camera only turns on from the button.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Text as SvgText } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { poseFrom } from '../../shared/figure/clip';
import { solveRig } from '../../shared/figure/rig';
import { GradientFill, LinkAction, T, useFlowEnv, useLineGlyph } from '../kit';
import { threadPath, type Pt } from './motion';
import { PaperLifter } from './PaperLifter';
import { Bump, flatPath, framePath } from './ScanStage';
import { Pill, Round, Sheet, useStepName, Words } from './ScanParts';
import {
  ANKLE, CAN_TELL, CANT_TELL, clamp01, easeInOut, easeOut, FILM, FILM_LINE, foldRig, reachFor, standAt, STEP_LENGTH, through, TIPS, walkPose,
} from './scanModel';
import { scan } from './scan.tokens';
import { body } from './tokens';
import { REVIEW_FLOOR_Y } from './reviewModel';

const G_ = scan.guide;
const K = scan.color;
const CUT = scan.line.cut;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
const M = scan.motion;

export function ScanGuide({ insetTop, insetBottom, onOpen, onClose }: { insetTop: number; insetBottom: number; onOpen: () => void; onClose: () => void }) {
  const { width, height, gutter, compact, large } = useFlowEnv();
  const [tip, setTip] = useState(0);
  const [tell, setTell] = useState(false);
  useStepName('Film a set');
  const lock = useLineGlyph('inline', 'meta');
  const roomy = height - insetTop - insetBottom >= scan.room.shortBelow;

  return (
    <View testID="scan-guide" style={s.fill}>
      <ScrollView style={s.fill} testID="scan-guide-scroll" contentContainerStyle={[s.content, { paddingTop: insetTop + scan.room.topInset }]}>
        <View style={[s.head, { paddingHorizontal: gutter }]}>
          <Round icon="x" label="Close filming" onPress={onClose} testID="scan-close" />
          <View style={s.fill}>
            <T role="sectionTitle" accessibilityRole="header" testID="scan-guide-title">{`Film a ${FILM.exercise.toLowerCase()}`}</T>
            <Words size={scan.words.setLine.size} line={scan.words.setLine.line} role="bodyStrong" tone="secondary">{FILM_LINE}</Words>
          </View>
          {compact || large ? null : <T role="sectionTitle" {...hidden}>form</T>}
        </View>
        <GuideScene width={width} tip={tip} onTip={setTip} scale={large ? (roomy ? G_.compactScale : G_.smallestScale) : roomy ? 1 : G_.shortScale} above={G_.aboveU + (roomy && !large ? G_.roomyU : 0)} />
        <View style={[s.below, { paddingHorizontal: gutter }]}>
          <TipPath tip={tip} onTip={setTip} width={width - gutter * 2} labels={!large && roomy} />
          <View style={roomy && !large ? s.tipRoom : null} accessibilityLiveRegion="polite" testID="scan-tip">
            <T role="sectionTitle">{TIPS[tip].title}</T>
            <T>{TIPS[tip].text}</T>
          </View>
          <View style={s.promise}>
            <View style={{ marginTop: lock.top }}><Icon name="lock" size={lock.size} color={K.secondary} /></View>
            <T role="meta" tone="secondary" style={s.fill}>
              The camera turns on only when you tap. You’ll see a paper figure, and your video stays on your phone and is never shown to anyone.
            </T>
          </View>
          <LinkAction label="What the camera can and can’t tell" trailing="chevron-right" onPress={() => { haptic('selection'); setTell(true); }} testID="scan-tell-open" />
        </View>
      </ScrollView>
      <View style={[s.dock, { paddingHorizontal: gutter, paddingBottom: insetBottom + scan.gap.tight }]}>
        <View style={s.dockFade}><GradientFill stops={scan.gradient.floorFade} /></View>
        <Pill label="Open the camera" onPress={onOpen} testID="scan-open-camera" />
        <Pill kind="bare" label="Not now" onPress={onClose} testID="scan-not-now" />
      </View>
      {tell ? <Tell onClose={() => setTell(false)} /> : null}
    </View>
  );
}

function Tell({ onClose }: { onClose: () => void }) {
  const list = (items: readonly string[], can: boolean) => items.map((item) => (
    <View key={item} style={s.tellRow} accessible accessibilityLabel={`${can ? 'Can tell' : 'Can’t tell'}: ${item}`}>
      <View style={[s.tellMark, can ? s.tellCan : s.tellCant]}><Icon name={can ? 'check' : 'minus'} size="inline" color={can ? K.onAction : K.ink} /></View>
      <T style={s.fill}>{item}</T>
    </View>
  ));
  return (
    <Sheet title="What the camera can tell" onClose={onClose} closeLabel="Close" testID="scan-tell"
      footer={<Pill kind="quiet" label="Got it" onPress={onClose} testID="scan-tell-close" />}>
      <View style={s.tellList}>{list(CAN_TELL, true)}</View>
      <T role="sectionTitle" accessibilityRole="header">And what it can’t</T>
      <View style={s.tellList}>{list(CANT_TELL, false)}</View>
      <T tone="secondary">It isn’t a score, and it doesn’t change your plan. The replay is a flat side view, so the figure can’t be turned.</T>
    </Sheet>
  );
}

/* ---------------- the path of tips ---------------- */

/** Three stepping stones joined by one thread. The thread is drawn as far as the tip you are on. */
function TipPath({ tip, onTip, width, labels }: { tip: number; onTip: (tip: number) => void; width: number; labels: boolean }) {
  const reduce = useReduceMotion();
  const cell = width / TIPS.length;
  const at = (index: number) => cell * (index + 0.5);
  const y = G_.node / 2 + G_.pathPad;
  const d = `M${at(0)} ${y} C${at(0) + cell * 0.35} ${y - 13} ${at(1) - cell * 0.35} ${y + 13} ${at(1)} ${y} S${at(2) - cell * 0.35} ${y + 13} ${at(2)} ${y}`;
  return (
    <View accessibilityRole="tablist" accessibilityLabel="Three filming tips" style={s.path}>
      <View style={s.pathLine}>
        <Svg width={width} height={G_.node + G_.pathPad * 2}>
          <Path d={d} fill="none" stroke={K.rackDeep} strokeWidth={G_.lineWidth} strokeDasharray="1 6" strokeLinecap="round" />
        </Svg>
      </View>
      {TIPS.map((item, index) => {
        const on = index === tip;
        const seen = index <= tip;
        return (
          <Pressable key={item.id} testID={`scan-tip-${item.id}`} accessibilityRole="tab" accessibilityState={{ selected: on }}
            accessibilityLabel={`Tip ${index + 1} of ${TIPS.length}: ${item.title}`} onPress={() => { haptic('selection'); onTip(index); }}
            style={({ pressed }) => [s.stone, { width: cell }, pressed && s.pressed]}>
            <Bump playKey={reduce ? 0 : on ? 1 : 0} soft>
              <View style={[s.node, seen && s.nodeSeen, on && s.nodeOn]}>
                <T fixed role="bodyStrong" tone={seen ? 'onAction' : 'ink'}>{index + 1}</T>
              </View>
            </Bump>
            {labels ? <T role="meta" tone={on ? 'ink' : 'secondary'} style={s.stoneLabel}>{item.short}</T> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- the scene ---------------- */

/** Rig units. The room's floor line is the rig's; depth `z` comes towards the viewer. */
const FLOOR = REVIEW_FLOOR_Y;
const EYE = 132;
const FAR = 900;
const LENS = 96;
const END_X = 52;
const START_X = END_X + STEP_LENGTH * 3;
const REACH = 68;
const DISTANCE = START_X + REACH - END_X;
const VANISH = scan.guide.acrossU / 2;
/** How far past the left edge the phone's view is drawn. */
const OUT = 260;
const TURN = (64 * Math.PI) / 180;
const SEAT = 44;
const CRATE = 18;
const BOOKS = 10;

type Spot = readonly [number, number];
const nearer = (z: number) => FAR / (FAR - z);
const project = (x: number, z: number, up: number): Spot => [VANISH + (x - VANISH) * nearer(z), FLOOR - EYE + (EYE - up) * nearer(z)];

const PLACING = poseFrom({ pelvis: 15, spine: 4, neck: -6, hipNear: 15, hipFar: 15, shoulderNear: 20, elbowNear: 10, shoulderFar: -6, elbowFar: 10 });
const solvePlacing = (angles: readonly number[]) => solveRig(angles, 'nearAnkle', [START_X, ANKLE[1]]);
const MOUNT = framePath(END_X + 5, 133, 43, 103);

/** The whole picture at `story` 0 to 3: 1, 2 and 3 are the three tips at rest. */
function moment(story: number) {
  const prop = clamp01(story);
  const back = clamp01(story - 1);
  const side = easeInOut(clamp01(story - 2));
  const crateIn = easeOut(through(prop, 0.12, 0.3));
  const booksIn = easeOut(through(prop, 0.46, 0.26));
  const hop = (from: number) => { const u = through(prop, from, 0.22); return Math.sin(Math.PI * u) * 9; };
  const lens = LENS - CRATE - BOOKS + CRATE * easeOut(through(prop, 0.16, 0.16)) + BOOKS * easeOut(through(prop, 0.5, 0.14)) + hop(0.14) + hop(0.48);
  const angle = TURN * side;
  const phone = { x: END_X + DISTANCE * Math.cos(angle), z: DISTANCE * Math.sin(angle), lens, crateIn, booksIn, angle };

  // The lifter: a hand steadies the phone while it goes up, then three steps back.
  const letGo = through(back, 0, 0.08);
  const walk = through(back, 0.04, 0.9);
  let solved: number[];
  let steps = 0;
  if (back <= 0.08) {
    const reaching = reachFor(PLACING, solvePlacing, [phone.x - 7, FLOOR - lens + 2], 0.25 + 0.75 * easeOut(through(prop, 0, 0.14)));
    solved = letGo > 0 ? foldRig(reaching, walkPose(walk, 3, START_X, -1).solved, easeInOut(letGo)) : reaching;
  } else {
    const pace = walkPose(walk, 3, START_X, -1);
    steps = pace.footfalls;
    solved = walk >= 1 ? foldRig(pace.solved, standAt(END_X), easeOut(through(back, 0.94, 0.06))) : pace.solved;
  }
  return { phone, solved, steps, back, side, prop };
}

const GuideScene = memo(function GuideScene({ width, tip, onTip, scale, above }: { width: number; tip: number; onTip: (tip: number) => void; scale: number; above: number }) {
  const reduce = useReduceMotion();
  const [story, setStory] = useState(reduce ? 1 : 0);
  const at = useRef(story);
  const frameRef = useRef(0);
  const tipRef = useRef(tip);
  tipRef.current = tip;

  /** Travels to a tip at the scene's own pace; going back is quicker than going on. */
  const travel = useCallback((target: number) => {
    cancelAnimationFrame(frameRef.current);
    if (reduce) { at.current = target; setStory(target); return; }
    let last: number | null = null;
    frameRef.current = requestAnimationFrame(function tick(now: number) {
      const passed = last === null ? 0 : now - last;
      last = now;
      const gap = target - at.current;
      const leg = Math.min(TIPS.length - 1, Math.max(0, Math.floor(gap > 0 ? at.current : at.current - 0.0001)));
      const skip = Math.abs(gap) > 1.02 || gap < 0 ? 2.4 : 1;
      const move = (passed / M.tipMs[leg]) * skip;
      const next = Math.abs(gap) <= move ? target : at.current + Math.sign(gap) * move;
      at.current = next;
      setStory(next);
      if (next !== target) frameRef.current = requestAnimationFrame(tick);
    });
  }, [reduce]);
  useEffect(() => { travel(tip + 1); return () => cancelAnimationFrame(frameRef.current); }, [tip, travel]);

  // The story follows a sideways finger, then settles on the nearest tip.
  const pan = useMemo(() => {
    let from = 1;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, move) => Math.abs(move.dx) > 8 && Math.abs(move.dx) > Math.abs(move.dy) * 1.4,
      onPanResponderGrant: () => { cancelAnimationFrame(frameRef.current); from = Math.max(1, at.current); },
      onPanResponderMove: (_, move) => {
        const next = Math.min(TIPS.length, Math.max(1, from - move.dx / (width * G_.dragAcross)));
        at.current = next;
        setStory(next);
      },
      onPanResponderRelease: (_, move) => {
        const lean = Math.abs(move.dx) > 24 ? -Math.sign(move.dx) * 0.38 : 0;
        const target = Math.min(TIPS.length, Math.max(1, Math.round(at.current + lean)));
        if (target - 1 !== tipRef.current) { haptic('selection'); onTip(target - 1); } else travel(target);
      },
      onPanResponderTerminate: () => travel(tipRef.current + 1),
    });
  }, [onTip, travel, width]);

  const k = Math.min(G_.maxScale, width / G_.acrossU) * scale;
  const height = Math.round((G_.belowU + 180 + above) * k);
  const oy = height - (FLOOR + G_.belowU) * k;
  const ox = (width - G_.acrossU * k) / 2;
  const view = moment(story);
  return (
    <View {...pan.panHandlers} style={[s.scene, { height }]} testID="scan-guide-scene" accessible accessibilityRole="image"
      accessibilityLabel={`Drawing. ${TIPS[tip].title}. ${TIPS[tip].text}`}>
      <Backdrop width={width} height={height} k={k} ox={ox} oy={oy} />
      <View style={s.layer}>
        <Svg width={width} height={height}>
          <G transform={`translate(${ox} ${oy}) scale(${k})`}><Story view={view} /></G>
        </Svg>
      </View>
    </View>
  );
});

const Backdrop = memo(function Backdrop({ width: W, height: H, k, ox, oy }: { width: number; height: number; k: number; ox: number; oy: number }) {
  const y = (up: number) => oy + (FLOOR - up) * k;
  const edge = CUT * 1.4;
  return (
    <View style={s.layer}>
      <GradientFill stops={scan.gradient.sceneWall} />
      <View style={s.layer}>
        <Svg width={W} height={H}>
          <Path d={flatPath(W * 0.58, W * 1.16, y(84), H, 34 * k, 3)} fill={K.flatPeach} stroke={K.cut} strokeWidth={edge} />
          <Path d={flatPath(-W * 0.2, W * 0.42, y(62), H, 26 * k, -2)} fill={K.flatWater} stroke={K.cut} strokeWidth={edge} />
          <Path d={flatPath(W * 0.3, W * 0.8, y(44), H, 18 * k, 2)} fill={K.flatMist} stroke={K.cut} strokeWidth={edge} />
          <Path d={`M-10 ${y(17)} C${W * 0.3} ${y(20)} ${W * 0.7} ${y(15)} ${W + 10} ${y(18)} V${H + 10} H-10 Z`} fill={K.floor} stroke={K.cut} strokeWidth={edge} />
          <G transform={`translate(${ox} ${oy}) scale(${k})`}><Ellipse cx={END_X + 8} cy={FLOOR + 1} rx={64} ry={7} fill={K.mat} stroke={K.cut} strokeWidth={CUT * 0.7} /></G>
        </Svg>
      </View>
    </View>
  );
});

/** The phone's way round the lifter, on the floor, as far as it has come. */
function orbit(angle: number): Pt[] {
  return Array.from({ length: 25 }, (_, i) => project(END_X + DISTANCE * Math.cos((angle * i) / 24), DISTANCE * Math.sin((angle * i) / 24), 0));
}

function Story({ view }: { view: ReturnType<typeof moment> }) {
  const { phone, solved, steps, back, side, prop } = view;
  const s1 = nearer(phone.z);
  const base = project(phone.x, phone.z, 0);
  const lens = project(phone.x, phone.z, phone.lens);
  // What the phone sees: a wedge from the lens, just wide enough for head and feet three steps away, and on out of the
  // picture behind the lifter.
  const edge = (spread: number): Spot => {
    const [x, y] = project(END_X, 0, phone.lens + spread);
    const beyond = (lens[0] + OUT) / (lens[0] - x);
    return [-OUT, lens[1] + (y - lens[1]) * beyond];
  };
  const high = edge(104);
  const low = edge(-104);
  const fits = easeOut(through(back, 0.86, 0.14));
  const away = 1 - through(side, 0, 0.3);
  const hip = easeInOut(through(prop, 0.68, 0.32)) * (1 - through(back, 0.02, 0.14));
  return (
    <>
      <Path d={`M${lens[0]} ${lens[1]} L${high[0]} ${high[1]} L${low[0]} ${low[1]} Z`} fill={K.cone} opacity={scan.opacity.cone} />
      <Path d={`M${high[0]} ${high[1]} L${lens[0]} ${lens[1]} L${low[0]} ${low[1]}`} fill="none" stroke={K.coneEdge} strokeWidth={scan.line.guide} strokeDasharray="1 5" strokeLinecap="round" />
      {[1, 2, 3].map((step) => {
        // Each step leaves an arc on the floor, numbered from the phone.
        const x1 = START_X - STEP_LENGTH * (step - 1);
        const x2 = x1 - STEP_LENGTH;
        const on = steps >= step;
        const swing = (on ? 1 : clamp01(through(back, 0.04, 0.9) * 4 - (step - 1))) * away;
        if (swing <= 0) return null;
        const length = STEP_LENGTH * 1.12;
        return (
          <G key={step}>
            <Path d={`M${x1 + 6} ${FLOOR + 13} Q${(x1 + x2) / 2 + 6} ${FLOOR + 32} ${x2 + 6} ${FLOOR + 13}`} fill="none" stroke={K.thread} strokeWidth={scan.line.guide + 0.6} strokeLinecap="round"
              strokeDasharray={`${length} ${length}`} strokeDashoffset={length * (1 - swing)} />
            {on ? (
              <G transform={`translate(${(x1 + x2) / 2 + 6} ${FLOOR + 24}) scale(${away})`}>
                <Circle cx={0} cy={0} r={10} fill={K.cut} stroke={K.thread} strokeWidth={CUT} />
                <SvgText x={0} y={4.6} fontSize={13} fontFamily={body.font.numeral} textAnchor="middle" fill={K.ink}>{step}</SvgText>
              </G>
            ) : null}
          </G>
        );
      })}
      {side > 0 ? <Path d={threadPath(orbit(phone.angle))} fill="none" stroke={K.thread} strokeWidth={scan.line.guide + 0.6} strokeLinecap="round" /> : null}
      <PaperLifter solved={solved} />
      {fits > 0 ? (
        <Path d={MOUNT.d} fill="none" stroke={K.thread} strokeWidth={scan.line.outline} strokeLinecap="round" strokeDasharray={`${MOUNT.length} ${MOUNT.length}`} strokeDashoffset={MOUNT.length * (1 - fits)} />
      ) : null}
      {hip > 0 ? <Path d={`M${START_X - 40} ${FLOOR - LENS} H${START_X - 40 + (REACH + 56) * hip}`} stroke={K.thread} strokeWidth={scan.line.guide + 0.4} strokeDasharray="2 5" strokeLinecap="round" /> : null}
      <G transform={`translate(${base[0]} ${base[1]}) scale(${s1})`}><PhoneStand phone={phone} /></G>
    </>
  );
}

/** A stool, a crate and two books with the phone leaning on top. Drawn from the floor up at x = 0. */
function PhoneStand({ phone }: { phone: ReturnType<typeof moment>['phone'] }) {
  const { lens, crateIn, booksIn, angle } = phone;
  const wide = 5 + 21 * Math.sin(angle);
  const foot = lens - 23;
  return (
    <G stroke={K.cut} strokeWidth={CUT} strokeLinejoin="round">
      <Path d="M-18 -37 L-12.5 -37 L-15.5 0.5 L-21 0.5 Z" fill={K.rackDeep} />
      <Path d="M18 -37 L12.5 -37 L15.5 0.5 L21 0.5 Z" fill={K.rackDeep} />
      <Path d="M-17 -20 L17.5 -20.5 L17 -15.5 L-17.5 -15 Z" fill={K.rackDeep} />
      <Path d={`M-23 ${-SEAT} C-12 ${-SEAT - 1.4} 12 ${-SEAT - 0.8} 23.5 ${-SEAT + 0.3} L22.5 -36 L-22 -36.5 Z`} fill={K.rack} />
      {crateIn > 0 ? (
        <G transform={`translate(${90 * (1 - crateIn)} 0)`}>
          <Path d={`M-17 ${-SEAT} L-17.5 ${-SEAT - CRATE} L17.5 ${-SEAT - CRATE - 0.6} L17 ${-SEAT} Z`} fill={K.wood} />
          <Path d={`M-7 ${-SEAT - 8} L7 ${-SEAT - 8.4} L6.6 ${-SEAT - 11.6} L-6.8 ${-SEAT - 11.4} Z`} fill={K.woodDeep} />
        </G>
      ) : null}
      {booksIn > 0 ? (
        <G transform={`translate(${90 * (1 - booksIn)} ${-SEAT - CRATE})`}>
          <Path d="M-15 0 L-15.4 -5 L13 -5.4 L13.4 0 Z" fill={K.book} />
          <Path d="M-12 -5 L-12.3 -10 L15.6 -10.3 L15.2 -5 Z" fill={K.bookLight} />
        </G>
      ) : null}
      <G transform={`translate(0 ${-foot}) rotate(${6 - 6 * Math.sin(angle)})`}>
        <Path d={`M${-wide / 2} -1 L${-wide / 2} -28 Q${-wide / 2} -31 ${-wide / 2 + Math.min(3, wide / 2.2)} -31 L${wide / 2 - Math.min(3, wide / 2.2)} -31 Q${wide / 2} -31 ${wide / 2} -28 L${wide / 2} -1 Q${wide / 2} 0 0 0 Q${-wide / 2} 0 ${-wide / 2} -1 Z`} fill={K.phone} />
        {Math.sin(angle) > 0.2 ? <Circle cx={-wide / 2 + wide * 0.28} cy={-24.5} r={2.6} fill={K.lens} strokeWidth={0.8} /> : null}
      </G>
    </G>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  content: { flexGrow: 1 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: scan.gap.block },
  scene: { alignSelf: 'stretch', overflow: 'hidden' },
  below: { flexGrow: 1, gap: scan.gap.tight, backgroundColor: K.floor, paddingBottom: scan.gap.wide },
  tipRoom: { minHeight: G_.tipMin },
  path: { flexDirection: 'row' },
  pathLine: { position: 'absolute', left: 0, top: 0 },
  stone: { alignItems: 'center', paddingTop: G_.pathPad, gap: scan.gap.hair, minHeight: scan.control.round },
  stoneLabel: { textAlign: 'center' },
  pressed: { opacity: scan.control.pressed },
  node: {
    width: G_.node, height: G_.node, borderRadius: scan.control.radius, alignItems: 'center', justifyContent: 'center', backgroundColor: K.sheet,
    borderWidth: G_.nodeRing, borderColor: K.control,
  },
  nodeSeen: { backgroundColor: K.action, borderColor: K.action },
  nodeOn: { boxShadow: scan.shadow.ring },
  promise: { flexDirection: 'row', alignItems: 'flex-start', gap: scan.gap.tight },
  dock: { backgroundColor: K.floor },
  dockFade: { position: 'absolute', left: 0, right: 0, top: -G_.fade, height: G_.fade, pointerEvents: 'none' },
  tellList: { gap: scan.gap.block },
  tellRow: { flexDirection: 'row', alignItems: 'center', gap: scan.gap.block },
  tellMark: { width: scan.words.tick, height: scan.words.tick, borderRadius: scan.control.radius, alignItems: 'center', justifyContent: 'center' },
  tellCan: { backgroundColor: K.action },
  tellCant: { backgroundColor: K.selectionPressed },
});
