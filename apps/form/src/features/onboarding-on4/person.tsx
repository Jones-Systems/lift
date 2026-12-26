// The ON4 person, seen from the side: an active woman of about sixty, drawn as clean shapes over solved joints.
// `t` is 0 at the start of a movement and 1 at its far end. Everything is drawn in one pass from one pose, so a
// limb can never come loose. She breathes, blinks and wears the stripe she makes as fine lines across her top.
import { useEffect, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { EARNED } from './shapes/shape';
import { BONES, BOX, CLIPS, joint, poseAt, TOES, type PersonMove } from './poses';
import { face } from './screens/opening.tokens';
import { ink, person as c, stripe } from './tokens';
import { softEase } from './ui';

const APath = Reanimated.createAnimatedComponent(Path);
const AEllipse = Reanimated.createAnimatedComponent(Ellipse);
const f = (n: number) => { 'worklet'; return n.toFixed(1); };
/** Room above the box, so raised hands are never cut off. */
const BLEED = 48;
/** The lines on her top have the same colours, in the same order, as the bands made in the minute. */
export const WORN = EARNED;

type Drawn = {
  farSleeve: string; farArm: string; farHand: string; farAnkle: string; farLeg: string; torso: string; collar: string; hem: string; neck: string; nearAnkle: string; nearLeg: string;
  sleeveEdge: string; nearSleeve: string; nearArm: string; nearHand: string; weight: string; farWeight: string; guide: string; stripes: string[];
  head: [number, number, number]; nearShoe: [number, number, number]; farShoe: [number, number, number];
};
/** The fine lines on her top: how far up the trunk the first one sits, and how far apart they are. */
const LINES = { from: 61, step: 4.7, wide: 3.5 } as const;

function dumbbell(x: number, y: number): string {
  'worklet';
  return `M${f(x - 19)} ${f(y - 11)}h7a3.5 3.5 0 0 1 3.5 3.5v15a3.5 3.5 0 0 1 -3.5 3.5h-7a3.5 3.5 0 0 1 -3.5 -3.5v-15a3.5 3.5 0 0 1 3.5 -3.5ZM${f(x + 12)} ${f(y - 11)}h7a3.5 3.5 0 0 1 3.5 3.5v15a3.5 3.5 0 0 1 -3.5 3.5h-7a3.5 3.5 0 0 1 -3.5 -3.5v-15a3.5 3.5 0 0 1 3.5 -3.5ZM${f(x - 10)} ${f(y - 3)}h20v6h-20Z`;
}
/** A closed, relaxed hand with its thumb, pointing where the forearm points. */
function hand(x: number, y: number, ux: number, uy: number, r: number): string {
  'worklet';
  const deg = (Math.atan2(uy, ux) * 180) / Math.PI;
  const oval = (cx: number, cy: number, rx: number, ry: number, turn: number) => {
    const a = (turn * Math.PI) / 180, ex = Math.cos(a) * rx, ey = Math.sin(a) * rx;
    return `M${f(cx - ex)} ${f(cy - ey)}A${f(rx)} ${f(ry)} ${f(turn)} 1 0 ${f(cx + ex)} ${f(cy + ey)}A${f(rx)} ${f(ry)} ${f(turn)} 1 0 ${f(cx - ex)} ${f(cy - ey)}Z`;
  };
  // The thumb sits on the upper side.
  const px = uy, py = -ux;
  return oval(x + ux * 5.6, y + uy * 5.6, r * 1.62, r * 0.84, deg) + oval(x + ux * 4.6 + px * r * 0.72, y + uy * 4.6 + py * r * 0.72, r * 0.9, r * 0.32, deg - 16);
}
/** One part of a limb from (ax, ay) to (bx, by): round at both joints, narrowing from `ra` to `rb`, with a little more
 *  muscle in front or behind. `flat` cuts the far end straight, like the end of a sleeve. */
function limb(ax: number, ay: number, ra: number, bx: number, by: number, rb: number, front = 0, behind = 0, flat = false): string {
  'worklet';
  const dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy) || 1;
  const ux = dx / d, uy = dy / d, nx = uy, ny = -ux;
  const at = (k: number, side: number) => `${f(ax + dx * k + nx * side)} ${f(ay + dy * k + ny * side)}`;
  const end = flat ? `L${at(1, -rb)}` : `A${f(rb)} ${f(rb)} 0 0 1 ${at(1, -rb)}`;
  return `M${at(0, ra)}C${at(0.3, ra + front)} ${at(0.68, rb + (ra - rb) * 0.36 + front)} ${at(1, rb)}${end}C${at(0.68, -rb - (ra - rb) * 0.36 - behind * 0.7)} ${at(0.3, -ra - behind)} ${at(0, -ra)}A${f(ra)} ${f(ra)} 0 0 1 ${at(0, ra)}Z`;
}
const part = (a: number, b: number, k: number) => { 'worklet'; return a + (b - a) * k; };

