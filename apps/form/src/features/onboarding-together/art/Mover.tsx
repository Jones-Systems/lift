// The exercise figure: one of the cast seen from the side, doing the movement slowly enough to copy. Each body part
// is its own small drawing inside a view centred on its joint, so a frame only moves views and never redraws SVG.
import { memo, useEffect, useId, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { useLook } from '../look';
import { headroom, moverClips, PARTS, samplePose, solvePose, type Clip, type MoveFigure, type PartName } from './moverClips';
import { arrowFrom, box, ghostFade, moverRatio, scene, stackLift, walk, wardrobe, type MoverPerson, type Wardrobe } from './mover.tokens';

export { moverRatio } from './mover.tokens';
export type { MoveFigure } from './moverClips';

type Solved = SharedValue<number[]>;
type Rig = { solved: Solved; k: number };
const g = box.ground;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

export type MoverProps = {
  figure: MoveFigure;
  /** Width; the height is `size * moverRatio`, less for the movements that stay low. */
  size: number;
  playing?: boolean; person?: MoverPerson; still?: boolean; label?: string; testID?: string;
  /** Hold one moment of the loop, 0 to 1. */
  at?: number;
};

export function Mover({ figure, size, playing = true, person = 'coral', still, label, testID, at }: MoverProps) {
  const look = useLook();
  const clip = moverClips[figure];
  const moving = playing && !still && !look.still && at === undefined;
  const rest = at ?? clip.still;
  const phase = useSharedValue(rest);

  useEffect(() => {
    cancelAnimation(phase);
    phase.value = rest;
    if (!moving) return undefined;
    // Start from the held pose and go round from there.
    phase.value = withRepeat(
      withTiming(rest + 1, { duration: clip.seconds * 1000, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false,
    );
    return () => cancelAnimation(phase);
  }, [moving, rest, clip, phase]);

  const solved = useDerivedValue(() => solvePose(clip, samplePose(clip, phase.value)));
  const k = size / box.w;
  const w = wardrobe[person];
  const cut = (headroom[figure] ?? 0) * k;
  const held = !moving && at === undefined;
  const named = label ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label } : hidden;
  return (
    <View testID={testID} pointerEvents="none" {...named} style={{ width: size, height: size * moverRatio - cut }}>
      <View style={{ position: 'absolute', left: 0, top: -cut, width: size, height: size * moverRatio }}>
        <Backdrop figure={figure} size={size} />
        {clip.walks && Array.from({ length: walk.marks }, (_, i) => <Mark key={i} index={i} phase={phase} k={k} />)}
        {held && !clip.walks && <Ghost clip={clip} k={k} w={w} person={person} />}
        <Figure clip={clip} solved={solved} k={k} w={w} person={person} />
        {held && size >= arrowFrom && arrows[figure] && <Arrow at={arrows[figure]} size={size} wide={look.easy ? 4.6 : 3.4} />}
      </View>
    </View>
  );
}

/** The other end of the movement, faint, so a still picture still says where the body goes. */
function Ghost({ clip, k, w, person }: { clip: Clip; k: number; w: Wardrobe; person: MoverPerson }) {
  const pose = useMemo(() => solvePose(clip, samplePose(clip, clip.other)), [clip]);
  const solved = useSharedValue(pose);
  useEffect(() => { solved.value = pose; }, [pose, solved]);
  return (
    <View needsOffscreenAlphaCompositing style={[StyleSheet.absoluteFill, { opacity: ghostFade }]}>
      <Figure clip={clip} solved={solved} k={k} w={w} person={person} ghost />
    </View>
  );
}

const Figure = memo(function Figure({ clip, solved, k, w, person, ghost }: Rig & { clip: Clip; w: Wardrobe; person: MoverPerson; ghost?: boolean }) {
  const f = clip.figure, held = clip.held;
  const p = { solved, k };
  const grip = held !== 'none' || f === 'band-press' || f === 'band-row';
  const pull = f === 'band-row' ? { from: anchors.door, thick: 4.4 } : f === 'machine-row' ? { from: anchors.pulley, thick: 1.8 } : null;
  return (
    <>
      {!ghost && <Part {...p} name="shade" reach={44} level><Ellipse cx={4} cy={1} rx={lying[f] ? 42 : 30} ry={4.4} fill={scene.shadow} opacity={scene.shadowFade} /></Part>}
      {(f === 'machine-press' || f === 'machine-row') && !ghost && <Stack {...p} at={f === 'machine-press' ? stacks.press : stacks.row} rest={f === 'machine-press' ? 122 : 136} sign={f === 'machine-press' ? -1 : 1} />}
      {f === 'machine-press' && <Strap {...p} from={anchors.lever} to="farGrip" tone={scene.steelDark} thick={5} />}
      {pull && <Strap {...p} {...pull} to="farGrip" tone={f === 'band-row' ? w.bandFar : scene.steelDark} />}
      {held === 'dumbbells' && <Part {...p} name="farGrip" reach={18} level><Dumbbell /></Part>}

      <Part {...p} name="farUpper" reach={38}><Path d={limb(8.6, 7.6, 27, 0.8)} fill={w.topFar} /></Part>
      <Part {...p} name="farFore" reach={32}><ForeArm skin={w.skinFar} top={w.topFar} rib={w.topFarShade} /></Part>
      <Part {...p} name="farHand" reach={18}><Hand skin={w.skinFar} shade={w.skinShade} grip={grip && (!clip.farFlat || clip.nearFlat)} /></Part>
      <Part {...p} name="farShoe" reach={26}><Shoe upper={w.shoeFar} sole={w.soleFar} sock={w.soleFar} /></Part>
      <Part {...p} name="farShin" reach={46}><Shin tone={w.legsFar} hem={w.legsFar} /></Part>
      <Part {...p} name="farThigh" reach={54}><Path d={limb(13, 9.8, 41, 1.2)} fill={w.legsFar} /></Part>

      <Part {...p} name="neck" reach={18}><Path d={neckPath} fill={w.skinShade} /></Part>
      <Part {...p} name="pelvis" reach={32}><Path d={seatPath} fill={w.legs} /></Part>
      <Part {...p} name="nearShoe" reach={26}><Shoe upper={w.shoe} sole={w.sole} sock={w.sock} /></Part>
      <Part {...p} name="nearShin" reach={46}><Shin tone={w.legs} hem={w.legsShade} /></Part>
      <Part {...p} name="nearThigh" reach={56}><Path d={limb(14.2, 9.9, 41, 1.6)} fill={w.legs} /><Path d="M4 12 C5 20 4.6 28 3.4 34" stroke={w.legsLight} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.7} /></Part>
      <Part {...p} name="pelvis" reach={32}><Hem w={w} person={person} /></Part>
      <Part {...p} name="chest" reach={48}><Chest w={w} person={person} band={f === 'band-press'} /></Part>
      <Part {...p} name="head" reach={46}><HeadShape w={w} person={person} /></Part>

      {f === 'band-press' && <Strap {...p} from="back" to="nearGrip" tone={w.band} thick={4.4} />}
      {pull && <Strap {...p} {...pull} to="nearGrip" tone={f === 'band-row' ? w.band : scene.steelDark} />}
      {held === 'goblet' && <Part {...p} name="nearGrip" reach={24} level><Goblet /></Part>}
      {(held === 'dumbbells' || held === 'dumbbell') && <Part {...p} name="nearGrip" reach={18} level><Dumbbell /></Part>}
      {held === 'kettlebell' && <Part {...p} name="nearGrip" reach={30} level><Bell /></Part>}
      {(f === 'band-press' || f === 'band-row') && <Part {...p} name="nearGrip" reach={18} level><Ellipse cx={0} cy={0} rx={3.4} ry={8.6} stroke={w.band} strokeWidth={3.6} fill="none" /></Part>}
      {held === 'handle' && <Part {...p} name="nearGrip" reach={18} level><Handle /></Part>}

      <Part {...p} name="nearUpper" reach={42}><Path d={limb(10.2, 9, 27, 0.8)} fill={w.topShade} opacity={0.45} /></Part>
      <Part {...p} name="nearFore" reach={34}><ForeArm skin={w.skin} top={w.topLight} rib={w.topShade} wrist={w.wrist} /></Part>
      <Part {...p} name="nearUpper" reach={40}>
        <Path d={limb(9, 8, 27, 0.6)} fill={w.topLight} />
        {person === 'coral' && <Path d="M-2 4 l2 2.2 l2 -2.2 M-2 11 l2 2.2 l2 -2.2 M-2 18 l2 2.2 l2 -2.2" stroke={w.topShade} strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.6} />}
      </Part>
      <Part {...p} name="nearHand" reach={18}><Hand skin={w.skin} shade={w.skinShade} grip={grip} /></Part>
    </>
  );
});

