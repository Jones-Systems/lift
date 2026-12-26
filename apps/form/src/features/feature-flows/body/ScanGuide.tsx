// Film a set, before any camera: one scene that shows how to set the phone up, seen from beside the phone. The three
// tips are three moments of the same story: the stand is carried round to the side of the rack, books slide under the
// phone until it is hip high, and it moves three big steps away while its picture grows until it holds the lifter from
// head to feet. The story follows the finger and settles on a tip; nothing fades. The camera only turns on from the button.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Text as SvgText } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { GradientFill, LinkAction, T, useFlowEnv, useLineGlyph } from '../kit';
import { threadPath, type Pt } from './motion';
import { PaperLifter } from './PaperLifter';
import { BarEnd, framePath, panelPath, Plate, Stand } from './ScanStage';
import { Pill, Round, Sheet, useStepName, Words } from './ScanParts';
import { ANKLE, CAN_TELL, CANT_TELL, clamp01, easeInOut, easeOut, FILM, FILM_LINE, lerp, RACKED_BAR, standAt, through, TIPS } from './scanModel';
import { scan } from './scan.tokens';
import { body } from './tokens';
import { REVIEW_FLOOR_Y, type KeptCue } from './reviewModel';

const G_ = scan.guide;
const K = scan.color;
const M = scan.motion;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

export function ScanGuide({ insetTop, insetBottom, kept, onOpen, onClose }: {
  insetTop: number; insetBottom: number; kept: KeptCue | null; onOpen: () => void; onClose: () => void;
}) {
  const { width, height, gutter, compact, large } = useFlowEnv();
  const [tip, setTip] = useState(0);
  const [tell, setTell] = useState(false);
  useStepName('Film a set');
  const lock = useLineGlyph('inline', 'meta');
  const free = height - insetTop - insetBottom;
  const roomy = free >= scan.room.shortBelow;
  const size = roomy ? 'tall' : 'short';
  const { most, least, rest } = G_.scene[size];
  const last = tip === TIPS.length - 1;
  const title = scan.words.title[size];

  const heading = (
    <View style={s.fill}>
      <Words size={title.size} line={title.line} role="sectionTitle" accessibilityRole="header" testID="scan-guide-title">{`Film a ${FILM.exercise.toLowerCase()}`}</Words>
      <Words size={scan.words.setLine.size} line={scan.words.setLine.line} role="bodyStrong" tone="secondary">{FILM_LINE}</Words>
      {kept ? <Words size={scan.words.setLine.size} line={scan.words.setLine.line} role="body" testID="scan-kept">{`You kept: ${kept.words.toLowerCase()}`}</Words> : null}
    </View>
  );
  const open = (label: string, main: boolean) => (
    <Pill kind={main ? 'main' : 'bare'} label={label} onPress={onOpen} testID="scan-open-camera" cap={compact ? scan.words.pairCap : undefined} style={compact && !main ? s.half : null} />
  );
  return (
    <View testID="scan-guide" style={s.page}>
      <ScrollView style={s.fill} testID="scan-guide-scroll" contentContainerStyle={[s.content, { paddingTop: insetTop + scan.room.topInset }]}>
        {roomy ? (
          <View style={[s.head, { paddingHorizontal: gutter }]}>
            <View style={s.bar}>
              <Round icon="x" label="Close filming" onPress={onClose} testID="scan-close" />
              {large ? null : <T role="sectionTitle" style={s.wordmark} {...hidden}>form</T>}
            </View>
            {heading}
          </View>
        ) : (
          <View style={[s.bar, { paddingHorizontal: gutter }]}>
            <Round icon="x" label="Close filming" onPress={onClose} testID="scan-close" />
            {heading}
          </View>
        )}
        <GuideScene width={width} height={large ? G_.scene.large[size] : Math.round(Math.min(most, Math.max(least, free - rest)))} tip={tip} onTip={setTip} />
        <View style={[s.below, { paddingHorizontal: gutter }]}>
          <TipPath tip={tip} onTip={setTip} width={width - gutter * 2} labels={!large && roomy} />
          <View style={roomy && !large ? s.tipRoom : null} accessibilityLiveRegion="polite" testID="scan-tip">
            <Words size={scan.words.tip[size].size} line={scan.words.tip[size].line} role="sectionTitle">{TIPS[tip].title}</Words>
            <T>{TIPS[tip].text}</T>
          </View>
          <View style={s.promise}>
            <View style={{ marginTop: lock.top }}><Icon name="lock" size={lock.size} color={K.secondary} /></View>
            <T role="meta" tone="secondary" style={s.fill} testID="scan-promise">
              {`The camera turns on only when you tap. ${roomy ? 'Your replay is a paper figure. ' : ''}Your video stays on your phone and is never shown to anyone.`}
            </T>
          </View>
          <LinkAction label="What the camera can and can’t tell" trailing="chevron-right" onPress={() => { haptic('selection'); setTell(true); }} testID="scan-tell-open" />
        </View>
      </ScrollView>
      <View style={[s.dock, { paddingHorizontal: gutter, paddingBottom: insetBottom + scan.gap.tight }]}>
        <View style={s.dockFade}><GradientFill stops={scan.gradient.floorFade} /></View>
        {last ? open('Open the camera', true) : (
          <View style={compact ? s.dockRow : null}>
            {compact ? open('I’ve done this before', false) : null}
            <Pill label="Next" onPress={() => { setTip(tip + 1); }} accessibilityLabel={`Next tip: ${TIPS[tip + 1].title}`} testID="scan-guide-next" style={compact ? s.half : null} />
            {compact ? null : open('I’ve done this before', false)}
          </View>
        )}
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
      <T>This is a replay of the set you recorded, for you to look at. It isn’t a score, and it doesn’t change your plan.</T>
      <View style={s.tellList}>{list(CAN_TELL, true)}</View>
      <T role="sectionTitle" accessibilityRole="header">And what it can’t</T>
      <View style={s.tellList}>{list(CANT_TELL, false)}</View>
      <T tone="secondary">The replay is drawn as a paper figure, seen from the side. It’s flat, so it can’t be turned.</T>
    </Sheet>
  );
}

