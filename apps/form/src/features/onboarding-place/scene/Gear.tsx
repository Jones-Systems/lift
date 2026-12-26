// The things that arrive in the place: equipment, and a kindness for each area to go easy on.
import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';
import type { GearId, InjuryArea, Place } from '../model';
import { mix } from '../paletteTokens';
import { motion as M } from '../tokens';
import { AREA_ART, GEAR_ART, HANDLE, ICONS, LUMBAR, MAT, MAT_ART, ROLL_ART, SLIPPER, STEAM, type Art } from './gearArt';
import { arrive, LASTS, LEAVES, type Arrival } from './gearMotion';
import { Drawing, FloorWorld, gust, placed, useAir } from './roomsKit';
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
};

type Spot = readonly [number, number];
/** Where each thing stands: x, and the y of its foot or hook. The middle (135..255) is kept free for a person. */
const GEAR_AT: Readonly<Record<Place, Partial<Record<GearId, Spot>>>> = {
  home: { chair: [38, 20], kettlebell: [98, 32], barbell: [60, 90], bands: [18, -228], bench: [320, 28], dumbbells: [343, 88] },
  outside: { bench: [320, 30], bands: [36, -196], dumbbells: [62, 88], kettlebell: [100, 36] },
  gym: { bench: [66, 32], barbell: [60, 92], machines: [343, 6], kettlebell: [298, 38], dumbbells: [343, 90], bands: [17, -212] },
};
const AREA_AT: Readonly<Record<Place, Record<InjuryArea, Spot>>> = {
  home: { neck: [146, -61], shoulder: [370, -224], 'upper-back': [250, 8], 'lower-back': [114, -61], 'elbow-wrist': [240, -61], hip: [122, 12], knee: [276, 97], 'ankle-foot': [288, 53], other: [272, -61] },
  outside: { neck: [48, -39], shoulder: [352, -196], 'upper-back': [252, 12], 'lower-back': [90, -39], 'elbow-wrist': [350, -39], hip: [124, 14], knee: [288, 97], 'ankle-foot': [298, 56], other: [324, -39] },
  gym: { neck: [105, -64], shoulder: [44, -212], 'upper-back': [142, 10], 'lower-back': [138, -64], 'elbow-wrist': [252, -64], hip: [258, 12], knee: [276, 98], 'ankle-foot': [282, 66], other: [285, -64] },
};
const GEAR_WAY: Readonly<Record<GearId, Arrival>> = {
  chair: 'slide', bench: 'tip', bands: 'swing', dumbbells: 'roll-drop', kettlebell: 'squash', barbell: 'rack', machines: 'rise',
};
const AREA_WAY: Readonly<Record<InjuryArea, Arrival>> = {
  neck: 'unfold', shoulder: 'flutter', 'upper-back': 'stand', 'lower-back': 'spin-roll', 'elbow-wrist': 'plump', hip: 'hops', knee: 'toss', 'ankle-foot': 'step', other: 'set-down',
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
    if (id === 'lower-back' && seat && gear.includes('chair')) list.push({ key: `${place}:lumbar`, id, art: LUMBAR, at: [seat[0] + 5, seat[1] - 48], way: 'plump', shadow: false });
    else list.push({ key: `${place}:${id}`, id, art: AREA_ART[id], at: AREA_AT[place][id], way: AREA_WAY[id], shadow: AREA_AT[place][id][1] > 0 });
  }
  return list;
}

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
  const matAt = props.mat === true || props.mat === 'out' ? props.place : null;
  const [mats, setMats] = useState<readonly Place[]>(matAt ? [matAt] : []);
  if (matAt && !mats.includes(matAt)) setMats([...mats, matAt]);
  const air = useAir(!calm && shown.length > 0);
  if (!shown.length && !mats.length) return null;
  const gone = (key: string) => setShown((all) => all.filter((i) => i.key !== key));
  return (
    <FloorWorld>
      {mats.map((m) => <Mat key={m} here={m === matAt} still={!settled} wait={wait} onGone={() => setMats((all) => all.filter((o) => o !== m))} />)}
      {[...shown].sort((a, b) => depthOf(a) - depthOf(b)).map((i, n) => (
        <Thing key={i.key} item={i} here={now.some((o) => o.key === i.key)} still={!settled} wait={wait ? wait + n * 90 : 0} air={air} onGone={gone} />
      ))}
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

function Thing({ item, here, still, wait, air, onGone }: { item: Item; here: boolean; still: boolean; wait: number; air: SharedValue<number>; onGone: (key: string) => void }) {
  const { unit } = useStage();
  const { art, at, way, id } = item;
  const { a, up, calm } = usePresence(here, still, wait, LASTS[way], () => onGone(item.key));
  const side = at[0] < 195 ? -1 : 1;
  const hung = HUNG.includes(id);
  const phase = (at[0] % 50) / 50;
  const body = useAnimatedStyle(() => {
    const pose = arrive(way, a.value, side);
    const away = up.value * up.value;
    const breeze = hung ? gust(air.value, phase) * 1.1 : 0;
    return {
      opacity: a.value <= 0 ? 0 : pose.show * (1 - away),
      transform: [
        { translateX: pose.x * unit }, { translateY: (pose.y - (calm ? 0 : 54 * away)) * unit },
        { rotate: `${pose.turn + breeze - (calm ? 0 : side * 7 * away)}deg` }, { scaleX: pose.sx }, { scaleY: pose.sy },
      ],
    };
  });
  const box: Box = { x: at[0] + art.box.x, y: at[1] + art.box.y, w: art.box.w, h: art.box.h };
  const rolls = way === 'spin-roll' || way === 'toss' || way === 'plump';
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
  const box: Box = { x: 37 + HANDLE.box.x - from.x, y: -218 - from.y, w: HANDLE.box.w, h: HANDLE.box.h };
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

/** Two slippers that take turns: left, right, left, right. */
function Slipper({ a, index }: { a: SharedValue<number>; index: number }) {
  const { unit } = useStage();
  const from = AREA_ART['ankle-foot'].box;
  const box: Box = { x: SLIPPER.box.x - from.x + (index ? 10 : -9), y: SLIPPER.box.y - from.y + (index ? 0 : -5), w: SLIPPER.box.w, h: SLIPPER.box.h };
  const style = useAnimatedStyle(() => {
    const t = Math.min(1, a.value / 0.92);
    const beat = t >= 1 ? 0 : Math.max(0, Math.sin((t * 4 + index) * Math.PI));
    return { transform: [{ translateY: -7 * beat * unit }, { rotate: `${beat * -10}deg` }] };
  });
  return <Reanimated.View style={[s.piece, placed(box, unit), style]}><Drawing box={SLIPPER.box}>{SLIPPER.draw}</Drawing></Reanimated.View>;
}

/* ---------------- the mat ---------------- */

function across(v: number): number {
  'worklet';
  return v * v * (3 - 2 * v);
}

/** The roll travels across the floor and leaves the mat lying behind it. */
function Mat({ here, still, wait, onGone }: { here: boolean; still: boolean; wait: number; onGone: () => void }) {
  const { unit } = useStage();
  const { a, up } = usePresence(here, still, wait, 950, onGone);
  const sheet = useAnimatedStyle(() => ({ opacity: a.value > 0.02 ? 1 - up.value : 0, transform: [{ scaleX: Math.max(0.001, across(a.value) * (1 - up.value * 0.6)) }] }));
  const roll = useAnimatedStyle(() => {
    const t = across(a.value);
    return {
      opacity: a.value <= 0 ? 0 : (1 - Math.max(0, (a.value - 0.86) / 0.14)) * (1 - up.value),
      transform: [{ translateX: (MAT.from + (MAT.to - MAT.from) * t) * unit }, { scaleX: 1 - 0.62 * t }, { scaleY: 1 - 0.04 * t }],
    };
  });
  return (
    <>
      <Reanimated.View pointerEvents="none" style={[s.piece, placed(MAT_ART.box, unit), s.unrolls, sheet]}><Drawing box={MAT_ART.box}>{MAT_ART.draw}</Drawing></Reanimated.View>
      <Reanimated.View pointerEvents="none" style={[s.piece, placed(ROLL_ART.box, unit), roll]}><Drawing box={ROLL_ART.box}>{ROLL_ART.draw}</Drawing></Reanimated.View>
    </>
  );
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

const s = StyleSheet.create({ piece: { position: 'absolute' }, hangs: { transformOrigin: '50% 0%' }, unrolls: { transformOrigin: '0% 50%' } });