/** The same person as one still drawing, for the small pictures. */
export function Posed({ solved, person = 'coral' }: { solved: readonly number[]; person?: MoverPerson }) {
  const w = wardrobe[person];
  const at = (name: PartName) => {
    const i = PARTS.indexOf(name) * 3;
    return { transform: `translate(${solved[i]} ${solved[i + 1]}) rotate(${solved[i + 2]})` };
  };
  return (
    <>
      <G {...at('farUpper')}><Path d={limb(8.6, 7.6, 27, 0.8)} fill={w.topFar} /></G>
      <G {...at('farFore')}><ForeArm skin={w.skinFar} top={w.topFar} rib={w.topFarShade} /></G>
      <G {...at('farHand')}><Hand skin={w.skinFar} shade={w.skinShade} grip={false} /></G>
      <G {...at('farShoe')}><Shoe upper={w.shoeFar} sole={w.soleFar} sock={w.soleFar} /></G>
      <G {...at('farShin')}><Shin tone={w.legsFar} hem={w.legsFar} /></G>
      <G {...at('farThigh')}><Path d={limb(13, 9.8, 41, 1.2)} fill={w.legsFar} /></G>
      <G {...at('neck')}><Path d={neckPath} fill={w.skinShade} /></G>
      <G {...at('pelvis')}><Path d={seatPath} fill={w.legs} /></G>
      <G {...at('nearShoe')}><Shoe upper={w.shoe} sole={w.sole} sock={w.sock} /></G>
      <G {...at('nearShin')}><Shin tone={w.legs} hem={w.legsShade} /></G>
      <G {...at('nearThigh')}><Path d={limb(14.2, 9.9, 41, 1.6)} fill={w.legs} /></G>
      <G {...at('pelvis')}><Hem w={w} person={person} /></G>
      <G {...at('chest')}><Chest w={w} person={person} band={false} /></G>
      <G {...at('head')}><HeadShape w={w} person={person} /></G>
      <G {...at('nearUpper')}><Path d={limb(10.2, 9, 27, 0.8)} fill={w.topShade} opacity={0.6} /></G>
      <G {...at('nearFore')}><ForeArm skin={w.skin} top={w.topLight} rib={w.topShade} wrist={w.wrist} /></G>
      <G {...at('nearUpper')}><Path d={limb(9, 8, 27, 0.6)} fill={w.topLight} /></G>
      <G {...at('nearHand')}><Hand skin={w.skin} shade={w.skinShade} grip={false} /></G>
    </>
  );
}

