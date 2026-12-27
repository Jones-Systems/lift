// Bar path replay drawn with react-native-svg from derived points only: the cumulative path split by phase,
// a plumb line through the starting bar position, a depth reference and a stick figure at the scrubbed frame.
// No video or image is drawn; the figure comes from the analysed landmarks, which never leave the device.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import type { Joint, PoseFrame } from '../../pose';
import { Icon } from '../shared/icons';
import { L, light, t } from '../shared/tokens';
import { ChipChoice, ChipSet, Txt } from '../shared/ui';
type ReplayPath = { rep: number; phase: 'eccentric' | 'concentric'; points: readonly { x: number; y: number; t?: number }[] };
type ReplayRep = { rep: number; startT: number; turnT: number; holdEndT: number; endT: number; depthPass: boolean; bottomFrame: number | null };
type Replay = {
  aspectRatio: number;
  family: 'squat' | 'hinge' | 'press';
  side: 'left' | 'right';
  paths: readonly ReplayPath[];
  frames: readonly PoseFrame[];
  reps: readonly ReplayRep[];
};

const replayCopy = {
  toggles: { bar: 'Bar path', skeleton: 'Skeleton', guides: 'Plumb & depth' },
  rep: (n: number) => `Rep ${n}`,
  frame: (n: number, total: number) => `Frame ${n} of ${total}`,
  previousFrame: 'Previous frame',
  nextFrame: 'Next frame',
  scrubber: 'Replay position',
  inZone: 'In target zone',
};

export type OverlayLayers = { bar: boolean; skeleton: boolean; guides: boolean };

const MAX_HEIGHT = t.space.s64 * 6;
const MIN_CONFIDENCE = 0.3;
const MARGIN = 0.08;
const DASH = [t.space.s4, t.space.s4];
const STROKE = { thin: t.stroke.focus, selected: t.stroke.focus + t.stroke.divider, halo: t.space.s8, guide: t.stroke.divider };
const PHASE_COLOR = { eccentric: t.color.chart, concentric: t.color.action } as const;

type Region = { x0: number; y0: number; w: number; h: number };
type Point = { x: number; y: number };

/** The normalized region to draw: the whole frame when a figure is drawn, otherwise the bar path's bounds. */
function regionFor(replay: Replay): Region {
  if (replay.frames.length) return { x0: 0, y0: 0, w: 1, h: 1 };
  const points = replay.paths.flatMap(p => p.points);
  if (!points.length) return { x0: 0, y0: 0, w: 1, h: 1 };
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // Equal physical width and height around the path, so a straight bar path still looks straight.
  const height = Math.max(y1 - y0, MARGIN) * (1 + 2 * MARGIN);
  const width = height / replay.aspectRatio;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  x0 = cx - width / 2; x1 = cx + width / 2; y0 = cy - height / 2; y1 = cy + height / 2;
  return { x0, y0, w: x1 - x0, h: y1 - y0 };
}

function chainFor(side: 'left' | 'right'): Joint[] {
  return [`${side}Wrist`, `${side}Elbow`, `${side}Shoulder`, `${side}Hip`, `${side}Knee`, `${side}Ankle`] as Joint[];
}

function seen(frame: PoseFrame | undefined, joint: Joint): Point | null {
  const landmark = frame?.joints[joint];
  return landmark && landmark.confidence >= MIN_CONFIDENCE ? { x: landmark.x, y: landmark.y } : null;
}

/** Whether the figure at this frame is in the lift's target depth zone. */
export function inTargetZone(replay: Replay, index: number): boolean {
  const frame = replay.frames[index];
  if (!frame) return false;
  const side = replay.side;
  const rep = replay.reps.find(r => frame.t >= r.startT && frame.t <= r.endT);
  if (!rep) return false;
  if (replay.family === 'press') return rep.depthPass && frame.t >= rep.turnT - 0.15 && frame.t <= rep.holdEndT + 0.15;
  const knee = seen(frame, `${side}Knee` as Joint);
  const probe = seen(frame, (replay.family === 'squat' ? `${side}Hip` : `${side}Wrist`) as Joint);
  return !!knee && !!probe && probe.y >= knee.y;
}

