// The questions, one per moment of the day. They sit straight on the ground of the scene; what they change is
// drawn behind them.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { MINUTES } from '../onboarding/model';
import { Icon } from '../shared/icons';
import { haptic } from '../shared/motion';
import { s, size } from './layout.tokens';
import {
  AREAS, DAY_NAMES, EXPERIENCE, GEAR, GEAR_FOR, GOALS, KG_PER_LB, MAX_GOALS, PLACES, buildFirstWorkout, doseText, restSecondsFor, toggle, usesWeight,
  warmupMinutesFor, withPlace, type Answers, type Experience, type FirstWorkout, type GoalKey, type Place, type Weekday,
} from './model';
import { mix, type Look } from './paletteTokens';
import { GearIcon } from './scene/Gear';
import { layout as L, motion as M } from './tokens';
import { InfoButton, Pebble, Tick, useMood, Words, QuietButton } from './ui';

export type Update = (patch: Partial<Answers>, reply?: string) => void;
type Part = { a: Answers; update: Update };

/* ---------------- light ---------------- */

export function LightChoice({ a, update }: Part) {
  const { p, big } = useMood();
  const options: readonly { id: Look; title: string; detail: string }[] = [
    { id: 'soft', title: 'Soft light', detail: 'The standard look' },
    { id: 'clear', title: 'Bright and clear', detail: 'Bigger words, stronger contrast' },
  ];
  return (
    <View accessibilityRole="radiogroup" style={big ? s.stack : s.pair}>
      {options.map((o, i) => {
        const on = (a.look ?? 'soft') === o.id;
        return (
          <Pebble key={o.id} testID={`place-light-${o.id}`} on={on} shape={i} label={`${o.title}. ${o.detail}`} style={big ? s.row : s.half} onPress={() => update({ look: o.id })}>
            {(ink) => (
              <>
                <View style={big ? undefined : s.between}><LampGlyph bright={o.id === 'clear'} color={on ? p.onLit : p.onGround} glow={p.marigold} />{big ? null : <Tick on={on} />}</View>
                <View style={big ? s.rowWords : undefined}><Words role="strong" ink={ink}>{o.title}</Words><Words role="small" ink={ink}>{o.detail}</Words></View>
              </>
            )}
          </Pebble>
        );
      })}
    </View>
  );
}
function LampGlyph({ bright, color, glow }: { bright: boolean; color: string; glow: string }) {
  return (
    <Svg width={size.glyph} height={size.glyph} viewBox="0 0 40 40">
      <Circle cx={20} cy={20} r={bright ? 9 : 8} fill={glow} stroke={bright ? color : 'none'} strokeWidth={2.4} />
      {bright ? [0, 45, 90, 135, 180, 225, 270, 315].map((d) => <Path key={d} d="M20 3 V8" stroke={color} strokeWidth={3} strokeLinecap="round" transform={`rotate(${d} 20 20)`} />)
        : <Path d="M4 29 C10 26 14 32 20 29 S30 26 36 29 M9 35 C14 33 17 37 22 35 S28 33 32 35" stroke={color} strokeWidth={2.4} strokeLinecap="round" fill="none" />}
    </Svg>
  );
}

/* ---------------- hopes ---------------- */

