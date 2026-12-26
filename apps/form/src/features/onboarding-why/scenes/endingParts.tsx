// Paper machinery shared by the last four pictures: a stand that folds up as one piece while its own parts keep
// moving inside it, and the easing the mechanisms are built from.
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { useBook, useUnit, type Pose } from '../kit';
import type { GoalId } from '../model';
import { move, paint as c } from '../tokens';

/** A pose that can also turn like a page (`ry`) or fold like a flap (`rx`). */
export type LivePose = Pose & { ry?: number; rx?: number };
export type PoseFn = (a: number, b: number) => LivePose;

const Box = createContext({ w: 1, h: 1 });

/** One folding stand on the design canvas. Its children are layers: `Ink` for drawings, `Live` for moving parts. */
export function Stand({ x, y, w, h, order = 0, hinge = 'bottom', children }: {
  x: number; y: number; w: number; h: number; order?: number; hinge?: 'bottom' | 'top' | 'none'; children: ReactNode;
}) {
  const k = useUnit();
  const { reduce } = useBook();
  const still = reduce || hinge === 'none';
  const up = useSharedValue(still ? 1 : 0);
  useEffect(() => { up.value = still ? 1 : withDelay(order * move.popStep, withSpring(1, move.pop)); }, [still, order, up]);
  const fold = useAnimatedStyle(() => ({ transform: [{ perspective: move.perspective }, { rotateX: `${(1 - up.value) * (hinge === 'top' ? -88 : 88)}deg` }] }));
  const box = useMemo(() => ({ w, h }), [w, h]);
  return (
    <Reanimated.View pointerEvents="none" style={[s.abs, { left: x * k, top: y * k, width: w * k, height: h * k, transformOrigin: hinge === 'top' ? 'top' : 'bottom' }, fold]}>
      <Box.Provider value={box}>{children}</Box.Provider>
    </Reanimated.View>
  );
}

/** A drawing that fills its stand. Shapes may run past the edges. */
export function Ink({ children }: { children: ReactNode }) {
  const { w, h } = useContext(Box);
  const k = useUnit();
  return <Svg width={w * k} height={h * k} viewBox={`0 0 ${w} ${h}`} style={[s.abs, s.visible]}>{children}</Svg>;
}

/** A part of a stand moved by one or two shared values. `origin` is its pivot in the stand's own units. */
export function Live({ a, b, pose, origin, children }: { a: SharedValue<number>; b?: SharedValue<number>; pose: PoseFn; origin: readonly [number, number]; children: ReactNode }) {
  const k = useUnit();
  const none = useSharedValue(0);
  const other = b ?? none;
  const style = useAnimatedStyle(() => {
    const q = pose(a.value, other.value);
    return {
      opacity: q.o ?? 1,
      transform: [
        { perspective: move.perspective }, { translateX: (q.x ?? 0) * k }, { translateY: (q.y ?? 0) * k },
        { rotate: `${q.r ?? 0}deg` }, { rotateY: `${q.ry ?? 0}deg` }, { rotateX: `${q.rx ?? 0}deg` },
        { scaleX: q.sx ?? q.s ?? 1 }, { scaleY: q.sy ?? q.s ?? 1 },
      ],
    };
  });
  return <Reanimated.View pointerEvents="none" style={[s.fill, { transformOrigin: `${origin[0] * k}px ${origin[1] * k}px` }, style]}>{children}</Reanimated.View>;
}