function draw(from: PersonMove, to: PersonMove, swap: number, t: number, weight: boolean, air: number, hail: number): Drawn {
  'worklet';
  let p = poseAt(CLIPS[to], t);
  if (swap < 1) { const q = poseAt(CLIPS[from], t); p = p.map((v, i) => q[i] + (v - q[i]) * swap); }
  if (hail > 0) {
    // Up, an easy wave, and back down.
    const up = Math.max(0, Math.min(1, hail, 5 - hail));
    const e = up * up * (3 - 2 * up);
    p[4] += (54 + Math.sin((hail - 1) * Math.PI * 1.5) * 9 * e - p[4]) * e;
    p[5] += (-38 - p[5]) * e;
    p[3] -= 4 * e;
  }
  const lean = (p[2] * Math.PI) / 180;
  const hx = p[0], hy = p[1];
  // Effort shortens the trunk a little; breath lifts and fills it.
  const work = Math.max(0, Math.min(1, Math.abs(p[2] - 3) / 36));
  const tall = 1 - work * 0.045 + air * 0.008;
  const wide = 1.07 + work * 0.03 + air * 0.035;
  const torsoLen = BONES.torso * tall;
  const sx = hx + Math.sin(lean) * torsoLen, sy = hy - Math.cos(lean) * torsoLen;
  // A raised heel rolls over the toes, so the toes stay where they are.
  const heel = (p[12] * Math.PI) / 180;
  const ankle = BOX.ground - BOX.ankle;
  const rollX = TOES.x * (1 - Math.cos(heel)) + TOES.y * Math.sin(heel), rollY = TOES.y * (1 - Math.cos(heel)) - TOES.x * Math.sin(heel);
  const nfx = p[8] + rollX, nfy = ankle - p[9] + rollY, ffx = p[10] + rollX, ffy = ankle - p[11] + rollY;
  const nk = joint(hx, hy, nfx, nfy, BONES.thigh, BONES.shin, -1);
  const fk = joint(hx, hy, ffx, ffy, BONES.thigh, BONES.shin, -1);
  const na = joint(sx, sy + 6, sx + p[4], sy + p[5], BONES.upper, BONES.fore, 1);
  const fa = joint(sx, sy + 6, sx + p[6], sy + p[7], BONES.upper, BONES.fore, 1);
  const tilt = p[2] * 0.75 + p[3];
  const tr = (tilt * Math.PI) / 180, hs = Math.sin(tr), hc = Math.cos(tr);
  // The head sits a little ahead of the shoulders, on a neck you can see.
  const headX = sx + hs * 37 + hc * 3.4, headY = sy - hc * 37 + hs * 3.4 - air * 0.5;
  // The trunk is drawn around the hip–shoulder line: `along` from the hip up, `across` towards the front.
  const ux = Math.sin(lean), uy = -Math.cos(lean), vx = -uy, vy = ux;
  const P = (along: number, across: number) => `${f(hx + ux * along * tall + vx * across * wide)} ${f(hy + uy * along * tall + vy * across * wide)}`;
  const torso = `M${P(-10, -17.5)}C${P(6, -18.5)} ${P(20, -15.8)} ${P(34, -15.8)}C${P(50, -16)} ${P(58, -20)} ${P(70, -18.5)}C${P(80, -17)} ${P(86, -12)} ${P(91, -5.5)}L${P(89, 7.5)}C${P(84, 13)} ${P(78, 15.5)} ${P(70, 17.8)}C${P(61, 20)} ${P(52, 18.6)} ${P(42, 16.6)}C${P(28, 14.8)} ${P(10, 16.5)} ${P(-10, 18)}C${P(-14, 8)} ${P(-14, -8)} ${P(-10, -17.5)}Z`;
  const stripes: string[] = [];
  let guide = '';
  const back = [18.5, 17.6, 16.8, 16.2, 15.9], front = [18.9, 18.6, 18, 17.3, 16.7];
  for (let i = 0; i < 5; i += 1) {
    const at = LINES.from - i * LINES.step;
    const d = `M${P(at + 0.6, -back[i])}Q${P(at - 2.6, 0)} ${P(at + 0.6, front[i])}`;
    stripes.push(d);
    guide += d;
  }
  const way = (a: number[]) => { const dx = a[2] - a[0], dy = a[3] - a[1], d = Math.sqrt(dx * dx + dy * dy) || 1; return [dx / d, dy / d]; };
  const palms = CLIPS[to].palms;
  const nd = palms ? [0.12, -0.99] : way(na), fd = palms ? [0.12, -0.99] : way(fa);
  const ay = sy + 7;
  const arm = (a: number[], y: number, k: number) => limb(part(sx, a[0], 0.3), part(y, a[1], 0.3), 7.4 * k, a[0], a[1], 6 * k, 0.6, 0) + limb(a[0], a[1], 6 * k, a[2], a[3], 4.5 * k, 0.4, 1.2);
  const leg = (kx: number, ky: number, fx: number, fy: number, k: number) => limb(hx, hy, 16.6 * k, kx, ky, 10.4 * k, 1.6, 1) + limb(kx, ky, 10.4 * k, part(kx, fx, 0.86), part(ky, fy, 0.86), 7.4 * k, -0.4, 3.6, true);
  return {
    farSleeve: limb(sx + 1, sy + 7, 9.8, part(sx, fa[0], 0.56), part(sy + 6, fa[1], 0.56), 8.8, 0, 0, true),
    farArm: arm(fa, sy + 6, 0.94),
    farAnkle: `M${f(part(fk[0], ffx, 0.8))} ${f(part(fk[1], ffy, 0.8))}L${f(ffx)} ${f(ffy)}`,
    farLeg: leg(fk[0], fk[1], ffx, ffy, 0.95),
    torso, collar: `M${P(90, -6.5)}Q${P(85.5, 1)} ${P(88.4, 8.6)}`, hem: `M${P(-8.5, -17.6)}Q${P(-12, 0)} ${P(-8.5, 18)}`,
    neck: `M${P(80, -9)}C${P(90, -8.5)} ${f(headX - hc * 10 - hs * 4)} ${f(headY - hs * 10 + hc * 4)} ${f(headX - hc * 10)} ${f(headY - hs * 10)}L${f(headX + hc * 8 - hs * 14)} ${f(headY + hs * 8 + hc * 14)}C${f(headX + hc * 3 - hs * 20)} ${f(headY + hs * 3 + hc * 20)} ${P(92, 5)} ${P(82, 10)}Z`,
    nearAnkle: `M${f(part(nk[0], nfx, 0.8))} ${f(part(nk[1], nfy, 0.8))}L${f(nfx)} ${f(nfy)}`,
    nearLeg: leg(nk[0], nk[1], nfx, nfy, 1),
    sleeveEdge: limb(part(sx, na[0], 0.3), part(ay, na[1], 0.3), 11.6, part(sx, na[0], 0.6), part(ay, na[1], 0.6), 10.8, 0, 0, true),
    nearSleeve: limb(sx, ay, 11, part(sx, na[0], 0.57), part(ay, na[1], 0.57), 9.8, 0.4, 0.4, true),
    nearArm: arm(na, ay, 1),
    nearHand: hand(na[2], na[3], nd[0], nd[1], 6.2), farHand: hand(fa[2], fa[3], fd[0], fd[1], 5.9),
    weight: weight ? dumbbell(na[2] + nd[0] * 4, na[3] + nd[1] * 4) : 'M0 0', farWeight: weight ? dumbbell(fa[2] + fd[0] * 4 + 5, fa[3] + fd[1] * 4 - 2) : 'M0 0',
    guide, stripes, head: [headX, headY, tilt], nearShoe: [nfx, nfy, p[12]], farShoe: [ffx, ffy, p[12]],
  };
}

