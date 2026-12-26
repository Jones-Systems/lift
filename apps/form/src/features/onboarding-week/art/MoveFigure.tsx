// The people of the week: two adults who show any movement, still or moving through a calm rep.
// A still figure is plain vector shapes with no animation work at all. A moving one works out one pose a
// frame on the UI thread and hands each soft shape its new outline; React does not re-render.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useDerivedValue, useSharedValue, withRepeat, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useReduceMotion } from '../../shared/motionProvider';
import { artDefaultTint, artLines, artTones, olderTones, type ArtTones } from './arttokens';
import { drawBody, GRIP, LAYER } from './body';
import { wardrobe } from './colour';
import { compileMove, poseAt, type CompiledMove, type MoveId, type MoveTool, type PersonId } from './poses';
import { OUTDOORS, SCENES } from './scenery';

export type { MoveId, MoveTool, PersonId } from './poses';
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
  /** Who shows the movement: 'a', or 'b', who is a generation older. */
  person?: PersonId;
  /** Trades the furniture for what a park or a street has. */
  outside?: boolean;
  /** Read out by a screen reader. Without it the figure is decoration. */
  label?: string;
  testID?: string;
};

type LayerLook = { of: readonly number[]; fill?: string; stroke?: string; line?: number; strength?: number };

const SETTLE_MS = 420;
const AnimatedPath = Reanimated.createAnimatedComponent(Path);

/** The colours of one person in one look. */
export function tonesFor(clear: boolean, person: PersonId): ArtTones {
  const look = clear ? 'clear' : 'standard';
  return person === 'b' ? { ...artTones[look], ...olderTones[look] } : artTones[look];
}

/** Paint order and colours. Shared by the still and the moving figure, so both look exactly the same. */
export function layerLooks(tones: ArtTones, tint: string, clear: boolean, grip: number, walking: boolean, person: PersonId = 'a'): LayerLook[] {
  const older = person === 'b';
  const wear = wardrobe(tint, clear);
  // The easier-to-see look puts one dark edge round each whole limb, behind its colours.
  const edge = (...of: number[]): LayerLook | false => clear && { of, stroke: tones.edge, line: artLines.edge * 2 };
  const both = grip === GRIP.dumbbells || grip === GRIP.kettlebell;
  const held = grip !== GRIP.none && grip !== GRIP.band;
  const looks: (LayerLook | false)[] = [
    walking && { of: [LAYER.marks], stroke: tones.shadow, line: artLines.marks, strength: clear ? artLines.shadowClearStrength : artLines.shadowStrength },
    both && edge(LAYER.farTool),
    both && { of: [LAYER.farTool], fill: wear.toolFar },
    edge(LAYER.farArm, LAYER.farSleeve),
    { of: [LAYER.farArm], fill: tones.skinFar },
    { of: [LAYER.farSleeve], fill: wear.topFar },
    edge(LAYER.farLeg, LAYER.farShoe),
    { of: [LAYER.farShoe], fill: tones.shoeFar },
    { of: [LAYER.farSole], stroke: tones.sole, line: artLines.sole },
    { of: [LAYER.farLeg], fill: tones.trousersFar },
    edge(LAYER.neck),
    { of: [LAYER.neck], fill: tones.skinShade },
    edge(LAYER.nearLeg, LAYER.nearShoe),
    { of: [LAYER.nearShoe], fill: tones.shoe },
    { of: [LAYER.nearSole], stroke: tones.sole, line: artLines.sole },
    { of: [LAYER.nearLeg], fill: tones.trousers },
    !clear && { of: [LAYER.seam], stroke: tones.seam, line: artLines.seam, strength: artLines.seamStrength },
    edge(LAYER.torso),
    { of: [LAYER.torso], fill: wear.top },
    older ? edge(LAYER.head, LAYER.hair, LAYER.strands) : edge(LAYER.head, LAYER.hair),
    { of: [LAYER.head], fill: tones.skin },
    older && { of: [LAYER.strands], fill: tones.strand },
    { of: [LAYER.face], stroke: tones.face, line: clear ? artLines.faceClear : artLines.face },
    { of: [LAYER.hair], fill: tones.hair },
    !older && !clear && { of: [LAYER.strands], stroke: tones.strand, line: artLines.strand },
    { of: [LAYER.ear], stroke: tones.skinShade, line: artLines.ear },
    grip === GRIP.band && { of: [LAYER.band], stroke: wear.tool, line: artLines.band },
    grip !== GRIP.none && edge(LAYER.toolGrip, LAYER.nearTool),
    grip !== GRIP.none && { of: [LAYER.toolGrip], fill: grip === GRIP.band ? tones.metal : wear.toolFar },
    held && { of: [LAYER.nearTool], fill: wear.tool },
    edge(LAYER.nearArm, LAYER.nearSleeve),
    { of: [LAYER.nearArm], fill: tones.skin },
    { of: [LAYER.nearSleeve], fill: wear.topNear },
  ];
  return looks.filter((look): look is LayerLook => look !== false);
}

