// Rest: the arch window opens until you are standing in the view. The sun crosses the sky in exactly the time that is left,
// the hills breathe slowly with you, and whatever you touch answers: a flower on the hill, a bird from the sky.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type GestureResponderEvent } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, interpolate, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useApp } from '../lab/app';
import { movement } from '../lab/data';
import { useDevice } from '../lab/device';
import { clock, isLogged, neighbour, restLeft, setText, type Session } from '../lab/model';
import { useNow } from '../lab/useLab';
import { Cloud, Drift, Posed, Sun } from './art';
import { glide, LinkBtn, Primary, RoundBtn, SetLine, Txt } from './kit';
import { rest as s, scene } from './rest.tokens';
import { Bloom, SetLeaf } from './sprig';
import { bloom } from './sprig.tokens';
import { c } from './tokens';

const hidden = { pointerEvents: 'none', 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;
/** Even, unhurried timing for the sun and the birds. */
const steady = (duration: number, easing: (t: number) => number) => ({ duration, easing, reduceMotion: ReduceMotion.Never });
export type Rect4 = { left: number; top: number; width: number; height: number };

/** `from` is the arch window on the working page: the view opens out of it and folds back into it. */
export function RestScene({ session, open, arrive, from, width, height, onGone, onOpened }: {
  session: Session; open: boolean; /** Open the window on arrival, rather than being there already. */ arrive: boolean; from: Rect4; width: number; height: number; onGone: () => void; onOpened: () => void;
}) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(arrive && !reduceMotion ? 0 : 1);
  // While it folds away it keeps showing the rest that has just ended.
  const kept = useRef(session);
  if (open) kept.current = session;
  useEffect(() => {
    const opened = (finished?: boolean) => { 'worklet'; if (finished) runOnJS(onOpened)(); };
    const gone = (finished?: boolean) => { 'worklet'; if (finished) runOnJS(onGone)(); };
    if (reduceMotion) { p.value = open ? 1 : 0; if (open) onOpened(); else onGone(); return; }
    if (open) p.value = p.value === 1 ? 1 : withDelay(arrive ? scene.wait : 0, withTiming(1, glide(scene.open), opened));
    else p.value = withTiming(0, glide(scene.close), gone);
    // Runs when `open` flips; the rest is read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const frame = useAnimatedStyle(() => {
    const t = p.value;
    const radius = (from.width / 2) * (1 - t);
    return {
      left: from.left * (1 - t), top: from.top * (1 - t), width: from.width + (width - from.width) * t, height: from.height + (height - from.height) * t,
      borderTopLeftRadius: radius, borderTopRightRadius: radius, opacity: Math.min(1, t * 9),
    };
  }, [from.left, from.top, from.width, from.height, width, height]);
  // The whole view starts small enough to fit the window and grows with it, so nothing in it is ever cut in half.
  const small = Math.max(from.width / width, from.height / height);
  const held = useAnimatedStyle(() => ({ transform: [{ scale: small + (1 - small) * p.value }] }), [small]);
  return (
    <Reanimated.View testID="t1-rest" pointerEvents={open ? 'auto' : 'none'} aria-hidden={!open} style={[s.window, frame]}>
      <Reanimated.View style={[s.view, { width, height }, held]}><Landscape session={kept.current} live={open} width={width} height={height} /></Reanimated.View>
    </Reanimated.View>
  );
}

type Grown = { id: number; kind: 'flower' | 'bird'; x: number; y: number };

