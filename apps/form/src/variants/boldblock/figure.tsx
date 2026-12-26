// The Bold Block mover: the same joints as every Form figure, cut from fat toy pieces with big shoes and big hands.
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { RIG_PAINT_ORDER, RIG_PARTS } from '../../features/shared/figure/rig';
import { clipFor, exercise, type Held } from '../session/catalog';
import { useStage } from '../session/stage';
import { rigBox, useRig, type RigMode, type Solved } from '../session/useRig';
import { FIGURE as F, type FigurePaint } from './figure.tokens';

/** Picture of an exercise that fits the given box, feet on its floor. `label` is what a screen reader says. */
export function Mover({ exerciseId, width, height, mode = 'play', paint = F.onCream, label, floor = true }: {
  exerciseId: string; width: number; height: number; mode?: RigMode; paint?: FigurePaint; label?: string; floor?: boolean;
}) {
  const { reduceMotion } = useStage();
  const clip = clipFor(exerciseId);
  const { solved } = useRig(clip, mode, reduceMotion);
  const upright = mode === 'cheer' || mode === 'rest';
  const box = upright ? F.standingBox : rigBox(clip, F.pad);
  const scale = Math.min(width / box.width, height / box.height);
  const left = (width - box.width * scale) / 2 - box.x * scale;
  const top = height - (box.y + box.height) * scale;
  const held: Held = upright ? 'none' : exercise(exerciseId).held;
  const groundY = F.ground * scale + top;
  return (
    <View style={{ width, height }} accessible accessibilityRole="image" accessibilityLabel={label ?? `${exercise(exerciseId).name}, shown by a moving figure`}>
      {floor ? <View style={{ position: 'absolute', left: left + (box.x + box.width / 2 - F.floorWidth / 2) * scale, top: groundY - F.floorLift * scale, width: F.floorWidth * scale, height: F.floorHeight * scale, borderRadius: F.floorHeight * scale, backgroundColor: paint.floor }} /> : null}
      {clip.prop && !upright ? <View style={{ position: 'absolute', left: left + clip.prop.x * scale, top: groundY - F.wallHeight * scale, width: F.wallWidth * scale, height: F.wallHeight * scale, borderTopLeftRadius: F.wallWidth * scale, borderTopRightRadius: F.wallWidth * scale, backgroundColor: paint.floor }} /> : null}
      <View style={{ position: 'absolute', left, top }}>
        {held === 'pair' ? <Dumbbell solved={solved} part={8} scale={scale} paint={paint} upright={false} /> : null}
        {RIG_PAINT_ORDER.map((index) => <Piece key={RIG_PARTS[index].id} index={index} solved={solved} scale={scale} paint={paint} />)}
        {held !== 'none' ? <Dumbbell solved={solved} part={5} scale={scale} paint={paint} upright={held === 'goblet'} /> : null}
      </View>
    </View>
  );
}

function Piece({ index, solved, scale, paint }: { index: number; solved: Solved; scale: number; paint: FigurePaint }) {
  const part = RIG_PARTS[index];
  const [px, py] = part.pivot;
  const reach = part.reach + F.fat;
  const size = reach * 2 * scale;
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: solved.value[index * 3] * scale - size / 2 }, { translateY: solved.value[index * 3 + 1] * scale - size / 2 }, { rotate: `${solved.value[index * 3 + 2]}deg` }],
  }));
  const far = part.side === 'far';
  const color = { skin: far ? paint.skinFar : paint.skin, shirt: far ? paint.shirtFar : paint.shirt, trousers: far ? paint.trousersFar : paint.trousers, shoe: far ? paint.shoeFar : paint.shoe }[part.tone];
  const shape = F.parts[part.id];
  return (
    <Reanimated.View style={[{ position: 'absolute', width: size, height: size }, motion]}>
      <Svg width={size} height={size} viewBox={`${px - reach} ${py - reach} ${reach * 2} ${reach * 2}`}>
        <Path d={shape} fill={color} />
        {part.id === 'head' ? <G><Path d={F.hair} fill={paint.hair} /><Circle cx={F.eye[0]} cy={F.eye[1]} r={F.eyeSize} fill={paint.hair} /></G> : null}
      </Svg>
    </Reanimated.View>
  );
}

function Dumbbell({ part, solved, scale, paint, upright }: { part: number; solved: Solved; scale: number; paint: FigurePaint; upright: boolean }) {
  const size = F.weightBox * scale;
  const motion = useAnimatedStyle(() => {
    const turn = (solved.value[part * 3 + 2] * Math.PI) / 180;
    const x = solved.value[part * 3] - Math.sin(turn) * F.grip;
    const y = solved.value[part * 3 + 1] + Math.cos(turn) * F.grip;
    return { transform: [{ translateX: x * scale - size / 2 }, { translateY: y * scale - size / 2 }] };
  });
  const W = F.weight;
  return (
    <Reanimated.View style={[{ position: 'absolute', width: size, height: size }, motion]}>
      <Svg width={size} height={size} viewBox={`${-F.weightBox / 2} ${-F.weightBox / 2} ${F.weightBox} ${F.weightBox}`}>
        <G rotation={upright ? 90 : 0}>
          <Rect x={-W.bar / 2} y={-W.barThick / 2} width={W.bar} height={W.barThick} fill={paint.weightBar} />
          <Rect x={-W.bar / 2 - W.plate / 2} y={-W.plateTall / 2} width={W.plate} height={W.plateTall} rx={W.round} fill={paint.weight} />
          <Rect x={W.bar / 2 - W.plate / 2} y={-W.plateTall / 2} width={W.plate} height={W.plateTall} rx={W.round} fill={paint.weight} />
        </G>
      </Svg>
    </Reanimated.View>
  );
}