/** One body part or held thing, moved to its joint and turned about it. `level` keeps it upright on the page. */
function Part({ name, solved, k, reach, level, children }: Rig & { name: PartName; reach: number; level?: boolean; children: ReactNode }) {
  const i = PARTS.indexOf(name) * 3;
  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateX: solved.value[i] * k }, { translateY: solved.value[i + 1] * k },
      { rotate: `${level ? 0 : solved.value[i + 2]}deg` },
    ],
  }));
  const side = reach * 2 * k;
  return (
    <Reanimated.View style={[{ position: 'absolute', left: -reach * k, top: -reach * k, width: side, height: side }, motion]}>
      <Svg width={side} height={side} viewBox={`${-reach} ${-reach} ${reach * 2} ${reach * 2}`}>{children}</Svg>
    </Reanimated.View>
  );
}

const strapUnit = 40;
/** A band, cable or lever between a fixed point (or a part) and a hand. */
function Strap({ solved, k, from, to, tone, thick }: Rig & { from: readonly [number, number] | 'back'; to: PartName; tone: string; thick: number }) {
  const a = from === 'back' ? PARTS.indexOf(from) * 3 : -1;
  const ax = from === 'back' ? 0 : from[0], ay = from === 'back' ? 0 : from[1];
  const b = PARTS.indexOf(to) * 3;
  const motion = useAnimatedStyle(() => {
    const x0 = a < 0 ? ax : solved.value[a], y0 = a < 0 ? ay : solved.value[a + 1];
    const dx = solved.value[b] - x0, dy = solved.value[b + 1] - y0;
    return {
      transform: [
        { translateX: (x0 + dx / 2) * k }, { translateY: (y0 + dy / 2) * k },
        { rotate: `${Math.atan2(dy, dx)}rad` }, { scaleX: Math.sqrt(dx * dx + dy * dy) / strapUnit },
      ],
    };
  });
  return (
    <Reanimated.View
      style={[{ position: 'absolute', left: -strapUnit / 2 * k, top: -thick / 2 * k, width: strapUnit * k, height: thick * k, backgroundColor: tone }, motion]} />
  );
}

/** The plates a machine lifts, tied to the hands. */
function Stack({ solved, k, at, rest, sign }: Rig & { at: readonly [number, number]; rest: number; sign: 1 | -1 }) {
  const i = PARTS.indexOf('nearGrip') * 3;
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: Math.min(0, (solved.value[i] - rest) * sign * stackLift) * k }] }));
  return (
    <Reanimated.View style={[{ position: 'absolute', left: at[0] * k, top: at[1] * k, width: 24 * k, height: 40 * k }, motion]}>
      <Svg width={24 * k} height={40 * k} viewBox="0 0 24 40">
        <Path d="M12 0 L12 12" stroke={scene.steelLight} strokeWidth={2} />
        <Rect x={1} y={10} width={22} height={9} rx={3} fill={scene.plate} /><Rect x={1} y={20} width={22} height={9} rx={3} fill={scene.iron} /><Rect x={1} y={30} width={22} height={9} rx={3} fill={scene.iron} />
      </Svg>
    </Reanimated.View>
  );
}

/** A small mark on the floor that goes by while the person walks on the spot. */
function Mark({ index, phase, k }: { index: number; phase: SharedValue<number>; k: number }) {
  const motion = useAnimatedStyle(() => {
    const gone = (phase.value * walk.travel / walk.span + index / walk.marks) % 1;
    return { opacity: Math.sin(gone * Math.PI) * 0.5, transform: [{ translateX: (walk.from + (1 - gone) * walk.span) * k }] };
  });
  const long = index % 2 ? 9 : 15;
  return (
    <Reanimated.View
      style={[{ position: 'absolute', left: 0, top: (g + 5 + (index % 2) * 3) * k, width: long * k, height: 2.4 * k, borderRadius: 2 * k, backgroundColor: scene.woodDark }, motion]} />
  );
}

// ---- Drawings. Every part is drawn standing, facing right, with its joint at 0,0. ----

/** A soft tapered limb from 0,0 to 0,length, a little fuller at the back. */
function limb(r1: number, r2: number, length: number, full: number): string {
  const a = r1 + full, m = length * 0.4;
  return `M${-r1} 0 A${r1} ${r1} 0 0 1 ${r1} 0 C${r1} ${m} ${r2 + full * 0.4} ${length * 0.7} ${r2} ${length} A${r2} ${r2} 0 0 1 ${-r2} ${length} C${-r2 - full * 0.6} ${length * 0.7} ${-a} ${m} ${-r1} 0 Z`;
}
const neckPath = 'M-7 9 L-6.6 -9 L6.4 -9 L7 9 Z';
const seatPath = 'M-15.6 -8 C-18.4 1 -17 11 -8 14 C5 17 14 11 14.2 0 L13 -12 Z';
const hemPath = 'M-14.8 -25 C-15 -16 -16.4 -8 -16.6 1 C-16.6 3.6 -16 5 -15 5.6 C-6 8.6 6 8.4 14.4 5 C15.2 0 15 -14 13.8 -25 Z';
const chestPath = 'M-6 -38 C-10.6 -36.6 -13.8 -32 -14.6 -25 C-15.2 -17 -15.2 -9 -15 -2 C-14.8 3 -14.4 6 -13.8 10 L13.4 10 C14.6 4 15.4 -1 16 -7 C16.8 -13 17 -18 15.2 -24 C13.8 -30 11.4 -35.6 7 -38 C3 -39.4 -2 -39.4 -6 -38 Z';