export type PersonProps = {
  move: PersonMove; size: number;
  /** Drive the pose yourself; without it the figure loops gently (or holds the end pose with reduced motion). */
  t?: SharedValue<number>;
  reduce: boolean; playing?: boolean; weight?: boolean; label?: string; style?: StyleProp<ViewStyle>; testID?: string;
  /** Coloured lines on the top, 0–5; the rest stay as pale stitching. A new one draws itself across. */
  bands?: number;
  /** 0–5: a hand goes up, waves and comes back down. */
  hail?: SharedValue<number>;
  /** A broader smile, up to the eyes. */
  happy?: boolean;
  /** Marks on the floor for where the feet go. */
  spots?: boolean;
  /** The soft shadow on level ground. Left out on a slope. */
  shade?: boolean;
};

export function Person({ move, size, t, reduce, playing = true, weight = false, label, style, testID, bands = 3, hail, happy = false, spots = false, shade = true }: PersonProps) {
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
        {shade ? <Ellipse cx={150} cy={BOX.ground + 2} rx={112} ry={9} fill={ink} opacity={0.13} /> : null}
        {spots ? <Ellipse cx={186} cy={BOX.ground + 2} rx={42} ry={9} fill={stripe.cream} /> : null}
        {spots ? <Ellipse cx={186} cy={BOX.ground + 2} rx={49} ry={12} stroke={stripe.ember} strokeWidth={2.4} strokeDasharray={[7, 7]} strokeLinecap="round" fill="none" /> : null}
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
        <Limb body={body} part="farArm" fill={c.skinFar} />
        <Limb body={body} part="farHand" fill={c.skinFar} />
        <Limb body={body} part="farSleeve" fill={c.topFar} />
        <Limb body={body} part="farAnkle" color={c.skinFar} width={9.5} />
        <Limb body={body} part="farLeg" fill={c.legsFar} />
      </Svg>
      <Shoe body={body} part="farShoe" k={k} color={c.shoeFar} />
      <Svg {...svg}><Limb body={body} part="nearAnkle" color={c.skin} width={10} /></Svg>
      <Shoe body={body} part="nearShoe" k={k} color={c.shoe} />
      <Svg {...svg}>
        <Limb body={body} part="nearLeg" fill={c.legs} />
        <Limb body={body} part="neck" fill={c.skinFar} />
        <Limb body={body} part="torso" fill={c.top} />
        <Limb body={body} part="guide" color={c.topFar} width={1.3} butt />
        {WORN.slice(0, bands).map((color, i) => <Stripe key={color} body={body} index={i} color={stripe[color]} still={!alive} />)}
        <Limb body={body} part="collar" color={c.topFar} width={2.4} butt />
        <Limb body={body} part="hem" color={c.topFar} width={1.8} butt />
      </Svg>
      <Head body={body} drive={drive} k={k} happy={happy} alive={alive} />
      <Svg {...svg}>
        <Limb body={body} part="nearArm" fill={c.skin} />
        <Limb body={body} part="sleeveEdge" fill={c.topFar} />
        <Limb body={body} part="nearSleeve" fill={c.top} />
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

/** A finished repetition: one more fine line, drawn across from back to front. */
function Stripe({ body, index, color, still }: { body: SharedValue<Drawn>; index: number; color: string; still: boolean }) {
  const [settled] = useState(still);
  const grow = useSharedValue(settled ? 1 : 0);
  useEffect(() => { if (!settled) grow.value = withDelay(70 * index, withTiming(1, { duration: 620, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never }), ReduceMotion.Never); }, [grow, settled, index]);
  const props = useAnimatedProps(() => ({ d: body.value.stripes[index], strokeWidth: grow.value > 0.02 ? LINES.wide : 0, strokeDashoffset: 44 * (1 - grow.value) }));
  return <APath animatedProps={props} stroke={color} strokeDasharray={[44, 88]} strokeLinecap="butt" fill="none" />;
}

/** Half the width of the head's own drawing, in body units. */
const HEAD = 31;
function Head({ body, drive, k, happy, alive }: { body: SharedValue<Drawn>; drive: SharedValue<number>; k: number; happy: boolean; alive: boolean }) {
  const blink = useSharedValue(0);
  useEffect(() => {
    if (!alive) { blink.value = 0; return undefined; }
    const shut = (wait: number) => withDelay(wait, withSequence(withTiming(1, { duration: 90, reduceMotion: ReduceMotion.Never }), withTiming(0, { duration: 150, reduceMotion: ReduceMotion.Never })), ReduceMotion.Never);
    blink.value = withRepeat(withSequence(shut(2100), shut(3900)), -1, false, undefined, ReduceMotion.Never);
    return () => cancelAnimation(blink);
  }, [alive, blink]);
  const box = HEAD * 2 * k;
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: (body.value.head[0] - HEAD) * k }, { translateY: (body.value.head[1] - HEAD) * k }, { rotate: `${body.value.head[2]}deg` }] }));
  const eye = useAnimatedProps(() => ({ ry: (happy ? 1.9 : 2.7) * (1 - blink.value * 0.86) }));
  // The smile warms a little as the movement opens up.
  const smile = useAnimatedProps(() => { const w = happy ? 1 : Math.max(0, Math.min(1, drive.value)) * 0.45; return { d: `M71.8 ${f(60.8 - w * 0.4)}C69 ${f(62 + w * 0.7)} ${f(65.4 - w)} ${f(62 + w * 0.5)} ${f(62.4 - w * 2.4)} ${f(60.6 - w * 2)}` }; });
  return (
    <Reanimated.View style={[ABS, { width: box, height: box }, motion]}>
      <Svg width={box} height={box} viewBox="0 0 92 92">
        <Path d="M33 30 L66 24 C69.6 29 71 33.5 70.4 38 C70.4 41.4 72.4 44.8 75.6 49.4 C77 51.6 75.8 53.6 72.4 54 C71.8 55.4 72.8 56.4 72.6 58.2 C72.4 59.6 71.6 60 72 61.6 C72.4 63.6 71.4 64.8 70.6 65.8 C70 67 70.8 69 69.8 71.6 C68.2 76 63 77.6 57.6 76.6 C49 75 41.6 70 38 62 C35 55 33 44 33 30Z" fill={c.skin} />
        <Path d="M66.6 27.4 C71.6 24.4 72.6 16 66 11.4 C59 5.6 47 4.6 37 7.4 C22 11.6 14 24 16 39 C17.2 48.6 21.4 56.4 27.4 61.4 C30 63.2 32.6 62 33.8 59 L36.6 52.6 C36.2 48.4 37.4 44.6 40.6 43 L46.4 43.4 C46.4 38.4 48.4 34.6 52.4 32.2 C57.4 29.6 62.6 29.8 66.6 27.4Z" fill={c.hair} />
        <Path d="M18.6 49 C24 50 31 47.6 37 45 C36.4 48 36.4 50.4 36.6 52.6 L33.8 59 C32.6 62 30 63.2 27.4 61.4 C23.4 58.4 20.4 54 18.6 49Z" fill={c.hairShade} />
        <Path d="M66 17.4 C58 13.4 47.6 14.4 39.6 20.6 C33.6 25.4 30.4 32 30.2 39 M52 10.4 C38 10.4 25.6 19 22.8 32.4 M62.4 24 C55 21.4 47.4 24.4 43.4 31 M47 43.4 C44.6 43.4 42 43 40.6 43" stroke={c.hairShade} strokeWidth={1.9} strokeLinecap="round" fill="none" />
        <Ellipse cx={40.6} cy={49.6} rx={4.8} ry={6.6} fill={c.skin} />
        <Path d="M39 46.4 C41.8 45 44 47.4 42.4 50.4" stroke={c.skinFar} strokeWidth={1.7} strokeLinecap="round" fill="none" />
        <Circle cx={40.2} cy={57.4} r={1.9} fill={stripe.gold} />
        <AEllipse animatedProps={eye} cx={63.4} cy={42.8} rx={2.1} fill={ink} />
        <Path d={happy ? 'M58.8 43 C60.8 40.2 64.8 39.8 67.8 41.6' : 'M58.8 42.2 C61 39.8 65 39.5 67.8 41.2'} stroke={ink} strokeWidth={1.9} strokeLinecap="round" fill="none" />
        {happy ? <Path d="M55.8 41.4 L53.4 40.4 M55.8 43.8 L53.4 44.4" stroke={c.skinFar} strokeWidth={1.3} strokeLinecap="round" fill="none" /> : null}
        <Path d={happy ? 'M57.4 34.4 C60.6 32 65 32 68 34' : 'M57.4 35.4 C60.6 33.2 65 33.2 68.2 34.8'} stroke={c.hairShade} strokeWidth={2.2} strokeLinecap="round" fill="none" />
        <Path d={happy ? 'M58.4 53 C56.6 55.6 56.8 58.4 58.4 60.8' : 'M60.6 54.4 C59.4 56.2 59.4 57.8 60.2 59.2'} stroke={c.skinFar} strokeWidth={1.5} strokeLinecap="round" fill="none" />
        <APath animatedProps={smile} stroke={face.mouth} strokeWidth={2.1} strokeLinecap="round" fill="none" />
      </Svg>
    </Reanimated.View>
  );
}

