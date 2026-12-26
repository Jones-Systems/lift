// The Precision Grid mover: a jointed line figure on a floor of dots. A dotted path shows where the important part
// travels, and the red dot rides along it in time with the movement, so you can see how to do it at a glance.
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { RIG_CONTACTS, RIG_PAINT_ORDER, RIG_PARTS } from '../../features/shared/figure/rig';
import { clipFor, exercise, type Held } from '../session/catalog';
import { useStage } from '../session/stage';
import { rigBox, rigTrace, useRig, type RigMode, type Solved } from '../session/useRig';
import { FIGURE as F, LIMB, WATCH, type FigurePaint } from './figure.tokens';

/** Picture of an exercise that fits the given box, feet on its floor. `label` is what a screen reader says. */
export function Mover({ exerciseId, width, height, mode = 'play', paint = F.onWhite, label, floor = true, trace = true }: {
  exerciseId: string; width: number; height: number; mode?: RigMode; paint?: FigurePaint; label?: string; floor?: boolean; trace?: boolean;
}) {
  const { reduceMotion } = useStage();
  const clip = clipFor(exerciseId);
  const { solved } = useRig(clip, mode, reduceMotion);
  const upright = mode === 'cheer' || mode === 'rest';
  const box = upright ? F.standingBox : rigBox(clip, F.pad);
  const scale = Math.min(width / box.width, height / box.height);
  const x = box.x - (width / scale - box.width) / 2;
  const y = box.y + box.height - height / scale;
  const held: Held = upright ? 'none' : exercise(exerciseId).held;
  const watch = WATCH[clip.id] ?? 'headTop';
  const points = useMemo(() => rigTrace(clip, watch, F.traceCount), [clip, watch]);
  const floorDots = Math.floor(width / scale / F.floorGap);
  const showTrace = trace && !upright;
  return (
    <View style={{ width, height }} accessible accessibilityRole="image" accessibilityLabel={label ?? `${exercise(exerciseId).name}, shown by a moving figure`}>
      <Svg width={width} height={height} viewBox={`${x} ${y} ${width / scale} ${height / scale}`} style={{ position: 'absolute' }}>
        {floor ? Array.from({ length: floorDots }, (_, index) => {
          const at = x + (index + 0.5) * (width / scale / floorDots);
          return <Circle key={index} cx={at} cy={F.ground + F.floorDot} r={F.floorDot / 2} fill={paint.floor} />;
        }) : null}
        {clip.prop && !upright ? Array.from({ length: 16 }, (_, index) => <Circle key={index} cx={(clip.prop?.x ?? 0) + F.floorDot} cy={F.ground - index * F.floorGap} r={F.floorDot / 2} fill={paint.floor} />) : null}
      </Svg>
      <View style={{ position: 'absolute', left: -x * scale, top: -y * scale }}>
        {held === 'pair' ? <Dumbbell solved={solved} part={8} scale={scale} paint={paint} upright={false} /> : null}
        {RIG_PAINT_ORDER.map((index) => <Piece key={RIG_PARTS[index].id} index={index} solved={solved} scale={scale} paint={paint} />)}
        {held !== 'none' ? <Dumbbell solved={solved} part={5} scale={scale} paint={paint} upright={held === 'goblet'} /> : null}
      </View>
      {showTrace ? (
        <Svg width={width} height={height} viewBox={`${x} ${y} ${width / scale} ${height / scale}`} style={{ position: 'absolute' }}>
          {points.map(([cx, cy], index) => <Circle key={index} cx={cx} cy={cy} r={F.traceDot / 2} fill={paint.path} />)}
        </Svg>
      ) : null}
      {showTrace ? <View style={{ position: 'absolute', left: -x * scale, top: -y * scale }}><Rider solved={solved} watch={watch} scale={scale} color={paint.dot} /></View> : null}
    </View>
  );
}