function Hem({ w, person }: { w: Wardrobe; person: MoverPerson }) {
  return person === 'coral'
    ? (
      <>
        <Path d={hemPath} fill={w.top} />
        <Path d="M-16.6 0.4 C-6 3.4 6 3.2 14.9 0 L14.4 5 C6 8.4 -6 8.6 -15 5.6 C-16 5 -16.6 3 -16.6 0.4 Z" fill={w.topShade} />
        <Path d="M-12 2.6 L-11.6 5.6 M-6 3.4 L-5.8 6.6 M0 3.6 L0 6.8 M6 3 L6 6.2 M11 2 L10.8 5" stroke={w.top} strokeWidth={1.2} strokeLinecap="round" />
      </>
    )
    : (
      <>
        <Path d="M-15 -4 L-15.6 7.4 C-6 10 4 10 13.8 7 L14 -4 Z" fill={w.under} />
        <Path d={hemPath} fill={w.top} /><Path d="M9.4 -25 L8.6 6.4 C11 6 13 5.6 14.4 5 C15.2 0 15 -14 13.8 -25 Z" fill={w.under} />
        <Path d="M-16.2 2.6 C-8 5.4 0 5.6 8.6 4.2" stroke={w.topShade} strokeWidth={1.2} fill="none" />
      </>
    );
}

function Chest({ w, person, band }: { w: Wardrobe; person: MoverPerson; band: boolean }) {
  return (
    <>
      <Path d={chestPath} fill={w.top} />
      <Path d="M-14.6 -25 C-15.2 -17 -15.2 -9 -15 -2 C-14.8 3 -14.4 6 -13.8 10 L-8.6 10 C-8.6 0 -10 -10 -9.4 -24 C-9 -30 -8 -34 -6 -38 C-10.6 -36.6 -13.8 -32 -14.6 -25 Z" fill={w.topShade} opacity={0.5} />
      {person === 'coral'
        ? (
          <>
            <Path d="M8 -26 l1.8 2 l1.8 -2 M9.6 -17 l1.8 2 l1.8 -2 M8.6 -8 l1.8 2 l1.8 -2 M7.6 1 l1.8 2 l1.8 -2 M-12 -20 l1.8 2 l1.8 -2 M-10.6 -10 l1.8 2 l1.8 -2 M-9.6 0 l1.8 2 l1.8 -2" stroke={w.topShade} strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.75} />
            <Path d="M-8 -43 C-3 -45 5 -44.8 9 -42 C10.6 -39.6 10.6 -36.4 9.4 -34.4 C4 -32 -4 -32.2 -9 -35 C-10 -37.6 -9.6 -41 -8 -43 Z" fill={w.topLight} />
            <Path d="M-5 -42 L-5.4 -35.6 M-0.6 -42.6 L-0.8 -34.6 M3.8 -42 L4 -34.8 M7.4 -41 L7.8 -36" stroke={w.topShade} strokeWidth={1.2} strokeLinecap="round" />
          </>
        )
        : (
          <>
            <Path d="M6 -39 C9 -32 10 -22 9.8 -10 L9.4 10 L13.4 10 C14.6 4 15.4 -1 16 -7 C16.8 -13 17 -18 15.2 -24 C13.8 -30 11 -36 6 -39 Z" fill={w.under} />
            <Path d="M-8 -41 C-3 -43.4 3 -43 6.6 -40 L11 -31 C8 -29.6 5.6 -30 4 -32 C0 -31.4 -6 -32.6 -9 -35 C-9.6 -37.4 -9 -39.6 -8 -41 Z" fill={w.topLight} />
          </>
        )}
      {band && <Path d="M-14.6 -17 C-10 -15.4 -5 -14.6 0 -14.6" stroke={w.band} strokeWidth={4.4} strokeLinecap="round" fill="none" />}
    </>
  );
}

function ForeArm({ skin, top, rib, wrist }: { skin: string; top: string; rib: string; wrist?: readonly [string, string] }) {
  return (
    <>
      <Path d={limb(6.6, 4.4, 22, 0.8)} fill={skin} />
      {wrist && <><Path d="M-4.7 17 L4.7 17 L4.6 19 L-4.6 19 Z" fill={wrist[0]} /><Path d="M-4.6 18.8 L4.6 18.8 L4.5 20.6 L-4.5 20.6 Z" fill={wrist[1]} /></>}
      <Path d="M-8 0 A8 8 0 0 1 8 0 L7.2 7 C3 8.8 -3 8.8 -7.2 7 Z" fill={top} />
      <Path d="M-7.6 4.4 C-3 6.4 3 6.4 7.6 4.4 L7.2 8 C3 9.8 -3 9.8 -7.2 8 Z" fill={rib} />
    </>
  );
}

