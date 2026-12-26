// The things that arrive in the place: equipment, and a kindness for each area to go easy on.
import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';
import type { GearId, InjuryArea, Place } from '../model';
import { mix } from '../paletteTokens';
import { motion as M } from '../tokens';
import { AREA_ART, BELL_ART, BUNDLE, BUNDLE_ART, GEAR_ART, HANDLE, ICONS, LUMBAR, MAT, MAT_ART, ROLL_ART, SLIPPER, STEAM, type Art } from './gearArt';
import { arrive, LASTS, LEAVES, type Arrival } from './gearMotion';
import { PaperTag } from './gearTag';
import { blow, Drawing, FloorWorld, gust, placed, useAir, useGust } from './roomsKit';
import { Timed, useStage, type Box } from './stage';

export type GearProps = {
  place: Place | null;
  gear: readonly GearId[];
  /** Each area adds one kind object (a cushion for knees, a warm cup for "something else"), or [] for none. */
  areas: readonly InjuryArea[];
  /** Where the mat is: rolled up by the wall, out on the floor (`true` means the same), or put away on its shelf. */
  mat: boolean | 'rolled' | 'out' | 'shelf';
  /** Words on the paper tag tied to the weights, such as "12 lb". */
  tag?: string | null;
  /** A small bell stands ready for a nudge. */
  bell?: boolean;
  /** The same counter the rooms get: each time it goes up, one gust moves what hangs here too. */
  breeze?: number;
};

type Spot = readonly [number, number];
/** Where each thing stands: x, and the y of its foot or hook. The middle (135..255) is kept free for a person. */
const GEAR_AT: Readonly<Record<Place, Partial<Record<GearId, Spot>>>> = {
  home: { chair: [38, 20], kettlebell: [98, 32], barbell: [60, 82], bands: [1, -154], bench: [330, 26], dumbbells: [343, 77] },
  outside: { bench: [320, 30], bands: [36, -196], dumbbells: [62, 78], kettlebell: [100, 36] },
  gym: { bench: [66, 32], barbell: [60, 84], machines: [343, 6], kettlebell: [298, 38], dumbbells: [343, 78], bands: [17, -212] },
};
const AREA_AT: Readonly<Record<Place, Record<InjuryArea, Spot>>> = {
  home: { neck: [150, -61], shoulder: [384, -168], 'upper-back': [298, 8], 'lower-back': [118, -61], 'elbow-wrist': [224, -61], hip: [122, 12], knee: [288, 86], 'ankle-foot': [288, 53], other: [258, -61] },
  outside: { neck: [44, -39], shoulder: [352, -196], 'upper-back': [252, 12], 'lower-back': [84, -39], 'elbow-wrist': [350, -39], hip: [124, 14], knee: [290, 88], 'ankle-foot': [298, 56], other: [324, -39] },
  gym: { neck: [105, -64], shoulder: [44, -212], 'upper-back': [142, 10], 'lower-back': [138, -64], 'elbow-wrist': [252, -64], hip: [258, 12], knee: [288, 88], 'ankle-foot': [282, 66], other: [285, -64] },
};
const GEAR_WAY: Readonly<Record<GearId, Arrival>> = {
  chair: 'slide', bench: 'tip', bands: 'swing', dumbbells: 'lay', kettlebell: 'lower', barbell: 'rack', machines: 'rise',
};
const AREA_WAY: Readonly<Record<InjuryArea, Arrival>> = {
  neck: 'unfold', shoulder: 'drape', 'upper-back': 'stand', 'lower-back': 'roll', 'elbow-wrist': 'tuck', hip: 'carry', knee: 'cushion', 'ankle-foot': 'pair', other: 'set-down',
};
/** Things that hang sway a little in the air. */
const HUNG: readonly string[] = ['bands', 'shoulder'];

type Item = { key: string; id: GearId | InjuryArea; art: Art; at: Spot; way: Arrival; shadow: boolean };