function Landscape({ session, live, width, height }: { session: Session; live: boolean; width: number; height: number }) {
  const { act, reduceMotion } = useApp();
  const { short, bottom, large } = useDevice();
  const near = height * (short ? scene.nearAtShort : scene.nearAt);
  const [grown, setGrown] = useState<Grown[]>([]);
  const count = useRef(0);
  // One slow clock for the whole view: up for the in-breath, down for the longer out-breath.
  const breath = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion || !live) return undefined;
    const soft = Easing.inOut(Easing.sin);
    breath.value = withRepeat(withSequence(withTiming(1, steady(scene.breathIn, soft)), withTiming(2, steady(scene.breathOut, soft))), -1, false);
    return () => cancelAnimation(breath);
  }, [reduceMotion, live, breath]);
  const touch = (event: GestureResponderEvent) => {
    // On the web a press carries the browser's own offsets instead of a location.
    const spot = event.nativeEvent as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
    const x = spot.locationX ?? spot.offsetX ?? width / 2;
    const y = spot.locationY ?? spot.offsetY ?? height * 0.9;
    count.current += 1;
    const kind = y > near - 14 ? 'flower' : 'bird';
    // On the side with the words, flowers take the top of the hill so that none grows behind a line of type.
    const ground = kind === 'flower' && x < width * 0.58 ? Math.min(y, near + 34) : y;
    setGrown((list) => [...list, { id: count.current, kind, x, y: ground } as const].slice(-scene.most));
  };
  const planted = grown.some((g) => g.kind === 'flower');
  const { rest } = session;
  return (
    <View style={{ width, height }}>
      <View {...hidden} style={s.fill}>
        <Svg width={width} height={height}>
          <Defs><LinearGradient id="t1-rest-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={scene.sky} /><Stop offset="0.52" stopColor={scene.skyLow} /></LinearGradient></Defs>
          <Rect width={width} height={height} fill="url(#t1-rest-sky)" />
        </Svg>
        {rest ? <SunAndDusk session={session} breath={breath} width={width} horizon={height * (short ? scene.nearAtShort - 0.09 : scene.midAt)} short={short} /> : null}
        <Drift style={{ left: width * 0.62, top: height * 0.07 }}><Cloud width={width * 0.24} /></Drift>
        <Drift style={{ left: width * 0.04, top: height * 0.24 }}><Cloud width={width * 0.17} /></Drift>
        <Hills breath={breath} width={width} height={height} near={near} />
      </View>
      <Pressable testID="t1-meadow" accessibilityRole="button" accessibilityLabel="The meadow" accessibilityHint="Touch it and something small grows or flies" onPress={touch} style={s.fill} />
      <View {...hidden} style={s.fill}>
        {grown.map((g) => (g.kind === 'flower' ? <Planted key={g.id} g={g} /> : <Bird key={g.id} g={g} width={width} />))}
      </View>

      {large ? (
        // At the largest text sizes the words scroll between the clock and the controls, so nothing can overlap.
        <View pointerEvents="box-none" style={s.stack}>
          {rest ? <TimeLeft session={session} live={live} /> : null}
          <ScrollView style={s.scroll} contentContainerStyle={s.scrollInner} showsVerticalScrollIndicator={false}>
            <Next session={session} figure={0} />
            <View style={s.words}><Inked session={session} live={live} /></View>
          </ScrollView>
        </View>
      ) : (
        <View pointerEvents="none" style={[s.words, !short && s.wordsTall]}>
          {session.last ? <Inked session={session} live={live} /> : <View style={s.inked} />}
          {rest ? <TimeLeft session={session} live={live} /> : null}
          <BreathWords breath={breath} />
        </View>
      )}

      <View pointerEvents="box-none" style={[large ? null : s.foot, { paddingBottom: bottom + footRoom }]}>
        {planted || short || large ? null : <Txt kind="small" tone={c.greenDeep} style={s.hint}>Touch the hill, and something grows.</Txt>}
        {large ? null : <Next session={session} figure={short ? 122 : 158} />}
        <Steps session={session} />
        <View style={[s.controls, large && s.controlsLarge]}>
          {large ? <Ready /> : null}
          <Nudge label="−15 s" say="15 seconds less" testID="t1-rest-less" onPress={() => act({ type: 'rest-add', seconds: -15, now: Date.now() })} />
          {large ? null : <Ready />}
          <Nudge label="+15 s" say="15 seconds more" testID="t1-rest-more" onPress={() => act({ type: 'rest-add', seconds: 15, now: Date.now() })} />
        </View>
      </View>
    </View>
  );
}
const footRoom = 8;

