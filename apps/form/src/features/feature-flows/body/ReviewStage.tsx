// The picture of the review: the 3D body doing the rep that was filmed, seen from the side, with one thing drawn over it at
// a time. Drag across it to move through the rep like a film; tap to play or stop. The lines are laid over the body at its
// own scale, so the drift is the real distance and nothing is exaggerated. Every reading is real text beside what it measures.
//
// It can't be turned: one camera sees one side, so there is no other side to show.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Line, Path, RadialGradient, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { Figure } from './figure/Figure';
import type { FigureView, LiveSource } from './figure/types';
import { MID_FOOT, SIDE } from './figure/views';
import { threadPath } from './thread';
import { review } from './review.tokens';
import {
  barPath, CM_PER_UNIT, frameAt, hipAgainstKnee, inStep, paceSteps, repMoment, repSeconds, REVIEW_FLOOR_Y, REVIEW_LINE_X, type Lens, type Point, type RepPart, type RepReview, type ReviewFrame,
} from './reviewModel';
import { scrubTo, usePlayer, type Player, type PlayerState } from './reviewPlayer';
import { labelSize, pastBody, stageLabels, stagePlace, toPicture, type Place, type StageLabel } from './stageLayout';
import { tone } from './tone.tokens';
import { W } from './ui';

const S = review.stage, C = review.color;
const NBSP = '\u00a0';
/** A finger that moves less than this has tapped. */
export const TAP_SLOP = 6;
const oneDecimal = (value: number) => value.toFixed(1);
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
export const PART_WORDS: Record<RepPart, string> = { down: 'lowering', pause: 'at the bottom', up: 'standing up' };

/** What the lens draws, in one short line. */
const LENS_NOTE: Record<Lens, string> = {
  path: 'Dashed line: mid-foot. Distances are estimates.', depth: 'Dashed line: knee height. An estimate.', pace: 'Dots are further apart where you moved faster', angles: 'Estimated from the side. Back means its lean.',
};

/** On the web the page keeps vertical drags for scrolling and hands sideways ones to the stage. */
export const SIDEWAYS = (Platform.OS === 'web' ? { touchAction: 'pan-y', userSelect: 'none', cursor: 'grab' } : null) as ViewStyle | null;

/** Everything the picture shows, in words. While it plays only the part of the rep is named, so nothing chatters. */
function stageWords(reps: readonly RepReview[], state: PlayerState): string {
  const rep = reps[state.index], start = `Rep ${rep.id} of ${reps.length}, ${PART_WORDS[repMoment(rep, state.progress).part]}.`;
  if (state.playing) return start;
  const frame = state.frame, cm = (frame.bar[0] - REVIEW_LINE_X) * CM_PER_UNIT, hip = hipAgainstKnee(frame);
  return `${start} Knee ${frame.kneeAngle} degrees, hip ${frame.hipAngle} degrees, back leaning ${frame.backLean} degrees. `
    + `Bar about ${Math.round(Math.abs(cm))} centimetres ${cm >= 0 ? 'ahead of' : 'behind'} the mid-foot line. `
    + (hip.side === 'level' ? 'Hip level with the knee line.' : `Hip ${hip.cm} centimetres ${hip.side} the knee line.`);
}

/** The body follows the replay itself, sixty times a second, without the screen drawing again. */
export function useLive(player: Player, bySecond: boolean): LiveSource {
  return useMemo(() => ({
    subscribe: player.subscribe, still: () => { const { depth } = player.get().frame; return depth < 0.3 ? 'ready' : depth < 0.8 ? 'half' : 'low'; },
    get: () => { const state = player.get(); return { row: state.frame.row, ghost: player.ghostFrame(bySecond)?.row ?? null, ghostStrength: state.ghostOut }; },
  }), [player, bySecond]);
}
export function stageView(place: Place): FigureView {
  return { yaw: SIDE, pitch: S.pitch, perMetre: place.perMetre, x: place.lineX, y: place.floorY, focus: [0, 0, MID_FOOT] };
}