function Hand({ skin, shade, grip }: { skin: string; shade: string; grip: boolean }) {
  return grip
    ? (
      <>
        <Path d="M-4.4 -1.4 C-6.4 2 -7 7.6 -4.6 11 C-2 13.6 3.4 13.6 5.8 10.8 C7.8 8 7.4 3.4 4.4 -1.4 Z" fill={skin} />
        <Path d="M-2.2 11.6 L-1.6 8 M1.4 12 L1.6 8.2" stroke={shade} strokeWidth={1} strokeLinecap="round" />
        <Path d="M4 2 C5.6 3.6 5.4 6.4 2.6 6.8" stroke={shade} strokeWidth={1.2} strokeLinecap="round" fill="none" />
      </>
    )
    : (
      <>
        <Path d="M-4.4 -1.4 C-6 3 -5.6 9 -4.4 12.6 C-3.4 15.6 0.6 16.4 2.2 14.4 C3.4 12.6 3.4 10.6 3.8 9 C6 10.2 8.2 8.8 7.8 6.4 C7.4 4 5.4 1.6 4.4 -1.4 Z" fill={skin} />
        <Path d="M3.8 9 C3.4 7.6 3.4 6.4 3.8 5.2 M-1.4 14.6 L-1 10.4" stroke={shade} strokeWidth={1} strokeLinecap="round" fill="none" />
      </>
    );
}

function Shin({ tone, hem }: { tone: string; hem: string }) {
  return (
    <>
      <Path d="M-9.9 0 A9.9 9.9 0 0 1 9.9 0 C9.6 11 8.7 22 8.5 34 C4 36 -4 36 -8.8 34 C-9 24 -10.8 11 -9.9 0 Z" fill={tone} />
      <Path d="M-8.9 30.6 C-4 32.6 4 32.6 8.7 30.6 L8.6 34 C4 36 -4 36 -8.8 34 Z" fill={hem} />
    </>
  );
}

function Shoe({ upper, sole, sock }: { upper: string; sole: string; sock: string }) {
  return (
    <>
      <Path d="M-5.4 -13 L5 -13 L5.4 0 L-6 0 Z" fill={sock} />
      <Path d="M-8.8 5 C-9.8 -1 -9 -5.4 -6.4 -6.8 C-3 -5.2 2.6 -5.2 5.8 -7 C8.4 -5 11.4 -2.6 15.4 -1.4 C20 0 22.8 2 22.8 5.4 Z" fill={upper} />
      <Path d="M6.6 -4.6 L9.4 -1.4 M9.8 -3 L12 -0.4" stroke={sole} strokeWidth={1.5} strokeLinecap="round" />
      <Path d="M-9.8 4.4 C-3 5.4 14 5.4 23.2 4.2 C24 6.8 22.6 8.2 20.2 8.2 L-6.8 8.2 C-9.6 8.2 -10.4 6.8 -9.8 4.4 Z" fill={sole} />
    </>
  );
}

function HeadShape({ w, person }: { w: Wardrobe; person: MoverPerson }) {
  const face = <Path d="M-8 2 C-13 -8 -12 -28 2 -31 C12 -32.4 17.6 -26 17.2 -19.6 C17.2 -18.4 18.4 -17 20 -14.6 C21 -12.8 20.2 -11.6 18.2 -11.6 C18.6 -10.4 18.4 -9.4 17.8 -8.6 C18.2 -7.2 17.6 -6.2 16.8 -5.8 C17.2 -2.6 15 1 11 2 C6 3.4 -2 5.4 -8 2 Z" fill={w.skin} />;
  const features = (
    <>
      <Ellipse cx={8.4} cy={-9} rx={3.8} ry={2.8} fill={w.blush} opacity={0.5} />
      <Ellipse cx={12.6} cy={-16.8} rx={1.6} ry={2.2} fill={w.feature} /><Circle cx={13.1} cy={-17.6} r={0.6} fill={w.sole} />
      <Path d="M17.4 -11.4 C16.4 -11 15.8 -11.4 15.6 -12.2" stroke={w.skinShade} strokeWidth={1} strokeLinecap="round" fill="none" />
    </>
  );
  if (person === 'coral') {
    return (
      <>
        <Path d="M-17 -4 C-21.6 -18 -17 -36.4 0 -37.4 C10 -37.6 16 -32 16.4 -24 L6 -10 C4 2 -6 9 -14 5 C-16 2.6 -16.6 0 -17 -4 Z" fill={w.hairShade} />
        {face}{features}
        <Path d="M10 -22.4 C11.8 -23.8 14 -23.6 15.4 -22.2" stroke={w.hairShade} strokeWidth={1.5} strokeLinecap="round" fill="none" />
        <Path d="M12.2 -7 C13.4 -4.6 16 -4.8 17.2 -6.8" stroke={w.lip} strokeWidth={1.5} strokeLinecap="round" fill="none" />
        <Path d="M15 -28.6 C11.4 -37.6 2 -40.4 -6 -38 C-17.6 -34.4 -21.8 -22 -20.4 -9 C-19.8 -2 -17.6 4 -13.4 6.6 C-8.6 7.6 0 6.8 4.2 3.8 C7.6 1 6.4 -3 4.6 -6.6 C2.8 -11 3.4 -18 8.4 -22 C11 -23.8 14 -24.4 17.4 -23.4 C17.4 -25.6 16.4 -27.4 15 -28.6 Z" fill={w.hair} />
        <Path d="M3 -31.6 C-4.6 -26 -6.4 -13 -2.6 -4 C-1 0 0 3 -1 5.8 M-10.6 -31 C-16.4 -23 -16.4 -9 -12 1" stroke={w.hairShade} strokeWidth={1.1} strokeLinecap="round" fill="none" opacity={0.75} />
        <Path d="M3 -31.6 C7 -35 12.6 -33 15 -28.6 C16.4 -27.4 17.4 -25.6 17.4 -23.4 C13 -26.6 8 -26 3.4 -21 C0 -17 -1 -12 0 -6 C-4 -14 -4.6 -26 3 -31.6 Z" fill={w.hairLight} />
      </>
    );
  }
  return (
    <>
      {face}{features}
      <Path d="M9.6 -22.8 C11.6 -24.2 14 -24 15.6 -22.4" stroke={w.hair} strokeWidth={1.8} strokeLinecap="round" fill="none" />
      <Path d="M-4 -13 C-1 -9.6 3 -8.6 7 -9 C10.4 -9.4 13 -11.4 17.6 -10.2 C18.4 -9 18.2 -8.2 17.8 -7.6 C18.4 -2.6 16.4 2.8 10.4 4.2 C3 5.6 -5 3 -7 -5 Z" fill={w.hair} />
      <Path d="M12.6 -6.6 C13.8 -4.8 16 -5 17.2 -6.4" stroke={w.sole} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <Path d="M17 -22.6 C19 -31.6 11 -39.8 0 -39.6 C-13 -39.4 -19.4 -29 -17.4 -18 C-16.6 -12 -13.6 -6 -9.6 -4.6 C-7 -5 -5.6 -8.6 -4.6 -12 L1 -13 C1.4 -18 4 -22 8 -23.4 C11 -24.4 14 -23.8 17 -22.6 Z" fill={w.hair} />
      <Path d="M-10 -31 l0.1 0 M-4 -34 l0.1 0 M3 -34.4 l0.1 0 M9 -31.6 l0.1 0 M-13 -24 l0.1 0 M-7 -26 l0.1 0 M0 -28 l0.1 0 M-11 -16 l0.1 0" stroke={w.hairLight} strokeWidth={2} strokeLinecap="round" />
      <Path d="M-4.6 -16.6 C-1.4 -18.4 1.6 -16 0.6 -12.6 C-0.4 -9.8 -3.6 -9.4 -4.6 -11.4 Z" fill={w.skin} /><Path d="M-2.4 -15 C-0.8 -15 -0.6 -13 -2 -12.2" stroke={w.skinShade} strokeWidth={1.1} strokeLinecap="round" fill="none" />
    </>
  );
}