function Rider({ solved, watch, scale, color }: { solved: Solved; watch: (typeof WATCH)[string]; scale: number; color: string }) {
  const { part, offset } = RIG_CONTACTS[watch];
  const size = F.redDot * scale;
  const motion = useAnimatedStyle(() => {
    const turn = (solved.value[part * 3 + 2] * Math.PI) / 180;
    const x = solved.value[part * 3] + offset[0] * Math.cos(turn) - offset[1] * Math.sin(turn);
    const y = solved.value[part * 3 + 1] + offset[0] * Math.sin(turn) + offset[1] * Math.cos(turn);
    return { transform: [{ translateX: x * scale - size / 2 }, { translateY: y * scale - size / 2 }] };
  });
  return <Reanimated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size, backgroundColor: color }, motion]} />;
}

function Piece({ index, solved, scale, paint }: { index: number; solved: Solved; scale: number; paint: FigurePaint }) {
  const part = RIG_PARTS[index];
  const [px, py] = part.pivot;
  const reach = part.reach + F.pad / 2;
  const size = reach * 2 * scale;
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: solved.value[index * 3] * scale - size / 2 }, { translateY: solved.value[index * 3 + 1] * scale - size / 2 }, { rotate: `${solved.value[index * 3 + 2]}deg` }],
  }));
  const color = part.side === 'far' ? paint.far : paint.near;
  const limb = LIMB[part.id];
  return (
    <Reanimated.View style={[{ position: 'absolute', width: size, height: size }, motion]}>
      <Svg width={size} height={size} viewBox={`${px - reach} ${py - reach} ${reach * 2} ${reach * 2}`}>
        {limb ? <Rect x={px - limb[1] / 2} y={py - limb[1] / 2} width={limb[1]} height={limb[0] + limb[1]} rx={limb[1] / 2} fill={color} /> : null}
        {limb && part.side === 'near' ? <Circle cx={px} cy={py} r={F.jointSize / 2} fill={paint.joint} /> : null}
        {part.id === 'pelvis' ? <Path d={F.hip} fill={color} /> : null}
        {part.id === 'torso' ? <Path d={F.torso} fill={color} /> : null}
        {part.id === 'head' ? <Circle cx={px} cy={py - F.headUp} r={F.headSize / 2} fill={color} /> : null}
        {part.id.startsWith('hand') ? <Circle cx={px} cy={py + F.handDown} r={F.handSize / 2} fill={color} /> : null}
        {part.id.startsWith('foot') ? <Path d={F.foot} fill={color} /> : null}
      </Svg>
    </Reanimated.View>
  );
}

function Dumbbell({ part, solved, scale, paint, upright }: { part: number; solved: Solved; scale: number; paint: FigurePaint; upright: boolean }) {
  const size = F.weightBox * scale;
  const motion = useAnimatedStyle(() => {
    const turn = (solved.value[part * 3 + 2] * Math.PI) / 180;
    return { transform: [
      { translateX: (solved.value[part * 3] - Math.sin(turn) * F.handDown) * scale - size / 2 },
      { translateY: (solved.value[part * 3 + 1] + Math.cos(turn) * F.handDown) * scale - size / 2 },
      { rotate: upright ? '90deg' : '0deg' },
    ] };
  });
  const W = F.weight;
  return (
    <Reanimated.View style={[{ position: 'absolute', width: size, height: size }, motion]}>
      <Svg width={size} height={size} viewBox={`${-F.weightBox / 2} ${-F.weightBox / 2} ${F.weightBox} ${F.weightBox}`}>
        <Rect x={-W.bar / 2} y={-W.barThick / 2} width={W.bar} height={W.barThick} fill={paint.weight} />
        <Rect x={-W.bar / 2 - W.plate / 2} y={-W.plateTall / 2} width={W.plate} height={W.plateTall} rx={W.plate / 2} fill={paint.weight} />
        <Rect x={W.bar / 2 - W.plate / 2} y={-W.plateTall / 2} width={W.plate} height={W.plateTall} rx={W.plate / 2} fill={paint.weight} />
      </Svg>
    </Reanimated.View>
  );
}