function Shoe({ body, part: which, k, color }: { body: SharedValue<Drawn>; part: 'nearShoe' | 'farShoe'; k: number; color: string }) {
  // Pivot at the ankle, so a heel raise rolls over the toes.
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: (body.value[which][0] - 40) * k }, { translateY: (body.value[which][1] - 40) * k }, { rotate: `${body.value[which][2]}deg` }] }));
  return (
    <Reanimated.View style={[ABS, { width: 80 * k, height: 80 * k }, motion]}>
      <Svg width={80 * k} height={80 * k} viewBox="0 0 80 80">
        <Path d="M31 36 C32 33.4 46 33.4 48 36 C51 41 59 43 66.5 45 C71 46.4 73 48.6 73.4 51.4 L28.6 51.4 C28 46 29 40.6 31 36Z" fill={color} />
        <Path d="M50.6 39.6 L54.4 36.8 M54.8 42 L58 39.4" stroke={c.sole} strokeWidth={1.7} strokeLinecap="round" />
        <Path d="M36 47 C42 46 47 43 49.4 39.6" stroke={c.shoeFar} strokeWidth={2} strokeLinecap="round" fill="none" />
        <Rect x={27.6} y={50.4} width={47} height={4.8} rx={2.4} fill={c.sole} />
      </Svg>
    </Reanimated.View>
  );
}
const ABS = { position: 'absolute', left: 0, top: 0 } as const;