function Plates({ x }: { x: number }) {
  return <><Rect x={x - 3.4} y={-7.4} width={6.8} height={14.8} rx={3} fill={scene.iron} /><Path d={`M${x - 0.8} -4 L${x - 0.8} 2`} stroke={scene.ironLight} strokeWidth={1.6} strokeLinecap="round" /></>;
}
function Dumbbell() {
  return (
    <>
      <Rect x={-9} y={-1.9} width={18} height={3.8} rx={1.9} fill={scene.steelLight} />
      <Rect x={-8.4} y={-3.6} width={3} height={7.2} rx={1.4} fill={scene.collar} /><Rect x={5.4} y={-3.6} width={3} height={7.2} rx={1.4} fill={scene.collar} />
      <Plates x={-11.2} /><Plates x={11.2} />
    </>
  );
}
function Goblet() {
  return <G transform="translate(0 6) rotate(90)"><Dumbbell /></G>;
}
function Bell() {
  return (
    <>
      <Path d="M-6.4 9 C-9 -4 9 -4 6.4 9" stroke={scene.ironLight} strokeWidth={3.4} fill="none" />
      <Path d="M0 6 C7 6 10.6 11 10.4 17 C10.2 21 8 24.4 5.6 25.8 L-5.6 25.8 C-8 24.4 -10.2 21 -10.4 17 C-10.6 11 -7 6 0 6 Z" fill={scene.iron} />
      <Circle cx={0} cy={16.4} r={3.8} fill={scene.collar} />
    </>
  );
}
function Handle() {
  return <><Rect x={-2.6} y={-9} width={5.2} height={18} rx={2.6} fill={scene.iron} /><Circle cx={0} cy={0} r={3.4} fill={scene.collar} /></>;
}

// ---- The place around the person ----

const lying: Partial<Record<MoveFigure, true>> = { 'floor-press': true, bridge: true, 'bird-dog': true };
const anchors = { door: [221, g - 100], pulley: [210, g - 72], lever: [112, g - 24] } as const;
const stacks = { press: [24, g - 50], row: [207, g - 50] } as const;
const patch = `M9 ${g + 3} C14 ${g - 7} 66 ${g - 9} 120 ${g - 8} C176 ${g - 10} 224 ${g - 8} 232 ${g + 2} C236 ${g + 10} 186 ${g + 14} 120 ${g + 14} C58 ${g + 15} 5 ${g + 12} 9 ${g + 3} Z`;

