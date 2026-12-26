// The week's person: one warm figure that shows any movement, still or moving through a calm rep.
// A still figure is plain vector shapes with no animation work at all. A moving one works out one pose a
// frame on the UI thread and hands each soft shape its new outline; React does not re-render.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, runOnJS, useAnimatedProps, useDerivedValue, useSharedValue, withRepeat, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useReduceMotion } from '../../shared/motionProvider';
import { artDefaultTint, artLines, artPalette, artTones, type ArtTones } from './arttokens';
import { drawBody, GRIP, LAYER } from './body';
import { tintOf } from './colour';
import { compileMove, poseAt, type CompiledMove, type MoveId, type MoveTool } from './poses';
import { SCENES } from './scenery';

export type { MoveId, MoveTool } from './poses';
export { MOVE_IDS } from './poses';

export type MoveFigureProps = {
  move: MoveId;
  /** What is in the hands. Left out, the movement uses what it is usually done with. */
  tool?: MoveTool;
  width: number;
  /** Same as the width when left out. The figure fills the space and stands on its lower edge, centred. */
  height?: number;
  playing?: boolean;
  /** Colour of the top. */
  tint?: string;
  /** Drives one rep by hand, 0 to 1. Replaces the loop. */
  progress?: SharedValue<number>;
  /** The easier-to-see look: dark edges, stronger colours, fewer details. */
  clear?: boolean;
  /** Read out by a screen reader. Without it the figure is decoration. */
  label?: string;
  testID?: string;
};

type LayerLook = { index: number; fill?: string; stroke?: string; line?: number; strength?: number };

const SETTLE_MS = 420;
const AnimatedPath = Reanimated.createAnimatedComponent(Path);

/** Paint order and colours. Shared by the still and the moving figure, so both look exactly the same. */
export function layerLooks(tones: ArtTones, tint: string, clear: boolean, grip: number, walking: boolean): LayerLook[] {
  const edge = clear ? { stroke: tones.edge, line: artLines.edge } : {};
  const top = tintOf(tint);
  const looks: (LayerLook | false)[] = [
    walking && { index: LAYER.marks, stroke: tones.shadow, line: 4, strength: clear ? artLines.shadowClearStrength : artLines.shadowStrength },
    (grip === GRIP.dumbbells || grip === GRIP.kettlebell) && { index: LAYER.farTool, fill: tones.toolFar, ...edge },
    { index: LAYER.farArm, fill: tones.skinFar, ...edge },
    { index: LAYER.farSleeve, fill: top.far, ...edge },
    { index: LAYER.farLeg, fill: tones.trousersFar, ...edge },
    { index: LAYER.farShoe, fill: tones.shoeFar, ...edge },
    { index: LAYER.farSole, stroke: tones.sole, line: artLines.sole },
    { index: LAYER.neck, fill: tones.skinShade, ...edge },
    { index: LAYER.nearLeg, fill: tones.trousers, ...edge },
    !clear && { index: LAYER.sheen, fill: artPalette.white, strength: artLines.sheenStrength },
    { index: LAYER.nearShoe, fill: tones.shoe, ...edge },
    { index: LAYER.nearSole, stroke: tones.sole, line: artLines.sole },
    { index: LAYER.torso, fill: top.main, ...edge },
    { index: LAYER.head, fill: tones.skin, ...edge },
    !clear && { index: LAYER.blush, fill: tones.blush, strength: artLines.blushStrength },
    { index: LAYER.face, stroke: tones.edge, line: clear ? artLines.faceClear : artLines.face },
    { index: LAYER.hair, fill: tones.hair },
    !clear && { index: LAYER.streak, fill: tones.silver },
    { index: LAYER.tie, stroke: tones.shoe, line: artLines.tie },
    grip === GRIP.band && { index: LAYER.band, stroke: tones.band, line: artLines.band },
    grip !== GRIP.none && { index: LAYER.toolGrip, fill: grip === GRIP.band ? tones.handle : tones.toolGrip, ...edge },
    grip !== GRIP.none && grip !== GRIP.band && { index: LAYER.nearTool, fill: tones.tool, ...edge },
    { index: LAYER.nearArm, fill: tones.skin, ...edge },
    { index: LAYER.nearSleeve, fill: top.near, ...edge },
  ];
  return looks.filter((look): look is LayerLook => look !== false);
}

