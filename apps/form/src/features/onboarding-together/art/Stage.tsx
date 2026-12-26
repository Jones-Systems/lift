// The picture behind the whole first run: a colour field, a soft glow, drifting ribbons of thread, and the people who
// lean over the page. It stays mounted; each scene only gives everyone a new place, so the cast moves as one group.
import { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useLook } from '../look';
import { fields, geo, motion, type FieldName } from '../tokens';
import { Person, type PersonId } from './cast';
import type { Mood } from './castArt';
import { bits, box, drift, ease, fieldFor, foldLine, glow, order, pale, ribbon, stageFit, type Spot } from './cast.tokens';
import { Mug, Notebook } from './stageBits';
import { layout, personHeight, type Beside, type Mark } from './stageLayout';
import { places, type Cast } from './stagePlaces';
import { Ribbon } from './stageRibbons';

export type SceneName =
  | 'welcome' | 'company' | 'sharing' | 'note' | 'goal' | 'experience' | 'week' | 'place' | 'care' | 'feel' | 'look' | 'plan'
  | 'invite' | 'keep' | 'door' | 'cheer';
export type StageProps = {
  scene: SceneName; company: 'friend' | 'group' | 'solo' | null; friend?: PersonId;
  /** Which of the five is you: they take the leading place, and the usual lead takes theirs. */
  me?: PersonId;
  ground: number; width: number; height: number; nod: number; calm?: boolean;
  /** Nobody's hair or raised hand goes above this y: the title sits there. */
  clear?: number;
  /** On a low picture: the free stretch of the header row (left and right in points) where people may stand tall. */
  beside?: Beside;
};

const cast: readonly PersonId[] = ['coral', 'sky', 'fern', 'marigold', 'plum'];
const scenes = Object.keys(fieldFor) as SceneName[];
/** Laughter belongs to the very end, and care speaks gently whatever the arrangement. */
const moods: Partial<Record<SceneName, Mood>> = { welcome: 'warm', company: 'warm', feel: 'warm', look: 'warm', plan: 'warm', invite: 'warm', keep: 'warm', door: 'warm', care: 'kind', cheer: 'joy' };
const nowhere: Mark = { x: 0, rise: 0, k: 1, turn: 0, dip: 0, line: 0 };
/** You and coral stand in each other's place. */
const other = (id: PersonId, me: PersonId): PersonId => (id === me ? 'coral' : id === 'coral' ? me : id);
const trade = (all: Cast, me: PersonId): Cast => (me === 'coral' ? all : Object.fromEntries(Object.entries(all).map(([id, spot]) => [other(id as PersonId, me), spot])));
const absolute = { position: 'absolute', left: 0, top: 0 } as const;

type ActorProps = {
  id: PersonId; spot: Spot | null; mark: Mark | null; line: SharedValue<number>; width: number; still: boolean; nod: number; mood?: Mood;
  first: boolean; friend: PersonId; me: PersonId; middleShare: number; crowded: boolean;
};
/** One member of the cast: joins and leaves by the nearest side, and leans over to each new place. */
const Actor = memo(function Actor({ id, spot, mark, line, width, still, nod, mood, first, friend, me, middleShare, crowded }: ActorProps) {
  const [last, setLast] = useState<{ spot: Spot; mark: Mark } | null>(spot && mark ? { spot, mark } : null);
  const [here, setHere] = useState(spot !== null);
  const present = spot !== null && mark !== null;
  if (present && !here) setHere(true);
  if (present && (spot !== last?.spot || mark !== last?.mark)) setLast({ spot, mark });
  useEffect(() => {
    if (present) return undefined;
    const timer = setTimeout(() => setHere(false), still ? 0 : stageFit.gone);
    return () => clearTimeout(timer);
  }, [present, still]);

  const now = present ? { spot, mark } : last;
  const to = now?.mark ?? nowhere;
  const outside = to.x < width / 2 ? -width * stageFit.enter : width * (1 + stageFit.enter);
  const goalX = present ? to.x : outside;
  const goalRise = present ? to.rise : to.rise + geo.bow;
  const base = personHeight(width) / box.h;
  const x = useSharedValue(goalX);
  const rise = useSharedValue(first && !still ? goalRise + stageFit.start * to.k : goalRise);
  const k = useSharedValue(to.k);
  const turn = useSharedValue(to.turn);
  const entering = useRef(!present);
  useEffect(() => {
    if (!here) { entering.current = true; return; }
    if (still) { x.value = goalX; rise.value = goalRise; k.value = to.k; turn.value = to.turn; return; }
    if (entering.current && present) {
      entering.current = false;
      x.value = outside; rise.value = goalRise; k.value = to.k; turn.value = to.turn;
    }
    const wait = order[id] * stageFit.stagger;
    x.value = withDelay(wait, withSpring(goalX, ease));
    turn.value = withDelay(wait, withSpring(to.turn, ease));
    rise.value = withSpring(goalRise, motion.sheet);
    k.value = withSpring(to.k, ease);
  }, [goalX, goalRise, to.k, to.turn, outside, present, here, still, id, x, rise, k, turn]);

  const middle = (box.w / 2) * base;
  const pivot = { transformOrigin: [middle, foldLine * base, 0] };
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - middle }, { translateY: line.value + rise.value - foldLine * base }, { rotate: `${turn.value}deg` }, { scale: k.value / base },
    ],
  }));
  if (!here || !now) return null;
  const one = now.spot;
  // A gesture only where there is room to see it whole.
  const roomy = one.pose !== 'lean' && to.line >= stageFit.gesture;
  const by = roomy ? one.held?.[0] : undefined;
  // People at the sides lean in; whoever is in the middle leans one way, then the other.
  const aside = to.x / width - middleShare;
  const toward = Math.abs(aside) < 0.06 ? (nod % 2 ? 'right' : 'left') : aside < 0 ? 'right' : 'left';
  return (
    <Animated.View style={[absolute, { zIndex: one.z }, pivot, style]}>
      <Person
        id={id} height={box.h * base} bleed still={still} nod={nod} pose={roomy || one.pose === 'lean' ? one.pose : 'rest'} gaze={one.gaze} side={one.side} dip={to.dip}
        tilt={(one.tilt ?? 0) - to.turn * stageFit.counter} mood={mood ?? one.mood}
        toward={toward} close={crowded}
        heldBy={by && other(by === 'friend' ? friend : by, me)} heldSide={one.held?.[1]}
      />
    </Animated.View>
  );
});

