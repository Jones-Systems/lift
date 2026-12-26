// The picture behind the whole first run: a colour field, a soft glow, drifting ribbons of thread, and the people who
// lean over the page. It stays mounted; each scene only gives everyone a new place, so the cast moves as one group.
import { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useLook } from '../look';
import { fields, geo, motion, type FieldName } from '../tokens';
import { Person, type PersonId } from './cast';
import { bits, box, crown, drift, fieldFor, foldLine, glow, order, pale, ribbon, stageFit, type Spot } from './cast.tokens';
import { Bird, Mug } from './stageBits';
import { places } from './stagePlaces';
import { Ribbon } from './stageRibbons';

export type SceneName =
  | 'welcome' | 'company' | 'sharing' | 'note' | 'goal' | 'experience' | 'week' | 'place' | 'care' | 'feel' | 'look' | 'plan'
  | 'invite' | 'keep' | 'door' | 'cheer';
export type StageProps = {
  scene: SceneName; company: 'friend' | 'group' | 'solo' | null; friend?: PersonId;
  ground: number; width: number; height: number; nod: number; calm?: boolean;
  /** Nobody's hair or raised hand goes above this y: the title sits there. */
  clear?: number;
};

const cast: readonly PersonId[] = ['coral', 'sky', 'fern', 'marigold', 'plum'];
const scenes = Object.keys(fieldFor) as SceneName[];
const absolute = { position: 'absolute', left: 0, top: 0 } as const;

type Mark = { x: number; y: number; k: number; turn: number };
type Frame = { ground: number; width: number };

/** Turns a spot into points: anchor, scale and lean, fitted between the header and the page's edge. */
function fit(spot: Spot, id: PersonId, { ground, width }: Frame): Mark {
  const across = 2 * spot.x - 1;
  const edge = ground + geo.bow * across * across + stageFit.press;
  const tall = ground >= stageFit.tallFrom;
  const top = ground < stageFit.lowBelow ? stageFit.low : stageFit.header;
  const room = tall ? ground * stageFit.tallShare : edge - top;
  const largest = stageFit.widest * (width / stageFit.designWidth);
  const lean = spot.pose === 'lean';
  const line = spot.line ?? (lean ? foldLine : stageFit.lineRest);
  const crownAt = spot.pose === 'cheer' ? stageFit.handsTop : crown[id] + (lean ? spot.dip ?? 0 : 0);
  const k = Math.min(largest, room / (line - crownAt), spot.size * Math.min(largest, room / stageFit.near));
  const slope = Math.atan((4 * geo.bow * across) / width) * (180 / Math.PI);
  return { x: spot.x * width, y: edge + (foldLine - line) * k, k, turn: slope * stageFit.slope };
}

type ActorProps = {
  id: PersonId; spot: Spot | null; frame: Frame; still: boolean; nod: number; raised: boolean; first: boolean; friend: PersonId;
};
const Actor = memo(function Actor({ id, spot, frame, still, nod, raised, first, friend }: ActorProps) {
  const base = stageFit.widest * (frame.width / stageFit.designWidth);
  const [last, setLast] = useState<Spot | null>(spot);
  const [here, setHere] = useState(spot !== null);
  if (spot && !here) setHere(true);
  if (spot && spot !== last) setLast(spot);
  const present = spot !== null;
  useEffect(() => {
    if (present) return undefined;
    const timer = setTimeout(() => setHere(false), still ? 0 : stageFit.gone);
    return () => clearTimeout(timer);
  }, [present, still]);

  const shown = spot ?? last;
  const mark = useMemo<Mark>(() => (shown ? fit(shown, id, frame) : { x: 0, y: 0, k: base, turn: 0 }), [shown, id, frame, base]);
  const goal = useMemo<Mark>(() => (present ? mark : {
    // Off stage is out to the nearest side, a little lower.
    ...mark, x: mark.x < frame.width / 2 ? -frame.width * stageFit.enter : frame.width * (1 + stageFit.enter), y: mark.y + geo.bow, turn: 0,
  }), [present, mark, frame.width]);
  const x = useSharedValue(goal.x);
  const y = useSharedValue(first && !still ? goal.y + box.h * goal.k * stageFit.rise : goal.y);
  const k = useSharedValue(goal.k);
  const turn = useSharedValue(goal.turn);
  const entering = useRef(!present);
  useEffect(() => {
    if (!here) { entering.current = true; return; }
    if (still) { x.value = goal.x; y.value = goal.y; k.value = goal.k; turn.value = goal.turn; return; }
    if (entering.current && present) {
      // Someone joining leans in from the side they belong to.
      entering.current = false;
      x.value = goal.x < frame.width / 2 ? -frame.width * stageFit.enter : frame.width * (1 + stageFit.enter);
      y.value = goal.y + geo.bow; k.value = goal.k; turn.value = goal.turn;
    }
    const wait = order[id] * stageFit.stagger;
    x.value = withDelay(wait, withSpring(goal.x, motion.lean));
    y.value = withDelay(wait / 2, withSpring(goal.y, motion.lean));
    k.value = withDelay(wait / 2, withSpring(goal.k, motion.lean));
    turn.value = withDelay(wait, withSpring(goal.turn, motion.lean));
  }, [goal, present, here, still, id, frame.width, x, y, k, turn]);

  const middle = (box.w / 2) * base;
  const pivot = { transformOrigin: [middle, foldLine * base, 0] };
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value - middle }, { translateY: y.value - foldLine * base }, { rotate: `${turn.value}deg` }, { scale: k.value / base }],
  }));
  if (!here || !shown) return null;
  const by = shown.held?.[0];
  return (
    <Animated.View style={[absolute, { zIndex: shown.z }, pivot, style]}>
      <Person
        id={id} height={box.h * base} bleed still={still} nod={nod} pose={raised ? 'wave' : shown.pose} gaze={shown.gaze} side={shown.side} dip={shown.dip}
        tilt={(shown.tilt ?? 0) - mark.turn * stageFit.counter} mood={shown.joy ? 'joy' : undefined}
        heldBy={by === 'friend' ? friend : by} heldSide={shown.held?.[1]}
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

function Glow({ x, y, size, still }: { x: number; y: number; size: number; still: boolean }) {
  const uid = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const left = useSharedValue(x - size / 2);
  const top = useSharedValue(y - size / 2);
  useEffect(() => {
    left.value = still ? x - size / 2 : withSpring(x - size / 2, stageFit.drift);
    top.value = still ? y - size / 2 : withSpring(y - size / 2, stageFit.drift);
  }, [left, top, x, y, size, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: left.value }, { translateY: top.value }] }));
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
  const [shareX, shareY, degrees] = drift[step % drift.length][index];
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

