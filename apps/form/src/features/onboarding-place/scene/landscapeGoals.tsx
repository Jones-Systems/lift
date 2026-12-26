// What each hope adds to the view. Every one arrives, idles and leaves in its own way.
import { memo } from 'react';
import { useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { Circle, G, Path } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { drop, easeInOut, easeOut, Group, Holder, span, spring, Sprite, Unroll, useIdle, usePresence, Wash } from './landscapeParts';
import { boulder, curve, glint, ribbon, type Pt } from './landscapeShapes';
import { amount, time as T } from './landscapeTokens';
import { useStage, type Box } from './stage';

const FOOT = [0.5, 1] as const;
const skin = (p: Palette) => mix(p.wood, p.wallLight, 0.42);
const night = (p: Palette) => mix(p.leafDeep, p.shadow, 0.55);
const lampOf = (p: Palette) => mix(p.marigold, p.sun, 0.3);

/* ---------------- less pain: a smooth path and a place to sit ---------------- */

const WAY: Pt[] = [[196, 116], [172, 96], [132, 82], [116, 71], [142, 62], [158, 55], [147, 49], [138, 45]];
const WAY_SHAPE = ribbon(WAY, 24, 5, 0.34);
const WAY_EDGE = ribbon(WAY.map(([x, y]) => [x, y + 0.9] as const), 26, 6.4, 0.38);
const wayBox: Box = { x: 88, y: 41, w: 130, h: 78 };
const way = (p: Palette) => (
  <>
    <Wash d={WAY_EDGE} top={mix(p.meadowDeep, p.path, 0.15)} mid={[0.45, mix(p.meadowDeep, p.path, 0.3)]} bottom={p.meadow} fadeBottom={0} opacity={0.75} />
    <Wash d={WAY_SHAPE} top={mix(p.path, p.sun, 0.35)} mid={[0.4, p.path]} bottom={mix(p.path, p.meadow, 0.5)} fadeBottom={0} />
  </>
);
const benchBox: Box = { x: 164, y: 41, w: 32, h: 20 };
const bench = (p: Palette) => (
  <>
    <Path d="M166 58.6A14 2 0 0 1 194 58.6A14 2 0 0 1 166 58.6Z" fill={p.shadow} opacity={0.2} />
    <Path d="M169.4 46V58.4M190.6 46V58.4" stroke={mix(p.woodShade, p.shadow, 0.25)} strokeWidth={1.9} strokeLinecap="round" />
    <Path d="M167.4 44.4H192.6" stroke={mix(p.wood, p.sun, 0.18)} strokeWidth={2.7} strokeLinecap="round" />
    <Path d="M167.4 48.2H192.6" stroke={p.wood} strokeWidth={2.5} strokeLinecap="round" />
    <Path d="M166.4 53.2H193.6" stroke={mix(p.wood, p.sun, 0.3)} strokeWidth={3} strokeLinecap="round" />
  </>
);
export const LessPain = memo(function LessPain({ on }: { on: boolean }) {
  const { unit } = useStage();
  const { t, shown } = usePresence(on, T.goal['less-pain']);
  const u = useDerivedValue(() => easeInOut(span(t.value, 0, 0.82)));
  const sit = useAnimatedStyle(() => {
    const k = span(t.value, 0.68, 1);
    return { opacity: Math.min(1, k * 5), transform: [{ translateY: -Math.sin(Math.min(1, k * 1.25) * Math.PI) * 7 * unit }, { scaleY: spring(k) }, { scaleX: 0.7 + 0.3 * spring(k) }] };
  });
  if (!shown) return null;
  return <Group><Unroll box={wayBox} u={u}>{way}</Unroll><Sprite box={benchBox} pivot={FOOT} style={sit}>{bench}</Sprite></Group>;
});

/* ---------------- stronger: big stones, balanced ---------------- */

const CX = 330;
const STONES = [
  { w: 42, h: 15, x: 0, y: 66, seed: 4, lean: 0 }, { w: 32, h: 12.5, x: 1.6, y: 52, seed: 12, lean: -2 }, { w: 26, h: 14, x: -1.4, y: 40.4, seed: 23, lean: 2.5 },
  { w: 18, h: 9.5, x: 1.2, y: 27.4, seed: 31, lean: -3 }, { w: 12, h: 9.5, x: 0, y: 18.6, seed: 46, lean: 4 },
].map((q) => ({
  ...q, d: boulder(CX + q.x, q.y, q.w, q.h, q.seed), shine: glint(CX + q.x - q.w * 0.1, q.y - q.h * 0.76, q.w * 0.5, q.h * 0.17),
  box: { x: CX + q.x - q.w / 2 - 3, y: q.y - q.h - 3, w: q.w + 6, h: q.h + 6 } as Box,
}));
const cairnShade: Box = { x: CX - 30, y: 58, w: 62, h: 14 };
const shade = (p: Palette) => <Path d={`M${CX - 26} 65.6A28 4.6 0 0 1 ${CX + 30} 65.6A28 4.6 0 0 1 ${CX - 26} 65.6Z`} fill={mix(p.meadowDeep, p.shadow, 0.35)} opacity={0.42} />;
const Stone = memo(function Stone({ index, t }: { index: number; t: SharedValue<number> }) {
  const { unit } = useStage();
  const q = STONES[index];
  const style = useAnimatedStyle(() => {
    const k = span(t.value, index * 0.15, index * 0.15 + 0.4);
    const fall = drop(k);
    const wobble = Math.sin(span(k, 0.5, 1) * Math.PI * 3) * (1 - k) * 9;
    return { opacity: Math.min(1, k * 7), transform: [{ translateY: (fall - 1) * (96 - index * 6) * unit }, { rotate: `${q.lean + wobble + (1 - fall) * (index % 2 ? 16 : -16)}deg` }] };
  });
  return (
    <Sprite box={q.box} pivot={[0.5, 0.8]} style={style}>
      {(p) => <><Wash d={q.d} top={mix(p.stone, p.cloud, 0.22)} mid={[0.5, p.stone]} bottom={mix(p.stoneShade, p.shadow, 0.12)} /><Path d={q.shine} fill={mix(p.cloud, p.sun, 0.3)} opacity={0.5} />{index === 2 ? <Path d={`M${CX - 10} 35.6Q${CX - 2} 33.4 ${CX + 8} 35.4`} stroke={p.stoneShade} strokeWidth={0.8} fill="none" opacity={0.6} /> : null}</>}
    </Sprite>
  );
});
export const Stronger = memo(function Stronger({ on }: { on: boolean }) {
  const { t, shown } = usePresence(on, T.goal.stronger, 620);
  const ground = useAnimatedStyle(() => ({ opacity: span(t.value, 0.1, 0.24), transform: [{ scaleX: 0.5 + 0.5 * easeOut(span(t.value, 0.1, 0.3)) }] }));
  if (!shown) return null;
  return <Group><Sprite box={cairnShade} style={ground}>{shade}</Sprite>{STONES.map((_, i) => <Stone key={i} index={i} t={t} />)}</Group>;
});

/* ---------------- keep up with family: a kite over the lake ---------------- */

const HAND = [201.4, 27.4] as const;
const KITE = [98, -144] as const;
const stringBox: Box = { x: KITE[0], y: KITE[1], w: HAND[0] - KITE[0], h: HAND[1] - KITE[1] };
const string = (p: Palette) => <Path d={`M${HAND[0]} ${HAND[1]}Q172 -66 ${KITE[0]} ${KITE[1]}`} stroke={mix(p.cloud, p.wood, p.lamp > 0.5 ? 0.2 : 0.35)} strokeWidth={0.9} fill="none" opacity={0.85} />;
const kiteBox: Box = { x: KITE[0] - 18, y: KITE[1] - 20, w: 36, h: 40 };
const [kx, ky] = KITE;
const kite = (p: Palette) => (
  <G transform={`rotate(-24 ${kx} ${ky})`}>
    <Path d={`M${kx} ${ky - 17}L${kx + 12.5} ${ky - 3}L${kx} ${ky + 16}L${kx - 12.5} ${ky - 3}Z`} fill={p.coral} stroke={p.coral} strokeWidth={1.4} strokeLinejoin="round" />
    <Path d={`M${kx} ${ky - 17}L${kx + 12.5} ${ky - 3}H${kx}Z`} fill={p.marigold} /><Path d={`M${kx} ${ky + 16}L${kx - 12.5} ${ky - 3}H${kx}Z`} fill={mix(p.marigold, p.cloud, 0.55)} />
    <Path d={`M${kx} ${ky - 17}V${ky + 16}M${kx - 12.5} ${ky - 3}H${kx + 12.5}`} stroke={mix(p.clay, p.woodShade, 0.4)} strokeWidth={0.7} opacity={0.6} />
  </G>
);
const tailBox: Box = { x: kx - 6, y: ky + 12, w: 34, h: 46 };
const bow = (x: number, y: number, r: number) => `M${x} ${y}l${-4.2 * Math.cos(r)} ${-4.2 * Math.sin(r) - 1.6}v3.6ZM${x} ${y}l${4.2 * Math.cos(r)} ${4.2 * Math.sin(r) - 1.6}v3.6Z`;
const tail = (p: Palette) => (
  <>
    <Path d={`M${kx + 6.5} ${ky + 14.6}C${kx + 16} ${ky + 22} ${kx} ${ky + 32} ${kx + 10} ${ky + 40}C${kx + 15} ${ky + 44} ${kx + 13} ${ky + 50} ${kx + 18} ${ky + 53}`} stroke={p.coral} strokeWidth={1.1} fill="none" strokeLinecap="round" />
    <Path d={bow(kx + 10, ky + 22.6, 0.3) + bow(kx + 14.4, ky + 48, 0.2)} fill={p.marigold} /><Path d={bow(kx + 7.4, ky + 35.4, -0.3)} fill={p.teal} />
  </>
);

const adultBox: Box = { x: 196, y: 24, w: 24, h: 36 };
const adult = (p: Palette) => (
  <>
    <Path d="M199 58.4A9.5 1.7 0 0 1 218 58.4A9.5 1.7 0 0 1 199 58.4Z" fill={p.shadow} opacity={0.2} />
    <Path d="M206.4 47.4L205.4 58M210 47.4L211.4 58" stroke={night(p)} strokeWidth={3} strokeLinecap="round" />
    <Path d="M205.6 38.6L201.6 28.6" stroke={mix(p.teal, p.leafDeep, 0.35)} strokeWidth={2.7} strokeLinecap="round" />
    <Path d="M204.2 39.4C204.6 36.8 211.6 36.8 212 39.4C212.7 43 212.4 46.4 212 48.8C209.6 49.8 206.4 49.8 204.4 48.8C203.8 46 203.7 42.4 204.2 39.4Z" fill={p.teal} />
    <Path d="M211.4 40C213.2 43 214.4 45 216 46.6" stroke={mix(p.teal, p.leafDeep, 0.35)} strokeWidth={2.5} strokeLinecap="round" />
    <Circle cx={201.4} cy={28} r={1.5} fill={skin(p)} /><Circle cx={216.4} cy={47} r={1.4} fill={skin(p)} />
    <Circle cx={207.6} cy={32.6} r={3.7} fill={skin(p)} />
    <Path d="M204.6 30.4C205.4 27.4 211.6 27.2 211.9 31.6C212 34.6 210.8 36.4 209.4 36.6C210 34.4 209.8 32.6 208.6 31.2C207.4 31.8 205.8 31.6 204.6 30.4Z" fill={p.woodShade} />
  </>
);
const childBox: Box = { x: 216, y: 34, w: 22, h: 27 };
const child = (p: Palette) => (
  <>
    <Path d="M219.6 59.4A7 1.4 0 0 1 233.6 59.4A7 1.4 0 0 1 219.6 59.4Z" fill={p.shadow} opacity={0.2} />
    <Path d="M225.2 53.4L224.2 59M228.2 53.4L229.4 59" stroke={night(p)} strokeWidth={2.5} strokeLinecap="round" />
    <Path d="M224.4 47.4L219.6 40.6M229 47.4L233 42" stroke={mix(p.marigold, p.coral, 0.45)} strokeWidth={2.2} strokeLinecap="round" />
    <Path d="M223.4 47.8C223.8 45.8 229.4 45.8 229.8 47.8C230.4 50.4 230.6 52.6 230.8 54.6C228 55.6 225 55.6 222.4 54.6C222.6 52.4 223 50.2 223.4 47.8Z" fill={p.marigold} />
    <Circle cx={226.3} cy={42.4} r={3.4} fill={skin(p)} />
    <Path d="M223.2 41.2C223.6 37.8 229.8 37.8 229.9 42C230 44.4 229 45.4 228.4 45.6C228.6 43.8 228.2 42.4 227.2 41.4C226 41.9 224.4 41.8 223.2 41.2Z" fill={mix(p.woodShade, p.clay, 0.4)} />
  </>
);
export const Family = memo(function Family({ on }: { on: boolean }) {
  const { unit } = useStage();
  const { t, shown } = usePresence(on, T.goal['keep-up-family'], 700);
  const air = useIdle(T.kite, { on: shown });
  const up = useDerivedValue(() => easeOut(span(t.value, 0.24, 1)));
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${(air.value - 0.5) * 2 * amount.kiteSway + Math.sin(t.value * 12) * (1 - t.value) * 9}deg` }] }));
  const line = useAnimatedStyle(() => ({ opacity: Math.min(1, up.value * 6), transform: [{ scale: Math.max(0.001, up.value) }] }));
  const fly = useAnimatedStyle(() => ({
    opacity: Math.min(1, up.value * 8),
    transform: [
      { translateX: (1 - up.value) * (HAND[0] - KITE[0]) * unit }, { translateY: (1 - up.value) * (HAND[1] - KITE[1]) * unit },
      { scale: 0.45 + up.value * 0.55 }, { rotate: `${(0.5 - air.value) * 2 * amount.kiteTilt + (1 - up.value) * 40}deg` },
    ],
  }));
  const trailing = useAnimatedStyle(() => ({
    opacity: Math.min(1, up.value * 8),
    transform: [
      { translateX: (1 - up.value) * (HAND[0] - KITE[0]) * unit }, { translateY: (1 - up.value) * (HAND[1] - KITE[1]) * unit },
      { scale: 0.45 + up.value * 0.55 }, { rotate: `${(air.value - 0.5) * 26 + (1 - up.value) * 60}deg` },
    ],
  }));
  const walkOn = useAnimatedStyle(() => {
    const k = span(t.value, 0, 0.26);
    return { opacity: Math.min(1, k * 4), transform: [{ translateX: (1 - easeOut(k)) * 34 * unit }, { translateY: -Math.abs(Math.sin(k * Math.PI * 3)) * 2.4 * (1 - k * 0.5) * unit }] };
  });
  const skip = useAnimatedStyle(() => {
    const k = span(t.value, 0.1, 0.42);
    const cheer = Math.abs(Math.sin(span(t.value, 0.62, 0.98) * Math.PI * 2)) * 5;
    return { opacity: Math.min(1, k * 4), transform: [{ translateX: (1 - easeOut(k)) * 44 * unit }, { translateY: -(Math.abs(Math.sin(k * Math.PI * 4)) * 5 * (1 - k) + cheer) * unit }] };
  });
  if (!shown) return null;
  return (
    <Group>
      <Holder style={swing} around={HAND}>
        <Sprite box={stringBox} pivot={[1, 1]} style={line}>{string}</Sprite>
        <Sprite box={tailBox} pivot={[0.36, -0.25]} style={trailing}>{tail}</Sprite>
        <Sprite box={kiteBox} style={fly}>{kite}</Sprite>
      </Holder>
      <Sprite box={adultBox} pivot={FOOT} style={walkOn}>{adult}</Sprite>
      <Sprite box={childBox} pivot={FOOT} style={skip}>{child}</Sprite>
    </Group>
  );
});

/* ---------------- independent: steps up to your own front door ---------------- */

const CLIMB: Pt[] = [[100, 33], [97, 25.5], [92.5, 18.5], [87.5, 11.8], [82, 5.4], [76.5, -0.6], [71, -6.2], [66, -11.4], [61.4, -16.2], [57.4, -20.6], [54.2, -24.6]];
const steps = CLIMB.map(([x, y], i) => {
  const k = i / (CLIMB.length - 1);
  const w = 17 - k * 8.5;
  const h = 3.2 - k * 1.3;
  return { x, y, w, h, box: { x: x - w / 2 - 2, y: y - h - 2, w: w + 4, h: h * 2 + 5 } as Box };
});
const Step = memo(function Step({ index, t }: { index: number; t: SharedValue<number> }) {
  const q = steps[index];
  const style = useAnimatedStyle(() => {
    const k = span(t.value, index * 0.042, index * 0.042 + 0.13);
    return { opacity: Math.min(1, k * 4), transform: [{ scaleX: spring(k) }, { scaleY: 0.4 + 0.6 * spring(k) }] };
  });
  const top = `M${q.x - q.w / 2 + 1.4} ${q.y - q.h}H${q.x + q.w / 2 - 0.4}L${q.x + q.w / 2 + 0.4} ${q.y}H${q.x - q.w / 2}Z`;
  const front = `M${q.x - q.w / 2} ${q.y - 0.2}H${q.x + q.w / 2 + 0.4}V${q.y + q.h * 0.86}Q${q.x} ${q.y + q.h * 1.1} ${q.x - q.w / 2} ${q.y + q.h * 0.86}Z`;
  return <Sprite box={q.box} style={style}>{(p) => <><Path d={front} fill={mix(p.stoneShade, p.shadow, 0.12)} /><Path d={top} fill={mix(p.stone, p.cloud, 0.45)} stroke={mix(p.stone, p.cloud, 0.45)} strokeWidth={0.6} strokeLinejoin="round" /></>}</Sprite>;
});
const RAIL: Pt[] = steps.filter((_, i) => i % 2 === 0).map((q, i) => [q.x + q.w / 2 + 1.6, q.y - 13 + i * 1.1]);
const posts = steps.filter((_, i) => i % 2 === 0).map((q, i) => `M${q.x + q.w / 2 + 1.6} ${q.y + 0.6}V${q.y - 13 + i * 1.1}`).join('');
const railBox: Box = { x: 52, y: -40, w: 64, h: 78 };
const rail = (p: Palette) => (
  <>
    <Path d={posts} stroke={mix(p.woodShade, p.shadow, 0.1)} strokeWidth={1.5} strokeLinecap="round" />
    <Path d={curve(RAIL)} stroke={mix(p.wood, p.sun, 0.22)} strokeWidth={2.1} strokeLinecap="round" fill="none" />
  </>
);
const houseBox: Box = { x: 20, y: -76, w: 46, h: 52 };
const DOOR = { x: 49, y: -40, w: 8.4, h: 14.4 };
const doorHole = `M${DOOR.x} ${DOOR.y + DOOR.h}V${DOOR.y + 2.4}Q${DOOR.x + DOOR.w / 2} ${DOOR.y - 1.6} ${DOOR.x + DOOR.w} ${DOOR.y + 2.4}V${DOOR.y + DOOR.h}Z`;
const house = (p: Palette) => (
  <>
    <Path d="M52.5 -70.5H57V-58H52.5Z" fill={mix(p.clay, p.stoneShade, 0.35)} />
    <Path d="M26.6 -25.4V-46H60.6V-25.4Q44 -23.6 26.6 -25.4Z" fill={p.wallLight} />
    <Path d="M26.6 -46H60.6V-41.6H26.6Z" fill={p.wallShade} opacity={0.7} />
    <Path d="M22.6 -44.6L32.4 -62.4Q33 -63.4 34.4 -63.4H52.8Q54.2 -63.4 54.8 -62.4L64.6 -44.6Q65.2 -43.2 63.4 -43.2H23.8Q22 -43.2 22.6 -44.6Z" fill={p.clay} />
    <Path d="M32.4 -62.4Q33 -63.4 34.4 -63.4H52.8Q54.2 -63.4 54.8 -62.4L57.4 -57.6H29.8Z" fill={mix(p.clay, p.sun, 0.22)} />
    <Path d="M31 -38.6H43V-29.8H31Z" fill={mix(p.wood, p.wallLight, 0.15)} />
    <Path d="M32.2 -37.6H36.4V-30.8H32.2ZM37.6 -37.6H41.8V-30.8H37.6Z" fill={mix(mix(p.lake, p.cloud, 0.35), lampOf(p), p.lamp)} />
    <Path d={doorHole} fill={lampOf(p)} />
    <Path d="M30.4 -28.6H43.6" stroke={p.leaf} strokeWidth={2.6} strokeLinecap="round" /><Path d="M32.4 -30h0.1M37 -30.2h0.1M41.4 -30h0.1" stroke={p.flower} strokeWidth={2.2} strokeLinecap="round" />
  </>
);
const doorBox: Box = { x: DOOR.x, y: DOOR.y - 1, w: DOOR.w, h: DOOR.h + 1 };
const door = (p: Palette) => <><Path d={doorHole} fill={p.teal} /><Circle cx={DOOR.x + DOOR.w - 1.9} cy={DOOR.y + 8.6} r={0.8} fill={p.marigold} /></>;
const glowBox: Box = { x: 26, y: -58, w: 62, h: 52 };
const doorGlow = (p: Palette) => (
  <>
    <Circle cx={53.2} cy={-32} r={21} fill={lampOf(p)} opacity={0.1 + p.lamp * 0.1} /><Circle cx={53.2} cy={-32} r={13} fill={lampOf(p)} opacity={0.14 + p.lamp * 0.12} />
    <Path d="M49.4 -25.4H57.2L66 -13.6Q58 -10.6 49 -13.6Z" fill={lampOf(p)} opacity={0.3 + p.lamp * 0.14} />
  </>
);
export const Independent = memo(function Independent({ on }: { on: boolean }) {
  const { t, shown } = usePresence(on, T.goal.independent, 620);
  const railUp = useDerivedValue(() => easeInOut(span(t.value, 0.3, 0.6)));
  const build = useAnimatedStyle(() => {
    const k = span(t.value, 0.48, 0.74);
    return { opacity: Math.min(1, k * 6), transform: [{ scaleY: spring(k) }, { scaleX: 1.16 - 0.16 * easeOut(k) }] };
  });
  const open = useAnimatedStyle(() => {
    const k = span(t.value, 0.48, 0.74);
    return { opacity: k < 0.9 ? 0 : 1, transform: [{ perspective: 300 }, { scaleX: 1 - 0.7 * easeInOut(span(t.value, 0.78, 0.96)) }, { skewY: `${-10 * easeInOut(span(t.value, 0.78, 0.96))}deg` }] };
  });
  const light = useAnimatedStyle(() => ({ opacity: easeOut(span(t.value, 0.82, 1)) }));
  if (!shown) return null;
  return (
    <Group depth={0.85}>
      <Sprite box={houseBox} pivot={[0.5, 0.97]} style={build}>{house}</Sprite>
      <Sprite box={doorBox} pivot={[0, 1]} style={open}>{door}</Sprite>
      <Sprite box={glowBox} style={light}>{doorGlow}</Sprite>
      {steps.map((_, i) => <Step key={i} index={i} t={t} />)}
      <Unroll box={railBox} u={railUp}>{rail}</Unroll>
    </Group>
  );
});