const Backdrop = memo(function Backdrop({ figure: f, size }: { figure: MoveFigure; size: number }) {
  const id = useId();
  const wall = `wall${id}`;
  return (
    <Svg width={size} height={size * moverRatio} viewBox={`0 0 ${box.w} ${box.h}`} style={{ position: 'absolute' }}>
      <Defs>
        <LinearGradient id={wall} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={scene.wallEdge} /><Stop offset="0.16" stopColor={scene.wall} /><Stop offset="1" stopColor={scene.wall} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={patch} fill={scene.ground} opacity={scene.groundFade} />
      {lying[f] && (
        <>
          <Path d={`M12 ${g} C12 ${g - 3} 15 ${g - 4} 18 ${g - 4} L222 ${g - 4} C226 ${g - 4} 229 ${g - 2} 229 ${g + 1} L228 ${g + 4} L14 ${g + 4} Z`} fill={scene.mat} />
          <Path d={`M12 ${g} L229 ${g} C230 ${g + 4} 228 ${g + 6} 224 ${g + 6} L17 ${g + 6} C13 ${g + 6} 11 ${g + 4} 12 ${g} Z`} fill={scene.matSide} />
        </>
      )}
      {f === 'wall-press' && <Path d={`M180 ${g + 1} L180 24 C180 15 184 12 192 12 L240 12 L240 ${g + 1} Z`} fill={`url(#${wall})`} />}
      {f === 'counter-press' && <Counter />}
      {f === 'band-row' && <Door />}
      {f === 'sit-to-stand' && <Chair x={62} />}
      {f === 'row' && <Chair x={196} flip />}
      {f === 'calf-raise' && <Chair x={140} />}
      {(f === 'march' || f === 'knee-lift') && <G transform="translate(0 -5)"><Chair x={f === 'march' ? 170 : 144} /></G>}
      {f === 'machine-press' && <PressMachine />}
      {f === 'machine-row' && <RowMachine />}
    </Svg>
  );
});

/** Seen from the side, back rest on the left; `x` is the back post. */
export function Chair({ x, flip }: { x: number; flip?: boolean }) {
  return (
    <G transform={`translate(${x} ${g}) scale(${flip ? -1 : 1} 1)`}>
      <Path d="M9 -44 L7 -4 M45 -40 L47 -4" stroke={scene.woodDeep} strokeWidth={5} strokeLinecap="round" />
      <Path d="M0 -95 C3 -78 6 -60 5 -44 L1 -1 M41 -38 L43 -1" stroke={scene.woodDark} strokeWidth={6} strokeLinecap="round" fill="none" />
      <Path d="M-3.4 -96 C-3.4 -99 2.4 -100 3.6 -97 C5.6 -88 7 -80 7.6 -73 C7 -69.6 1.6 -69.6 0.6 -72 C-0.4 -80 -2 -88 -3.4 -96 Z" fill={scene.wood} />
      <Path d="M1 -42 C14 -44 34 -44 48 -41 C50 -39.4 49.6 -36 47.4 -35.4 L4 -34.6 C0.6 -35 -0.6 -40 1 -42 Z" fill={scene.wood} />
      <Path d="M5 -45.6 C16 -48 34 -48 46 -45 C48 -43.6 47.6 -41 45.6 -40.6 L6 -40.6 C3.4 -41 3 -44.4 5 -45.6 Z" fill={scene.cushion} />
      <Path d="M12 -44.6 C20 -45.8 28 -45.8 36 -45" stroke={scene.cushionLight} strokeWidth={1.6} strokeLinecap="round" fill="none" />
    </G>
  );
}

function Counter() {
  const top = g - 89;
  return (
    <>
      <Path d={`M176 ${top + 4} L232 ${top + 4} L230 ${g - 1} C230 ${g + 2} 228 ${g + 3} 226 ${g + 3} L180 ${g + 3} C177 ${g + 3} 176 ${g + 1} 176 ${g - 1} Z`} fill={scene.cabinet} />
      <Path d={`M176 ${top + 4} L232 ${top + 4} L231.8 ${top + 12} L176 ${top + 12} Z`} fill={scene.cabinetShade} />
      <Path d={`M184 ${top + 22} L222 ${top + 22} L221 ${g - 9} L185 ${g - 9} Z`} stroke={scene.cabinetLine} strokeWidth={2} strokeLinejoin="round" fill="none" />
      <Circle cx={190} cy={top + 46} r={2.6} fill={scene.knob} />
      <Path d={`M166 ${top + 1} C166 ${top - 2} 168 ${top - 3} 171 ${top - 3} L232 ${top - 3} C237 ${top - 3} 237 ${top + 6} 232 ${top + 6} L171 ${top + 6} C168 ${top + 6} 166 ${top + 4} 166 ${top + 1} Z`} fill={scene.wood} />
      <Path d={`M172 ${top - 0.4} L226 ${top - 0.4}`} stroke={scene.woodLight} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx={206} cy={top - 13} r={6.4} fill={scene.fruit} /><Circle cx={216} cy={top - 13} r={6} fill={scene.fruitTwo} /><Circle cx={211} cy={top - 18} r={6} fill={scene.fruit} />
      <Path d={`M196 ${top - 13} L226 ${top - 13} C225 ${top - 6} 220 ${top - 3} 211 ${top - 3} C202 ${top - 3} 197 ${top - 6} 196 ${top - 13} Z`} fill={scene.bowl} />
    </>
  );
}

function Door() {
  return (
    <>
      <Path d={`M219 ${g + 1} L219 24 C219 19 222 17 226 17 L232 17 C236 17 238 20 238 24 L238 ${g + 1} Z`} fill={scene.wood} />
      <Path d={`M219 ${g + 1} L219 24 C219 19 221 17 224 17 L225 17 L225 ${g + 1} Z`} fill={scene.woodDark} />
      <Circle cx={222} cy={g - 100} r={5} fill={scene.iron} /><Circle cx={222} cy={g - 100} r={2} fill={scene.collar} />
    </>
  );
}