export function Hopes({ a, update, replies }: Part & { replies: Readonly<Record<GoalKey, string>> }) {
  const { short } = useMood();
  return (
    <View style={s.stack}>
      {GOALS.map((g, i) => {
        const on = a.goals.includes(g.key);
        const full = !on && a.goals.length >= MAX_GOALS;
        return (
          <Pebble key={g.key} testID={`place-hope-${g.key}`} multi on={on} shape={i} style={s.row} label={`${g.title}. ${g.detail}`}
            onPress={() => (full ? update({}, 'Three is plenty to start. Tap one to let it go.') : update({ goals: toggle(a.goals, g.key) }, on ? undefined : replies[g.key]))}>
            {(ink) => (
              <>
                <HopeGlyph id={g.key} />
                <View style={s.rowWords}><Words role="strong" ink={ink}>{g.title}</Words>{short ? null : <Words role="small" ink={ink === 'lit' ? 'lit' : 'groundSoft'}>{g.detail}</Words>}</View>
                <Tick on={on} />
              </>
            )}
          </Pebble>
        );
      })}
    </View>
  );
}
/** Small versions of what each hope adds to the view. */
function HopeGlyph({ id }: { id: GoalKey }) {
  const { p } = useMood();
  const art: Record<GoalKey, ReactNode> = {
    'less-pain': <><Path d="M6 34 C6 24 34 26 28 16 C24 10 16 12 19 6" stroke={p.path} strokeWidth={8} strokeLinecap="round" fill="none" /><Path d="M6 34 C6 24 34 26 28 16 C24 10 16 12 19 6" stroke={p.clay} strokeWidth={1.8} strokeDasharray="3 4" strokeLinecap="round" fill="none" /></>,
    stronger: <><Ellipse cx={20} cy={32} rx={14} ry={6} fill={p.stoneShade} /><Ellipse cx={21} cy={21.5} rx={10} ry={5.4} fill={p.stone} /><Ellipse cx={19} cy={12.5} rx={6.8} ry={4.4} fill={p.coral} /></>,
    'keep-up-family': <><Path d="M26 3 L36 14 L25 25 L16 12 Z" fill={p.coral} /><Path d="M26 3 L25 25 M36 14 L16 12" stroke={p.lit} strokeWidth={1.4} /><Path d="M25 25 C22 30 14 26 11 32 S6 36 4 37" stroke={p.onGround} strokeWidth={1.8} fill="none" strokeLinecap="round" /></>,
    independent: <><Path d="M4 36 H12 V29 H20 V22 H28 V15 H37 V37 H4 Z" fill={p.wood} /><Path d="M6 25 L30 5" stroke={p.woodShade} strokeWidth={2.4} strokeLinecap="round" /><Rect x={28} y={4} width={9} height={11} rx={3} fill={p.teal} /></>,
    'build-muscle': <><Path d="M2 35 L15 12 L25 28 L29 21 L38 35 Z" fill={p.teal} /><Path d="M15 12 L10.4 20 L14 18 L16.5 21 L19.6 19.2 Z" fill={p.lit} /></>,
  };
  return <Svg width={size.glyph} height={size.glyph} viewBox="0 0 40 40" accessibilityElementsHidden importantForAccessibility="no">{art[id]}</Svg>;
}

/* ---------------- trail ---------------- */

export function Trail({ a, update, replies }: Part & { replies: Readonly<Record<Experience, string>> }) {
  const { big } = useMood();
  const { width } = useWindowDimensions();
  const climb = Math.min(width, L.maxText) * 0.09;
  // Highest on the trail first, each step down set a little further left, like the hill behind it.
  return (
    <View accessibilityRole="radiogroup" style={s.climb}>
      {[...EXPERIENCE].reverse().map((e, i) => (
        <View key={e.value} style={big ? undefined : { marginLeft: climb * (2 - i), marginRight: climb * i }}>
          <Pebble testID={`place-trail-${e.value}`} on={a.experience === e.value} shape={i} style={s.row} label={`${e.title}. ${e.detail}`} onPress={() => update({ experience: e.value }, replies[e.value])}>
            {(ink) => (
              <>
                <View style={s.rowWords}><Words role="strong" ink={ink}>{e.title}</Words><Words role="small" ink={ink === 'lit' ? 'lit' : 'groundSoft'}>{e.detail}</Words></View>
                <Tick on={a.experience === e.value} />
              </>
            )}
          </Pebble>
        </View>
      ))}
    </View>
  );
}

/* ---------------- week ---------------- */

const DAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export function Week({ a, update }: Part) {
  const { p, big } = useMood();
  const { width } = useWindowDimensions();
  const w = Math.min(width, L.maxText) - (L.gutter - 6) * 2;
  const sag = (i: number) => 8 + 22 * (1 - ((i - 3) / 3.5) ** 2);
  const flip = (d: Weekday) => {
    const on = a.days.includes(d);
    if (!on && a.days.length >= 5) { update({}, 'Five is plenty. Rest is part of it.'); return; }
    const days = DAYS.filter((x) => (x === d ? !on : a.days.includes(x)));
    update({ days }, days.length >= 2 ? daysLine(days) : 'Light at least two.');
  };
  return (
    <View style={s.stack}>
      <View style={[s.lanterns, big && { height: undefined, minHeight: size.lanternRow }]}>
        <Svg style={s.string} width={w} height={size.lanternRow} pointerEvents="none">
          <Path d={`M0 6 Q ${w / 2} 62 ${w} 6`} stroke={p.woodShade} strokeWidth={2.2} fill="none" strokeLinecap="round" />
        </Svg>
        {DAYS.map((d, i) => <Lantern key={d} day={d} on={a.days.includes(d)} drop={sag(i)} index={i} onPress={() => flip(d)} />)}
      </View>
      <Beam a={a} update={update} />
    </View>
  );
}
export function daysLine(days: readonly Weekday[]): string {
  const names = days.map((d) => DAY_NAMES[d].slice(0, 3));
  return `${days.length} days: ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}.`;
}