/** The outline a look paints: one layer, or a few taken together. */
export function outlineOf(shapes: readonly string[], of: readonly number[]): string {
  'worklet';
  let d = shapes[of[0]];
  for (let i = 1; i < of.length; i += 1) d += shapes[of[i]];
  return d;
}

export function MoveFigure({ move, tool, width, height, playing = false, tint = artDefaultTint, progress, clear = false, person = 'a', outside = false, label, testID }: MoveFigureProps) {
  const reduceMotion = useReduceMotion();
  const plan = useMemo(() => compileMove(move, tool, person), [move, tool, person]);
  const live = !reduceMotion && (playing || progress !== undefined);
  // Once moving, the figure stays on the moving path until it has settled back into its still pose.
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    if (live) setSettling(true);
  }, [live]);
  const moving = live || (settling && !reduceMotion);
  const tones = useMemo(() => tonesFor(clear, person), [clear, person]);
  const looks = useMemo(() => layerLooks(tones, tint, clear, plan.grip, plan.rules.travel > 0, person), [tones, tint, clear, plan, person]);
  const boxHeight = height ?? width;
  const [left, top, wide, tall] = plan.frame;
  const scene = SCENES[(outside ? OUTDOORS[plan.scene] : undefined) ?? plan.scene];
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
        <Ellipse cx={scene.shadow[0]} cy={231} rx={scene.shadow[1]} ry={3.6}
          fill={tones.shadow} opacity={clear ? artLines.shadowClearStrength : artLines.shadowStrength} />
        <G fill="none" strokeLinecap="round" strokeLinejoin="round">
          {clear ? scene.pieces.map((piece, i) => (piece.detail ? null
            : <Path key={`e${i}`} d={piece.d} fill="none" stroke={tones.edge} strokeWidth={(piece.line ?? 0) + artLines.edge * 2} />)) : null}
          {scene.pieces.map((piece, i) => (clear && piece.detail ? null
            : <Path key={i} d={piece.d} fill={piece.line ? 'none' : tones[piece.tone]} stroke={piece.line ? tones[piece.tone] : 'none'} strokeWidth={piece.line ?? 0} />))}
          {moving
            ? <Moving key={`${plan.id}/${plan.grip}/${person}`} plan={plan} looks={looks} playing={playing} progress={progress} onSettled={setSettling} />
            : <Still plan={plan} looks={looks} />}
        </G>
      </Svg>
    </View>
  );
}

function Still({ plan, looks }: { plan: CompiledMove; looks: LayerLook[] }) {
  const shapes = useMemo(() => drawBody(poseAt(plan, plan.still), plan.rules, plan.still), [plan]);
  return <>{looks.map((look, i) => <Path key={i} d={outlineOf(shapes, look.of)} {...paint(look)} />)}</>;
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
      if (finished) scheduleOnRN(onSettled, false);
    });
    return () => cancelAnimation(phase);
  }, [looping, byHand, plan, phase, onSettled]);

  const { times, values, slopes, rules } = plan;
  const shapes = useDerivedValue(() => {
    const at = progress ? Math.min(1, Math.max(0, progress.value)) : phase.value;
    return drawBody(poseAt({ times, values, slopes }, at), rules, at);
  });
  return <>{looks.map((look, i) => <MovingPath key={i} look={look} shapes={shapes} />)}</>;
}

function MovingPath({ look, shapes }: { look: LayerLook; shapes: SharedValue<string[]> }) {
  const { of } = look;
  const animatedProps = useAnimatedProps(() => ({ d: outlineOf(shapes.value, of) }));
  return <AnimatedPath animatedProps={animatedProps} {...paint(look)} />;
}

function paint(look: LayerLook) {
  return { fill: look.fill ?? 'none', stroke: look.stroke ?? 'none', strokeWidth: look.line ?? 0, opacity: look.strength ?? 1 };
}