type Fill = { calm: boolean; still: boolean; width: number; height: number };
function Field({ name, calm, still, width, height, under }: Fill & { name: FieldName; under: boolean }) {
  const uid = `f${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const shown = useSharedValue(under ? 1 : 0);
  useEffect(() => { shown.value = withTiming(1, { duration: still ? motion.calm : motion.field }); }, [shown, still]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={calm ? pale[name] : fields[name][0]} />
            <Stop offset="1" stopColor={calm ? pale[name] : fields[name][1]} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill={`url(#${uid})`} />
      </Svg>
    </Animated.View>
  );
}

/** Colour fields cross-fade: the new one appears over the old one, which is dropped once covered. */
function Fields({ name, ...rest }: Fill & { name: FieldName }) {
  const [stack, setStack] = useState<readonly { name: FieldName; key: number }[]>([{ name, key: 0 }]);
  const top = stack[stack.length - 1];
  if (top.name !== name) setStack([...stack.slice(-2), { name, key: top.key + 1 }]);
  useEffect(() => {
    const timer = setTimeout(() => setStack((now) => (now.length > 1 ? now.slice(-1) : now)), motion.field * 1.5);
    return () => clearTimeout(timer);
  }, [name]);
  return <>{stack.map((one) => <Field key={one.key} name={one.name} under={one.key === 0} {...rest} />)}</>;
}

