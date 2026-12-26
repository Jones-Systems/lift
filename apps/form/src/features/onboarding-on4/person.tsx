// The ON4 person: a rounded, bright figure drawn from thick strokes and solved joints, seen from the side.
// `t` is 0 at the start of a movement and 1 at its far end. Everything is drawn in one pass from one pose, so a
// limb can never come loose. She breathes, blinks and wears the stripe she makes.
import { useEffect, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import type { StripeColor } from './shapes/shape';
import { BONES, BOX, CLIPS, joint, poseAt, type PersonMove } from './poses';
import { face } from './screens/opening.tokens';
import { ink, person as c, stripe } from './tokens';
import { softEase } from './ui';

const APath = Reanimated.createAnimatedComponent(Path);
const AEllipse = Reanimated.createAnimatedComponent(Ellipse);
const f = (n: number) => { 'worklet'; return n.toFixed(1); };
/** Room above the box, so raised hands are never cut off. */
const BLEED = 48;
/** The top wears the same colours, in the same order, as the bands made in the minute. */
export const WORN: readonly StripeColor[] = ['ember', 'apricot', 'denim', 'pine', 'lagoon'];

type Drawn = {
  farSleeve: string; farArm: string; farHand: string; farLeg: string; torso: string; collar: string; neck: string; nearThigh: string; nearLeg: string;
  nearSleeve: string; sleeveEnd: string; cuff: string; nearArm: string; nearHand: string; weight: string; farWeight: string; stripes: string[];
  head: [number, number, number]; nearShoe: [number, number, number]; farShoe: [number, number, number];
};

function dumbbell(x: number, y: number): string {
  'worklet';
  return `M${f(x - 21)} ${f(y - 12)}h8a4 4 0 0 1 4 4v16a4 4 0 0 1 -4 4h-8a4 4 0 0 1 -4 -4v-16a4 4 0 0 1 4 -4ZM${f(x + 13)} ${f(y - 12)}h8a4 4 0 0 1 4 4v16a4 4 0 0 1 -4 4h-8a4 4 0 0 1 -4 -4v-16a4 4 0 0 1 4 -4ZM${f(x - 11)} ${f(y - 3.5)}h22v7h-22Z`;
}
/** A mitten and a thumb, pointing where the forearm points. */
function hand(x: number, y: number, ux: number, uy: number, r: number): string {
  'worklet';
  const deg = (Math.atan2(uy, ux) * 180) / Math.PI;
  const oval = (cx: number, cy: number, rx: number, ry: number, turn: number) => {
    const a = (turn * Math.PI) / 180, ex = Math.cos(a) * rx, ey = Math.sin(a) * rx;
    return `M${f(cx - ex)} ${f(cy - ey)}A${rx} ${ry} ${f(turn)} 1 0 ${f(cx + ex)} ${f(cy + ey)}A${rx} ${ry} ${f(turn)} 1 0 ${f(cx - ex)} ${f(cy - ey)}Z`;
  };
  // The thumb sits on the upper side.
  const px = uy, py = -ux;
  return oval(x + ux * 4, y + uy * 4, r * 1.3, r * 0.92, deg) + oval(x + ux * 3 + px * r * 0.82, y + uy * 3 + py * r * 0.82, r * 0.72, r * 0.36, deg - 28);
}

function draw(from: PersonMove, to: PersonMove, swap: number, t: number, weight: boolean, air: number, hail: number): Drawn {
  'worklet';
  let p = poseAt(CLIPS[to], t);
  if (swap < 1) { const q = poseAt(CLIPS[from], t); p = p.map((v, i) => q[i] + (v - q[i]) * swap); }
  if (hail > 0) {
    // Up, three little waves, and back down.
    const up = Math.max(0, Math.min(1, hail, 5 - hail));
    const e = up * up * (3 - 2 * up);
    p[4] += (60 + Math.sin((hail - 1) * Math.PI * 2) * 11 * e - p[4]) * e;
    p[5] += (-32 - p[5]) * e;
    p[3] -= 5 * e;
  }
  const lean = (p[2] * Math.PI) / 180;
  const hx = p[0], hy = p[1];
  // Effort squashes the trunk a little; breath lifts and fills it.
  const work = Math.max(0, Math.min(1, Math.abs(p[2] - 3) / 36));
  const tall = 1 - work * 0.045 + air * 0.012;
  const wide = 1 + work * 0.05 + air * 0.045;
  const torsoLen = BONES.torso * tall;
  const sx = hx + Math.sin(lean) * torsoLen, sy = hy - Math.cos(lean) * torsoLen;
  // A raised heel rolls over the toes, so the toes stay where they are.
  const heel = (p[12] * Math.PI) / 180;
  const ankle = BOX.ground - BOX.ankle;
  const rollX = 30 - 30 * Math.cos(heel) + 12 * Math.sin(heel), rollY = 12 - 30 * Math.sin(heel) - 12 * Math.cos(heel);
  const nfx = p[8] + rollX, nfy = ankle - p[9] + rollY, ffx = p[10] + rollX, ffy = ankle - p[11] + rollY;
  const nk = joint(hx, hy, nfx, nfy, BONES.thigh, BONES.shin, -1);
  const fk = joint(hx, hy, ffx, ffy, BONES.thigh, BONES.shin, -1);
  const na = joint(sx, sy + 6, sx + p[4], sy + p[5], BONES.upper, BONES.fore, 1);
  const fa = joint(sx, sy + 6, sx + p[6], sy + p[7], BONES.upper, BONES.fore, 1);
  const tilt = p[2] * 0.75 + p[3];
  const tr = (tilt * Math.PI) / 180;
  const headX = sx + Math.sin(tr) * 38, headY = sy - Math.cos(tr) * 38 - air * 0.6;
  // Torso: a soft bean, wider at the hip, drawn around the hip–shoulder line.
  const ux = Math.sin(lean), uy = -Math.cos(lean), vx = -uy, vy = ux;
  const P = (along: number, across: number) => `${f(hx + ux * along * tall + vx * across * wide)} ${f(hy + uy * along * tall + vy * across * wide)}`;
  const torso = `M${P(-12, -19)} C${P(20, -26)} ${P(58, -26)} ${P(84, -18)} C${P(98, -12)} ${P(99, 10)} ${P(86, 17)} C${P(60, 25)} ${P(28, 24)} ${P(-10, 20)} C${P(-20, 12)} ${P(-20, -12)} ${P(-12, -19)}Z`;
  const stripes: string[] = [];
  const back = [21.2, 22.7, 23.6, 23.9, 23.8], front = [20.5, 21.9, 22.6, 22.8, 22.7];
  for (let i = 0; i < 5; i += 1) {
    const at = 69 - i * 10.5;
    stripes.push(`M${P(at + 1, -back[i])} Q${P(at - 5, 0)} ${P(at + 1, front[i])}`);
  }
  const mid = (ax: number, ay: number, bx: number, by: number, k: number) => `${f(ax + (bx - ax) * k)} ${f(ay + (by - ay) * k)}`;
  const way = (a: number[]) => { const dx = a[2] - a[0], dy = a[3] - a[1], d = Math.sqrt(dx * dx + dy * dy) || 1; return [dx / d, dy / d]; };
  const palms = CLIPS[to].palms;
  const nd = palms ? [0.12, -0.99] : way(na), fd = palms ? [0.12, -0.99] : way(fa);
  const ay = sy + 7;
  return {
    farSleeve: `M${f(sx)} ${f(sy + 6)}L${mid(sx, sy + 6, fa[0], fa[1], 0.62)}`,
    farArm: `M${mid(sx, sy + 6, fa[0], fa[1], 0.6)}L${f(fa[0])} ${f(fa[1])}L${f(fa[2])} ${f(fa[3])}`,
    farLeg: `M${f(hx)} ${f(hy)}L${f(fk[0])} ${f(fk[1])}L${f(ffx)} ${f(ffy)}`,
    torso, collar: `M${P(90, -13)} Q${P(84, 0)} ${P(92, 12)}`,
    neck: `M${f(sx)} ${f(sy)}L${f(headX - Math.sin(tr) * 12)} ${f(headY + Math.cos(tr) * 12)}`,
    nearThigh: `M${f(hx)} ${f(hy)}L${f(nk[0])} ${f(nk[1])}`,
    nearLeg: `M${f(hx)} ${f(hy)}L${f(nk[0])} ${f(nk[1])}L${f(nfx)} ${f(nfy)}`,
    nearSleeve: `M${f(sx)} ${f(ay)}L${mid(sx, ay, na[0], na[1], 0.3)}`, sleeveEnd: `M${mid(sx, ay, na[0], na[1], 0.2)}L${mid(sx, ay, na[0], na[1], 0.8)}`,
    cuff: `M${mid(sx, ay, na[0], na[1], 0.7)}L${mid(sx, ay, na[0], na[1], 0.9)}`,
    nearArm: `M${mid(sx, ay, na[0], na[1], 0.7)}L${f(na[0])} ${f(na[1])}L${f(na[2])} ${f(na[3])}`,
    nearHand: hand(na[2], na[3], nd[0], nd[1], 10), farHand: hand(fa[2], fa[3], fd[0], fd[1], 9.5),
    weight: weight ? dumbbell(na[2] + nd[0] * 4, na[3] + nd[1] * 4) : 'M0 0', farWeight: weight ? dumbbell(fa[2] + fd[0] * 4 + 5, fa[3] + fd[1] * 4 - 2) : 'M0 0',
    stripes, head: [headX, headY, tilt], nearShoe: [nfx, nfy, p[12]], farShoe: [ffx, ffy, p[12]],
  };
}

export type PersonProps = {
  move: PersonMove; size: number;
  /** Drive the pose yourself; without it the figure loops gently (or holds the end pose with reduced motion). */
  t?: SharedValue<number>;
  reduce: boolean; playing?: boolean; weight?: boolean; label?: string; style?: StyleProp<ViewStyle>; testID?: string;
  /** Stripes on the top, 0–5. A new one springs into place. */
  bands?: number;
  /** 0–5: a hand goes up, waves and comes back down. */
  hail?: SharedValue<number>;
  /** Eyes smile and the mouth opens. */
  happy?: boolean;
  /** Marks on the floor for where the feet go. */
  spots?: boolean;
};

export function Person({ move, size, t, reduce, playing = true, weight = false, label, style, testID, bands = 3, hail, happy = false, spots = false }: PersonProps) {
  const own = useSharedValue(0);
  const drive = t ?? own;
  const alive = !reduce && playing && size >= 96;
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

  // Changing movement bends one pose into the other instead of jumping.
  const from = useSharedValue<PersonMove>(move);
  const to = useSharedValue<PersonMove>(move);
  const swap = useSharedValue(1);
  useEffect(() => {
    if (to.value === move) return;
    from.value = to.value;
    to.value = move;
    swap.value = 0;
    swap.value = reduce ? 1 : withTiming(1, { duration: 720, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [move, reduce, from, to, swap]);

  const air = useSharedValue(0);
  useEffect(() => {
    if (!alive) { air.value = 0; return undefined; }
    air.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.Never }), -1, true, undefined, ReduceMotion.Never);
    return () => cancelAnimation(air);
  }, [alive, air]);

  const k = size / BOX.w;
  const body = useDerivedValue(() => draw(from.value, to.value, swap.value, drive.value, weight, air.value, hail ? hail.value : 0), [weight, drive, hail]);
  const prop = CLIPS[move].prop;
  const box = { width: size, height: BOX.h * k };
  const svg = { width: size, height: (BOX.h + BLEED) * k, viewBox: `0 ${-BLEED} ${BOX.w} ${BOX.h + BLEED}`, style: [ABS, { top: -BLEED * k }] };
  return (
    <View testID={testID} style={[box, style]} pointerEvents="none" accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}
      accessibilityElementsHidden={!label} importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}>
      <Svg {...svg}>
        <Ellipse cx={150} cy={BOX.ground + 2} rx={112} ry={9} fill={ink} opacity={0.13} />
        {spots ? <Ellipse cx={188} cy={BOX.ground + 3} rx={52} ry={10} fill={stripe.cream} /> : null}
        {spots ? <Ellipse cx={188} cy={BOX.ground + 3} rx={61} ry={14} stroke={stripe.ember} strokeWidth={3} strokeDasharray={[8, 8]} strokeLinecap="round" fill="none" /> : null}
        {prop === 'wall' ? <Rect x={222} y={14} width={16} height={292} rx={8} fill={c.chair} /> : null}
        {prop === 'rail' ? (
          <>
            <Path d="M232 128 C238 176 236 226 230 304" stroke={c.chairDark} strokeWidth={9} strokeLinecap="round" fill="none" />
            <Path d="M224 118 C226 110 246 112 244 121 C240 160 242 200 246 240 L228 240 C228 200 222 158 224 118Z" fill={c.chair} />
            <Rect x={226} y={240} width={70} height={16} rx={8} fill={c.chair} />
            <Path d="M284 254 L290 304" stroke={c.chairDark} strokeWidth={9} strokeLinecap="round" fill="none" />
          </>
        ) : null}
        {prop === 'chair' ? (
          <>
            <Path d="M66 118 C58 160 60 220 70 262 L60 304" stroke={c.chairDark} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <Path d="M140 262 L148 304" stroke={c.chairDark} strokeWidth={9} strokeLinecap="round" fill="none" />
            <Path d="M58 120 C54 112 78 108 80 118 C88 158 86 206 88 240 L70 246 C64 206 62 160 58 120Z" fill={c.chair} />
            <Rect x={64} y={247} width={92} height={17} rx={8.5} fill={c.chair} />
            <Rect x={68} y={242} width={82} height={10} rx={5} fill={c.seat} />
          </>
        ) : null}
        <Limb body={body} part="farWeight" fill={face.ironFar} />
        <Limb body={body} part="farArm" color={c.skinFar} width={15} />
        <Limb body={body} part="farHand" fill={c.skinFar} />
        <Limb body={body} part="farSleeve" color={c.topFar} width={21} />
        <Limb body={body} part="farLeg" color={c.legsFar} width={26} />
      </Svg>
      <Shoe body={body} part="farShoe" k={k} color={c.shoeFar} />
      <Svg {...svg}>
        <Limb body={body} part="neck" color={c.skinFar} width={18} />
        <Limb body={body} part="torso" fill={c.top} />
        {WORN.slice(0, bands).map((color, i) => <Stripe key={color} body={body} index={i} color={stripe[color]} still={!alive} />)}
        <Limb body={body} part="collar" color={c.shoe} width={6} />
        <Limb body={body} part="nearThigh" color={c.legs} width={31} />
        <Limb body={body} part="nearLeg" color={c.legs} width={27} />
      </Svg>
      <Shoe body={body} part="nearShoe" k={k} color={c.shoe} />
      <Head body={body} drive={drive} k={k} happy={happy} alive={alive} />
      <Svg {...svg}>
        <Limb body={body} part="nearArm" color={c.skin} width={16.5} />
        <Limb body={body} part="nearSleeve" color={c.topFar} width={27} />
        <Limb body={body} part="sleeveEnd" color={c.topFar} width={27} butt />
        <Limb body={body} part="nearSleeve" color={c.top} width={23} />
        <Limb body={body} part="sleeveEnd" color={c.top} width={23} butt />
        <Limb body={body} part="cuff" color={c.shoe} width={27} butt />
        <Limb body={body} part="weight" fill={c.iron} />
        <Limb body={body} part="nearHand" fill={c.skin} />
      </Svg>
    </View>
  );
}

