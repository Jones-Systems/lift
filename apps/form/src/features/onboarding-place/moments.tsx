// The questions, one per moment of the day. They sit straight on the ground of the scene; what they change is
// drawn behind them.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { MINUTES } from '../onboarding/model';
import { Icon } from '../shared/icons';
import { haptic } from '../shared/motion';
import { s, size } from './layout.tokens';
import {
  AREAS, DAY_NAMES, EXPERIENCE, GEAR, GEAR_FOR, GOALS, KG_PER_LB, MAX_GOALS, PLACES, areaWords, buildFirstWorkout, doseText, loadText, restSecondsFor, toggle, usesWeight,
  warmupMinutesFor, withJustMe, withPlace, type Answers, type Experience, type FirstWorkout, type GoalKey, type Place, type Weekday,
} from './model';
import { mix, type Look } from './paletteTokens';
import { GearIcon } from './scene/Gear';
import { layout as L, motion as M } from './tokens';
import { TRAIL_DETAIL } from './words';
import { InfoButton, Pebble, Tick, useMood, Words, QuietButton } from './ui';

export type Update = (patch: Partial<Answers>, reply?: string) => void;
type Part = { a: Answers; update: Update };

/* ---------------- light ---------------- */

export function LightChoice({ a, update }: Part) {
  const { p, big } = useMood();
  const options: readonly { id: Look; title: string; detail: string }[] = [
    { id: 'soft', title: 'Standard', detail: 'Softer color' },
    { id: 'clear', title: 'Easier to see', detail: 'Larger text, stronger contrast' },
  ];
  return (
    <View accessibilityRole="radiogroup" style={big ? s.stack : s.pair}>
      {options.map((o, i) => {
        const on = (a.look ?? 'soft') === o.id;
        return (
          <Pebble key={o.id} testID={`place-light-${o.id}`} on={on} shape={i} label={`${o.title}. ${o.detail}`} style={big ? s.row : s.half} onPress={() => update({ look: o.id })}>
            {(ink) => (
              <>
                <View style={big ? undefined : s.between}><SizeGlyph bright={o.id === 'clear'} color={on ? p.onLit : p.onGround} />{big ? null : <Tick on={on} />}</View>
                <View style={big ? s.rowWords : undefined}><Words role="strong" ink={ink}>{o.title}</Words><Words role="small" ink={ink}>{o.detail}</Words></View>
              </>
            )}
          </Pebble>
        );
      })}
    </View>
  );
}
/** The difference itself: a letter as it will look. */
function SizeGlyph({ bright, color }: { bright: boolean; color: string }) {
  return <Words role={bright ? 'number' : 'title'} color={color} accessibilityElementsHidden importantForAccessibility="no">Aa</Words>;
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
            onPress={() => (full ? update({}, 'Three is the most. Tap one to remove it.') : update({ goals: toggle(a.goals, g.key) }, on ? undefined : replies[g.key]))}>
            {(ink) => (
              <>
                <HopeGlyph id={g.key} />
                <View style={s.rowWords}><Words role="strong" ink={ink}>{g.title}</Words>{short ? null : <Words role="small" ink={ink === 'lit' ? 'lit' : 'groundSoft'}>{g.detail}</Words>}</View>
                <Tick on={on} ghost />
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
  const line = { stroke: p.onGround, strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  const soft = { ...line, stroke: p.clay } as const;
  const art: Record<GoalKey, ReactNode> = {
    'less-pain': <><Path d="M4 33 C13 33 24 31 24 24 C24 18 13 19 13 13 C13 8 20 7 27 7" {...soft} /><Path d="M27 33 H36 M30 28.5 H36" {...line} /></>,
    stronger: <><Path d="M6 34 C5 29 10 27.6 20 27.6 S35 29 34 34 Z" {...line} /><Path d="M10 27.4 C9 22.6 13 21 20.5 21 S31 22.8 30 27.6" {...line} /><Path d="M14 20.8 C13.4 16.6 16 15 20 15 S26.8 16.8 26 20.9" {...soft} /></>,
    'keep-up-family': <><Path d="M13 13.4 A3.2 3.2 0 1 0 12.9 13.4 M13 16 V25 L9 35 M13 25 L17 35 M8.6 22 L13 17 L18 21.6" {...line} /><Path d="M27 14.4 A3 3 0 1 0 26.9 14.4 M27 17 V25.4 L23.4 35 M27 25.4 L31 35 M22.6 22.4 L27 18 L31.4 22.6" {...soft} /></>,
    independent: <><Path d="M4 35 H12 V29 H20 V23 H28 V17 H36" {...line} /><Path d="M8 23 L32 5 M8 23 V29 M32 5 V11" {...soft} /></>,
    'build-muscle': <><Path d="M3 34 L15 11 L24 27 L28.4 20.6 L37 34 Z" {...line} /><Path d="M11.2 18.6 L15 21.4 L18.6 17.6" {...soft} /></>,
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
          <Pebble testID={`place-trail-${e.value}`} on={a.experience === e.value} shape={i} style={s.row} label={`${e.title}. ${TRAIL_DETAIL[e.value]}`} onPress={() => update({ experience: e.value }, replies[e.value])}>
            {(ink) => (
              <>
                <View style={s.rowWords}><Words role="strong" ink={ink}>{e.title}</Words><Words role="small" ink={ink === 'lit' ? 'lit' : 'groundSoft'}>{TRAIL_DETAIL[e.value]}</Words></View>
                <Tick on={a.experience === e.value} ghost />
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
    if (!on && a.days.length >= 5) { update({}, 'Five is the most we plan. Rest days matter too.'); return; }
    const days = DAYS.filter((x) => (x === d ? !on : a.days.includes(x)));
    update({ days }, days.length >= 2 ? daysLine(days) : 'Choose at least two.');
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
      swing.value = withSequence(withTiming(index % 2 ? 4 : -4, { duration: M.press * 3, reduceMotion: ReduceMotion.Never }), withSpring(0, { stiffness: 60, damping: 7, mass: 1, reduceMotion: ReduceMotion.Never }));
    }
  }, [on, calm, index, light, swing]);
  const hang = useAnimatedStyle(() => ({ transform: [{ translateY: -size.lantern / 2 }, { rotate: `${swing.value}deg` }, { translateY: size.lantern / 2 }] }));
  const glow = useAnimatedStyle(() => ({ opacity: light.value, transform: [{ scale: 0.6 + light.value * 0.4 }] }));
  const lit = useAnimatedStyle(() => ({ opacity: light.value }));
  const body = (paper: string, edge: string, core?: string) => (
    <Svg width={size.lantern} height={size.lantern * 1.32} viewBox="0 0 40 53">
      <Path d="M20 0 V9" stroke={p.woodShade} strokeWidth={1.4} />
      <Path d="M15 9 H25 V11 H15 Z" fill={p.woodShade} />
      <Path d="M14 11 C8.4 17 8.4 39 14 45 H26 C31.6 39 31.6 17 26 11 Z" fill={paper} />
      <Path d="M11.4 18 H28.6 M10.1 24.6 H29.9 M10.1 31.4 H29.9 M11.4 38 H28.6" stroke={edge} strokeWidth={0.8} opacity={0.7} />
      {core ? <Ellipse cx={20} cy={29} rx={5} ry={9} fill={core} opacity={0.85} /> : null}
      <Path d="M15 45 H25 V47 H15 Z" fill={p.woodShade} />
    </Svg>
  );
  return (
    <Pressable testID={`place-day-${day}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={DAY_NAMES[day]} accessibilityHint={on ? 'Removes this day' : 'Adds this day'}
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
  const line = { stroke: p.onGround, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  const soft = { ...line, stroke: p.clay } as const;
  return (
    <Svg width={size.placeArt} height={size.placeArt} viewBox="0 0 46 46" accessibilityElementsHidden importantForAccessibility="no">
      {id === 'home' ? <><Path d="M5 22 L23 7 L41 22 M9.4 19 V40 H36.6 V19" {...line} /><Path d="M18.6 40 V28 H27.4 V40" {...soft} /></>
        : id === 'outside' ? <><Path d="M23 41 V20 M23 31 L30 25 M23 27 L17 22.4" {...line} /><Path d="M23 34 C12 35 8 28 11.4 21.4 C10.6 12 17 5.4 23 5 C30 5.6 36 12 34.8 21.6 C38 28.6 33.4 35 23 34" {...soft} /><Path d="M12 41 H34" {...line} /></>
          : <><Path d="M14.6 23 H31.4" {...line} /><Path d="M10 12.6 H14.6 V33.4 H10 Z M31.4 12.6 H36 V33.4 H31.4 Z" {...line} /><Path d="M6 17.6 V28.4 M40 17.6 V28.4" {...soft} /></>}
    </Svg>
  );
}

export function GearShelf({ a, update, replies }: Part & { replies: Readonly<Record<string, string>> }) {
  const { p, short, big } = useMood();
  const list = GEAR_FOR[a.place ?? 'home'];
  return (
    <View style={s.stack}>
      <View style={s.gearGrid}>
        {list.map((id) => {
          const on = a.gear.includes(id);
          return (
            <Pressable key={id} testID={`place-gear-${id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={GEAR[id].label} accessibilityHint={GEAR[id].note}
              onPress={() => { haptic('light'); update({ gear: toggle(a.gear, id), gearNone: false, swaps: {} }, on ? undefined : replies[id]); }}
              style={({ pressed }) => [s.gearCell, short && s.gearCellShort, (big || list.length === 4) && s.gearCellHalf, pressed && s.pressed]}>
              <View><GearIcon id={id} size={short ? size.gearSmall : size.gear} ghost={!on} />{on ? <View style={[s.badge, { backgroundColor: p.action }]}><Icon name="check" size="status" color={p.onAction} /></View> : null}</View>
              <Words role={on ? 'smallStrong' : 'small'} style={s.textCenter}>{GEAR[id].label}</Words>
            </Pressable>
          );
        })}
      </View>
      <View style={s.wrap}>
        <Pebble testID="place-gear-none" multi on={a.gearNone} style={s.chip} label="No equipment" onPress={() => update(withJustMe(a, !a.gearNone), a.gearNone ? undefined : 'Everything will use your own body weight.')}>
          {(ink) => <Words role="strong" ink={ink}>No equipment</Words>}
        </Pebble>
      </View>
    </View>
  );
}

/* ---------------- go gently ---------------- */

export function Gentle({ a, update }: Part) {
  return (
    <View style={s.wrap}>
      {AREAS.map((area, i) => {
        const on = a.areas.includes(area.key);
        return (
          <Pebble key={area.key} testID={`place-area-${area.key}`} multi on={on} shape={i} style={s.chip} label={area.label}
            onPress={() => update({ areas: toggle(a.areas, area.key), areasNone: false, areasSkipped: false, worsening: null, swaps: {} }, on ? undefined : area.key === 'other' ? 'Noted. We’ll ask one more thing about it.' : `Noted. We’ll go easy on ${areaWords([area.key])}.`)}>
            {(ink) => <Words role="strong" ink={ink}>{area.label}</Words>}
          </Pebble>
        );
      })}
      <Pebble testID="place-area-none" multi on={a.areasNone} shape={2} style={s.chip} label="None, nothing to work around"
        onPress={() => update({ areasNone: !a.areasNone, areas: [], areasSkipped: false, worsening: null, swaps: {} }, a.areasNone ? undefined : 'Good. You can change this any time.')}>
        {(ink) => <Words role="strong" ink={ink}>None</Words>}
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
  const first = useMemo(() => buildFirstWorkout(a).moves.find((m) => m.sets[0].kg !== null && m.prop !== 'barbell'), [a]);
  return (
    <View style={s.stack}>
      <Dial testID="place-age" label="Age" unit="years" value={a.age} start={50} min={16} max={100} onChange={(age) => update({ age })}
        effect={`Rest ${restSecondsFor(a)} seconds · warm up ${warmupMinutesFor(a)} minutes`} />
      {usesWeight(a) ? (
        <Dial testID="place-weight" label="Weight" unit={lb ? 'lb' : 'kg'} value={shown} start={lb ? 160 : 72} min={lb ? 70 : 32} max={lb ? 440 : 200}
          onChange={(v) => update({ weightKg: v === null ? null : lb ? v * KG_PER_LB : v })}
          effect={first ? `First ${first.name.toLowerCase()}: ${loadText(first.sets[0].kg, a.unit, first.prop, first.each)}` : 'Sets your first weights'}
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
  const { p, calm, big } = useMood();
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
  if (!move) return <Words role="strong" style={s.textCenter}>Once you’ve had it checked, tell us and we’ll build your first workout together.</Words>;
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
      <View style={big ? undefined : s.twoLines}><Words role="strong" style={s.textCenter} testID="place-move-why">{move.why}</Words></View>
      <View style={s.dots}>{plan.moves.map((m, i) => <View key={m.slot} style={[s.moveDot, i === at && s.moveDotOn, { backgroundColor: i === at ? p.onGround : p.pebbleEdge }]} />)}</View>
      <View style={s.wrap}>
        <Pebble testID="place-open-plan" on={false} role="checkbox" shape={0} style={s.chip} label={`See all ${plan.moves.length} movements`} onPress={onOpen}>{(ink) => <><Icon name="list" size="inline" color={p.onGround} /><Words role="strong" ink={ink}>{`See all ${plan.moves.length}`}</Words></>}</Pebble>
        <InfoButton testID="place-reasons" ink="ground" about="Why this plan" label="Why this plan" onPress={onReasons} />
      </View>
    </View>
  );
}

/* ---------------- keep and evening ---------------- */

export function Keep({ onChoose, said, verb = 'Continue' }: { onChoose: (what: 'apple' | 'email') => void; said: string | null; verb?: string }) {
  const { p } = useMood();
  return (
    <View style={s.stack}>
      {said ? <Words role="strong" style={s.textCenter} accessibilityLiveRegion="polite">{said}</Words> : null}
      <Pebble testID="place-keep-apple" on={false} role="radio" shape={1} style={s.row} label={`${verb} with Apple`} onPress={() => onChoose('apple')}>{() => <><Icon name="lock-keyhole" size="inline" color={p.onGround} /><View style={s.rowWords}><Words role="strong">{`${verb} with Apple`}</Words></View><Icon name="arrow-right" size="inline" color={p.onGround} /></>}</Pebble>
      <Pebble testID="place-keep-email" on={false} role="radio" shape={2} style={s.row} label={`${verb} with email`} onPress={() => onChoose('email')}>{() => <><Icon name="mail" size="inline" color={p.onGround} /><View style={s.rowWords}><Words role="strong">{`${verb} with email`}</Words></View><Icon name="arrow-right" size="inline" color={p.onGround} /></>}</Pebble>
    </View>
  );
}

export function Evening({ a, update, day, onPeek }: Part & { day: string; onPeek: (() => void) | null }) {
  const { p } = useMood();
  const options = [['tomorrow', day, 'Your next training day'], ['today', 'Later today', 'The mat stays out for you']] as const;
  const said: Readonly<Record<string, string>> = { tomorrow: `Set for ${day}.`, today: 'Set for later today. No clock is running.' };
  return (
    <View style={s.stack}>
      <View accessibilityRole="radiogroup" style={s.stack}>
        {options.map(([id, title, detail], i) => (
          <Pebble key={id} testID={`place-start-${id}`} on={a.start === id} shape={i} style={s.row} label={`${title}. ${detail}`} onPress={() => update({ start: id }, said[id])}>
            {(ink) => <><View style={s.rowWords}><Words role="strong" ink={ink}>{title}</Words><Words role="small" ink={ink === 'lit' ? 'lit' : 'groundSoft'}>{detail}</Words></View><Tick on={a.start === id} ghost /></>}
          </Pebble>
        ))}
      </View>
      <Pressable testID="place-nudge" accessibilityRole="switch" accessibilityState={{ checked: a.nudge }} accessibilityLabel="A reminder on your days. Your phone will ask first." onPress={() => { haptic('selection'); update({ nudge: !a.nudge }, a.nudge ? undefined : 'We’ll remind you on those days only.'); }} style={[s.between, s.row, s.clear]}>
        <View style={s.rowWords}><Words role="strong">A reminder on your days</Words><Words role="small" ink="groundSoft">Your phone will ask first</Words></View>
        <View style={[s.switch, { borderColor: a.nudge ? p.action : p.pebbleEdge, backgroundColor: a.nudge ? p.action : p.pebble }]}><View style={[s.knob, a.nudge && s.knobOn, { backgroundColor: a.nudge ? p.onAction : p.pebbleEdge }]} /></View>
      </Pressable>
      {onPeek ? <QuietButton testID="place-peek" label="See the first workout" onPress={onPeek} /> : null}
    </View>
  );
}