function Glow({ x, line, lift, size }: { x: number; line: SharedValue<number>; lift: number; size: number }) {
  const uid = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x - size / 2 }, { translateY: line.value - lift - size / 2 }] }));
  return (
    <Animated.View style={[absolute, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={uid} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={glow.colour} stopOpacity={glow.opacity} />
            <Stop offset="0.45" stopColor={glow.colour} stopOpacity={glow.opacity * 0.6} />
            <Stop offset="1" stopColor={glow.colour} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={size / 2} cy={size / 2} rx={size / 2} ry={size / 2} fill={`url(#${uid})`} />
      </Svg>
    </Animated.View>
  );
}

function Drifting({ index, step, still, width, height }: { index: 0 | 1 | 2; step: number; still: boolean; width: number; height: number }) {
  const [shareX, shareY, degrees] = drift[step === 0 ? 0 : 1 + ((step - 1) % (drift.length - 1))][index];
  const x = useSharedValue(shareX * width);
  const y = useSharedValue(shareY * height);
  const turn = useSharedValue<number>(degrees);
  useEffect(() => {
    const go = (value: typeof x, to: number) => { value.value = still ? to : withDelay(index * stageFit.stagger, withSpring(to, stageFit.drift)); };
    go(x, shareX * width); go(y, shareY * height); go(turn, degrees);
  }, [x, y, turn, shareX, shareY, degrees, width, height, still, index]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${turn.value}deg` }] }));
  return <Animated.View style={[StyleSheet.absoluteFill, { opacity: ribbon.opacity }, style]}><Ribbon index={index} width={width} height={height} /></Animated.View>;
}

type CompanionsProps = { here: boolean; size: number; width: number; line: SharedValue<number>; still: boolean };
/** A mug and a notebook keep someone company when they start alone. They rest on the page's edge. */
function Companions({ here, size, width, line, still }: CompanionsProps) {
  const edge = (share: number) => geo.bow * (2 * share - 1) ** 2;
  const lean = (share: number) => ({ transform: [{ rotate: `${Math.atan((4 * geo.bow * (2 * share - 1)) / width) * (180 / Math.PI)}deg` }] });
  const away = useSharedValue(1);
  const [shown, setShown] = useState(here);
  if (here && !shown) setShown(true);
  useEffect(() => {
    if (still) away.value = here ? 0 : 1;
    else away.value = withDelay(here ? stageFit.gone / 2 : 0, withSpring(here ? 0 : 1, ease));
    const timer = setTimeout(() => { if (!here) setShown(false); }, still ? 0 : stageFit.gone);
    return () => clearTimeout(timer);
  }, [here, still, away]);
  const mug = bits.mug * size;
  const book = bits.book * size;
  const rest = useAnimatedStyle(() => ({ transform: [{ translateY: line.value + away.value * bits.sink }] }));
  if (!shown) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 9 }, rest]}>
      <View style={[absolute, { left: bits.mugX * width - mug / 2, top: edge(bits.mugX) - mug * bits.mugRise }]}><Mug size={mug} /></View>
      <View style={[absolute, { left: bits.bookX * width - book / 2, top: edge(bits.bookX) - book * bits.bookRise + stageFit.press / 2 }, lean(bits.bookX)]}><Notebook size={book} /></View>
    </Animated.View>
  );
}

export function Stage({ scene, company, friend = 'sky', me = 'coral', ground, width, height, nod, calm = false, clear, beside }: StageProps) {
  const { still } = useLook();
  const { top } = useSafeAreaInsets();
  const from = beside?.left;
  const to = beside?.right;
  // Everyone rides on the page's edge: this line moves exactly as the page does.
  const line = useSharedValue(ground);
  useEffect(() => { line.value = still ? withTiming(ground, { duration: motion.calm }) : withSpring(ground, motion.sheet); }, [ground, still, line]);
  // Places are written with coral in the lead; you and coral change places when you are someone else.
  const mate = friend === 'coral' || friend === me ? (me === 'coral' ? 'sky' : me) : friend;
  const { spots, marks } = useMemo<{ spots: Cast; marks: Partial<Record<PersonId, Mark>> }>(() => {
    const free = clear === undefined ? Infinity : ground - clear;
    // When very large words fill the welcome, the picture steps aside for them.
    if (free < stageFit.noneBelow) return { spots: {}, marks: {} };
    const few = calm || free < stageFit.fewBelow;
    const under = trade(places(scene, company, mate, few), me);
    const below = layout(under, { ground, width, top, clear, tallHeader: from !== undefined, photo: !few && free > stageFit.rowBelow && (scene === 'welcome' || (scene === 'cheer' && company === 'group')) });
    if (from === undefined || to === undefined) return { spots: under, marks: below };
    // On a low picture people stand beside the header text when that makes their faces clearly bigger.
    const place = { ground, width, top, beside: { left: from, right: to } };
    let next = trade(places(scene, company, mate, true), me);
    let tall = layout(next, place);
    if ((tall[me]?.k ?? 1) < stageFit.lone) {
      next = trade(places(scene, 'solo', mate, true), me);
      tall = layout(next, place);
    }
    const bigger = (tall[me]?.k ?? 0) > (below[me]?.k ?? 0) * stageFit.worth;
    return bigger ? { spots: next, marks: tall } : { spots: under, marks: below };
  }, [scene, company, mate, me, calm, ground, width, top, clear, from, to]);
  const step = scenes.indexOf(scene);
  const [first, setFirst] = useState(true);
  useEffect(() => setFirst(false), []);

  // One or two people answer each nod, a different one every time.
  const [counts, setCounts] = useState<Partial<Record<PersonId, number>>>({});
  const seen = useRef(nod);
  useEffect(() => {
    if (seen.current === nod) return;
    seen.current = nod;
    const here = cast.filter((id) => spots[id]);
    if (!here.length) return;
    const lead = here[nod % here.length];
    const second = here.length > 2 ? here[(nod + 2) % here.length] : null;
    setCounts((now) => ({ ...now, [lead]: (now[lead] ?? 0) + 1, ...(second ? { [second]: (now[second] ?? 0) + 1 } : {}) }));
  }, [nod, spots]);

  // Skeins run behind the people, never behind words.
  const threads = !calm && (clear === undefined || ground - clear > ribbon.least);
  const all = Object.values(marks);
  const middleShare = all.length ? all.reduce((sum, one) => sum + one.x, 0) / all.length / width : 0.5;
  const solo = company === 'solo' && scene !== 'welcome';
  return (
    <View
      pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
    >
      <Fields name={fieldFor[scene]} calm={calm} still={still} width={width} height={height} />
      {threads && ([0, 1, 2] as const).map((index) => <Drifting key={index} index={index} step={step} still={still} width={width} height={height} />)}
      <Glow x={width / 2} line={line} lift={width * glow.lift} size={width * glow.size * (solo ? glow.solo : 1)} />
      {cast.map((id) => (
        <Actor
          key={id} id={id} spot={spots[id] ?? null} mark={marks[id] ?? null} line={line} width={width} still={still} nod={counts[id] ?? 0}
          mood={moods[scene]} first={first} friend={mate} me={me} middleShare={middleShare} crowded={all.length > 2}
        />
      ))}
      <Companions
        here={solo} size={Math.min(width / stageFit.designWidth, Math.max(bits.smallest, marks[me]?.k ?? 1))}
        width={width} line={line} still={still}
      />
    </View>
  );
}