function Ready() {
  const { act } = useApp();
  const { large } = useDevice();
  // It stands where Log stood: a double tap on Log must not also skip the rest.
  const [since] = useState(() => Date.now());
  return <Primary label="I’m ready" testID="t1-rest-ready" onPress={() => { if (Date.now() - since > scene.doubleTap) act({ type: 'rest-end' }); }} style={large ? s.readyLarge : s.ready} />;
}
function Nudge({ label, say, onPress, testID }: { label: string; say: string; onPress: () => void; testID: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={say} testID={testID} onPress={onPress} style={({ pressed }) => [s.nudge, pressed && s.nudgePressed]}><Txt kind="strong" tone={c.greenDeep}>{label}</Txt></Pressable>;
}

/* ---------------- words ---------------- */

/** The set you just did, written down: the line inks itself from left to right and a leaf opens beside it. */
function Inked({ session, live }: { session: Session; live: boolean }) {
  const { last } = session;
  if (!last) return null;
  const done = session.logged[`${last.item}:${last.set}`];
  const { move } = session.items[last.item];
  return (
    <SetLine key={session.beat} order={live ? 3 : 0}>
      <View style={s.inked}>
        <View style={s.leaf}><SetLeaf x={10} y={24} turn={24} size={22} bud={0} tone={bloom.stem} open from={0} delay={600} /></View>
        <Txt kind="aside" tone={c.greenDeep}>{done ? `Written down: ${setText(move, done)}.` : 'Written down.'}</Txt>
      </View>
    </SetLine>
  );
}

function TimeLeft({ session, live }: { session: Session; live: boolean }) {
  const { short, textScale } = useDevice();
  const now = useNow(live);
  const left = restLeft(session, now);
  const size = (short ? scene.timeShort : scene.time) * Math.min(1.12, textScale);
  return (
    <View style={s.time} accessible accessibilityRole="timer" accessibilityLabel={`${left} seconds of rest left`}>
      <Txt kind="figure" maxFontSizeMultiplier={1.1} style={[s.timeText, { fontSize: size, lineHeight: size * scene.timeLine, letterSpacing: scene.timeTight }]}>{clock(left)}</Txt>
    </View>
  );
}

function BreathWords({ breath }: { breath: SharedValue<number> }) {
  const { reduceMotion } = useApp();
  const inward = useAnimatedStyle(() => ({ opacity: reduceMotion ? 0 : interpolate(breath.value, [0, 0.12, 0.8, 1], [0, 1, 1, 0], 'clamp') }), [reduceMotion]);
  const outward = useAnimatedStyle(() => ({ opacity: reduceMotion ? 1 : interpolate(breath.value, [1, 1.12, 1.8, 2], [0, 1, 1, 0], 'clamp') }), [reduceMotion]);
  return (
    <View style={s.breath}>
      <Reanimated.View style={[s.breathWord, inward]}><Txt kind="lead" tone={c.greenDeep} style={italic}>breathe in</Txt></Reanimated.View>
      <Reanimated.View style={[s.breathWord, outward]}><Txt kind="lead" tone={c.greenDeep} style={italic}>{reduceMotion ? 'breathe slowly' : 'and slowly out'}</Txt></Reanimated.View>
    </View>
  );
}
const italic = { fontFamily: 'Newsreader400Italic' as string };

/** What is in front of you next. Step back and forth through every set; a finished one can be put right. */
function Next({ session, figure }: { session: Session; figure: number }) {
  const { at, items } = session;
  const it = items[at.item];
  const m = movement(it.move);
  const done = isLogged(session, at);
  const spec = session.logged[`${at.item}:${at.set}`] ?? it.sets[at.set];
  return (
    <View pointerEvents="none" style={s.next}>
      <View style={s.nextWords}>
        <Turned id={`${it.key}`}><Txt kind="heading" accessibilityRole="header">{m.name}</Txt></Turned>
        <Turned id={`${it.key}-${at.set}-${done}`}><Txt kind="body">{done ? `You did ${setText(it.move, spec)}` : `Next: ${setText(it.move, spec)}`}</Txt></Turned>
      </View>
      {!figure ? null : <View pointerEvents="none" style={s.figure}><Posed key={it.key} move={it.move} width={figure} height={figure * 0.86} mode="loop" weight={spec.kg > 0} /></View>}
    </View>
  );
}
function Steps({ session }: { session: Session }) {
  const { act } = useApp();
  const { large } = useDevice();
  const { at, items } = session;
  const it = items[at.item];
  return (
    <View pointerEvents="box-none" style={[s.steps, large && s.stepsLarge]}>
      <RoundBtn icon="chevron-left" label="The set before" testID="t1-rest-back" disabled={!neighbour(session, -1)} style={s.stepBtn} onPress={() => act({ type: 'browse', by: -1 })} />
      <Txt kind="strong" tone={c.greenDeep} style={s.stepText}>{`Set ${at.set + 1} of ${it.sets.length}`}</Txt>
      <RoundBtn icon="chevron-right" label="The set after" testID="t1-rest-forward" disabled={!neighbour(session, 1)} style={s.stepBtn} onPress={() => act({ type: 'browse', by: 1 })} />
      {isLogged(session, at) ? <LinkBtn label="Fix this set" icon="pencil" testID="t1-rest-fix" style={s.fix} onPress={() => act({ type: 'goto', at })} /> : null}
    </View>
  );
}
function Turned({ id, children }: { id: string; children: ReactNode }) {
  return <SetLine key={id}>{children}</SetLine>;
}

/* ---------------- weather ---------------- */

/** The sun is the timer: it stands exactly as far along its arc as the rest has come, and sets when the rest is over. */
function SunAndDusk({ session, breath, width, horizon, short }: { session: Session; breath: SharedValue<number>; width: number; horizon: number; short: boolean }) {
  const { reduceMotion } = useApp();
  const at = useSharedValue(1 - restLeft(session, Date.now()) / Math.max(1, session.rest?.total ?? 1));
  const { rest } = session;
  useEffect(() => {
    if (!rest) return undefined;
    const left = Math.max(0, rest.endsAt - Date.now());
    const here = 1 - left / (rest.total * 1000);
    if (reduceMotion) {
      // A still sun that is simply further along each time you look.
      at.value = here;
      const timer = setInterval(() => { at.value = 1 - Math.max(0, rest.endsAt - Date.now()) / (rest.total * 1000); }, 5000);
      return () => clearInterval(timer);
    }
    const catchUp = Math.min(700, left);
    const then = here + (1 - here) * (catchUp / Math.max(1, left));
    at.value = withSequence(withTiming(then, glide(catchUp)), withTiming(1, steady(left - catchUp, Easing.linear)));
    return () => cancelAnimation(at);
  }, [rest, reduceMotion, at]);
  const size = short ? scene.sunShort : scene.sun;
  const wide = size * 2.1;
  const travel = useAnimatedStyle(() => {
    const t = at.value;
    const reach = horizon + size * 0.4 - (short ? 52 : 78);
    return { transform: [{ translateX: width * (0.04 + 0.92 * t) - wide / 2 }, { translateY: horizon + size * 0.4 - Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.72) * reach - wide / 2 }] };
  });
  const halo = useAnimatedStyle(() => { const b = breath.value <= 1 ? breath.value : 2 - breath.value; return { transform: [{ scale: 0.62 + 0.38 * b }] }; });
  const dusk = useAnimatedStyle(() => ({ opacity: interpolate(at.value, [0.62, 1], [0, 0.85], 'clamp') }));
  return (
    <>
      <Reanimated.View style={[s.fill, dusk]}>
        <Svg width={width} height={horizon + 60}><Defs><LinearGradient id="t1-rest-dusk" x1="0" y1="0" x2="0" y2="1"><Stop offset="0.15" stopColor={scene.dusk} stopOpacity={0} /><Stop offset="0.9" stopColor={scene.dusk} /></LinearGradient></Defs><Rect width={width} height={horizon + 60} fill="url(#t1-rest-dusk)" /></Svg>
      </Reanimated.View>
      <Reanimated.View style={[s.free, { width: wide, height: wide, alignItems: 'center', justifyContent: 'center' }, travel]}>
        <Reanimated.View style={[s.free, halo]}><Svg width={wide} height={wide} viewBox="0 0 100 100" opacity={scene.haloFaint}><Path d="M50 1 C77 0 98 20 98.500 49 C99.500 78 79 98 51 98.500 C22 99.500 2 79 1.500 51 C0.500 23 22 2.500 50 1 Z" fill={scene.glow} /></Svg></Reanimated.View>
        <Sun size={size} glow={false} />
      </Reanimated.View>
    </>
  );
}