export function ReviewStage({ player, lens, height, onTap, onScrub, onReady }: {
  player: Player; lens: Lens; height: number;
  /** A tap on the picture, and the first sideways move of a drag. A swipe up or down is the page's and does neither. */
  onTap: () => void; onScrub: () => void; /** The body is on screen. */ onReady?: () => void;
}) {
  const { width, compact, gutter } = useFlowEnv();
  const place = useMemo(() => stagePlace(width, height, compact, gutter), [width, height, compact, gutter]);
  const view = useMemo(() => stageView(place), [place]);
  const source = useLive(player, lens === 'pace');
  const words = usePlayer(player, (state) => stageWords(player.reps, state));
  const [dragged, setDragged] = useState(false);
  const live = useRef({ width, onTap, onScrub });
  live.current = { width, onTap, onScrub };
  const responder = useMemo(() => {
    // Where the rep was when the finger first moved sideways, or null while the touch could still be a tap or a scroll.
    let from: number | null = null;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_event, { dx, dy }) => Math.abs(dx) > TAP_SLOP && Math.abs(dx) > Math.abs(dy),
      onPanResponderGrant: () => { from = null; },
      onPanResponderMove: (_event, { dx, dy }) => {
        if (from === null) {
          if (Math.abs(dx) < TAP_SLOP || Math.abs(dx) < Math.abs(dy)) return;
          live.current.onScrub();
          from = player.get().progress - dx / live.current.width;
          setDragged(true);
        }
        scrubTo(player, from + dx / live.current.width);
      },
      onPanResponderRelease: (_event, { dx, dy }) => { if (from === null && Math.hypot(dx, dy) < TAP_SLOP) live.current.onTap(); },
      // Until a drag is clearly sideways the page may still take it to scroll.
      onPanResponderTerminationRequest: () => from === null,
    });
  }, [player]);
  return (
    <View style={[{ width, height }, SIDEWAYS]} {...responder.panHandlers}>
      <View testID="review-stage" accessible accessibilityRole="image" accessibilityLabel={words} style={StyleSheet.absoluteFill}>
        <Answer player={player} place={place} />
        <FootShade x={place.lineX} y={place.floorY} perMetre={place.perMetre} />
        <Figure live={source} bar view={view} still="low" onReady={onReady} />
        <Marks player={player} lens={lens} place={place} />
      </View>
      <Readings player={player} lens={lens} place={place} />
      <Corners player={player} gutter={gutter} />
      {/* On a small phone its room goes to the coach's words. */}
      {compact ? null : <Caption player={player} lens={lens} place={place} dragged={dragged} />}
    </View>
  );
}

/** A finished rep is answered once, by the light in the room: it warms behind the body and settles again. */
function Answer({ player, place }: { player: Player; place: Place }) {
  const finished = usePlayer(player, (state) => state.finished), id = useId().replace(/[^a-zA-Z0-9_-]/g, ''), light = useSharedValue(0), A = review.glow;
  useEffect(() => {
    if (finished) light.value = withSequence(withTiming(A.strength, { duration: A.comeMs, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: A.goMs, easing: Easing.inOut(Easing.quad) }));
    return () => { cancelAnimation(light); light.value = 0; };
  }, [finished, light, A]);
  const motion = useAnimatedStyle(() => ({ opacity: light.value })), wide = A.wide * place.perMetre;
  return (
    <Reanimated.View style={[s.shade, { left: place.lineX - wide / 2, top: place.floorY - A.up * place.perMetre - wide / 2 }, motion]} {...hidden}>
      <Svg width={wide} height={wide}>
        <Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={tone.color.main} stopOpacity={0.9} /><Stop offset="0.5" stopColor={tone.color.light} stopOpacity={0.4} /><Stop offset="1" stopColor={tone.color.light} stopOpacity={0} /></RadialGradient></Defs>
        <Circle cx={wide / 2} cy={wide / 2} r={wide / 2} fill={`url(#${id})`} />
      </Svg>
    </Reanimated.View>
  );
}