function itemsFor({ place, gear, areas }: GearProps): Item[] {
  if (!place) return [];
  const list: Item[] = [];
  for (const id of gear) {
    const at = GEAR_AT[place][id];
    if (at) list.push({ key: `${place}:${id}`, id, art: GEAR_ART[id], at, way: GEAR_WAY[id], shadow: !HUNG.includes(id) });
  }
  for (const id of areas) {
    const seat = GEAR_AT[place].chair;
    // A cushion for the small of the back sits on the chair when there is one.
    if (id === 'lower-back' && seat && gear.includes('chair')) list.push({ key: `${place}:lumbar`, id, art: LUMBAR, at: [seat[0] + 5, seat[1] - 48], way: 'tuck', shadow: false });
    else list.push({ key: `${place}:${id}`, id, art: AREA_ART[id], at: AREA_AT[place][id], way: AREA_WAY[id], shadow: AREA_AT[place][id][1] > 0 });
  }
  return list;
}

/** The weights a paper tag can be tied to, first choice first, and where its string is tied, from the foot of each. */
const WEIGHTS = ['dumbbells', 'kettlebell', 'barbell', 'machines'] as const;
const TIED: Readonly<Record<(typeof WEIGHTS)[number], Spot>> = { dumbbells: [-6, -12], kettlebell: [0, -37], barbell: [0, -23], machines: [-22, -120] };
type MatAt = 'rolled' | 'out' | 'shelf';

const depthOf = (i: Item) => (i.art === LUMBAR ? 21 : i.at[1]);

export const Gear = memo(function Gear(props: GearProps) {
  const { calm } = useStage();
  const now = itemsFor(props);
  const [shown, setShown] = useState<readonly Item[]>(now);
  const [settled, setSettled] = useState(false);
  useEffect(() => setSettled(true), []);
  // When a whole place goes up, its things wait for the floor and then come in one after another.
  const [stage, setStage] = useState({ place: props.place, wait: 0 });
  const wait = stage.place === props.place ? stage.wait : BUILDING;
  if (stage.place !== props.place) setStage({ place: props.place, wait: BUILDING });
  useEffect(() => {
    if (!stage.wait) return undefined;
    const id = setTimeout(() => setStage((v) => ({ ...v, wait: 0 })), BUILDING);
    return () => clearTimeout(id);
  }, [stage.wait, stage.place]);
  const fresh = now.filter((i) => !shown.some((o) => o.key === i.key));
  if (fresh.length) setShown([...shown, ...fresh]);
  const mat: MatAt | null = props.mat === true ? 'out' : props.mat || null;
  const matIn = mat ? props.place : null;
  const [mats, setMats] = useState<readonly Place[]>(matIn ? [matIn] : []);
  if (matIn && !mats.includes(matIn)) setMats([...mats, matIn]);
  const puff = useGust(props.breeze ?? 0, calm);
  const spots = props.place ? GEAR_AT[props.place] : null;
  const heavy = WEIGHTS.find((id) => props.gear.includes(id) && !!spots?.[id]);
  const foot = heavy ? spots?.[heavy] : undefined;
  const air = useAir(!calm && shown.length > 0);
  if (!shown.length && !mats.length && !props.bell) return null;
  const gone = (key: string) => setShown((all) => all.filter((i) => i.key !== key));
  return (
    <FloorWorld>
      {mats.map((m) => <Mat key={m} which={m} at={m === matIn ? mat : null} still={!settled} wait={wait} onGone={() => setMats((all) => all.filter((o) => o !== m))} />)}
      {props.place ? <Bell key={props.place} which={props.place} here={!!props.bell} still={!settled} /> : null}
      {[...shown].sort((a, b) => depthOf(a) - depthOf(b)).map((i, n) => (
        <Thing key={i.key} item={i} here={now.some((o) => o.key === i.key)} still={!settled} wait={wait ? wait + n * 90 : 0} air={air} puff={puff} onGone={gone} />
      ))}
      {heavy && foot ? <PaperTag key={`${props.place}${heavy}`} text={props.tag ?? null} x={foot[0] + TIED[heavy][0]} y={foot[1] + TIED[heavy][1]} /> : null}
    </FloorWorld>
  );
});
/** How long new things wait while a whole place is still being built, in milliseconds. */
const BUILDING = 760;

