// The moving figure of Easy to see: big soft shapes, one clear side view, one slow repetition at a time. It draws the
// frames solved in solve.ts. Held still (chosen here, or by the phone) it rests on the pose that tells the move best.
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useDerivedValue, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useLook } from '../look';
import type { ClipId } from '../model';
import { figureInk, wear } from './figuretokens';
import { Prop } from './Prop';
import { CLIPS, FLOOR, frame, LAYERS, track, type LayerId } from './solve';

const MovingPath = Reanimated.createAnimatedComponent(Path);

/** Back to front; each group shares one outline, so a sleeve and its arm read as one shape. */
const GROUPS: readonly { id: string; layers: readonly LayerId[]; edge: readonly LayerId[] }[] = [
  { id: 'farLeg', layers: ['farLeg', 'farShoe'], edge: ['farLeg', 'farShoe'] },
  { id: 'farArm', layers: ['farWeight', 'farArm', 'farSleeve'], edge: ['farWeight', 'farArm', 'farSleeve'] },
  { id: 'body', layers: ['neck', 'torso', 'bun', 'head', 'cheek', 'hair', 'ear', 'eye', 'smile'], edge: ['neck', 'torso', 'bun', 'head', 'hair'] },
  { id: 'nearLeg', layers: ['nearLeg', 'nearShoe', 'sole'], edge: ['nearLeg', 'nearShoe'] },
  { id: 'band', layers: ['band'], edge: [] },
  { id: 'nearArm', layers: ['nearArm', 'nearSleeve', 'bar', 'plates', 'hand'], edge: ['nearArm', 'nearSleeve', 'bar', 'plates', 'hand'] },
];
const LINES: readonly LayerId[] = ['smile', 'sole', 'band'];
/** Where the floor shadow runs, per prop. */
const FLOORS: Readonly<Record<string, readonly [number, number]>> = { chair: [36, 150], wall: [56, 170], post: [66, 218], none: [72, 150], track: [28, 190] };
const CHEER_MS = 2800;

export type BigFigureProps = {
  clip: ClipId;
  size: number;
  /** Rest on the telling pose instead of looping. */
  paused?: boolean;
  /** Drives the figure by hand: 0 to 1 is one whole repetition, 1 to 2 the next. */
  progress?: SharedValue<number>;
  /** Arms up and a happy hop. */
  celebrate?: boolean;
  /** The same move without weight or band. */
  bare?: boolean;
  /** Which pose to rest on. */
  pose?: 'tell' | 'start';
  /** Set when the words beside it already say what the picture shows. */
  decorative?: boolean;
  testID?: string;
};