/** The mug and the bird keep someone company when they start alone. */
function Companions({ here, frame, still }: { here: boolean; frame: Frame; still: boolean }) {
  const size = frame.width / stageFit.designWidth;
  const edge = (share: number) => frame.ground + geo.bow * (2 * share - 1) ** 2;
  const away = useSharedValue(1);
  const [shown, setShown] = useState(here);
  if (here && !shown) setShown(true);
  useEffect(() => {
    if (still) away.value = here ? 0 : 1;
    else away.value = withDelay(here ? stageFit.gone / 3 : 0, withSpring(here ? 0 : 1, motion.lean));
    const timer = setTimeout(() => { if (!here) setShown(false); }, still ? 0 : stageFit.gone);
    return () => clearTimeout(timer);
  }, [here, still, away]);
  const mug = useAnimatedStyle(() => ({ transform: [{ translateY: away.value * bits.sink }] }));
  const bird = useAnimatedStyle(() => ({ transform: [{ translateX: away.value * bits.flyX }, { translateY: -away.value * bits.flyY }] }));
  if (!shown) return null;
  const mugSize = bits.mug * size;
  const birdSize = bits.bird * size;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 9 }]}>
      <Animated.View style={[absolute, { left: bits.mugX * frame.width - mugSize / 2, top: edge(bits.mugX) - mugSize * bits.mugRise }, mug]}>
        <Mug size={mugSize} />
      </Animated.View>
      <Animated.View style={[absolute, { left: bits.birdX * frame.width - birdSize / 2, top: edge(bits.birdX) - birdSize * bits.birdRise }, bird]}>
        <Bird size={birdSize} />
      </Animated.View>
    </View>
  );
}

export function Stage({ scene, company, friend = 'sky', ground, width, height, nod, calm = false }: StageProps) {
  const { still } = useLook();
  const frame = useMemo(() => ({ ground, width }), [ground, width]);
  const mate = friend === 'coral' ? 'sky' : friend;
  const spots = useMemo(() => places(scene, company, mate, calm), [scene, company, mate, calm]);
  const step = scenes.indexOf(scene);
  const [first, setFirst] = useState(true);
  useEffect(() => setFirst(false), []);

  // One or two people answer each nod, a different one every time; now and then with a raised hand.
  const [counts, setCounts] = useState<Partial<Record<PersonId, number>>>({});
  const [raised, setRaised] = useState<PersonId | null>(null);
  const seen = useRef(nod);
  useEffect(() => {
    if (seen.current === nod) return undefined;
    seen.current = nod;
    const here = cast.filter((id) => spots[id]);
    if (!here.length) return undefined;
    const lead = here[nod % here.length];
    const second = here.length > 2 ? here[(nod + 2) % here.length] : null;
    setCounts((now) => ({ ...now, [lead]: (now[lead] ?? 0) + 1, ...(second ? { [second]: (now[second] ?? 0) + 1 } : {}) }));
    if (still || nod % 3) return undefined;
    setRaised(here[(nod + 1) % here.length]);
    const timer = setTimeout(() => setRaised(null), stageFit.raise);
    return () => { clearTimeout(timer); setRaised(null); };
  }, [nod, spots, still]);

  const solo = company === 'solo' && scene !== 'welcome';
  return (
    <View
      pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
    >
      <Fields name={fieldFor[scene]} calm={calm} still={still} width={width} height={height} />
      {!calm && ([0, 1, 2] as const).map((index) => <Drifting key={index} index={index} step={step} still={still} width={width} height={height} />)}
      <Glow x={width / 2} y={ground - width * glow.lift} size={width * glow.size * (solo ? glow.solo : 1)} still={still} />
      {cast.map((id) => (
        <Actor key={id} id={id} spot={spots[id] ?? null} frame={frame} still={still} nod={counts[id] ?? 0} raised={raised === id} first={first} friend={mate} />
      ))}
      <Companions here={solo && ground < stageFit.tallFrom} frame={frame} still={still} />
    </View>
  );
}