/** Arrival `a` runs once from 0 to 1; `up` lifts the thing away and back. */
function usePresence(here: boolean, still: boolean, wait: number, lasts: number, onGone: () => void) {
  const { calm } = useStage();
  const a = useSharedValue(still || calm ? 1 : 0);
  const up = useSharedValue(calm && !still ? 1 : 0);
  // What was true when this thing first appeared decides how it arrives.
  const first = useRef({ still, wait, done: false });
  const gone = useRef(onGone);
  useEffect(() => { gone.current = onGone; });
  useEffect(() => {
    let live = true;
    const finish = () => { if (live) gone.current(); };
    const lift = (to: number, done?: () => void) => {
      up.value = withTiming(to, { duration: calm ? M.calm : LEAVES, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never }, (ok) => { if (ok && done) runOnJS(done)(); });
    };
    if (here) {
      lift(0);
      if (calm) { cancelAnimation(a); a.value = 1; } else if (!first.current.done && !first.current.still) {
        const run = withTiming(1, { duration: lasts, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
        a.value = first.current.wait ? withDelay(first.current.wait, run, ReduceMotion.Never) : run;
      }
    } else lift(1, finish);
    first.current.done = true;
    return () => { live = false; };
  }, [a, calm, here, lasts, up]);
  return { a, up, calm };
}

function Thing({ item, here, still, wait, air, puff, onGone }: { item: Item; here: boolean; still: boolean; wait: number; air: SharedValue<number>; puff: SharedValue<number>; onGone: (key: string) => void }) {
  const { unit } = useStage();
  const { art, at, way, id } = item;
  const { a, up, calm } = usePresence(here, still, wait, LASTS[way], () => onGone(item.key));
  const side = at[0] < 195 ? -1 : 1;
  const hung = HUNG.includes(id);
  const phase = (at[0] % 50) / 50;
  const body = useAnimatedStyle(() => {
    const pose = arrive(way, a.value, side);
    const away = up.value * up.value;
    const breeze = hung ? gust(air.value, phase) * 1.1 + 7 * blow(puff.value, at[0] / 390) : 0;
    return {
      opacity: a.value <= 0 ? 0 : pose.show * (1 - away),
      transform: [
        { translateX: pose.x * unit }, { translateY: (pose.y - (calm ? 0 : 54 * away)) * unit },
        { rotate: `${pose.turn + breeze - (calm ? 0 : side * 7 * away)}deg` }, { scaleX: pose.sx }, { scaleY: pose.sy },
      ],
    };
  });
  const box: Box = { x: at[0] + art.box.x, y: at[1] + art.box.y, w: art.box.w, h: art.box.h };
  const rolls = way === 'roll';
  // It turns around its foot or its hook; the bench tips around its far end.
  const ox = way === 'tip' ? (side > 0 ? 0.88 : 0.12) : -art.box.x / art.box.w;
  const oy = rolls ? 0.5 : -art.box.y / art.box.h;
  return (
    <>
      {item.shadow ? <Shade box={box} foot={at[1]} a={a} up={up} way={way} side={side} /> : null}
      <Reanimated.View pointerEvents="none" style={[s.piece, placed(box, unit), { transformOrigin: `${ox * 100}% ${oy * 100}%` }, body]}>
        {id === 'ankle-foot' ? <><Slipper a={a} index={0} /><Slipper a={a} index={1} /></> : <Drawing box={art.box}>{art.draw}</Drawing>}
        {id === 'machines' ? <Handle air={air} /> : null}
        {id === 'other' && !calm ? <Steam air={air} /> : null}
      </Reanimated.View>
    </>
  );
}

/** The contact shadow stays on the floor: it gathers as the thing comes down and fades as it is lifted away. */
function Shade({ box, foot, a, up, way, side }: { box: Box; foot: number; a: SharedValue<number>; up: SharedValue<number>; way: Arrival; side: number }) {
  const { unit } = useStage();
  const w = box.w * 1.12;
  const h = Math.max(9, box.w * 0.13);
  const at: Box = { x: box.x + box.w / 2 - w / 2, y: foot - h * 0.56, w, h };
  const style = useAnimatedStyle(() => {
    const pose = arrive(way, a.value, side);
    const near = Math.max(0, 1 + pose.y / 170);
    return { opacity: a.value <= 0 ? 0 : near * near * (1 - up.value) * pose.show, transform: [{ translateX: pose.x * unit }, { scaleX: 0.55 + 0.45 * near }, { scaleY: 0.6 + 0.4 * near }] };
  });
  return (
    <Reanimated.View pointerEvents="none" style={[s.piece, placed(at, unit), style]}>
      <Timed>
        {(p) => (
          <Svg width={w * unit} height={h * unit} viewBox={`0 0 ${w} ${h}`}>
            <Ellipse cx={w / 2} cy={h / 2} rx={w * 0.49} ry={h * 0.48} fill={p.shadow} opacity={0.12} /><Ellipse cx={w / 2} cy={h / 2} rx={w * 0.4} ry={h * 0.34} fill={p.shadow} opacity={0.2} />
          </Svg>
        )}
      </Timed>
    </Reanimated.View>
  );
}

function Handle({ air }: { air: SharedValue<number> }) {
  const { unit } = useStage();
  const from = GEAR_ART.machines.box;
  const box: Box = { x: 35 + HANDLE.box.x - from.x, y: -220 - from.y, w: HANDLE.box.w, h: HANDLE.box.h };
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${gust(air.value, 0.7) * 2.4}deg` }] }));
  return <Reanimated.View style={[s.piece, placed(box, unit), s.hangs, style]}><Drawing box={HANDLE.box}>{HANDLE.draw}</Drawing></Reanimated.View>;
}

function Steam({ air }: { air: SharedValue<number> }) {
  const { unit } = useStage();
  const from = AREA_ART.other.box;
  const box: Box = { x: STEAM.box.x - from.x, y: STEAM.box.y - from.y, w: STEAM.box.w, h: STEAM.box.h };
  const style = useAnimatedStyle(() => {
    const t = (air.value * 4) % 1;
    return { opacity: Math.sin(t * Math.PI) * 0.9, transform: [{ translateY: (3 - 9 * t) * unit }, { scaleX: 1 + 0.25 * Math.sin(t * Math.PI * 2) }] };
  });
  return <Reanimated.View style={[s.piece, placed(box, unit), style]}><Drawing box={STEAM.box}>{STEAM.draw}</Drawing></Reanimated.View>;
}

/** A pair of slippers, put down one after the other. */
function Slipper({ a, index }: { a: SharedValue<number>; index: number }) {
  const { unit } = useStage();
  const from = AREA_ART['ankle-foot'].box;
  const box: Box = { x: SLIPPER.box.x - from.x + (index ? 10 : -9), y: SLIPPER.box.y - from.y + (index ? 0 : -5), w: SLIPPER.box.w, h: SLIPPER.box.h };
  const style = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (a.value - index * 0.34) / 0.6));
    const left = (1 - t) ** 3;
    return { opacity: Math.min(1, t * 4), transform: [{ translateX: 34 * left * unit }, { translateY: -10 * Math.sin(t * Math.PI) * (1 - t) * unit }] };
  });
  return <Reanimated.View style={[s.piece, placed(box, unit), style]}><Drawing box={SLIPPER.box}>{SLIPPER.draw}</Drawing></Reanimated.View>;
}

/* ---------------- the mat ---------------- */

function across(v: number): number {
  'worklet';
  return v * v * (3 - 2 * v);
}

type Stow = Readonly<{ x: number; y: number; turn: number }>;
/** Rolled up it leans against the wall; put away it lies on the low shelf under the window, or on the garden wall. */
const ROLLED: Readonly<Record<Place, Stow>> = { home: { x: 80, y: 9, turn: -5 }, outside: { x: 66, y: 10, turn: -6 }, gym: { x: 92, y: 6, turn: -4 } };
const SHELVED: Readonly<Record<Place, Stow>> = {
  home: { x: 272, y: -18 - BUNDLE.half, turn: -90 }, outside: { x: 374, y: -39 - BUNDLE.half, turn: -90 }, gym: { x: 272, y: -18 - BUNDLE.half, turn: -90 },
};
/** The share of the way out that is carrying it to the floor; the rest is unrolling. */
const CARRY = 0.42;

/**
 * One mat in three places. `out` runs from tied up (0) through set down (CARRY) to lying flat (1), and `away` from
 * leaning at the wall (0) to its shelf (1), so any answer can follow any other without a jump.
 */
function Mat({ which, at, still, wait, onGone }: { which: Place; at: MatAt | null; still: boolean; wait: number; onGone: () => void }) {
  const { unit, calm } = useStage();
  const { up } = usePresence(at !== null, still, wait, LEAVES, onGone);
  const come = useSharedValue(still || calm ? 1 : 0);
  const out = useSharedValue(at === 'out' ? (still || calm ? 1 : CARRY) : 0);
  const away = useSharedValue(at === 'shelf' ? 1 : 0);
  const first = useRef(true);
  useEffect(() => {
    if (!at) return;
    const delay = first.current ? wait : 0;
    first.current = false;
    const go = (to: number, ms: number) => {
      const run = withTiming(to, { duration: ms, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never });
      return delay ? withDelay(delay, run, ReduceMotion.Never) : run;
    };
    if (calm) { come.value = 1; out.value = at === 'out' ? 1 : 0; away.value = at === 'shelf' ? 1 : 0; return; }
    come.value = go(1, 420);
    out.value = go(at === 'out' ? 1 : 0, at === 'out' ? 1350 : 1050);
    if (at !== 'out') away.value = go(at === 'shelf' ? 1 : 0, 900);
  }, [at, away, calm, come, out, wait]);
  const a = ROLLED[which];
  const b = SHELVED[which];
  const bundle = useAnimatedStyle(() => {
    const w = across(away.value);
    const c = across(Math.min(1, out.value / CARRY));
    const lift = 26 * Math.sin(w * Math.PI) + 16 * Math.sin(c * Math.PI) + 10 * (1 - come.value);
    const x = a.x + (b.x - a.x) * w;
    const y = a.y + (b.y - a.y) * w;
    const turn = a.turn + (b.turn - a.turn) * w;
    return {
      opacity: Math.min(1, come.value * 2) * (1 - up.value) * (1 - Math.min(1, Math.max(0, (out.value / CARRY - 0.72) / 0.28))),
      transform: [{ translateX: (x + (MAT.from - x) * c) * unit }, { translateY: (y + (88 - y) * c - lift) * unit }, { rotate: `${turn + (6 - turn) * c}deg` }],
    };
  });
  const sheet = useAnimatedStyle(() => {
    const t = across(Math.max(0, (out.value - CARRY) / (1 - CARRY)));
    return { opacity: t > 0.01 ? 1 - up.value : 0, transform: [{ scaleX: Math.max(0.001, t * (1 - up.value * 0.4)) }] };
  });
  const roll = useAnimatedStyle(() => {
    const t = across(Math.max(0, (out.value - CARRY) / (1 - CARRY)));
    const seen = Math.min(1, Math.max(0, (out.value / CARRY - 0.72) / 0.28)) * (1 - Math.min(1, Math.max(0, (out.value - 0.93) / 0.07)));
    return { opacity: seen * Math.min(1, come.value * 2) * (1 - up.value), transform: [{ translateX: (MAT.from + (MAT.to - MAT.from) * t) * unit }, { scaleX: 1 - 0.62 * t }] };
  });
  const foot = -BUNDLE_ART.box.y / BUNDLE_ART.box.h;
  return (
    <>
      <Reanimated.View pointerEvents="none" style={[s.piece, placed(MAT_ART.box, unit), s.unrolls, sheet]}><Drawing box={MAT_ART.box}>{MAT_ART.draw}</Drawing></Reanimated.View>
      <Reanimated.View pointerEvents="none" style={[s.piece, placed(ROLL_ART.box, unit), roll]}><Drawing box={ROLL_ART.box}>{ROLL_ART.draw}</Drawing></Reanimated.View>
      <Reanimated.View pointerEvents="none" style={[s.piece, placed(BUNDLE_ART.box, unit), { transformOrigin: `50% ${foot * 100}%` }, bundle]}><Drawing box={BUNDLE_ART.box}>{BUNDLE_ART.draw}</Drawing></Reanimated.View>
    </>
  );
}

/* ---------------- the bell ---------------- */

/** On the sill at home and in the gym, on the end of the wall outside. */
const BELL_AT: Readonly<Record<Place, Spot>> = { home: [324, -60], outside: [109, -39], gym: [314, -64] };
/** Set down with one small ring, tilted by its handle and still again. */
function Bell({ which, here, still }: { which: Place; here: boolean; still: boolean }) {
  const { unit, calm } = useStage();
  const a = useSharedValue(here ? 1 : 0);
  const show = useSharedValue(here ? 1 : 0);
  const was = useRef(here && still);
  const [there, setThere] = useState(here);
  if (here && !there) setThere(true);
  useEffect(() => {
    if (here && !was.current && !calm) { a.value = 0; a.value = withTiming(1, { duration: 1250, easing: Easing.linear, reduceMotion: ReduceMotion.Never }); } else if (here) a.value = 1;
    was.current = here;
    show.value = withTiming(here ? 1 : 0, { duration: here && !calm ? 160 : M.calm, reduceMotion: ReduceMotion.Never });
  }, [a, calm, here, show]);
  const style = useAnimatedStyle(() => {
    const t = Math.min(1, a.value / 0.34);
    const u = Math.max(0, (a.value - 0.34) / 0.66);
    return { opacity: show.value, transform: [{ translateY: -16 * (1 - t) ** 2 * unit }, { rotate: `${9 * Math.sin(u * Math.PI * 4) * (1 - u) ** 2}deg` }] };
  });
  if (!there) return null;
  const box = BELL_ART.box;
  return <Reanimated.View pointerEvents="none" style={[s.piece, placed({ x: BELL_AT[which][0] + box.x, y: BELL_AT[which][1] + box.y, w: box.w, h: box.h }, unit), s.rings, style]}><Drawing box={box}>{BELL_ART.draw}</Drawing></Reanimated.View>;
}

/* ---------------- shelf pictures ---------------- */

/** One piece of equipment on its own, drawn to fill a `size` box; used on the picking shelf. */
export const GearIcon = memo(function GearIcon({ id, size, ghost = false }: { id: GearId; size: number; ghost?: boolean }) {
  const { box, draw, line } = ICONS[id];
  const thick = box.w / size;
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      <Timed>
        {(p) => (
          <Svg width={size} height={size} viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}>
            {ghost
              ? <Path d={line} fill={mix(p.pebble, p.leaf, 0.2)} fillOpacity={0.3} stroke={p.onGround} strokeOpacity={p.look === 'clear' ? 0.9 : 0.55} strokeWidth={2.2 * thick} strokeDasharray={`${4.5 * thick} ${4 * thick}`} strokeLinecap="round" strokeLinejoin="round" />
              : draw(p, `icon${id}${p.skyTop.slice(1)}${p.floor.slice(1)}${p.look}`)}
          </Svg>
        )}
      </Timed>
    </View>
  );
});

const s = StyleSheet.create({ piece: { position: 'absolute' }, hangs: { transformOrigin: '50% 0%' }, unrolls: { transformOrigin: '0% 50%' }, rings: { transformOrigin: '50% 90%' } });