type LinePart = Exclude<keyof Drawn, 'head' | 'nearShoe' | 'farShoe' | 'stripes'>;
function Limb({ body, part, color, width, fill, butt }: { body: SharedValue<Drawn>; part: LinePart; color?: string; width?: number; fill?: string; butt?: boolean }) {
  const props = useAnimatedProps(() => ({ d: body.value[part] }));
  return <APath animatedProps={props} stroke={color ?? 'none'} strokeWidth={width} strokeLinecap={butt ? 'butt' : 'round'} strokeLinejoin="round" fill={fill ?? 'none'} />;
}

function Stripe({ body, index, color, still }: { body: SharedValue<Drawn>; index: number; color: string; still: boolean }) {
  const [settled] = useState(still);
  const grow = useSharedValue(settled ? 1 : 0);
  useEffect(() => { if (!settled) grow.value = withDelay(60 * index, withSpring(1, { mass: 1, stiffness: 260, damping: 12, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never); }, [grow, settled, index]);
  const props = useAnimatedProps(() => ({ d: body.value.stripes[index], strokeWidth: Math.max(0, 8 * grow.value) }));
  return <APath animatedProps={props} stroke={color} strokeLinecap="butt" fill="none" />;
}

function Head({ body, drive, k, happy, alive }: { body: SharedValue<Drawn>; drive: SharedValue<number>; k: number; happy: boolean; alive: boolean }) {
  const r = 46;
  const blink = useSharedValue(0);
  useEffect(() => {
    if (!alive) { blink.value = 0; return undefined; }
    const shut = (wait: number) => withDelay(wait, withSequence(withTiming(1, { duration: 80, reduceMotion: ReduceMotion.Never }), withTiming(0, { duration: 130, reduceMotion: ReduceMotion.Never })), ReduceMotion.Never);
    blink.value = withRepeat(withSequence(shut(1700), shut(3400), shut(260)), -1, false, undefined, ReduceMotion.Never);
    return () => cancelAnimation(blink);
  }, [alive, blink]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: (body.value.head[0] - r) * k }, { translateY: (body.value.head[1] - r) * k }, { rotate: `${body.value.head[2]}deg` }] }));
  const eye = useAnimatedProps(() => ({ ry: 3.4 * (1 - blink.value * 0.88) }));
  // The smile grows as the movement opens up.
  const smile = useAnimatedProps(() => { const w = Math.max(0, Math.min(1, drive.value)); return { d: `M${f(56 - w)} ${f(56 - w)}C58 ${f(61 + w * 2.5)} 64 ${f(62 + w * 2)} ${f(68 + w * 0.6)} ${f(57 - w * 1.4)}` }; });
  return (
    <Reanimated.View style={[ABS, { width: r * 2 * k, height: r * 2 * k }, motion]}>
      <Svg width={r * 2 * k} height={r * 2 * k} viewBox="0 0 92 92">
        <Circle cx={16} cy={31} r={12.5} fill={c.hair} />
        <Path d="M9 27 C12 21 19 20 23 24" stroke={c.hairShade} strokeWidth={2.2} strokeLinecap="round" fill="none" />
        <Path d="M24 25 C20 29 20 37 24 41" stroke={c.shoe} strokeWidth={5} strokeLinecap="round" fill="none" />
        <Path d="M20 46 C16 24 32 14 48 15 C64 15 74 26 72 40 L75 47 C76 50 73 51.5 71.5 51.5 C71 62 64 70 52 70 C36 70 24 62 20 46Z" fill={c.skin} />
        <Path d="M20 50 C10 28 26 7 50 9 C67 10 78 21 73 34 C63 27 53 28 47 34 C43 38 41 44 39 52 C35 61 24 60 20 50Z" fill={c.hair} />
        <Path d="M31 18 C24 27 24 38 28 49 M45 14 C38 19 34 27 34 36" stroke={c.hairShade} strokeWidth={2.2} strokeLinecap="round" fill="none" />
        <Ellipse cx={42.5} cy={49} rx={5.2} ry={6.2} fill={c.skin} />
        <Path d="M41 47 C43 46 45 48 43.5 51" stroke={c.skinFar} strokeWidth={1.8} strokeLinecap="round" fill="none" />
        <Circle cx={42.5} cy={57.5} r={2.6} fill={stripe.gold} />
        {happy
          ? <Path d="M58.4 45 C60 40.6 65 40.6 66.6 45" stroke={ink} strokeWidth={2.8} strokeLinecap="round" fill="none" />
          : <AEllipse animatedProps={eye} cx={62.5} cy={43.5} rx={2.7} fill={ink} />}
        <Path d={happy ? 'M57 34 C60 31 65 31 67 33.5' : 'M57 36 C60 33.6 64.5 33.6 67 35.6'} stroke={c.hairShade} strokeWidth={2.8} strokeLinecap="round" fill="none" />
        {happy ? <Path d="M55 54.5 C58 57 66 57 69.5 54 C69 62.5 57.5 65 55 54.5Z" fill={face.mouth} /> : <APath animatedProps={smile} stroke={face.mouth} strokeWidth={2.7} strokeLinecap="round" fill="none" />}
        <Ellipse cx={53.5} cy={52} rx={5} ry={4.2} fill={c.cheek} />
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
        <Path d="M25 32 C27 28 51 26 54 32 C59 41 75 40 77 51 L24 51 C22 45 23 38 25 32Z" fill={color} />
        <Path d="M54 37 L60 33 M59 40.5 L64.5 37" stroke={c.sole} strokeWidth={2.4} strokeLinecap="round" />
        <Rect x={22} y={49} width={57} height={6} rx={3} fill={c.sole} />
      </Svg>
    </Reanimated.View>
  );
}
const ABS = { position: 'absolute', left: 0, top: 0 } as const;