/* ---------------- the path of tips ---------------- */

/** The three tips on one line, with the ones you have seen filled in. */
function TipPath({ tip, onTip, width, labels }: { tip: number; onTip: (tip: number) => void; width: number; labels: boolean }) {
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
            <View style={[s.node, seen && s.nodeSeen, on && s.nodeOn]}>
              <T fixed role="bodyStrong" tone={seen ? 'onAction' : 'ink'}>{index + 1}</T>
            </View>
            {labels ? <T role="meta" tone={on ? 'ink' : 'secondary'} style={s.stoneLabel}>{item.short}</T> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- the scene ---------------- */

/** Rig units. The lifter's own floor line is the rig's; depth `z` comes towards the viewer, who stands behind the phone. */
const FLOOR = REVIEW_FLOOR_Y;
const SPOT = ANKLE[0];
const EYE = 132;
const FAR = 800;
/** The far wall's middle lies to the right of the rack, so that coming nearer also moves a thing out to the left. */
const VANISH = 304;
/** The phone, from the lifter: in front of the rack to begin with, then beside it, then three big steps away. */
const FRONT = 88;
const BESIDE = 120;
const STEP = 90;
const AWAY = STEP * 3;
const SEAT = 44;
const BOOK = 9;
const LEAN = 23;
/** How far the level line reaches past the phone and past the lifter's hip. */
const LEVEL = [-6, 150];
/** What the phone sees at the lifter from three steps away: exactly head to feet. Nearer, it sees less. */
const SEES = { rx: 60, ry: 104 };

type Spot = readonly [number, number];
const nearer = (z: number) => FAR / (FAR - z);
const project = (x: number, z: number, up: number): Spot => [VANISH + (x - VANISH) * nearer(z), FLOOR - EYE + (EYE - up) * nearer(z)];

/** The whole picture at `story` 0 to 3: 1, 2 and 3 are the three tips at rest. */
function moment(story: number) {
  const round = easeInOut(clamp01(story / 0.86));
  const prop = clamp01(story - 1);
  const back = clamp01(story - 2);
  const angle = (Math.PI / 2) * round;
  const far = back > 0 ? lerp(BESIDE, AWAY, easeInOut(through(back, 0, 0.74))) : lerp(FRONT, BESIDE, round);
  const books = [0, 1, 2].map((book) => through(prop, 0.06 + book * 0.22, 0.24));
  const lens = SEAT + LEAN + BOOK * books.reduce((sum, u) => sum + easeInOut(clamp01(u * 1.5)), 0);
  return {
    x: SPOT + far * Math.cos(angle), z: far * Math.sin(angle), far, angle, lens, books,
    /** The phone's picture opens once it stands to the side. */
    opened: easeOut(clamp01((story - 0.84) / 0.16)),
    level: easeInOut(through(prop, 0.76, 0.24)) * (1 - through(back, 0, 0.12)),
    /** The way round is drawn as it is walked and taken up again behind the next tip. */
    trail: [easeInOut(through(prop, 0, 0.3)), round] as const,
    /** The three steps are drawn as the phone takes them. */
    steps: [clamp01(back / 0.12), clamp01((far - BESIDE) / (STEP * 2 - BESIDE)), clamp01((far - STEP * 2) / STEP)],
    fits: easeInOut(through(back, 0.72, 0.28)),
  };
}
type Moment = ReturnType<typeof moment>;

const GuideScene = memo(function GuideScene({ width, height, tip, onTip }: { width: number; height: number; tip: number; onTip: (tip: number) => void }) {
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

  const k = Math.min(height / (G_.aboveU + G_.belowU), width / G_.acrossU);
  const oy = height - (FLOOR + G_.belowU) * k;
  const ox = (width - G_.acrossU * k) / 2 + G_.leftU * k;
  return (
    <View {...pan.panHandlers} style={[s.scene, { height }]} testID="scan-guide-scene" accessible accessibilityRole="image"
      accessibilityLabel={`Drawing. ${TIPS[tip].title}. ${TIPS[tip].text}`}>
      <Backdrop width={width} height={height} k={k} ox={ox} oy={oy} />
      <View style={s.layer}>
        <Svg width={width} height={height}>
          <G transform={`translate(${ox} ${oy}) scale(${k})`}><Story view={moment(story)} /></G>
        </Svg>
      </View>
    </View>
  );
});

const Backdrop = memo(function Backdrop({ width: W, height: H, k, ox, oy }: { width: number; height: number; k: number; ox: number; oy: number }) {
  const y = (up: number) => oy + (FLOOR - up) * k;
  return (
    <View style={s.layer}>
      <GradientFill stops={scan.gradient.sceneWall} />
      <View style={s.layer}>
        <Svg width={W} height={H}>
          <Path d={panelPath(-8, W * 0.62, y(52), y(10), 24 * k)} fill={K.panel} />
          <Path d={`M-10 ${y(13)} H${W + 10} V${H + 10} H-10 Z`} fill={K.floor} />
          <G transform={`translate(${ox} ${oy}) scale(${k})`}>
            <Ellipse cx={SPOT + 10} cy={FLOOR + 1} rx={70} ry={7.5} fill={K.mat} />
            <Stand />
          </G>
        </Svg>
      </View>
    </View>
  );
});

const FIGURE = standAt(SPOT);

/** What the phone sees, as one shape: from its lens out to its picture at the lifter. */
function sight(lens: Spot, cx: number, cy: number, rx: number, ry: number): string {
  const frame = framePath(cx, cy, rx, ry).d;
  const points = frame.match(/[\d.-]+ [\d.-]+/g)?.map((pair) => pair.split(' ').map(Number)) ?? [];
  const slope = ([x, y]: number[]) => (y - lens[1]) / Math.max(1, x - lens[0]);
  const top = points.reduce((best, point) => (slope(point) < slope(best) ? point : best), points[0]);
  const low = points.reduce((best, point) => (slope(point) > slope(best) ? point : best), points[0]);
  return `${frame} M${lens[0].toFixed(1)} ${lens[1].toFixed(1)} L${top.join(' ')} L${low.join(' ')} Z`;
}

function Story({ view }: { view: Moment }) {
  const { x, z, far, angle, lens, opened, level, trail, steps, fits } = view;
  const near = nearer(z);
  const base = project(x, z, 0);
  const eye = project(x, z, lens);
  const share = (far / AWAY) * opened;
  const picture = [SPOT + 3, FLOOR - lens, SEES.rx * share, SEES.ry * share] as const;
  const frame = framePath(...picture);
  const [from, to] = trail;
  const way: Pt[] = Array.from({ length: 25 }, (_, i) => {
    const u = lerp(from, to, i / 24);
    const r = lerp(FRONT, BESIDE, u);
    return project(SPOT + r * Math.cos((Math.PI / 2) * u), r * Math.sin((Math.PI / 2) * u), 0);
  });
  return (
    <>
      {opened > 0 ? <Path d={sight(eye, ...picture)} fill={K.cone} opacity={scan.opacity.cone} /> : null}
      <Plate at={RACKED_BAR} />
      <PaperLifter solved={FIGURE} />
      <BarEnd at={RACKED_BAR} />
      {opened > 0 && fits < 1 ? <Path d={frame.d} fill="none" stroke={K.rackDeep} strokeWidth={scan.line.guide} strokeDasharray="1 5" strokeLinecap="round" /> : null}
      {fits > 0 ? <Path d={frame.d} fill="none" stroke={K.thread} strokeWidth={scan.line.outline} strokeLinecap="round" strokeDasharray={`${frame.length} ${frame.length}`} strokeDashoffset={frame.length * (1 - fits)} /> : null}
      {to > from ? <Path d={threadPath(way)} fill="none" stroke={K.thread} strokeWidth={scan.line.guide + 0.6} strokeLinecap="round" /> : null}
      {steps.map((gone, index) => <Step key={index} step={index + 1} gone={gone} />)}
      {level > 0 ? (
        <>
          <Path d={`M${lerp(eye[0], LEVEL[0], level)} ${eye[1]} H${lerp(eye[0], LEVEL[1], level)}`} stroke={K.thread} strokeWidth={scan.line.guide + 0.6} strokeDasharray="2 5" strokeLinecap="round" />
          {level > 0.5 ? <Circle cx={SPOT} cy={eye[1]} r={3.4} fill={K.thread} /> : null}
        </>
      ) : null}
      <G transform={`translate(${base[0]} ${base[1]}) scale(${near})`}><PhoneStand view={view} side={Math.sin(angle)} /></G>
    </>
  );
}

/** One big step between the rack and the phone: an arc on the floor and its number, counted from the lifter. */
function Step({ step, gone }: { step: number; gone: number }) {
  if (gone <= 0) return null;
  const at = (u: number, out: number) => project(SPOT + out, STEP * (step - 1 + u), 0);
  const [a, b, c, n] = [at(0.08, 16), at(0.5, 27), at(0.92, 16), at(0.5, 44)];
  const length = Math.hypot(c[0] - a[0], c[1] - a[1]) * 1.3;
  return (
    <G>
      <Path d={`M${a[0]} ${a[1]} Q${b[0]} ${b[1]} ${c[0]} ${c[1]}`} fill="none" stroke={K.thread} strokeWidth={scan.line.guide + 0.6} strokeLinecap="round"
        strokeDasharray={`${length} ${length}`} strokeDashoffset={length * (1 - gone)} />
      {gone > 0.5 ? <SvgText x={n[0]} y={n[1] + 4.6} fontSize={G_.number * nearer(STEP * (step - 0.5))} fontFamily={body.font.numeral} textAnchor="middle" fill={K.ink}>{step}</SvgText> : null}
    </G>
  );
}

/** A stool, some books and the phone leaning on top, drawn from the floor up at x = 0. `side` turns from edge-on to square. */
function PhoneStand({ view, side }: { view: Moment; side: number }) {
  const wide = 5 + 19 * side;
  const foot = view.lens - LEAN;
  const r = Math.min(3, wide / 2.2);
  return (
    <G>
      <Path d={`M-18 ${-SEAT + 7} L-12.5 ${-SEAT + 7} L-15.5 0.5 L-21 0.5 Z`} fill={K.rackDeep} />
      <Path d={`M18 ${-SEAT + 7} L12.5 ${-SEAT + 7} L15.5 0.5 L21 0.5 Z`} fill={K.rackDeep} />
      <Path d="M-16.5 -19 L17 -19 L17 -15 L-17 -15 Z" fill={K.rackDeep} />
      <Path d={`M-21 ${-SEAT} H21 Q24 ${-SEAT} 24 ${-SEAT + 3} V${-SEAT + 5} Q24 ${-SEAT + 8} 21 ${-SEAT + 8} H-21 Q-24 ${-SEAT + 8} -24 ${-SEAT + 5} V${-SEAT + 3} Q-24 ${-SEAT} -21 ${-SEAT} Z`} fill={K.seat} />
      {view.books.map((u, book) => (u > 0 ? (
        <G key={book} transform={`translate(${-84 * (1 - easeOut(u)) + (book - 1) * 1.6} ${-SEAT - BOOK * book})`}>
          <Path d={`M-16 0 V${-BOOK + 0.8} H${15 - book * 1.4} V0 Z`} fill={book === 1 ? K.bookLight : K.book} />
        </G>
      ) : null))}
      <G transform={`translate(0 ${-foot}) rotate(${5 * (1 - side)})`}>
        <Path d={`M${-wide / 2} -1.5 V${-31 + r} Q${-wide / 2} -31 ${-wide / 2 + r} -31 H${wide / 2 - r} Q${wide / 2} -31 ${wide / 2} ${-31 + r} V-1.5 Q${wide / 2} 0 ${wide / 2 - r} 0 H${-wide / 2 + r} Q${-wide / 2} 0 ${-wide / 2} -1.5 Z`} fill={K.phone} />
        {side > 0.3 ? <Circle cx={-wide / 2 + 6} cy={-25} r={2.6} fill={K.phoneEdge} /> : null}
      </G>
    </G>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  content: { flexGrow: 1 },
  page: { flex: 1 },
  head: { gap: scan.gap.tight },
  bar: { flexDirection: 'row', alignItems: 'flex-start', gap: scan.gap.block },
  wordmark: { marginLeft: 'auto', alignSelf: 'center' },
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
  dockRow: { flexDirection: 'row', gap: scan.gap.tight },
  half: { flex: 1, minWidth: 0, paddingHorizontal: scan.gap.tight },
  dockFade: { position: 'absolute', left: 0, right: 0, top: -G_.fade, height: G_.fade, pointerEvents: 'none' },
  tellList: { gap: scan.gap.block },
  tellRow: { flexDirection: 'row', alignItems: 'center', gap: scan.gap.block },
  tellMark: { width: scan.words.tick, height: scan.words.tick, borderRadius: scan.control.radius, alignItems: 'center', justifyContent: 'center' },
  tellCan: { backgroundColor: K.action },
  tellCant: { backgroundColor: K.selectionPressed },
});