/** Height of the depth reference at a frame: the knee for squats and hinges, the shoulder for presses. */
function depthLineY(replay: Replay, index: number): number | null {
  const frame = replay.frames[index];
  const joint = (replay.family === 'press' ? `${replay.side}Shoulder` : `${replay.side}Knee`) as Joint;
  return seen(frame, joint)?.y ?? null;
}

function repOfFrame(replay: Replay, index: number): number | null {
  const frame = replay.frames[index];
  if (!frame) return null;
  return replay.reps.find(r => frame.t >= r.startT && frame.t <= r.endT)?.rep ?? null;
}

function barAt(paths: readonly ReplayPath[], time: number): Point | null {
  let best: { x: number; y: number; d: number } | null = null;
  for (const path of paths) for (const point of path.points) {
    if (point.t === undefined) continue;
    const d = Math.abs(point.t - time);
    if (!best || d < best.d) best = { x: point.x, y: point.y, d };
  }
  return best && best.d < 0.1 ? best : null;
}

export function BarPathOverlaySvg({ replay, selectedRep, onSelectRep, testID = 'movement-overlay' }: {
  replay: Replay; selectedRep: number | null; onSelectRep: (rep: number) => void; testID?: string;
}) {
  const hasFrames = replay.frames.length > 0;
  const [layers, setLayers] = useState<OverlayLayers>({ bar: true, skeleton: hasFrames, guides: true });
  const firstBottom = replay.reps.find(r => r.rep === selectedRep)?.bottomFrame ?? replay.reps[0]?.bottomFrame ?? 0;
  const [frame, setFrame] = useState(firstBottom);
  const [width, setWidth] = useState<number>(L.frame.contentWidth);
  const [trackWidth, setTrackWidth] = useState(0);
  const region = useMemo(() => regionFor(replay), [replay]);
  const physical = (region.w * replay.aspectRatio) / region.h;
  let w = width, h = width / physical;
  if (h > MAX_HEIGHT) { h = MAX_HEIGHT; w = h * physical; }
  const px = (p: Point) => ({ x: ((p.x - region.x0) / region.w) * w, y: ((p.y - region.y0) / region.h) * h });
  const pts = (points: readonly Point[]) => points.map(p => { const q = px(p); return `${q.x.toFixed(1)},${q.y.toFixed(1)}`; }).join(' ');

  const lastFrame = Math.max(0, replay.frames.length - 1);
  const goTo = (index: number) => {
    const next = Math.min(lastFrame, Math.max(0, Math.round(index)));
    setFrame(next);
    const rep = repOfFrame(replay, next);
    if (rep !== null && rep !== selectedRep) onSelectRep(rep);
  };
  const jumpToRep = (rep: number) => {
    onSelectRep(rep);
    const bottom = replay.reps.find(r => r.rep === rep)?.bottomFrame;
    if (bottom !== null && bottom !== undefined) setFrame(bottom);
  };
  useEffect(() => { if (!hasFrames) setLayers(l => ({ ...l, skeleton: false })); }, [hasFrames]);
  // A rep picked elsewhere (the rep table) moves the replay to that rep's bottom.
  useEffect(() => {
    const target = replay.reps.find(r => r.rep === selectedRep);
    if (target && target.bottomFrame !== null && repOfFrame(replay, frame) !== selectedRep) setFrame(target.bottomFrame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRep, replay]);

  const repNumbers = useMemo(() => {
    const fromReps = replay.reps.map(r => r.rep);
    return fromReps.length ? fromReps : [...new Set(replay.paths.map(p => p.rep))].sort((a, b) => a - b);
  }, [replay]);
  const selectedPaths = replay.paths.filter(p => p.rep === selectedRep);
  const plumbStart = selectedPaths[0]?.points[0] ?? replay.paths[0]?.points[0] ?? null;
  const current = replay.frames[frame];
  const zone = hasFrames && inTargetZone(replay, frame);
  const depthY = hasFrames ? depthLineY(replay, frame) : null;
  const bar = current ? barAt(replay.paths, current.t) : null;
  const chain = chainFor(replay.side).map(joint => seen(current, joint));
  const bones: [Point, Point][] = [];
  for (let i = 1; i < chain.length; i += 1) if (chain[i - 1] && chain[i]) bones.push([chain[i - 1]!, chain[i]!]);
  const figureColor = zone ? t.color.success : t.color.secondary;

  return (
    <View testID={testID} style={s.wrap} onLayout={(e: LayoutChangeEvent) => setWidth(Math.max(1, e.nativeEvent.layout.width))}>
      <ChipSet>
        <ChipChoice label={replayCopy.toggles.bar} selected={layers.bar} testID={`${testID}-toggle-bar`} onPress={() => setLayers(l => ({ ...l, bar: !l.bar }))} />
        {hasFrames ? (
          <ChipChoice label={replayCopy.toggles.skeleton} selected={layers.skeleton} testID={`${testID}-toggle-skeleton`}
            onPress={() => setLayers(l => ({ ...l, skeleton: !l.skeleton }))} />
        ) : null}
        <ChipChoice label={replayCopy.toggles.guides} selected={layers.guides} testID={`${testID}-toggle-guides`}
          onPress={() => setLayers(l => ({ ...l, guides: !l.guides }))} />
      </ChipSet>
      <View style={s.canvas} accessible accessibilityRole="image"
        accessibilityLabel={`Bar path replay${selectedRep ? `, rep ${selectedRep}` : ''}${zone ? `, ${replayCopy.inZone.toLowerCase()}` : ''}`}>
        <Svg width={w} height={h} testID={`${testID}-svg`}>
          <Rect x={0} y={0} width={w} height={h} rx={t.radius.small} fill={light.color.surfaceSunken} />
          {layers.guides && plumbStart ? (
            <Line testID={`${testID}-plumb`} x1={px(plumbStart).x} y1={0} x2={px(plumbStart).x} y2={h}
              stroke={t.color.controlBorder} strokeWidth={STROKE.guide} strokeDasharray={DASH} />
          ) : null}
          {layers.guides && depthY !== null ? (
            <Line testID={`${testID}-depth`} x1={0} y1={px({ x: 0, y: depthY }).y} x2={w} y2={px({ x: 0, y: depthY }).y}
              stroke={zone ? t.color.success : t.color.warning} strokeWidth={STROKE.guide} strokeDasharray={DASH} />
          ) : null}
          {layers.bar ? replay.paths.filter(p => p.rep !== selectedRep).map((path, i) => (
            <Polyline key={`bg-${i}`} testID={`${testID}-path-r${path.rep}-${path.phase}`} points={pts(path.points)} fill="none"
              stroke={PHASE_COLOR[path.phase]} strokeWidth={STROKE.thin} strokeOpacity={t.opacity.chromeTrack}
              strokeLinecap="round" strokeLinejoin="round" />
          )) : null}
          {layers.bar ? selectedPaths.map((path, i) => (
            <Polyline key={`halo-${i}`} points={pts(path.points)} fill="none" stroke={t.color.selection} strokeWidth={STROKE.halo}
              strokeLinecap="round" strokeLinejoin="round" />
          )) : null}
          {layers.bar ? selectedPaths.map((path, i) => (
            <Polyline key={`sel-${i}`} testID={`${testID}-path-r${path.rep}-${path.phase}`} points={pts(path.points)} fill="none"
              stroke={PHASE_COLOR[path.phase]} strokeWidth={STROKE.selected} strokeLinecap="round" strokeLinejoin="round" />
          )) : null}
          {layers.skeleton ? bones.map(([a, b], i) => (
            <Line key={`bone-${i}`} testID={`${testID}-bone`} x1={px(a).x} y1={px(a).y} x2={px(b).x} y2={px(b).y}
              stroke={figureColor} strokeWidth={STROKE.selected} strokeLinecap="round" />
          )) : null}
          {layers.skeleton ? chain.map((joint, i) => (joint ? (
            <Circle key={`joint-${i}`} cx={px(joint).x} cy={px(joint).y} r={t.space.s4} fill={figureColor} />
          ) : null)) : null}
          {layers.bar && bar ? (
            <Circle testID={`${testID}-bar`} cx={px(bar).x} cy={px(bar).y} r={t.space.s8 - t.space.s2} fill={t.color.surface}
              stroke={t.color.ink} strokeWidth={STROKE.thin} />
          ) : null}
        </Svg>
      </View>
      <View style={s.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={s.legendItem}><View style={[s.swatch, { backgroundColor: PHASE_COLOR.eccentric }]} /><Txt role="caption" tone="secondary">Lowering</Txt></View>
        <View style={s.legendItem}><View style={[s.swatch, { backgroundColor: PHASE_COLOR.concentric }]} /><Txt role="caption" tone="secondary">Lifting</Txt></View>
        {hasFrames ? (
          <View style={s.legendItem}><View style={[s.swatch, { backgroundColor: t.color.success }]} /><Txt role="caption" tone="secondary">{replayCopy.inZone}</Txt></View>
        ) : null}
      </View>
      {repNumbers.length ? (
        <View style={s.pills} accessibilityRole="tablist">
          {repNumbers.map(rep => {
            const on = rep === selectedRep;
            return (
              <Pressable key={rep} testID={`${testID}-rep-${rep}`} accessibilityRole="tab" accessibilityState={{ selected: on }}
                accessibilityLabel={replayCopy.rep(rep)} onPress={() => jumpToRep(rep)} style={({ pressed }) => [s.pill, on && s.pillOn, pressed && s.pillPressed]}>
                <Txt role="caption" tone={on ? 'ink' : 'secondary'}>{replayCopy.rep(rep)}</Txt>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {hasFrames ? (
        <View style={s.scrub}>
          <Pressable testID={`${testID}-prev`} accessibilityRole="button" accessibilityLabel={replayCopy.previousFrame} disabled={frame <= 0}
            onPress={() => goTo(frame - 1)} style={s.step}>
            <Icon name="chevron-left" size={L.icon.standard} color={frame <= 0 ? t.color.line : t.color.action} />
          </Pressable>
          <Pressable testID={`${testID}-track`} accessibilityRole="adjustable" accessibilityLabel={replayCopy.scrubber}
            accessibilityValue={{ min: 1, max: lastFrame + 1, now: frame + 1, text: replayCopy.frame(frame + 1, lastFrame + 1) }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={e => goTo(frame + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
            onLayout={e => setTrackWidth(e.nativeEvent.layout.width)}
            onPress={e => { if (trackWidth > 0) goTo((e.nativeEvent.locationX / trackWidth) * lastFrame); }}
            style={s.track}>
            <View style={s.rail}>
              <View style={[s.fillBar, { width: `${lastFrame ? (frame / lastFrame) * 100 : 0}%` }]} />
            </View>
          </Pressable>
          <Pressable testID={`${testID}-next`} accessibilityRole="button" accessibilityLabel={replayCopy.nextFrame} disabled={frame >= lastFrame}
            onPress={() => goTo(frame + 1)} style={s.step}>
            <Icon name="chevron-right" size={L.icon.standard} color={frame >= lastFrame ? t.color.line : t.color.action} />
          </Pressable>
        </View>
      ) : null}
      {hasFrames ? (
        <Txt role="caption" tone="secondary" testID={`${testID}-frame`}>
          {`${replayCopy.frame(frame + 1, lastFrame + 1)}${zone ? ` · ${replayCopy.inZone}` : ''}`}
        </Txt>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: t.space.s12 },
  canvas: { alignItems: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  swatch: { width: t.space.s12, height: t.space.s12, borderRadius: t.radius.capsule },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8 },
  pill: {
    minHeight: L.frame.minimumTarget, minWidth: L.frame.minimumTarget, paddingHorizontal: t.space.s12, borderRadius: t.radius.chip,
    borderWidth: t.stroke.control, borderColor: t.color.line, alignItems: 'center', justifyContent: 'center', backgroundColor: t.color.surface,
  },
  pillOn: { backgroundColor: t.color.selection, borderColor: t.color.ink },
  pillPressed: { backgroundColor: t.color.selection },
  scrub: { flexDirection: 'row', alignItems: 'center', gap: t.space.s4 },
  step: { width: L.frame.minimumTarget, height: L.frame.minimumTarget, alignItems: 'center', justifyContent: 'center' },
  track: { flex: 1, height: L.frame.minimumTarget, justifyContent: 'center' },
  rail: { height: t.space.s4, borderRadius: t.radius.capsule, backgroundColor: t.color.line, overflow: 'hidden' },
  fillBar: { height: t.space.s4, backgroundColor: t.color.action },
});