function Hills({ breath, width, height, near }: { breath: SharedValue<number>; width: number; height: number; near: number }) {
  const { short, large } = useDevice();
  const farAt = short ? near - height * 0.13 : height * scene.farAt;
  const midAt = short ? near - height * 0.075 : height * scene.midAt;
  return (
    <>
      <Layer breath={breath} rise={3}><Svg width={width} height={height} style={s.free}><Path d={hill(width, height, [farAt + 26, farAt - 8, farAt + 14, farAt - 20, farAt + 10])} fill={scene.far} /></Svg></Layer>
      <Layer breath={breath} rise={6}>
        <Svg width={width} height={height + 40} style={s.free}>
          <Path d={hill(width, height + 40, [midAt - 6, midAt + 18, midAt - 4, midAt + 22, midAt + 4])} fill={scene.mid} />
          {(large ? [] : [0.55, 0.61, 0.93]).map((x, i) => <Path key={x} transform={`translate(${width * x} ${midAt + 8 + i * 3}) scale(${0.8 - i * 0.12})`} d="M0 6 L0 -6 M0 -42 C-11 -24 -13 -8 0 -6 C13 -8 11 -24 0 -42 Z" fill={i % 2 ? scene.pine : scene.pineDeep} stroke={scene.pineDeep} strokeWidth={2} />)}
        </Svg>
      </Layer>
      <Layer breath={breath} rise={9}>
        <Svg width={width} height={height + 40} style={s.free}><Path d={hill(width, height + 40, [near + 14, near - 6, near + 4, near + 10, near - 12])} fill={scene.near} /><Path d={hill(width, height + 40, [near + 120, near + 92, near + 108, near + 96, near + 70])} fill={scene.nearLight} /></Svg>
      </Layer>
    </>
  );
}
/** A soft crest through evenly spaced heights, filled to the bottom of the page. */
function hill(width: number, height: number, ys: readonly number[]): string {
  const step = width / (ys.length - 1);
  const curve = ys.slice(1).map((y, i) => `C${((i + 0.5) * step).toFixed(1)} ${ys[i].toFixed(1)} ${((i + 0.5) * step).toFixed(1)} ${y.toFixed(1)} ${((i + 1) * step).toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return `M0 ${ys[0].toFixed(1)} ${curve} L${width} ${height} L0 ${height} Z`;
}
function Layer({ breath, rise, children }: { breath: SharedValue<number>; rise: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => { const b = breath.value <= 1 ? breath.value : 2 - breath.value; return { transform: [{ translateY: -b * rise }] }; });
  return <Reanimated.View style={[s.fill, style]}>{children}</Reanimated.View>;
}

/* ---------------- what your touch does ---------------- */

function Planted({ g }: { g: Grown }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? 1 : withTiming(1, glide(700)); }, [reduceMotion, p]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleY: p.value }, { rotate: `${(g.id % 2 ? 4 : -5) * p.value}deg` }] }));
  const size = 30 + (g.id % 3) * 5;
  const tall = 34 + ((g.id * 7) % 5) * 4;
  return (
    <Reanimated.View style={[s.free, foot, { left: g.x - size / 2, top: g.y - tall - size / 2, width: size, height: tall + size / 2 }, grow]}>
      <Svg width={size} height={tall + size / 2} style={s.free}><Path d={`M${size / 2} ${tall + size / 2} C${size / 2 + 3} ${tall * 0.7 + size / 2} ${size / 2 - 3} ${size} ${size / 2} ${size / 2} M${size / 2} ${tall + size / 2 - 6} C${size / 2 + 12} ${tall + size / 2 - 10} ${size / 2 + 13} ${tall + size / 2 - 18} ${size / 2 + 14} ${tall + size / 2 - 22}`} stroke={bloom.stem} strokeWidth={2.6} strokeLinecap="round" fill="none" /></Svg>
      <Bloom index={g.id} size={size} open={1} from={0} delay={240} />
    </Reanimated.View>
  );
}
const foot = { transformOrigin: '50% 100%' } as const;

/** A paper swallow that takes off from under your finger and leaves the page. */
function Bird({ g, width }: { g: Grown; width: number }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(0);
  const way = g.x < width / 2 ? 1 : -1;
  useEffect(() => { if (!reduceMotion) p.value = withTiming(1, steady(scene.birdMs, Easing.inOut(Easing.quad))); return () => cancelAnimation(p); }, [reduceMotion, p]);
  const fly = useAnimatedStyle(() => { const t = p.value; return { opacity: reduceMotion ? 1 : interpolate(t, [0, 0.04, 0.94, 1], [0, 1, 1, 0]), transform: [{ translateX: way * t * width * 0.95 }, { translateY: -Math.sin(t * Math.PI * 0.62) * 120 + Math.sin(t * 12) * 5 }, { scaleX: way }, { rotate: `${-16 + t * 14}deg` }] }; });
  const flap = useAnimatedStyle(() => ({ transform: [{ scaleY: reduceMotion ? 1 : Math.cos(p.value * 44) * 0.9 }] }));
  return (
    <Reanimated.View style={[s.free, { left: g.x - 22, top: g.y - 18 }, fly]}>
      <Svg width={44} height={36} viewBox="0 0 44 36"><Path d="M2 14 L12 18 C20 13 30 12 38 16 L43 17.500 L37 19.500 C30 25 18 25 11 21 L1 25 L8 19 Z" fill={scene.bird} /></Svg>
      <Reanimated.View style={[s.wing, flap]}><Svg width={20} height={36} viewBox="0 0 20 36"><Path d="M16 18 C10 12 4 6 0 1 C10 2 18 9 19 17 Z" fill={scene.birdWing} /></Svg></Reanimated.View>
    </Reanimated.View>
  );
}