/** The soft shade on the floor that the body stands in. */
export function FootShade({ x, y, perMetre }: { x: number; y: number; perMetre: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, ''), wide = S.shade.wide * perMetre, high = S.shade.high;
  return (
    <View style={[s.shade, { left: x - wide / 2, top: y - high / 2 }]} {...hidden}>
      <Svg width={wide} height={high}>
        <Defs><RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%"><Stop offset="0" stopColor={tone.color.shade} stopOpacity={S.shade.opacity} /><Stop offset="0.45" stopColor={tone.color.shade} stopOpacity={S.shade.opacity * 0.5} /><Stop offset="1" stopColor={tone.color.shade} stopOpacity={0} /></RadialGradient></Defs>
        <Ellipse cx={wide / 2} cy={high / 2} rx={wide / 2} ry={high / 2} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/* ---------------- lines over the body ---------------- */

function Marks({ player, lens, place }: { player: Player; lens: Lens; place: Place }) {
  return (
    <View style={StyleSheet.absoluteFill} {...hidden}>
      <Svg width={place.width} height={place.height}>
        {lens === 'path' ? <PathMarks player={player} place={place} /> : lens === 'depth' ? <DepthMarks player={player} place={place} />
          : lens === 'pace' ? <PaceMarks player={player} place={place} /> : <AngleMarks player={player} place={place} />}
      </Svg>
    </View>
  );
}

const STEPS = 48;
function PathMarks({ player, place }: { player: Player; place: Place }) {
  const index = usePlayer(player, (state) => state.index), ghost = usePlayer(player, (state) => (state.comparing ? state.ghost : null));
  const trail = usePlayer(player, (state) => state.trail), frame = usePlayer(player, (state) => state.frame);
  const rep = player.reps[index], at = (point: Point) => toPicture(place, point);
  const whole = useMemo(() => barPath(rep, STEPS).map((point) => toPicture(place, point)), [rep, place]);
  const pale = ghost === null ? rep.before?.rep ?? null : player.reps[ghost];
  const other = useMemo(() => (pale ? threadPath(barPath(pale, STEPS).map((point) => toPicture(place, point))) : null), [pale, place]);
  const done = whole.slice(0, Math.floor(trail * STEPS) + 1), [barX, barY] = at(frame.bar), away = barX - place.lineX, top = whole[0][1] - S.clear.plate * place.perMetre * 0.6;
  return (
    <G>
      <Line x1={place.lineX} x2={place.lineX} y1={place.floorY} y2={top} stroke={C.guide} strokeOpacity={C.guideOpacity} strokeWidth={S.lineWidth} strokeDasharray={S.dash} strokeLinecap="round" />
      {other ? <Path d={other} fill="none" stroke={C.other} strokeWidth={S.path} strokeOpacity={C.ghostOpacity} strokeLinejoin="round" strokeLinecap="round" /> : null}
      <Path d={threadPath(whole)} fill="none" stroke={C.path} strokeOpacity={C.pathOpacity} strokeWidth={S.path} strokeLinejoin="round" strokeLinecap="round" />
      <Path d={threadPath([...done, [barX, barY]])} fill="none" stroke={C.trail} strokeWidth={S.trail} strokeLinejoin="round" strokeLinecap="round" />
      {Math.abs(away) * 100 / place.perMetre >= S.driftFrom ? (
        <>
          <Line x1={barX} x2={pastBody(frame, place) - S.label.gap} y1={barY} y2={barY} stroke={C.trail} strokeWidth={S.lineWidth} />
          <Line x1={place.lineX} x2={barX} y1={barY} y2={barY} stroke={C.trail} strokeWidth={S.trail} />
          <Line x1={place.lineX} x2={place.lineX} y1={barY - S.tick} y2={barY + S.tick} stroke={C.trail} strokeWidth={S.trail} strokeLinecap="round" />
        </>
      ) : null}
      <Circle cx={barX} cy={barY} r={S.dot} fill={C.trail} stroke={C.edge} strokeWidth={S.dotEdge} />
    </G>
  );
}

function DepthMarks({ player, place }: { player: Player; place: Place }) {
  const frame = usePlayer(player, (state) => state.frame);
  const [hipX, hipY] = toPicture(place, frame.hip), [, kneeY] = toPicture(place, frame.knee), gap = Math.abs(hipY - kneeY);
  return (
    <G>
      <Line x1={place.gutter} x2={place.width - place.gutter} y1={kneeY} y2={kneeY} stroke={C.guide} strokeWidth={S.lineWidth} strokeDasharray={S.dashKnee} strokeLinecap="round" />
      {gap > S.ring ? <Line x1={hipX} x2={hipX} y1={kneeY} y2={hipY + Math.sign(kneeY - hipY) * S.ring} stroke={C.trail} strokeWidth={S.path} /> : null}
      <Circle cx={hipX} cy={hipY} r={S.ring} fill="none" stroke={C.trail} strokeWidth={S.trail} />
      <Circle cx={hipX} cy={hipY} r={S.dotEdge} fill={C.trail} />
    </G>
  );
}

/** The height of the hip at every fifth of a second, on the way down and on the way up. */
function PaceMarks({ player, place }: { player: Player; place: Place }) {
  const index = usePlayer(player, (state) => state.index), head = usePlayer(player, (state) => state.head), rep = player.reps[index];
  const columns = useMemo(() => (['down', 'up'] as const).map((part, column) => ({
    part, x: place.lineX + (S.pace.from + S.pace.apart * column) * place.perMetre,
    dots: paceSteps(rep, part, S.pace.step).map(({ progress, y }) => ({ progress, y: toPicture(place, [0, y])[1] })),
  })), [rep, place]);
  return (
    <G>
      {columns.map((column) => column.dots.map((dot) => {
        const on = head >= dot.progress;
        return <Circle key={`${column.part}${dot.progress}`} cx={column.x} cy={dot.y} r={on ? S.pace.on : S.pace.dot} fill={on ? C.trail : C.path} fillOpacity={on ? 1 : C.guideOpacity} />;
      }))}
    </G>
  );
}

function AngleMarks({ player, place }: { player: Player; place: Place }) {
  const frame = usePlayer(player, (state) => state.frame);
  const joints = [frame.shoulder, frame.hip, frame.knee, frame.ankle].map((point) => toPicture(place, point));
  const upright = joints[1];
  return (
    <G>
      <Line x1={upright[0]} x2={upright[0]} y1={upright[1]} y2={joints[0][1]} stroke={C.guide} strokeOpacity={C.guideOpacity} strokeWidth={S.lineWidth} strokeDasharray={S.dash} strokeLinecap="round" />
      <Path d={threadPath(joints)} fill="none" stroke={C.trail} strokeWidth={S.limb} strokeLinejoin="round" strokeLinecap="round" />
      {joints.map(([x, y], index) => <Circle key={index} cx={x} cy={y} r={S.joint} fill={C.edge} stroke={C.trail} strokeWidth={S.limb} />)}
    </G>
  );
}

/* ---------------- words on the picture ---------------- */

/** Words that ride on the picture. They grow with the text size up to a cap, because the body does not grow. */
function Reading({ label, size, width, ink = 'cream' }: { label: StageLabel; size: number; width: number; ink?: 'cream' | 'soft' }) {
  const h = label.box.h;
  return (
    <View style={[s.reading, { top: label.box.y, height: h }, label.side === 'right' ? { left: label.x } : { right: width - label.x }]}>
      <W kind="strong" ink={ink} allowFontScaling={false} numberOfLines={1} testID={`review-at-${label.key}`} accessibilityLabel={label.spoken} style={[s.tabular, { fontSize: size, lineHeight: h }]}>{label.text}</W>
    </View>
  );
}

function Readings({ player, lens, place }: { player: Player; lens: Lens; place: Place }) {
  const { fontScale } = useFlowEnv();
  const frame = usePlayer(player, (state) => state.frame), size = labelSize(place, fontScale);
  const other = usePlayer(player, (state) => { const ghost = state.comparing ? state.ghost : null, before = player.reps[state.index].before; return ghost !== null ? player.reps[ghost] : before?.rep ?? null; });
  const beside = usePlayer(player, (state) => { const before = player.reps[state.index].before; return state.comparing && state.ghost !== null ? `Rep ${player.reps[state.ghost].id}` : before ? `Set ${before.set}` : ''; });
  const against = other ? { name: beside, frame: frameAt(other, inStep(player.reps[player.get().index], player.get().progress, other)) } : null;
  if (lens === 'pace') return <PaceWords player={player} place={place} size={size} />;
  return <>{stageLabels(frame, lens, place, fontScale, against).map((label) => <Reading key={label.key} label={label} size={size} width={place.width} ink={label.key === 'other' ? 'soft' : 'cream'} />)}</>;
}

function PaceWords({ player, place, size }: { player: Player; place: Place; size: number }) {
  const rep = player.reps[usePlayer(player, (state) => state.index)];
  const top = useMemo(() => toPicture(place, [0, paceSteps(rep, 'down', repSeconds(rep))[0].y])[1], [rep, place]);
  const middle = place.lineX + (S.pace.from + S.pace.apart / 2) * place.perMetre, half = place.width - middle;
  return (
    <View style={[s.pace, { left: middle - half, width: half * 2, bottom: place.height - top + S.label.gap * 2 }]}>
      <W kind="strong" allowFontScaling={false} style={[s.tabular, { fontSize: size, lineHeight: size * S.label.line }]}>{`${oneDecimal(rep.seconds.down)} s down`}</W>
      <W kind="strong" allowFontScaling={false} style={[s.tabular, { fontSize: size, lineHeight: size * S.label.line }]}>{`${oneDecimal(rep.seconds.up)} s up`}</W>
    </View>
  );
}

/** Which rep this is, and the time in it. */
function Corners({ player, gutter }: { player: Player; gutter: number }) {
  const id = usePlayer(player, (state) => player.reps[state.index].id);
  const now = usePlayer(player, (state) => oneDecimal(state.progress * repSeconds(player.reps[state.index])));
  const total = usePlayer(player, (state) => oneDecimal(repSeconds(player.reps[state.index])));
  return (
    <>
      <View style={[s.corner, { left: gutter }]}><W kind="strong" cap={S.label.cap} accessibilityRole="header" testID="review-rep-title">{`Rep ${id} of ${player.reps.length}`}</W></View>
      <View style={[s.corner, s.end, { right: gutter }]} accessible accessibilityLabel={`${now} of ${total} seconds`}>
        <W kind="strong" cap={S.label.cap} style={s.tabular} testID="review-clock">{`${now} s`}</W>
        <W kind="label" ink="soft" cap={S.label.cap} style={s.tabular}>{`of ${total} s`}</W>
      </View>
    </>
  );
}

/** One quiet line under the feet. It says how the picture is moved until the person has moved it, then what its line means. */
function Caption({ player, lens, place, dragged }: { player: Player; lens: Lens; place: Place; dragged: boolean }) {
  const reduce = useReduceMotion(), { fontScale } = useFlowEnv();
  const other = usePlayer(player, (state) => (state.comparing && state.ghost !== null ? player.reps[state.ghost].id : 0));
  const [hint, setHint] = useState(true);
  useEffect(() => { if (dragged) setHint(false); }, [dragged]);
  const first = useRef(lens);
  useEffect(() => { if (first.current !== lens) setHint(false); }, [lens]);
  const before = usePlayer(player, (state) => player.reps[state.index].before?.set ?? 0);
  const words = other ? `Paler: rep ${other}, at the same ${lens === 'pace' ? 'second' : 'point'}` : reduce && hint ? 'Tap to step through the rep' : hint ? 'Drag across to move through the rep' : before && lens === 'path' ? `Paler line: this rep in set ${before}` : LENS_NOTE[lens];
  return (
    <View style={[s.caption, { top: place.floorY, height: place.height - place.floorY }]} pointerEvents="none">
      <W kind="label" ink="soft" cap={place.compact ? 1 : Math.min(fontScale, S.label.cap)} numberOfLines={1} testID={reduce && hint ? 'review-reduce-note' : 'review-lens-note'} style={s.plain}>{words}</W>
    </View>
  );
}

const s = StyleSheet.create({
  shade: { position: 'absolute', pointerEvents: 'none' },
  tabular: { fontFamily: tone.font.heading }, plain: { fontFamily: tone.font.body, textAlign: 'center' },
  reading: { position: 'absolute', justifyContent: 'center', pointerEvents: 'none' }, pace: { position: 'absolute', alignItems: 'center', pointerEvents: 'none' },
  corner: { position: 'absolute', top: 0, pointerEvents: 'none' }, end: { flexDirection: 'row', alignItems: 'baseline', columnGap: tone.space.s6 },
  caption: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'flex-end' },
});
export type { ReviewFrame };