/** 0 before `from`, 1 after `to`, eased between. */
export function span(p: number, from: number, to: number): number {
  'worklet';
  const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
/** A knock that rings out after `at`: the wobble left behind when a piece lands. */
export function ring(p: number, at: number, turns = 1, fade = 4): number {
  'worklet';
  if (p <= at) return 0;
  const t = (p - at) / Math.max(0.001, 1 - at);
  return Math.sin(t * Math.PI * 2 * turns) * Math.exp(-t * fade) * (1 - t);
}
/** Rises past its mark and comes back: paper springing out of a fold. */
export function spring(p: number, from: number, to: number): number {
  'worklet';
  const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
  return t === 0 ? 0 : t === 1 ? 1 : 1 - Math.pow(2, -9 * t) * Math.cos(t * Math.PI * 2.4);
}

/* ---------------- the six goals, drawn large ---------------- */

const lineOf = (stroke: string, width: number) => ({ stroke, strokeWidth: width, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' });

/** One object per goal in a 120 x 120 box, standing on y = 120. */
export const HERO: Readonly<Record<GoalId, ReactNode>> = {
  stairs: (
    <>
      <Path d="M14 96V52M36 78V34M58 60V16M80 42V-2M102 24V-20" {...lineOf(c.ink, 2.2)} /><Path d="M25 88V44M47 70V26M69 52V8M91 34V-10" {...lineOf(c.ink, 1.6)} />
      <Path d="M8 58L108 -24" {...lineOf(c.woodDeep, 5)} /><Path d="M5 120V48H11V120Z" fill={c.woodDeep} /><Circle cx={8} cy={46} r={4.4} fill={c.woodDeep} />
      <Path d="M3 120V102H25V84H47V66H69V48H91V30H117V120Z" fill="#f7ead2" /><Path d="M25 120V102H47V84H69V66H91V48H117V120Z" fill="#ead6b4" />
      <Path d="M1 98H27V103H1ZM23 80H49V85H23ZM45 62H71V67H45ZM67 44H93V49H67ZM89 26H119V31H89Z" fill={c.woodDeep} />
      <Path d="M3 103H25V106H3ZM25 85H47V88H25ZM47 67H69V70H47ZM69 49H91V52H69ZM91 31H117V34H91Z" fill={c.shadow} />
      <Path d="M31 115V108H45V115ZM53 115V90H65V115ZM75 115V72H87V115ZM97 115V54H111V115Z" fill="#dcc49c" /><Path d="M31 108H45V109.6H31ZM53 90H65V91.6H53ZM75 72H87V73.6H75ZM97 54H111V55.6H97Z" fill={c.shadow} />
    </>
  ),
  bags: (
    <>
      <Path d="M28 48Q16 20 22 -2 34 6 38 44ZM38 46Q34 14 44 -8 54 10 48 46Z" fill={c.leafDeep} /><Path d="M34 44Q26 20 24 4M44 44Q42 14 45 0" {...lineOf(c.leaf, 1.8)} />
      <Path d="M72 50L88 0Q93 -10 101 -6 107 -2 103 7L88 52Z" fill={c.wood} /><Path d="M84 22L93 20M88 10L97 8M80 34L89 32" {...lineOf('#ecd3a6', 2.6)} />
      <Path d="M50 48V28Q50 24 54 24H64Q68 24 68 28V48Z" fill={c.blueDeep} /><Path d="M53 14H65V26H53Z" fill={c.marigoldDeep} />
      <Path d="M38 50C38 14 80 14 80 50" {...lineOf('#7d5530', 4)} />
      <Path d="M14 44H104L100 120H18Z" fill="#ecdcb9" /><Path d="M88 44H104L100 120H86Z" fill={c.shadowSoft} /><Path d="M14 44H104L103.7 49H14.300Z" fill="#dcc798" />
      <Path d="M16 76H102.300L101.7 88H16.700Z" fill={c.blueDeep} /><Path d="M15.9 71H102.600L102.5 73H16Z" fill={c.blueDeep} />
      <Path d="M35 44H41V56H35ZM77 44H83V56H77Z" fill="#7d5530" />
    </>
  ),
  chair: (
    <>
      <Path d="M26 120V-4Q26 -8 29 -8T32 -4V120ZM88 120V-4Q88 -8 91 -8T94 -4V120Z" fill={c.woodDeep} />
      <Path d="M31 4Q60 -4 89 4V14Q60 6 31 14ZM31 22Q60 14 89 22V32Q60 24 31 32ZM31 40Q60 32 89 40V50Q60 42 31 50Z" fill={c.wood} /><Path d="M31 12.500Q60 4.5 89 12.500V14Q60 6 31 14ZM31 30.500Q60 22.5 89 30.500V32Q60 24 31 32ZM31 48.500Q60 40.5 89 48.500V50Q60 42 31 50Z" fill={c.shadow} />
      <Path d="M22 64H98L104 78H16Z" fill={c.blueDeep} /><Path d="M22 64H98L99.5 67H20.500Z" fill={c.blue} /><Path d="M16 78H104V84Q104 86 102 86H18Q16 86 16 84Z" fill={c.wood} /><Path d="M16 83H104V86H16Z" fill={c.shadow} />
      <Path d="M18 86H25L23 120H17ZM95 86H102L103 120H97Z" fill={c.wood} /><Path d="M23 102H97V106H23Z" fill={c.wood} /><Path d="M32 94H88V97H32Z" fill={c.woodDeep} />
    </>
  ),
  steady: (
    <>
      <Ellipse cx={60} cy={107} rx={46} ry={13} fill="#5f7d86" /><Path d="M20 103Q44 94 88 98" {...lineOf('#7e99a0', 2.4)} />
      <Path d="M22 84Q26 72 58 72T96 84Q94 96 60 96T22 84Z" fill="#d9cdb6" /><Path d="M30 90Q60 96 92 88 88 96 60 96 36 96 30 90Z" fill={c.shadowSoft} /><Path d="M34 79Q54 74 74 76" {...lineOf('#efe6d3', 2.4)} />
      <Path d="M34 61Q38 51 62 51T88 62Q86 72 60 72T34 61Z" fill={c.clay} /><Path d="M40 67Q62 72 86 65 82 72 60 72 44 72 40 67Z" fill={c.shadow} />
      <Path d="M40 41Q44 32 62 32T80 42Q78 51 60 51T40 41Z" fill="#8fae98" /><Path d="M46 38Q56 34 68 35" {...lineOf('#b6cdbb', 2)} />
      <Path d="M48 24Q50 14 60 14T73 24Q72 32 60 32T48 24Z" fill="#ecdcb9" /><Path d="M52 29Q62 32 72 27 69 32 60 32 54 32 52 29Z" fill={c.shadowSoft} />
    </>
  ),
  people: (
    <>
      <Path d="M94 38H110V112Q110 120 102 120T94 112Z" fill={c.tealDeep} /><Path d="M94 60H110V66H94Z" fill="#ecdcb9" /><Path d="M93 24H111V40H93Z" fill="#c9d3cf" /><Path d="M105 38H110V112Q110 118 105 120Z" fill={c.shadow} />
      <Path d="M22 62C22 14 82 14 82 62" {...lineOf(c.woodDeep, 5)} />
      <Path d="M6 58H98L92 114Q91 120 85 120H19Q13 120 12 114Z" fill={c.wood} />
      <Path d="M8.5 74H95.500M10 88H94M11.5 102H92.5" {...lineOf(c.woodDeep, 1.8)} /><Path d="M22 60L26 119M36 60L38 119M52 60V119M68 60L66 119M82 60L78 119" {...lineOf('#b1824c', 1.8)} />
      <Path d="M4 54H100V62H4Z" fill={c.woodDeep} />
      <Path d="M40 52Q64 44 90 52L86 94Q74 90 62 96L44 92Z" fill={c.blueDeep} /><Path d="M54 49L56 94M72 48L71 92M42 64L88 63M43 78L87 77" {...lineOf('#c9d9df', 2.2)} />
    </>
  ),
  stronger: (
    <>
      <Path d="M28 28Q28 20 36 20H84Q92 20 92 28V32Q102 36 102 48V108Q102 120 90 120H30Q18 120 18 108V48Q18 36 28 32Z" fill="#e7efe9" />
      <Path d="M22 50Q40 45 60 49T98 47V107Q98 116 89 116H31Q22 116 22 107Z" fill="#d98a4b" /><Path d="M34 58Q50 52 58 66 50 78 36 72ZM64 60Q84 54 90 70 76 80 64 74ZM36 98Q52 92 60 104 48 114 34 108ZM68 100Q86 94 92 106 82 114 68 110Z" fill="#eba968" />
      <Path d="M88 34Q102 36 102 48V108Q102 120 90 120H86Q94 116 94 106V48Q94 38 88 34Z" fill={c.shadowSoft} /><Path d="M27 44V74" {...lineOf(c.white, 3)} />
      <Path d="M34 78H86V96H34Z" fill={c.cream} /><Path d="M40 84H80M46 90H74" {...lineOf(c.inkSoft, 1.8)} />
      <Path d="M24 10Q24 4 30 4H90Q96 4 96 10V22H24Z" fill="#e7efe9" /><Path d="M22 18H98V25H22Z" fill={c.rust} /><Path d="M20 12H26V44H20M100 12H94V44H100" {...lineOf('#8b9896', 2.4)} />
    </>
  ),
};

/* ---------------- the last card ---------------- */

const CARD = { w: 350, h: 176, west: 90, east: 260, high: 12, foot: 160 } as const;
const LEAF = (CARD.east - CARD.west) / 2;
const RAYS = [{ r: 74, fill: '#fff0c4' }, { r: 54, fill: '#ffe39d' }, { r: 35, fill: '#ffd05e' }] as const;

/** One half of the front. Its cover shows while it is shut, and its printed inside once it has swung past the edge. */
function Leaf({ p, right }: { p: SharedValue<number>; right?: boolean }) {
  const side = right ? 1 : -1;
  const hinge = right ? CARD.east : CARD.west;
  const { high, foot } = CARD;
  const turn = (x: number) => hinge - side * x;
  return (
    <>
      <Live a={p} origin={[hinge, foot]} pose={(v) => { 'worklet'; const t = spring(v, 0.08, 0.62); return { ry: side * 146 * t, o: 146 * t < 90 ? 1 : 0 }; }}>
        <Ink>
          <Path d={`M${turn(0)} ${high}H${turn(LEAF)}V${foot}H${turn(0)}Z`} fill={c.tealDeep} />
          <Path d={`M${turn(LEAF)} ${high + 9}H${turn(10)}V${foot - 9}H${turn(LEAF)}`} fill="none" stroke={c.marigold} strokeWidth={1.4} /><Path d={`M${turn(LEAF)} ${high + 13}H${turn(14)}V${foot - 13}H${turn(LEAF)}`} fill="none" stroke={c.marigold} strokeWidth={0.7} />
          <Path d={`M${turn(LEAF)} 66A20 20 0 0 ${right ? 0 : 1} ${turn(LEAF)} 106Z`} transform={`rotate(180 ${turn(LEAF)} 86)`} fill={c.marigold} />
        </Ink>
      </Live>
      <Live a={p} origin={[hinge, foot]} pose={(v) => { 'worklet'; const t = spring(v, 0.08, 0.62); return { ry: side * (146 * t - 180), o: 146 * t < 90 ? 0 : 1 }; }}>
        <Ink>
          <Path d={`M${hinge} ${high}H${hinge + side * LEAF}V${foot}H${hinge}Z`} fill="#fbe3b8" />
          <Path d={`M${hinge} 116Q${hinge + side * 40} 92 ${hinge + side * LEAF} 108V${foot}H${hinge}Z`} fill="#a9cdb4" /><Path d={`M${hinge} 132Q${hinge + side * 50} 124 ${hinge + side * LEAF} 134V${foot}H${hinge}Z`} fill="#7fb09a" />
          <Path d={`M${hinge} ${high}H${hinge + side * 14}V${foot}H${hinge}Z`} fill={c.shadowSoft} />
        </Ink>
      </Live>
    </>
  );
}

/** The end of the book: a card that opens to morning light, with what the person chose standing in front of it. */
export function MorningCard({ goals, width }: { goals: readonly GoalId[]; width: number }) {
  const { reduce } = useBook();
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { p.value = reduce ? 1 : withDelay(move.popStep, withTiming(1, { duration: move.demo, easing: Easing.inOut(Easing.quad) })); }, [reduce, p]);
  const scale = Math.min(1, width / CARD.w);
  const [hero = 'stronger', second, third] = goals;
  const { high, foot, west: left, east: right } = CARD;
  const stands = [{ id: second, x: 66, y: 170, size: 66, from: 0.56 }, { id: third, x: 284, y: 170, size: 66, from: 0.62 }, { id: hero, x: 175, y: 174, size: 96, from: 0.46 }] as const;
  return (
    <View style={[s.card, { width, height: CARD.h * scale }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="why-celebration">
      <View style={[s.cardArt, { width: CARD.w, height: CARD.h, left: (width - CARD.w * scale) / 2, transform: [{ scale }] }]}>
        <Stand x={0} y={0} w={CARD.w} h={CARD.h} hinge="none">
          {/* Light on the page, wider as the card opens. */}
          <Live a={p} origin={[175, foot]} pose={(v) => { 'worklet'; const t = span(v, 0.2, 0.9); return { sx: 0.5 + 0.5 * t, o: 0.2 + 0.8 * t }; }}><Ink><Ellipse cx={175} cy={foot + 4} rx={172} ry={13} fill="#ffe3a0" /></Ink></Live>
          <Live a={p} origin={[175, foot]} pose={(v) => { 'worklet'; return { sx: 0.54 + 0.46 * span(v, 0.1, 0.6) }; }}><Ink><Ellipse cx={175} cy={foot + 1} rx={158} ry={5} fill={c.shadow} /></Ink></Live>
          <Ink><Path d={`M${left} ${high}H${right}V${foot}H${left}Z`} fill="#fdebc6" /></Ink>
          <View style={[s.cardWindow, { left, top: high, width: right - left, height: foot - high }]}>
            <Stand x={0} y={0} w={right - left} h={foot - high} hinge="none">
              {RAYS.map((ray, i) => (
                <Live key={ray.r} a={p} origin={[LEAF, 100]} pose={(v) => { 'worklet'; const t = span(v, 0.24 + i * 0.05, 0.86 + i * 0.05); return { y: 66 * (1 - t), s: 0.7 + 0.3 * t }; }}><Ink><Circle cx={LEAF} cy={62} r={ray.r} fill={ray.fill} /></Ink></Live>
              ))}
              {[{ d: 'M-6 104Q40 74 86 92T176 84V170H-6Z', fill: '#a9cdb4', from: 0.2 }, { d: 'M-6 122Q50 100 104 114T176 108V170H-6Z', fill: '#7fb09a', from: 0.28 }, { d: 'M-6 138Q70 118 176 134V170H-6Z', fill: c.tealDeep, from: 0.36 }].map((hill) => (
                <Live key={hill.d} a={p} origin={[LEAF, 148]} pose={(v) => { 'worklet'; return { y: 58 * (1 - spring(v, hill.from, hill.from + 0.44)) }; }}><Ink><Path d={hill.d} fill={c.shadowSoft} transform="translate(0 -3)" /><Path d={hill.d} fill={hill.fill} /></Ink></Live>
              ))}
            </Stand>
          </View>
          <Leaf p={p} /><Leaf p={p} right />
          {stands.map(({ id, x, y, size, from }) => id ? (
            <Live key={id} a={p} origin={[x, y]} pose={(v) => { 'worklet'; const t = spring(v, from, from + 0.36); return { rx: 88 * (1 - t), o: t > 0.01 ? 1 : 0 }; }}>
              <Ink><Ellipse cx={x} cy={y} rx={size * 0.46} ry={3} fill={c.shadow} /><G transform={`translate(${x - size / 2} ${y - size}) scale(${size / 120})`}>{HERO[id]}</G></Ink>
            </Live>
          ) : null)}
        </Stand>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  abs: { position: 'absolute' },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  visible: { overflow: 'visible' },
  card: { alignSelf: 'center' },
  cardArt: { position: 'absolute', transformOrigin: 'top left' },
  cardWindow: { position: 'absolute', overflow: 'hidden' },
});