function PressMachine() {
  return (
    <>
      <Path d={`M20 ${g} L146 ${g}`} stroke={scene.steelDeep} strokeWidth={6} strokeLinecap="round" />
      <Path d={`M22 ${g - 2} L22 46 C22 38 26 34 34 34 L46 34 C52 34 50 40 50 46 L50 ${g - 2}`} stroke={scene.steelDark} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d={`M36 36 L36 ${g - 48}`} stroke={scene.steelLight} strokeWidth={2} />
      <Path d={`M50 ${g - 84} L70 ${g - 84} M98 ${g - 36} L98 ${g - 2} M112 ${g - 24} L112 ${g - 2}`} stroke={scene.steelDark} strokeWidth={6} strokeLinecap="round" />
      <Path d={`M64 ${g - 120} C64 ${g - 126} 74 ${g - 126} 75 ${g - 120} L82 ${g - 50} C82 ${g - 44} 72 ${g - 43} 71 ${g - 49} Z`} fill={scene.pad} />
      <Path d={`M74 ${g - 43} L116 ${g - 43} C121 ${g - 43} 121 ${g - 33} 116 ${g - 33} L74 ${g - 33} C69 ${g - 33} 69 ${g - 43} 74 ${g - 43} Z`} fill={scene.pad} />
      <Path d={`M76 ${g - 35} L114 ${g - 35}`} stroke={scene.padDark} strokeWidth={3} strokeLinecap="round" />
    </>
  );
}

function RowMachine() {
  return (
    <>
      <Path d={`M46 ${g} L228 ${g}`} stroke={scene.steelDeep} strokeWidth={6} strokeLinecap="round" />
      <Path d={`M206 ${g - 2} L206 40 C206 34 209 30 214 30 L224 30 C230 30 232 34 232 40 L232 ${g - 2}`} stroke={scene.steelDark} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d={`M219 34 L219 ${g - 48}`} stroke={scene.steelLight} strokeWidth={2} />
      <Path d={`M60 ${g - 26} L60 ${g - 2} M112 ${g - 26} L112 ${g - 2} M164 ${g - 26} L182 ${g - 2}`} stroke={scene.steelDark} strokeWidth={6} strokeLinecap="round" />
      <Path d={`M52 ${g - 32} L118 ${g - 32} C123 ${g - 32} 123 ${g - 22} 118 ${g - 22} L52 ${g - 22} C47 ${g - 22} 47 ${g - 32} 52 ${g - 32} Z`} fill={scene.pad} />
      <Path d={`M54 ${g - 24} L116 ${g - 24}`} stroke={scene.padDark} strokeWidth={3} strokeLinecap="round" />
      <Path d={`M146 ${g - 9} L170 ${g - 47}`} stroke={scene.iron} strokeWidth={5.4} strokeLinecap="round" />
      <Circle cx={206} cy={g - 72} r={6.4} fill={scene.steel} /><Circle cx={206} cy={g - 72} r={2.2} fill={scene.collar} />
    </>
  );
}

// ---- A small arrow for the still picture ----

type Tip = readonly [x: number, y: number, turn: number];
type ArrowMark = Readonly<{ d: string; tip: Tip; also?: Tip }>;
const arrows: Partial<Record<MoveFigure, ArrowMark>> = {
  'sit-to-stand': { d: 'M70 46 C70 30 78 18 92 12', tip: [92, 12, -22] },
  'goblet-squat': { d: 'M78 44 C70 62 66 82 68 102', tip: [68, 102, 88] },
  'wall-press': { d: 'M110 18 C118 10 130 8 141 11', tip: [141, 11, 20] },
  'counter-press': { d: 'M116 34 C132 26 150 30 162 42', tip: [162, 42, 48] },
  'floor-press': { d: 'M130 142 C134 132 134 122 130 112', tip: [130, 112, -112] },
  'band-press': { d: 'M150 94 C160 96 170 95 180 91', tip: [180, 91, -20] },
  'machine-press': { d: 'M132 78 C142 73 154 73 165 77', tip: [165, 77, 20] },
  row: { d: 'M66 124 C62 110 64 98 72 88', tip: [72, 88, -54] },
  'band-row': { d: 'M152 128 C142 132 132 132 122 129', tip: [122, 129, 198] },
  'machine-row': { d: 'M146 98 C136 93 124 93 114 96', tip: [114, 96, 162] },
  squeeze: { d: 'M90 112 C82 112 74 109 68 104', tip: [68, 104, 218] },
  hinge: { d: 'M96 84 C84 84 72 88 64 96', tip: [64, 96, 136] },
  deadlift: { d: 'M96 88 C84 88 72 92 64 100', tip: [64, 100, 136] },
  bridge: { d: 'M128 142 C130 132 130 124 128 114', tip: [128, 114, -100] },
  'knee-lift': { d: 'M176 146 C181 136 181 124 177 113', tip: [177, 113, -108] },
  'bird-dog': { d: 'M60 118 C48 112 36 111 24 114 M196 116 C206 114 216 115 225 119', tip: [24, 114, 168], also: [225, 119, 24] },
  'calf-raise': { d: 'M82 194 C77 186 76 176 79 166', tip: [79, 166, -74] },
};

function Arrow({ at, size, wide }: { at: ArrowMark; size: number; wide: number }) {
  return (
    <Svg width={size} height={size * moverRatio} viewBox={`0 0 ${box.w} ${box.h}`} style={{ position: 'absolute' }}>
      <Path d={at.d} stroke={scene.arrow} strokeWidth={wide} strokeLinecap="round" fill="none" />
      {[at.tip, at.also].map((tip) => tip && (
        <Path key={tip[0]} d="M-6 -6 L0 0 L-6 6" transform={`translate(${tip[0]} ${tip[1]}) rotate(${tip[2]})`} stroke={scene.arrow} strokeWidth={wide} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
    </Svg>
  );
}