function Lantern({ day, on, drop, index, onPress }: { day: Weekday; on: boolean; drop: number; index: number; onPress: () => void }) {
  const { p, calm } = useMood();
  const swing = useSharedValue(0);
  const light = useSharedValue(on ? 1 : 0);
  const first = useRef(true);
  useEffect(() => {
    light.value = withTiming(on ? 1 : 0, { duration: calm ? M.calm : M.arrive, reduceMotion: ReduceMotion.Never });
    if (first.current) { first.current = false; return; }
    if (!calm) {
      swing.value = withSequence(withTiming(index % 2 ? 11 : -11, { duration: M.press * 2, reduceMotion: ReduceMotion.Never }), withSpring(0, { stiffness: 120, damping: 4, mass: 0.8, reduceMotion: ReduceMotion.Never }));
    }
  }, [on, calm, index, light, swing]);
  const hang = useAnimatedStyle(() => ({ transform: [{ translateY: -size.lantern / 2 }, { rotate: `${swing.value}deg` }, { translateY: size.lantern / 2 }] }));
  const glow = useAnimatedStyle(() => ({ opacity: light.value, transform: [{ scale: 0.6 + light.value * 0.4 }] }));
  const lit = useAnimatedStyle(() => ({ opacity: light.value }));
  const body = (paper: string, edge: string, core?: string) => (
    <Svg width={size.lantern} height={size.lantern * 1.32} viewBox="0 0 40 53">
      <Path d="M20 0 V8" stroke={p.woodShade} strokeWidth={2} />
      <Path d="M13 8 H27 V12 H13 Z" fill={p.woodShade} />
      <Path d="M9 13 C2 20 2 36 9 43 H31 C38 36 38 20 31 13 Z" fill={paper} stroke={edge} strokeWidth={1.6} />
      <Path d="M20 13 V43 M12.5 13 C8.5 22 8.5 34 12.5 43 M27.5 13 C31.5 22 31.5 34 27.5 43" stroke={edge} strokeWidth={1.1} fill="none" />
      {core ? <Ellipse cx={20} cy={29} rx={7} ry={9} fill={core} /> : null}
      <Path d="M14 43 H26 V47 H14 Z" fill={p.woodShade} />
    </Svg>
  );
  return (
    <Pressable testID={`place-day-${day}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={DAY_NAMES[day]} accessibilityHint={on ? 'Puts this day’s lantern out' : 'Lights a lantern for this day'}
      onPress={() => { haptic('selection'); onPress(); }} style={[s.lantern, { paddingTop: drop }]}>
      <Reanimated.View style={[s.center, hang]}>
        <Reanimated.View style={[s.lanternHalo, glow]} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 74 74"><Defs><RadialGradient id={`lan${day}`}><Stop offset={0} stopColor={p.glow} stopOpacity={0.95} /><Stop offset={1} stopColor={p.glow} stopOpacity={0} /></RadialGradient></Defs><Circle cx={37} cy={37} r={37} fill={`url(#lan${day})`} /></Svg>
        </Reanimated.View>
        {body(mix(p.pebble, p.stone, 0.4), p.stoneShade)}
        <Reanimated.View style={[s.onFloor, lit]}>{body(p.marigold, p.clay, p.lakeShine)}</Reanimated.View>
      </Reanimated.View>
      <Words role={on ? 'smallStrong' : 'small'} ink="ground">{DAY_NAMES[day].slice(0, 1)}</Words>
    </Pressable>
  );
}

/** Minutes, as a sunbeam that reaches further across the grass. */
function Beam({ a, update }: Part) {
  const { p, calm, big } = useMood();
  const at = MINUTES.indexOf(a.minutes);
  const reach = useSharedValue((at + 1) / MINUTES.length);
  useEffect(() => {
    const to = (at + 1) / MINUTES.length;
    reach.value = calm ? to : withSpring(to, { stiffness: 130, damping: 15, reduceMotion: ReduceMotion.Never });
  }, [at, calm, reach]);
  const light = useAnimatedStyle(() => ({ transform: [{ scaleX: reach.value }] }));
  return (
    <View>
      <View style={s.beamHead}><Words role="strong">Minutes each time</Words></View>
      <View style={[s.beam, big && { height: undefined, minHeight: size.beam }]} accessibilityRole="radiogroup">
        <Reanimated.View style={[s.beamLight, light]} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 100 50" preserveAspectRatio="none">
            <Defs><LinearGradient id="beam" x1={0} y1={0} x2={1} y2={0}><Stop offset={0} stopColor={p.marigold} stopOpacity={0.55} /><Stop offset={1} stopColor={p.lit} stopOpacity={1} /></LinearGradient></Defs>
            <Path d="M2 20 C20 10 70 2 96 2 C100 14 100 36 96 48 C70 48 20 40 2 30 C0 27 0 23 2 20 Z" fill={p.look === 'clear' ? p.lit : 'url(#beam)'} />
          </Svg>
        </Reanimated.View>
        {MINUTES.map((m, i) => (
          <Pressable key={m} testID={`place-minutes-${m}`} accessibilityRole="radio" accessibilityState={{ checked: i === at }} accessibilityLabel={`${m} minutes`} onPress={() => { haptic('selection'); update({ minutes: m }, `${m} minutes, warm-up included.`); }} style={s.beamStop}>
            <Words role={i === at ? 'heading' : 'strong'} ink={i <= at ? 'lit' : 'ground'}>{m}</Words>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/* ---------------- place and gear ---------------- */

export function PlaceChoice({ a, update, replies }: Part & { replies: Readonly<Record<Place, string>> }) {
  const { big } = useMood();
  return (
    <View accessibilityRole="radiogroup" style={big ? s.stack : s.pair}>
      {PLACES.map((o, i) => {
        const on = a.place === o.id;
        return (
          <Pebble key={o.id} testID={`place-where-${o.id}`} on={on} shape={i} style={big ? s.row : s.third} label={`${o.title}. ${o.detail}`} onPress={() => update(withPlace(a, o.id), replies[o.id])}>
            {(ink) => <><PlaceGlyph id={o.id} /><Words role="strong" ink={ink} style={big ? s.fill : s.textCenter}>{o.title}</Words></>}
          </Pebble>
        );
      })}
    </View>
  );
}
function PlaceGlyph({ id }: { id: Place }) {
  const { p } = useMood();
  return (
    <Svg width={size.placeArt} height={size.placeArt} viewBox="0 0 46 46" accessibilityElementsHidden importantForAccessibility="no">
      {id === 'home' ? <><Path d="M4 22 L23 5 L42 22 V40 C42 42 41 43 39 43 H7 C5 43 4 42 4 40 Z" fill={p.coral} /><Path d="M15 43 V27 C15 18 31 18 31 27 V43 Z" fill={p.haze} /></>
        : id === 'outside' ? <><Path d="M14 44 V24" stroke={p.woodShade} strokeWidth={4} strokeLinecap="round" /><Circle cx={14} cy={17} r={12} fill={p.leaf} /><Path d="M33 44 V30" stroke={p.woodShade} strokeWidth={3.4} strokeLinecap="round" /><Circle cx={33} cy={26} r={9} fill={p.leafDeep} /><Path d="M2 44 H44" stroke={p.leafDeep} strokeWidth={3} strokeLinecap="round" /></>
          : <><Path d="M4 23 H42" stroke={p.metalShade} strokeWidth={3.6} strokeLinecap="round" /><Rect x={7} y={11} width={6.5} height={24} rx={3} fill={p.teal} /><Rect x={32.5} y={11} width={6.5} height={24} rx={3} fill={p.teal} /><Rect x={2} y={16} width={5} height={14} rx={2.4} fill={p.marigold} /><Rect x={39} y={16} width={5} height={14} rx={2.4} fill={p.marigold} /></>}
    </Svg>
  );
}

export function GearShelf({ a, update, replies }: Part & { replies: Readonly<Record<string, string>> }) {
  const { p, short } = useMood();
  const list = GEAR_FOR[a.place ?? 'home'];
  return (
    <View style={s.stack}>
      <View style={s.gearGrid}>
        {list.map((id) => {
          const on = a.gear.includes(id);
          return (
            <Pressable key={id} testID={`place-gear-${id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={GEAR[id].label} accessibilityHint={GEAR[id].note}
              onPress={() => { haptic('light'); update({ gear: toggle(a.gear, id), gearNone: false, swaps: {} }, on ? undefined : replies[id]); }}
              style={({ pressed }) => [s.gearCell, short && s.gearCellShort, list.length === 4 && s.gearCellHalf, pressed && s.pressed]}>
              <View><GearIcon id={id} size={short ? size.gearSmall : size.gear} ghost={!on} />{on ? <View style={[s.badge, { backgroundColor: p.action }]}><Icon name="check" size="status" color={p.onAction} /></View> : null}</View>
              <Words role={on ? 'smallStrong' : 'small'} style={s.textCenter}>{GEAR[id].label}</Words>
            </Pressable>
          );
        })}
      </View>
      <View style={s.wrap}>
        <Pebble testID="place-gear-none" multi on={a.gearNone} style={s.chip} label="Just me, no equipment" onPress={() => update({ gearNone: !a.gearNone, gear: [], swaps: {} }, a.gearNone ? undefined : 'Just you. That’s all it takes.')}>
          {(ink) => <><Tick on={a.gearNone} /><Words role="strong" ink={ink}>Just me</Words></>}
        </Pebble>
      </View>
    </View>
  );
}

/* ---------------- go gently ---------------- */

const KIND: Readonly<Record<string, string>> = {
  neck: 'A soft pillow for your neck.', shoulder: 'A warm shawl for your shoulders.', 'upper-back': 'A roller for your upper back.', 'lower-back': 'A cushion for your lower back.',
  'elbow-wrist': 'Soft wraps, on the shelf.', hip: 'A low stool, for your hips.', knee: 'A cushion, for your knees.', 'ankle-foot': 'Slippers by the wall.', other: 'A warm cup of tea, and we’ll take it slowly.',
};
export function Gentle({ a, update }: Part) {
  return (
    <View style={s.wrap}>
      {AREAS.map((area, i) => {
        const on = a.areas.includes(area.key);
        return (
          <Pebble key={area.key} testID={`place-area-${area.key}`} multi on={on} shape={i} style={s.chip} label={area.label}
            onPress={() => update({ areas: toggle(a.areas, area.key), areasNone: false, areasSkipped: false, worsening: null, swaps: {} }, on ? undefined : KIND[area.key])}>
            {(ink) => <Words role="strong" ink={ink}>{area.label}</Words>}
          </Pebble>
        );
      })}
      <Pebble testID="place-area-none" multi on={a.areasNone} shape={2} style={s.chip} label="All good, nothing to work around"
        onPress={() => update({ areasNone: !a.areasNone, areas: [], areasSkipped: false, worsening: null, swaps: {} }, a.areasNone ? undefined : 'Good to hear. Tell us any time if that changes.')}>
        {(ink) => <><Tick on={a.areasNone} /><Words role="strong" ink={ink}>All good</Words></>}
      </Pebble>
    </View>
  );
}

export function GentleCheck({ a, update }: Part) {
  const options = [['no', 'No, it’s been like this a while'], ['yes', 'Yes'], ['unsure', 'Not sure']] as const;
  return (
    <View accessibilityRole="radiogroup" style={s.stack}>
      {options.map(([id, title], i) => (
        <Pebble key={id} testID={`place-check-${id}`} on={a.worsening === id} shape={i} style={s.row} label={title} onPress={() => update({ worsening: id, swaps: {} })}>
          {(ink) => <><View style={s.rowWords}><Words role="strong" ink={ink}>{title}</Words></View><Tick on={a.worsening === id} ghost /></>}
        </Pebble>
      ))}
    </View>
  );
}

/* ---------------- about you ---------------- */

export function AboutYou({ a, update }: Part) {
  const lb = a.unit === 'lb';
  const shown = a.weightKg === null ? null : lb ? Math.round(a.weightKg / KG_PER_LB) : Math.round(a.weightKg);
  const first = useMemo(() => buildFirstWorkout(a).moves.find((m) => m.sets[0].kg !== null), [a]);
  return (
    <View style={s.stack}>
      <Dial testID="place-age" label="Age" unit="years" value={a.age} start={50} min={16} max={100} onChange={(age) => update({ age })}
        effect={`Rest ${restSecondsFor(a)} seconds · warm up ${warmupMinutesFor(a)} minutes`} />
      {usesWeight(a) ? (
        <Dial testID="place-weight" label="Weight" unit={lb ? 'lb' : 'kg'} value={shown} start={lb ? 160 : 72} min={lb ? 70 : 32} max={lb ? 440 : 200}
          onChange={(v) => update({ weightKg: v === null ? null : lb ? v * KG_PER_LB : v })}
          effect={first ? `Start light: ${doseText(first, a.unit).split(' · ').pop()} for ${first.name.toLowerCase()}` : 'Sets your first weights'}
          trailing={<Units a={a} update={update} />} />
      ) : null}
    </View>
  );
}
function Units({ a, update }: Part) {
  const { p } = useMood();
  return (
    <View accessibilityRole="radiogroup" style={[s.segment, { borderColor: p.pebbleEdge }]}>
      {(['lb', 'kg'] as const).map((u) => (
        <Pressable key={u} testID={`place-unit-${u}`} accessibilityRole="radio" accessibilityState={{ checked: a.unit === u }} accessibilityLabel={u === 'lb' ? 'Pounds' : 'Kilograms'} onPress={() => update({ unit: u })}
          style={[s.segmentItem, { backgroundColor: a.unit === u ? p.lit : undefined }]}><Words role="smallStrong" ink={a.unit === u ? 'lit' : 'ground'}>{u}</Words></Pressable>
      ))}
    </View>
  );
}

/** A ruler to slide, with a plus and a minus. Blank until touched, and it can go back to blank. */
function Dial({ label, unit, value, start, min, max, effect, onChange, trailing, testID }: {
  label: string; unit: string; value: number | null; start: number; min: number; max: number; effect: string; onChange: (v: number | null) => void; trailing?: ReactNode; testID: string;
}) {
  const { p, calm, short } = useMood();
  const [w, setW] = useState(0);
  const ruler = useRef<ScrollView | null>(null);
  const own = useRef(false);
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const shown = value ?? start;
  const tick = size.dialTick;
  useEffect(() => {
    if (w && !own.current) ruler.current?.scrollTo({ x: (shown - min) * tick, animated: false });
  }, [w, shown, min, tick]);
  useEffect(() => () => clearTimeout(settle.current), []);
  const step = (d: number) => { haptic('selection'); onChange(value === null ? start : Math.min(max, Math.max(min, value + d))); };
  const art = useMemo(() => {
    const major: string[] = [], minor: string[] = [];
    for (let v = min; v <= max; v += 1) (v % 10 === 0 ? major : minor).push(`M${(v - min) * tick + 1} ${v % 10 === 0 ? 4 : v % 5 === 0 ? 12 : 17} V28`);
    return { major: major.join(' '), minor: minor.join(' ') };
  }, [min, max, tick]);
  return (
    <View style={s.dial} testID={testID} accessible={false}>
      <View style={s.dialHead}>
        <View style={s.fill}><Words role="strong">{label}</Words>{value === null ? <Words role="small" ink="groundSoft">{short ? 'Blank' : 'Blank for now'}</Words>
          : <Pressable testID={`${testID}-clear`} accessibilityRole="button" accessibilityLabel={`Leave ${label.toLowerCase()} blank`} hitSlop={12} onPress={() => onChange(null)}><Words role="small" ink="groundSoft" style={s.underline}>{short ? 'Clear' : 'Leave blank'}</Words></Pressable>}</View>
        <Pressable testID={`${testID}-less`} accessibilityRole="button" accessibilityLabel={`${label}, less`} onPress={() => step(-1)} style={[s.round, { backgroundColor: p.pebble }]}><Icon name="minus" size="inline" color={p.onGround} /></Pressable>
        <View style={[s.dialNumber, short && s.dialNumberShort]} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value ?? undefined, text: value === null ? 'Blank' : `${value} ${unit}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}>
          <Words role="number">{value === null ? '–' : String(value)}</Words>{value === null ? null : <Words role="small">{unit}</Words>}
        </View>
        <Pressable testID={`${testID}-more`} accessibilityRole="button" accessibilityLabel={`${label}, more`} onPress={() => step(1)} style={[s.round, { backgroundColor: p.pebble }]}><Icon name="plus" size="inline" color={p.onGround} /></Pressable>
      </View>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <ScrollView ref={ruler} horizontal showsHorizontalScrollIndicator={false} snapToInterval={tick} decelerationRate="fast" scrollEventThrottle={16}
          onScrollBeginDrag={() => { own.current = true; }}
          onScroll={(e) => {
            const v = Math.min(max, Math.max(min, min + Math.round(e.nativeEvent.contentOffset.x / tick)));
            if (v !== shown) { own.current = true; onChange(v); }
            clearTimeout(settle.current);
            settle.current = setTimeout(() => { own.current = false; }, calm ? M.calm : M.arrive);
          }}
          contentContainerStyle={{ paddingHorizontal: w / 2 }}>
          <Svg width={(max - min) * tick + 2} height={30}><Path d={art.minor} stroke={p.onGroundSoft} strokeWidth={1.6} strokeLinecap="round" opacity={0.55} /><Path d={art.major} stroke={p.onGround} strokeWidth={2.6} strokeLinecap="round" /></Svg>
        </ScrollView>
        <View pointerEvents="none" style={[s.onFloor, { left: w / 2 - 4 }]}><Svg width={10} height={32}><Path d="M5 3 V29" stroke={p.coral} strokeWidth={6} strokeLinecap="round" /></Svg></View>
      </View>
      <View style={s.dialEffect} accessibilityLiveRegion="polite"><Words role="smallStrong" style={s.textCenter}>{effect}</Words></View>
    </View>
  );
}

/* ---------------- plan ---------------- */

export function PlanStage({ plan, a, at, onAt, onOpen, onReasons }: { plan: FirstWorkout; a: Answers; at: number; onAt: (i: number) => void; onOpen: () => void; onReasons: () => void }) {
  const { p, calm } = useMood();
  const move = plan.moves[at];
  const slide = useSharedValue(0);
  const last = useRef(at);
  useEffect(() => {
    if (last.current === at) return;
    const from = at > last.current ? 1 : -1;
    last.current = at;
    if (calm) return;
    slide.value = from * 26;
    slide.value = withSpring(0, { stiffness: 240, damping: 20, reduceMotion: ReduceMotion.Never });
  }, [at, calm, slide]);
  const words = useAnimatedStyle(() => ({ transform: [{ translateX: slide.value }] }));
  if (!move) return null;
  const go = (d: number) => { haptic('selection'); onAt((at + d + plan.moves.length) % plan.moves.length); };
  return (
    <View style={s.stack}>
      <View style={s.moveHead}>
        <Pressable testID="place-move-back" accessibilityRole="button" accessibilityLabel="Previous movement" onPress={() => go(-1)} style={[s.round, { backgroundColor: p.pebble }]}><Icon name="chevron-left" size="inline" color={p.onGround} /></Pressable>
        <Reanimated.View style={[s.moveWords, words]} accessibilityLiveRegion="polite">
          <Words role="heading" style={s.textCenter}>{move.name}</Words>
          <Words role="small" style={s.textCenter}>{doseText(move, a.unit)}</Words>
        </Reanimated.View>
        <Pressable testID="place-move-next" accessibilityRole="button" accessibilityLabel="Next movement" onPress={() => go(1)} style={[s.round, { backgroundColor: p.pebble }]}><Icon name="chevron-right" size="inline" color={p.onGround} /></Pressable>
      </View>
      <Words role="strong" style={s.textCenter} testID="place-move-why">{move.why}</Words>
      <View style={s.dots}>{plan.moves.map((m, i) => <View key={m.slot} style={[s.moveDot, i === at && s.moveDotOn, { backgroundColor: i === at ? p.onGround : p.pebbleEdge }]} />)}</View>
      <View style={s.wrap}>
        <Pebble testID="place-open-plan" on={false} role="checkbox" shape={0} style={s.chip} label={`See all ${plan.moves.length} movements`} onPress={onOpen}>{(ink) => <><Icon name="list" size="inline" color={p.onGround} /><Words role="strong" ink={ink}>{`See all ${plan.moves.length}`}</Words></>}</Pebble>
        <InfoButton testID="place-reasons" ink="ground" about="Why this plan" label="Why this plan" onPress={onReasons} />
      </View>
    </View>
  );
}

/* ---------------- keep and evening ---------------- */

export function Keep({ onChoose, said }: { onChoose: (what: 'apple' | 'email') => void; said: string | null }) {
  const { p } = useMood();
  return (
    <View style={s.stack}>
      {said ? <Words role="strong" style={s.textCenter} accessibilityLiveRegion="polite">{said}</Words> : null}
      <Pebble testID="place-keep-apple" on={false} role="radio" shape={1} style={s.row} label="Continue with Apple" onPress={() => onChoose('apple')}>{() => <><Icon name="lock-keyhole" size="inline" color={p.onGround} /><View style={s.rowWords}><Words role="strong">Continue with Apple</Words></View><Icon name="arrow-right" size="inline" color={p.onGround} /></>}</Pebble>
      <Pebble testID="place-keep-email" on={false} role="radio" shape={2} style={s.row} label="Continue with email" onPress={() => onChoose('email')}>{() => <><Icon name="mail" size="inline" color={p.onGround} /><View style={s.rowWords}><Words role="strong">Continue with email</Words></View><Icon name="arrow-right" size="inline" color={p.onGround} /></>}</Pebble>
    </View>
  );
}

export function Evening({ a, update, day, onPeek }: Part & { day: string; onPeek: () => void }) {
  const { p } = useMood();
  const options = [['tomorrow', day, 'The mat will be out'], ['today', 'A little later today', 'It stays right here'], ['later', 'I’ll choose another time', 'No rush at all']] as const;
  return (
    <View style={s.stack}>
      <View accessibilityRole="radiogroup" style={s.stack}>
        {options.map(([id, title, detail], i) => (
          <Pebble key={id} testID={`place-start-${id}`} on={a.start === id} shape={i} style={s.row} label={`${title}. ${detail}`} onPress={() => update({ start: id })}>
            {(ink) => <><View style={s.rowWords}><Words role="strong" ink={ink}>{title}</Words><Words role="small" ink={ink === 'lit' ? 'lit' : 'groundSoft'}>{detail}</Words></View><Tick on={a.start === id} /></>}
          </Pebble>
        ))}
      </View>
      <Pressable testID="place-nudge" accessibilityRole="switch" accessibilityState={{ checked: a.nudge }} accessibilityLabel="A gentle nudge on your days. Your phone will ask first." onPress={() => { haptic('selection'); update({ nudge: !a.nudge }); }} style={[s.between, s.row, s.clear]}>
        <View style={s.rowWords}><Words role="strong">A gentle nudge on your days</Words><Words role="small" ink="groundSoft">Your phone will ask first</Words></View>
        <View style={[s.switch, { borderColor: a.nudge ? p.action : p.pebbleEdge, backgroundColor: a.nudge ? p.action : p.pebble }]}><View style={[s.knob, a.nudge && s.knobOn, { backgroundColor: a.nudge ? p.onAction : p.pebbleEdge }]} /></View>
      </Pressable>
      <QuietButton testID="place-peek" label="Or have a look at it now" onPress={onPeek} />
    </View>
  );
}

/** Lanterns light one after another once everything is ready. */
export function LanternRow({ count }: { count: number }) {
  return <View style={s.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{Array.from({ length: count }, (_, i) => <LitOne key={i} i={i} />)}</View>;
}
function LitOne({ i }: { i: number }) {
  const { p, calm } = useMood();
  const up = useSharedValue(calm ? 1 : 0);
  useEffect(() => { if (!calm) up.value = withDelay(260 + i * 170, withSpring(1, { stiffness: 160, damping: 9, reduceMotion: ReduceMotion.Never })); }, [calm, i, up]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, up.value), transform: [{ translateY: (1 - up.value) * 34 }, { scale: 0.4 + up.value * 0.6 }] }));
  return (
    <Reanimated.View style={style}><Svg width={size.lantern} height={size.lantern * 1.32} viewBox="0 0 40 53"><Circle cx={20} cy={28} r={20} fill={p.glow} opacity={0.22} /><Path d="M9 13 C2 20 2 36 9 43 H31 C38 36 38 20 31 13 Z" fill={p.marigold} stroke={p.clay} strokeWidth={1.6} /><Ellipse cx={20} cy={29} rx={7} ry={9} fill={p.sun} /></Svg></Reanimated.View>
  );
}