export function MoveFigure({ move, tool, width, height, playing = false, tint = artDefaultTint, progress, clear = false, label, testID }: MoveFigureProps) {
  const reduceMotion = useReduceMotion();
  const plan = useMemo(() => compileMove(move, tool), [move, tool]);
  const live = !reduceMotion && (playing || progress !== undefined);
  // Once moving, the figure stays on the moving path until it has settled back into its still pose.
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    if (live) setSettling(true);
  }, [live]);
  const moving = live || (settling && !reduceMotion);
  const tones: ArtTones = clear ? artTones.clear : artTones.standard;
  const looks = useMemo(() => layerLooks(tones, tint, clear, plan.grip, plan.rules.travel > 0), [tones, tint, clear, plan]);
  const boxHeight = height ?? width;
  const [left, top, wide, tall] = plan.frame;
  const scene = SCENES[plan.scene];
  const described = label !== undefined && label !== '';

  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessible={described}
      accessibilityRole={described ? 'image' : undefined}
      accessibilityLabel={described ? label : undefined}
      accessibilityElementsHidden={!described}
      importantForAccessibility={described ? 'yes' : 'no-hide-descendants'}
      aria-hidden={described ? undefined : true}
      style={{ width, height: boxHeight }}
    >
      <Svg width={width} height={boxHeight} viewBox={`${left} ${top} ${wide} ${tall}`} preserveAspectRatio="xMidYMax meet">
        <Ellipse cx={scene.shadow[0]} cy={231} rx={scene.shadow[1]} ry={5}
          fill={tones.shadow} opacity={clear ? artLines.shadowClearStrength : artLines.shadowStrength} />
        <G fill="none" strokeLinecap="round" strokeLinejoin="round">
          {clear ? scene.pieces.map((piece, i) => (piece.detail ? null
            : <Path key={`e${i}`} d={piece.d} fill="none" stroke={tones.propDeep} strokeWidth={(piece.line ?? 0) + artLines.edge * 2} />)) : null}
          {scene.pieces.map((piece, i) => (clear && piece.detail ? null
            : <Path key={i} d={piece.d} fill={piece.line ? 'none' : tones[piece.tone]} stroke={piece.line ? tones[piece.tone] : 'none'} strokeWidth={piece.line ?? 0} />))}
          {moving
            ? <Moving key={`${plan.id}/${plan.grip}`} plan={plan} looks={looks} playing={playing} progress={progress} onSettled={setSettling} />
            : <Still plan={plan} looks={looks} />}
        </G>
      </Svg>
    </View>
  );
}

function Still({ plan, looks }: { plan: CompiledMove; looks: LayerLook[] }) {
  const shapes = useMemo(() => drawBody(poseAt(plan, plan.still), plan.rules, plan.still), [plan]);
  return <>{looks.map((look) => <Path key={look.index} d={shapes[look.index]} {...paint(look)} />)}</>;
}

function Moving({ plan, looks, playing, progress, onSettled }: {
  plan: CompiledMove; looks: LayerLook[]; playing: boolean; progress?: SharedValue<number>; onSettled: (moving: boolean) => void;
}) {
  // The loop starts from the still pose, so a figure comes to life without a jump.
  const phase = useSharedValue(plan.still);
  const looping = playing && !progress;
  const byHand = progress !== undefined;
  useEffect(() => {
    if (looping) {
      const from = phase.value % 1;
      phase.value = from;
      phase.value = withRepeat(withTiming(from + 1, { duration: plan.ms, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
      return () => cancelAnimation(phase);
    }
    if (byHand) return undefined;
    // Asked to stop: glide on to the nearest still moment, then hand over to the plain drawing.
    const here = phase.value;
    const target = Math.round(here - plan.still) + plan.still;
    phase.value = withTiming(target, { duration: SETTLE_MS, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished) runOnJS(onSettled)(false);
    });
    return () => cancelAnimation(phase);
  }, [looping, byHand, plan, phase, onSettled]);

  const { times, values, slopes, rules } = plan;
  const shapes = useDerivedValue(() => {
    const at = progress ? Math.min(1, Math.max(0, progress.value)) : phase.value;
    return drawBody(poseAt({ times, values, slopes }, at), rules, at);
  });
  return <>{looks.map((look) => <MovingPath key={look.index} look={look} shapes={shapes} />)}</>;
}

function MovingPath({ look, shapes }: { look: LayerLook; shapes: SharedValue<string[]> }) {
  const { index } = look;
  const animatedProps = useAnimatedProps(() => ({ d: shapes.value[index] }));
  return <AnimatedPath animatedProps={animatedProps} {...paint(look)} />;
}

function paint(look: LayerLook) {
  return { fill: look.fill ?? 'none', stroke: look.stroke ?? 'none', strokeWidth: look.line ?? 0, opacity: look.strength ?? 1 };
}
