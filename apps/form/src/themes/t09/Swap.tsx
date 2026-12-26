// T9 Clear Access: swapping one move for another. The best stand-in is the biggest; each one is shown moving, with a plain
// reason to pick it. Also home to `Pose`, the still figure that rows and marks use.
import { memo, useMemo } from 'react';
import { View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { clampAngles, RIG_PAINT_ORDER, RIG_PARTS, solveRig } from '../../features/shared/figure/rig';
import { EXERCISE_LIST, EXERCISES, type Exercise } from '../t09t10core/data';
import { clipFrame, useStage } from '../t09t10core/stage';
import { Closer, Icon, Press, Scene, Txt, useScale09 } from './kit';
import { c, k, size09 } from './kit.tokens';
import { figureTone, HAIR, swapSize, w } from './Swap.tokens';

/* ---------------- a still figure ---------------- */

/** One telling pose as a single drawing: the same person as the moving figure, light enough for every row and mark. */
export const Pose = memo(function Pose({ exerciseId, size, shirt = figureTone.shirt }: { exerciseId: string; size: number; shirt?: string }) {
  const { clip, load } = EXERCISES[exerciseId];
  const solved = useMemo(() => solveRig(clampAngles(clip.keys[clip.keyPoseIndex]), clip.anchor, clip.at), [clip]);
  const frame = clipFrame(clip);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`${frame.x} ${frame.y} ${frame.size} ${frame.size}`}>
        {clip.prop ? <Rect x={clip.prop.x} y={24} width={14} height={203} rx={7} fill={c.white} /> : null}
        {RIG_PAINT_ORDER.map((index) => {
          const part = RIG_PARTS[index];
          return (
            <G key={part.id}>
              {index === 6 && load === 'each' ? <StillDumbbell solved={solved} part={8} /> : null}
              <G transform={`translate(${solved[index * 3]} ${solved[index * 3 + 1]}) rotate(${solved[index * 3 + 2]}) translate(${-part.pivot[0]} ${-part.pivot[1]})`}>
                <Path d={part.path} fill={part.tone === 'shirt' ? shirt : figureTone[part.tone]} stroke={figureTone.edge} strokeWidth={1.8} strokeLinejoin="round" />
                {part.side === 'far' ? <Path d={part.path} fill={c.ink} opacity={0.22} /> : null}
                {part.id === 'head' ? <Path d={HAIR} fill={figureTone.hair} /> : null}
              </G>
            </G>
          );
        })}
        {load !== 'none' ? <StillDumbbell solved={solved} part={5} /> : null}
      </Svg>
    </View>
  );
});
function StillDumbbell({ solved, part }: { solved: readonly number[]; part: 5 | 8 }) {
  const degrees = solved[part * 3 + 2];
  const turn = (degrees * Math.PI) / 180;
  const x = solved[part * 3] - 9 * Math.sin(turn);
  const y = solved[part * 3 + 1] + 9 * Math.cos(turn);
  return (
    <G transform={`translate(${x} ${y}) rotate(${degrees}) translate(-20 -20)`}>
      <Rect x={9} y={17.5} width={22} height={5} fill={figureTone.bar} />
      <Rect x={3} y={9} width={9} height={22} rx={4} fill={c.ink} stroke={figureTone.edge} strokeWidth={1.4} />
      <Rect x={28} y={9} width={9} height={22} rx={4} fill={c.ink} stroke={figureTone.edge} strokeWidth={1.4} />
    </G>
  );
}

/* ---------------- swapping ---------------- */

const AREA_WORDS = { Legs: 'your legs', Push: 'your chest and shoulders', Pull: 'your back and arms', Core: 'your core' } as const;
/** Why this stand-in is a good one, in a few plain words. */
function reason(from: Exercise, to: Exercise): string {
  const place = to.feel === from.feel ? 'You feel it in the same place.' : to.area === from.area ? `Still works ${AREA_WORDS[to.area]}.` : `Something different, for ${AREA_WORDS[to.area]}.`;
  const kit = to.load === 'none' ? 'No weights needed.' : from.load === 'none' ? 'Adds a dumbbell.' : 'Uses your dumbbells.';
  return `${place} ${kit}`;
}

/** Good stand-ins for one move, shown moving, best first. */
export function SwapList({ exerciseId, taken = [], onPick }: { exerciseId: string; /** Moves already in the workout, so nothing is offered twice. */ taken?: readonly string[]; onPick: (id: string) => void }) {
  const { width } = useStage();
  const { scale } = useScale09();
  const from = EXERCISES[exerciseId];
  const free = (id: string) => id !== from.id && !taken.includes(id);
  const known = from.swaps.filter(free);
  // When a good stand-in is already in the workout, another move for the same muscles takes its place.
  const more = EXERCISE_LIST.filter((one) => free(one.id) && !known.includes(one.id)).sort((a, b) => Number(b.area === from.area) - Number(a.area === from.area));
  const [best, ...others] = [...known.map((id) => EXERCISES[id]), ...more].slice(0, Math.max(2, known.length));
  const inner = width - size09.gutter * 2;
  const sideBySide = others.length > 1 && scale < 1.15 && inner > 300;
  const otherWidth = sideBySide ? (inner - swapSize.gap) / 2 : inner;
  return (
    <View style={w.list}>
      <Closer from={0.86}>
        <Press onPress={() => onPick(best.id)} label={`${best.name}. Best match. ${reason(from, best)}`} hint="Swaps it in" testID={`t09-swap-${best.id}`} style={w.best}>
          <Scene exerciseId={best.id} width={inner} height={swapSize.best} />
          <View style={w.words}>
            <Txt role="title">{best.name}</Txt>
            <Txt>{reason(from, best)}</Txt>
            <PickMark />
          </View>
        </Press>
        <View pointerEvents="none" style={w.bestTag}><Icon name="star" size={size09.iconSmall} color={c.sun} /><Txt role="label" color={c.white}>Best match</Txt></View>
      </Closer>
      <View style={sideBySide ? w.others : w.stack}>
        {others.map((to, index) => (
          <Closer key={to.id} delay={120 + index * 90} from={0.84} style={{ width: otherWidth }}>
            <Press onPress={() => onPick(to.id)} label={`${to.name}. ${reason(from, to)}`} hint="Swaps it in" testID={`t09-swap-${to.id}`} style={w.other}>
              <Scene exerciseId={to.id} width={otherWidth} height={swapSize.other} />
              <View style={w.otherWords}>
                <Txt role="heading">{to.name}</Txt>
                <Txt role="label">{reason(from, to)}</Txt>
                <PickMark />
              </View>
            </Press>
          </Closer>
        ))}
      </View>
    </View>
  );
}
/** The word on the choice itself, so it is clear that tapping picks it. */
function PickMark() {
  return <View style={w.choose}><Icon name="repeat" size={size09.iconSmall} color={c.blueDeep} /><View style={k.row}><Txt role="label" color={c.blueDeep}>Use this</Txt></View></View>;
}
