// The ON4 person: a rounded, bright figure drawn from thick strokes and solved joints, seen from the side.
// `t` is 0 at the start of a movement and 1 at its far end. Everything is drawn in one pass from one pose.
import { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import Reanimated, { cancelAnimation, ReduceMotion, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import type { FigureMove } from './model';
import { BONES, BOX, CLIPS, joint, poseAt } from './poses';
import { person as c } from './tokens';
import { softEase } from './ui';

const APath = Reanimated.createAnimatedComponent(Path);
const f = (n: number) => { 'worklet'; return n.toFixed(1); };

type Drawn = { farArm: string; farFore: string; farLeg: string; torso: string; neck: string; nearLeg: string; nearArm: string; nearFore: string; nearHand: string; farHand: string; weight: string; head: [number, number, number]; nearShoe: [number, number, number]; farShoe: [number, number, number] };

function draw(move: FigureMove, t: number, weight: boolean): Drawn {
  'worklet';
  const p = poseAt(CLIPS[move], t);
  const lean = (p[2] * Math.PI) / 180;
  const hx = p[0], hy = p[1];
  const sx = hx + Math.sin(lean) * BONES.torso, sy = hy - Math.cos(lean) * BONES.torso;
  const heel = (p[12] * Math.PI) / 180;
  const ankle = BOX.ground - 14;
  const lift = Math.sin(heel) * 26;
  const nfx = p[8], nfy = ankle - p[9] - lift, ffx = p[10], ffy = ankle - p[11] - lift;
  const nk = joint(hx, hy, nfx, nfy, BONES.thigh, BONES.shin, -1);
  const fk = joint(hx, hy, ffx, ffy, BONES.thigh, BONES.shin, -1);
  const na = joint(sx, sy + 6, sx + p[4], sy + p[5], BONES.upper, BONES.fore, 1);
  const fa = joint(sx, sy + 6, sx + p[6], sy + p[7], BONES.upper, BONES.fore, 1);
  const tilt = p[2] * 0.75 + p[3];
  const tr = (tilt * Math.PI) / 180;
  const headX = sx + Math.sin(tr) * 38, headY = sy - Math.cos(tr) * 38;
  // Torso: a soft bean, wider at the hip, drawn around the hip–shoulder line.
  const ux = Math.sin(lean), uy = -Math.cos(lean), vx = -uy, vy = ux;
  const P = (along: number, across: number) => `${f(hx + ux * along + vx * across)} ${f(hy + uy * along + vy * across)}`;
  const torso = `M${P(-12, -19)} C${P(20, -26)} ${P(58, -26)} ${P(84, -18)} C${P(98, -12)} ${P(99, 10)} ${P(86, 17)} C${P(60, 25)} ${P(28, 24)} ${P(-10, 20)} C${P(-20, 12)} ${P(-20, -12)} ${P(-12, -19)}Z`;
  const cut = (ax: number, ay: number, bx: number, by: number, k: number) => [ax + (bx - ax) * k, ay + (by - ay) * k];
  const nc = cut(na[0], na[1], na[2], na[3], 0.1), fc = cut(fa[0], fa[1], fa[2], fa[3], 0.1);
  const dot = (x: number, y: number, r: number) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
  const wx = na[2], wy = na[3];
  return {
    farArm: `M${f(sx)} ${f(sy + 6)}L${f(fa[0])} ${f(fa[1])}`, farFore: `M${f(fc[0])} ${f(fc[1])}L${f(fa[2])} ${f(fa[3])}`,
    farLeg: `M${f(hx)} ${f(hy)}L${f(fk[0])} ${f(fk[1])}L${f(ffx)} ${f(ffy)}`,
    torso, neck: `M${f(sx)} ${f(sy)}L${f(headX - Math.sin(tr) * 12)} ${f(headY + Math.cos(tr) * 12)}`,
    nearLeg: `M${f(hx)} ${f(hy)}L${f(nk[0])} ${f(nk[1])}L${f(nfx)} ${f(nfy)}`,
    nearArm: `M${f(sx)} ${f(sy + 8)}L${f(na[0])} ${f(na[1])}`, nearFore: `M${f(nc[0])} ${f(nc[1])}L${f(na[2])} ${f(na[3])}`,
    nearHand: dot(na[2], na[3], 10), farHand: dot(fa[2], fa[3], 9.5),
    weight: weight ? `M${f(wx - 20)} ${f(wy - 11)}h9a3 3 0 0 1 3 3v16a3 3 0 0 1 -3 3h-9a3 3 0 0 1 -3 -3v-16a3 3 0 0 1 3 -3ZM${f(wx + 11)} ${f(wy - 11)}h9a3 3 0 0 1 3 3v16a3 3 0 0 1 -3 3h-9a3 3 0 0 1 -3 -3v-16a3 3 0 0 1 3 -3ZM${f(wx - 9)} ${f(wy - 3.5)}h18v7h-18Z` : 'M0 0',
    head: [headX, headY, tilt], nearShoe: [nfx, nfy, p[12]], farShoe: [ffx, ffy, p[12]],
  };
}

export type PersonProps = {
  move: FigureMove; size: number;
  /** Drive the pose yourself; without it the figure loops gently (or holds the end pose with reduced motion). */
  t?: SharedValue<number>;
  reduce: boolean; playing?: boolean; weight?: boolean; label?: string; style?: StyleProp<ViewStyle>; testID?: string;
};

export function Person({ move, size, t, reduce, playing = true, weight = false, label, style, testID }: PersonProps) {
  const own = useSharedValue(0);
  const drive = t ?? own;
  useEffect(() => {
    if (t) return undefined;
    cancelAnimation(own);
    if (reduce || !playing) { own.value = withTiming(move === 'stand' ? 0.45 : 0.85, { duration: 1 }); return undefined; }
    const half = CLIPS[move].cycleMs / 2;
    const go = (to: number, wait: number) => withDelay(wait, withTiming(to, { duration: half * 0.8, easing: softEase, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
    own.value = 0;
    own.value = withRepeat(withSequence(go(1, half * 0.25), go(0, half * 0.15)), -1, false, undefined, ReduceMotion.Never);
    return () => cancelAnimation(own);
  }, [move, reduce, playing, t, own]);
  const k = size / BOX.w;
  const h = BOX.h * k;
  const body = useDerivedValue(() => draw(move, drive.value, weight), [move, weight]);
  const prop = CLIPS[move].prop;
  const box = { width: size, height: h };
  const svg = { width: size, height: h, viewBox: `0 0 ${BOX.w} ${BOX.h}` };
  return (
    <View testID={testID} style={[box, style]} pointerEvents="none" accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}
      accessibilityElementsHidden={!label} importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}>
      <Svg {...svg} style={ABS}>
        <Ellipse cx={150} cy={BOX.ground + 2} rx={112} ry={9} fill={c.legs} opacity={0.14} />
        {prop === 'wall' ? <Rect x={222} y={20} width={16} height={286} rx={8} fill={c.chair} /> : null}
        {prop === 'chair' ? (
          <>
            <Path d="M66 118 C58 160 60 220 70 262 L60 304" stroke={c.chairDark} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <Path d="M140 262 L148 304" stroke={c.chairDark} strokeWidth={9} strokeLinecap="round" fill="none" />
            <Path d="M58 120 C54 112 78 108 80 118 C88 158 86 206 88 240 L70 246 C64 206 62 160 58 120Z" fill={c.chair} />
            <Rect x={64} y={247} width={92} height={17} rx={8.5} fill={c.chair} />
            <Rect x={68} y={243} width={82} height={9} rx={4.5} fill={c.seat} />
          </>
        ) : null}
        <Limb body={body} part="farArm" color={c.topFar} width={21} />
        <Limb body={body} part="farFore" color={c.skinFar} width={15} />
        <Limb body={body} part="farHand" fill={c.skinFar} />
        <Limb body={body} part="farLeg" color={c.legsFar} width={27} />
      </Svg>
      <Shoe body={body} part="farShoe" k={k} color={c.shoeFar} />
      <Svg {...svg} style={ABS}>
        <Limb body={body} part="neck" color={c.skinFar} width={17} />
        <Limb body={body} part="torso" fill={c.top} />
        <Limb body={body} part="nearLeg" color={c.legs} width={30} />
      </Svg>
      <Shoe body={body} part="nearShoe" k={k} color={c.shoe} />
      <Head body={body} k={k} />
      <Svg {...svg} style={ABS}>
        <Limb body={body} part="nearArm" color={c.topFar} width={25} />
        <Limb body={body} part="nearArm" color={c.top} width={21} />
        <Limb body={body} part="nearFore" color={c.skin} width={16} />
        <Limb body={body} part="weight" fill={c.iron} />
        <Limb body={body} part="nearHand" fill={c.skin} />
      </Svg>
    </View>
  );
}

type LinePart = Exclude<keyof Drawn, 'head' | 'nearShoe' | 'farShoe'>;
function Limb({ body, part, color, width, fill }: { body: SharedValue<Drawn>; part: LinePart; color?: string; width?: number; fill?: string }) {
  const props = useAnimatedProps(() => ({ d: body.value[part] }));
  return <APath animatedProps={props} stroke={color ?? 'none'} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill={fill ?? 'none'} />;
}

function Head({ body, k }: { body: SharedValue<Drawn>; k: number }) {
  const r = 46;
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: (body.value.head[0] - r) * k }, { translateY: (body.value.head[1] - r) * k }, { rotate: `${body.value.head[2]}deg` }] }));
  return (
    <Reanimated.View style={[ABS, { width: r * 2 * k, height: r * 2 * k }, motion]}>
      <Svg width={r * 2 * k} height={r * 2 * k} viewBox="0 0 92 92">
        <Circle cx={18} cy={34} r={12} fill={c.hair} />
        <Path d="M20 46 C16 24 32 14 48 15 C64 15 74 26 72 40 L74 47 C75 50 72 51 71 51 C71 62 64 70 52 70 C36 70 24 62 20 46Z" fill={c.skin} />
        <Path d="M20 50 C10 28 26 8 50 10 C66 11 76 21 72 34 C62 28 52 28 46 34 C42 38 40 44 38 52 C34 60 24 60 20 50Z" fill={c.hair} />
        <Path d="M30 20 C24 28 24 38 27 48" stroke={c.hairShade} strokeWidth={2.5} strokeLinecap="round" fill="none" />
        <Circle cx={42} cy={49} r={5.5} fill={c.skin} />
        <Circle cx={62} cy={43} r={2.6} fill={c.legs} />
        <Path d="M57 36 C60 34 64 34 66 36" stroke={c.hairShade} strokeWidth={2.6} strokeLinecap="round" fill="none" />
        <Path d="M57 56 C60 60 65 60 67 57" stroke={c.legs} strokeWidth={2.6} strokeLinecap="round" fill="none" />
        <Circle cx={54} cy={52} r={4.5} fill={c.cheek} />
      </Svg>
    </Reanimated.View>
  );
}

function Shoe({ body, part, k, color }: { body: SharedValue<Drawn>; part: 'nearShoe' | 'farShoe'; k: number; color: string }) {
  // Pivot at the ankle, so a heel raise rolls over the toes.
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: (body.value[part][0] - 40) * k }, { translateY: (body.value[part][1] - 40) * k }, { rotate: `${body.value[part][2]}deg` }] }));
  return (
    <Reanimated.View style={[ABS, { width: 80 * k, height: 80 * k }, motion]}>
      <Svg width={80 * k} height={80 * k} viewBox="0 0 80 80">
        <Path d="M26 34 C27 30 50 28 53 33 C58 41 74 41 76 51 L24 51 C22 46 24 40 26 34Z" fill={color} />
        <Rect x={22} y={49} width={56} height={6} rx={3} fill={c.sole} />
      </Svg>
    </Reanimated.View>
  );
}
const ABS = { position: 'absolute', left: 0, top: 0 } as const;