export function BigFigure({ clip, size, paused, progress, celebrate, bare = false, pose = 'tell', decorative, testID }: BigFigureProps) {
  const { c, light, still } = useLook();
  const info = CLIPS[clip];
  const phase = useSharedValue(0);
  const looping = !still && !paused && !progress;
  const rest = celebrate ? 0.8 : info[pose];
  const ms = celebrate ? CHEER_MS : info.ms;
  useEffect(() => {
    if (!looping) { cancelAnimation(phase); phase.value = rest; return undefined; }
    phase.value = 0;
    phase.value = withRepeat(withTiming(1, { duration: ms, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(phase);
  }, [looping, ms, phase, rest]);

  const move = celebrate ? 'cheer' : clip;
  const at = useDerivedValue(() => (progress && !celebrate ? progress.value : phase.value));
  const paths = useDerivedValue(() => frame(move, at.value, bare));
  const first = useMemo(() => frame(move, looping || progress ? 0 : rest, bare), [bare, looping, move, progress, rest]);

  const colour = wear[light];
  const [left, top, side] = celebrate ? [-12, -14, 248] : info.view;
  const edge = c.outlineWidth ? Math.max(figureInk.outline, (figureInk.outlineLeast * side) / size) : 0;
  const [from, to] = FLOORS[celebrate ? 'none' : info.prop] ?? [0, 0];
  const label = decorative ? undefined : celebrate ? 'Someone cheers with both arms up.' : info.says;
  return (
    <View testID={testID} pointerEvents="none" style={{ width: size, height: size }} accessible={!decorative} accessibilityRole={decorative ? undefined : 'image'} accessibilityLabel={label}
      aria-hidden={decorative} importantForAccessibility={decorative ? 'no-hide-descendants' : 'yes'}>
      <Svg width={size} height={size} viewBox={`${left} ${top} ${side} ${side}`}>
        {info.prop === 'mat' && !celebrate ? null : <Path d={`M${from} ${FLOOR + 3}H${to}`} stroke={colour.floor} strokeWidth={edge ? edge * 1.6 : 8} strokeLinecap="round" />}
        {info.prop === 'track' && !celebrate ? <Track at={at} color={edge ? c.outline : colour.mark} drop={edge ? 5 : 0} /> : null}
        {celebrate || (bare && info.prop === 'post') ? null : <Prop prop={info.prop} x={info.propX} right={left + side} colour={colour} edge={c.outline} edgeWidth={edge} />}
        {GROUPS.map((group) => (
          <Group key={group.id} group={group} paths={paths} first={first} colour={colour} edge={edge} outline={c.outline} />
        ))}
      </Svg>
    </View>
  );
}

function Group({ group, paths, first, colour, edge, outline }: { group: (typeof GROUPS)[number]; paths: SharedValue<string[]>; first: string[]; colour: (typeof wear)['sunny']; edge: number; outline: string }) {
  // The near arm keeps a thin seam in every light, so a sleeve never melts into the shirt behind it.
  const seam = group.id === 'nearArm';
  return (
    <>
      {edge && group.edge.length ? <Ink layers={group.edge} paths={paths} first={first} fill={outline} stroke={outline} width={edge * 2} /> : null}
      {!edge && seam ? <Ink layers={['nearSleeve']} paths={paths} first={first} fill={colour.seam} stroke={colour.seam} width={figureInk.seam * 2} /> : null}
      {group.layers.map((layer) => {
        const line = LINES.includes(layer);
        if (layer === 'band' && edge) {
          return [<Ink key="edge" layers={[layer]} paths={paths} first={first} stroke={outline} width={figureInk.band + edge * 2} />, <Ink key={layer} layers={[layer]} paths={paths} first={first} stroke={colour.band} width={figureInk.band} />];
        }
        return line
          ? <Ink key={layer} layers={[layer]} paths={paths} first={first} stroke={colour[layer]} width={layer === 'smile' ? figureInk.smile : layer === 'sole' ? figureInk.sole : figureInk.band} />
          : <Ink key={layer} layers={[layer]} paths={paths} first={first} fill={colour[layer]} />;
      })}
    </>
  );
}

function Ink({ layers, paths, first, fill = 'none', stroke, width }: { layers: readonly LayerId[]; paths: SharedValue<string[]>; first: string[]; fill?: string; stroke?: string; width?: number }) {
  const picks = useMemo(() => layers.map((layer) => LAYERS.indexOf(layer)), [layers]);
  const animatedProps = useAnimatedProps(() => {
    let d = '';
    for (const pick of picks) d += paths.value[pick];
    return { d: d || 'M0 0' };
  });
  return (
    <MovingPath d={picks.map((pick) => first[pick]).join('') || 'M0 0'} fill={fill} stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" animatedProps={animatedProps} />
  );
}

function Track({ at, color, drop }: { at: SharedValue<number>; color: string; drop: number }) {
  const animatedProps = useAnimatedProps(() => ({ d: track(at.value) || 'M0 0' }));
  return <MovingPath d={track(0)} y={drop} stroke={color} strokeWidth={4} strokeLinecap="round" fill="none" animatedProps={animatedProps} />;
}
