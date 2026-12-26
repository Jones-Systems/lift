// Rest: the view in the arch window opens until you are standing in it. Only the landscape travels; the words arrive at full
// size once it is there. The sun crosses the sky in exactly the time that is left, the hills breathe slowly with you, and a
// touch is answered quietly: grasses on the hill, a pair of swallows from the sky.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type GestureResponderEvent } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, interpolate, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useApp } from '../lab/app';
import { movement } from '../lab/data';
import { useDevice } from '../lab/device';
import { clock, isLogged, lookingAhead, neighbour, restLeft, setText, type Session } from '../lab/model';
import { useNow } from '../lab/useLab';
import { Cloud, Drift, Posed, Sun } from './art';
import { glide, Primary, Quiet, RoundBtn, SetLine, Txt } from './kit';
import { rest as s, scene } from './rest.tokens';
import { SetLeaf } from './sprig';
import { bloom } from './sprig.tokens';
import { c } from './tokens';

const hidden = { pointerEvents: 'none', 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;
/** Even, unhurried timing for the sun and the birds. */
const steady = (duration: number, easing: (t: number) => number) => ({ duration, easing, reduceMotion: ReduceMotion.Never });
export type Rect4 = { left: number; top: number; width: number; height: number };

/** `from` is the arch window on the working page: the view opens out of it and folds back into it. `foot` is the room the buttons below take. */
export function RestScene({ session, open, arrive, from, width, height, foot, onGone, onOpened }: {
  session: Session; open: boolean; /** Open the window on arrival, rather than being there already. */ arrive: boolean; from: Rect4; width: number; height: number; foot: number; onGone: () => void; onOpened: () => void;
}) {
  const { reduceMotion } = useApp();
  const start = arrive && !reduceMotion ? 0 : 1;
  const p = useSharedValue(start);
  const words = useSharedValue(start);
  // While it folds away it keeps showing the rest that has just ended.
  const kept = useRef(session);
  if (open) kept.current = session;
  useEffect(() => {
    const opened = (finished?: boolean) => { 'worklet'; if (finished) runOnJS(onOpened)(); };
    const gone = (finished?: boolean) => { 'worklet'; if (finished) runOnJS(onGone)(); };
    if (reduceMotion) { p.value = open ? 1 : 0; words.value = p.value; if (open) onOpened(); else onGone(); return; }
    if (open) {
      if (p.value === 1) return;
      const wait = arrive ? scene.wait : 0;
      p.value = withDelay(wait, withTiming(1, glide(scene.open), opened));
      words.value = withDelay(wait + scene.wordsAfter, withTiming(1, glide(scene.wordsIn)));
    } else {
      // The words leave first, so none of them ever crosses the page underneath.
      words.value = withTiming(0, glide(scene.wordsOut));
      p.value = withDelay(scene.wordsOut, withTiming(0, glide(scene.close), gone));
    }
    // Runs when `open` flips; the rest is read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const frame = useAnimatedStyle(() => {
    const t = p.value;
    const radius = (from.width / 2) * (1 - t);
    return {
      left: from.left * (1 - t), top: from.top * (1 - t), width: from.width + (width - from.width) * t, height: from.height + (height - from.height) * t,
      borderTopLeftRadius: radius, borderTopRightRadius: radius, opacity: Math.min(1, Math.max(0, t - scene.closed) * scene.dissolve),
    };
  }, [from.left, from.top, from.width, from.height, width, height]);
  // The view starts small enough to fit the window and grows with it, so nothing in it is ever cut in half.
  const small = Math.max(from.width / width, from.height / height);
  const held = useAnimatedStyle(() => ({ transform: [{ scale: small + (1 - small) * p.value }] }), [small]);
  const set = useAnimatedStyle(() => ({ opacity: words.value, transform: [{ translateY: (1 - words.value) * scene.wordsRise }] }));
  // One slow clock for the whole view: up for the in-breath, down for the longer out-breath.
  const breath = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion || !open) return undefined;
    const soft = Easing.inOut(Easing.sin);
    breath.value = withRepeat(withSequence(withTiming(1, steady(scene.breathIn, soft)), withTiming(2, steady(scene.breathOut, soft))), -1, false);
    return () => cancelAnimation(breath);
  }, [reduceMotion, open, breath]);
  return (
    <View testID="t1-rest" pointerEvents={open ? 'box-none' : 'none'} aria-hidden={!open} style={s.fill}>
      <Reanimated.View testID="t1-rest-view" style={[s.window, frame]}>
        <Reanimated.View style={[s.view, { width, height }, held]}><Landscape session={kept.current} breath={breath} width={width} height={height} /></Reanimated.View>
      </Reanimated.View>
      <Reanimated.View testID="t1-rest-words" pointerEvents="box-none" style={[s.fill, { bottom: foot }, set]}><Words session={kept.current} live={open} breath={breath} /></Reanimated.View>
    </View>
  );
}

type Grown = { id: number; kind: 'grass' | 'bird'; x: number; y: number };

function Landscape({ session, breath, width, height }: { session: Session; breath: SharedValue<number>; width: number; height: number }) {
  const { reduceMotion } = useApp();
  const { short, large } = useDevice();
  const near = height * (short ? scene.nearAtShort : scene.nearAt);
  const [grown, setGrown] = useState<Grown[]>([]);
  const count = useRef(0);
  const touch = (event: GestureResponderEvent) => {
    // On the web a press carries the browser's own offsets instead of a location.
    const spot = event.nativeEvent as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
    const x = spot.locationX ?? spot.offsetX ?? width / 2;
    const y = spot.locationY ?? spot.offsetY ?? height * 0.9;
    count.current += 1;
    const kind = y > near - 14 ? 'grass' : 'bird';
    // On the side with the words, grasses keep to the hill behind so that none grows through a line of type.
    const ground = kind === 'grass' && x < width * 0.6 ? Math.min(y, near - 22) : y;
    if (kind === 'bird' && reduceMotion) {
      // Without motion they simply hang in the open sky, clear of the words, one pair at a time.
      const at = { x: Math.min(width * 0.86, Math.max(width * 0.42, x)), y: height * (short ? scene.stillBirdShort : scene.stillBird) };
      setGrown((list) => [...list.filter((g) => g.kind !== 'bird'), { id: count.current, kind, ...at }]);
      return;
    }
    setGrown((list) => [...list, { id: count.current, kind, x, y: ground } as const].slice(-scene.most));
  };
  const { rest } = session;
  return (
    <View style={{ width, height }}>
      <View {...hidden} style={s.fill}>
        <Svg width={width} height={height}>
          <Defs><LinearGradient id="t1-rest-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={scene.sky} /><Stop offset="0.52" stopColor={scene.skyLow} /></LinearGradient></Defs>
          <Rect width={width} height={height} fill="url(#t1-rest-sky)" />
        </Svg>
        {rest ? <SunAndDusk session={session} breath={breath} width={width} horizon={height * (short ? scene.nearAtShort - 0.09 : scene.midAt)} short={short} /> : null}
        {large ? null : <><Drift style={{ left: width * 0.66, top: height * 0.3 }}><Cloud width={width * 0.26} /></Drift><Drift style={{ left: width * 0.05, top: height * 0.24 }}><Cloud width={width * 0.2} /></Drift></>}
        <Hills breath={breath} width={width} height={height} near={near} />
      </View>
      <Pressable testID="t1-meadow" accessibilityRole="button" accessibilityLabel="The meadow" accessibilityHint="Touch it, and grasses grow or a bird flies up" onPress={touch} style={s.fill} />
      <View {...hidden} style={s.fill}>
        {grown.map((g) => (g.kind === 'grass' ? <Tuft key={g.id} g={g} beat={count.current} near={near} height={height} /> : <Swallows key={g.id} g={g} width={width} />))}
      </View>
    </View>
  );
}

/** Everything there is to read, at its own size: the time, the breath, and what comes next. */
function Words({ session, live, breath }: { session: Session; live: boolean; breath: SharedValue<number> }) {
  const { short, large } = useDevice();
  const { rest } = session;
  const rested = rest ? <TimeLeft session={session} live={live} /> : null;
  if (large) {
    // At the largest text sizes the words scroll between the clock and the buttons, so nothing can overlap.
    return (
      <View pointerEvents="box-none" style={s.stack}>
        <View pointerEvents="box-none" style={s.timeRow}><RestLess />{rested}<RestMore /></View>
        <ScrollView style={s.scroll} contentContainerStyle={s.scrollInner} showsVerticalScrollIndicator={false}>
          <Next session={session} figure={0} />
          <View style={s.words}><Inked session={session} live={live} /></View>
        </ScrollView>
        <Instead session={session} />
        <Steps session={session} />
      </View>
    );
  }
  return (
    <>
      <View pointerEvents="none" style={[s.words, !short && s.wordsTall]}>
        {session.last ? <Inked session={session} live={live} /> : <View style={s.inked} />}
        {rested}
        <BreathWords breath={breath} />
      </View>
      <View pointerEvents="box-none" style={s.foot}>
        <Next session={session} figure={short ? 118 : 150} />
        <Instead session={session} />
        <Steps session={session} />
      </View>
    </>
  );
}

/** The buttons under the thumb, exactly where Log stood. `onReady` ends the rest. */
export function RestControls({ onReady }: { onReady: () => void }) {
  const { large } = useDevice();
  return (
    <View style={s.controls}>
      {large ? null : <RestLess />}
      <Primary label="I’m ready" testID="t1-rest-ready" onPress={onReady} style={s.ready} />
      {large ? null : <RestMore />}
    </View>
  );
}
function RestLess() {
  const { act } = useApp();
  return <Nudge label="−15 s" say="15 seconds less" testID="t1-rest-less" onPress={() => act({ type: 'rest-add', seconds: -15, now: Date.now() })} />;
}
function RestMore() {
  const { act } = useApp();
  return <Nudge label="+15 s" say="15 seconds more" testID="t1-rest-more" onPress={() => act({ type: 'rest-add', seconds: 15, now: Date.now() })} />;
}
function Nudge({ label, say, onPress, testID }: { label: string; say: string; onPress: () => void; testID: string }) {
  const { large } = useDevice();
  return <Pressable accessibilityRole="button" accessibilityLabel={say} testID={testID} onPress={onPress} style={({ pressed }) => [s.nudge, large && s.nudgeLarge, pressed && s.nudgePressed]}><Txt kind="strong" tone={c.greenDeep} maxFontSizeMultiplier={1.3} style={large ? s.nudgeWords : null}>{label}</Txt></Pressable>;
}

/* ---------------- words ---------------- */

/** "10 reps, 8 kg each" breaks after the comma, never inside a number and its unit. */
const together = (text: string) => text.replace(/(\d+) (reps?|seconds|kg)( each)?/g, (_, n: string, unit: string, each?: string) => `${n}\u00a0${unit}${each ? '\u00a0each' : ''}`);

/** The set you just did, written down, with the leaf it opened. */
function Inked({ session, live }: { session: Session; live: boolean }) {
  const { last } = session;
  if (!last) return null;
  const done = session.logged[`${last.item}:${last.set}`];
  const { move } = session.items[last.item];
  return (
    <SetLine key={session.beat} order={live ? 1 : 0}>
      <View style={s.inked} accessibilityLiveRegion="polite">
        <View style={s.leaf}><SetLeaf x={10} y={24} turn={24} size={22} bud={0} tone={bloom.stem} open /></View>
        <Txt kind="aside" tone={c.greenDeep}>{done ? `Written down: ${together(setText(move, done))}.` : 'Written down.'}</Txt>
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

/** What is in front of you: the set that comes next, or whichever one you have stepped to. */
function Next({ session, figure }: { session: Session; figure: number }) {
  const { at, items } = session;
  const it = items[at.item];
  const m = movement(it.move);
  const done = isLogged(session, at);
  const set = session.logged[`${at.item}:${at.set}`] ?? it.sets[at.set];
  const spec = together(setText(it.move, set));
  const line = done ? `You did ${spec}` : lookingAhead(session) ? `Looking ahead: ${spec}` : `Next: ${spec}`;
  return (
    <View pointerEvents="none" style={s.next}>
      <View style={s.nextWords}>
        <Turned id={it.key}><Txt kind="heading" accessibilityRole="header">{m.name}</Txt></Turned>
        <Turned id={`${it.key}-${at.set}-${line}`}><Txt kind="body" testID="t1-rest-next">{line}</Txt></Turned>
      </View>
      {!figure ? null : <View pointerEvents="none" style={s.figure}><Posed key={it.key} move={it.move} width={figure} height={figure * 0.86} mode="loop" weight={set.kg > 0} /></View>}
    </View>
  );
}
/** Only when you have stepped away from the next set: begin this one, or put a finished one right. */
function Instead({ session }: { session: Session }) {
  const { act } = useApp();
  const { large } = useDevice();
  const done = isLogged(session, session.at);
  if (!done && !lookingAhead(session)) return null;
  return (
    <View pointerEvents="box-none" style={s.instead}>
      <Quiet label={done ? 'Fix this set' : large ? 'Start this one' : 'Start this one instead'} icon={done ? 'pencil' : undefined} testID={done ? 't1-rest-fix' : 't1-rest-start-here'} style={s.insteadBtn} onPress={() => act({ type: 'start-here' })} />
    </View>
  );
}
function Steps({ session }: { session: Session }) {
  const { act } = useApp();
  const { at, items } = session;
  return (
    <View pointerEvents="box-none" style={s.steps}>
      <RoundBtn icon="chevron-left" label="The set before" testID="t1-rest-back" disabled={!neighbour(session, -1)} style={s.stepBtn} onPress={() => act({ type: 'browse', by: -1 })} />
      <Txt kind="strong" tone={c.greenDeep} style={s.stepText}>{`Set ${at.set + 1} of ${items[at.item].sets.length}`}</Txt>
      <RoundBtn icon="chevron-right" label="The set after" testID="t1-rest-forward" disabled={!neighbour(session, 1)} style={s.stepBtn} onPress={() => act({ type: 'browse', by: 1 })} />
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
        <Sun size={size} />
      </Reanimated.View>
    </>
  );
}

type Crest = (t: number) => number;
/** A soft crest through evenly spaced heights. */
const crestOf = (ys: readonly number[]): Crest => (t) => {
  const x = Math.min(0.9999, Math.max(0, t)) * (ys.length - 1);
  const i = Math.floor(x);
  const u = x - i;
  return ys[i] + (ys[i + 1] - ys[i]) * u * u * (3 - 2 * u);
};
const POINTS = 48;
const along = (crest: Crest, width: number, from = 0, to = 1, down = 0): string => Array.from({ length: POINTS + 1 }, (_, i) => { const t = from + ((to - from) * i) / POINTS; return `${i ? 'L' : 'M'}${(t * width).toFixed(1)} ${(crest(t) + down).toFixed(1)}`; }).join(' ');
/** Where each cut line under a crest starts and stops, as shares of the width. */
const CUTS = [[0.03, 0.34, 0.42, 0.78], [0.12, 0.56, 0.63, 0.97], [0.02, 0.2, 0.3, 0.88], [0.18, 0.47, 0.7, 0.94], [0.06, 0.3, 0.52, 0.72]] as const;
/** One sheet of hill with the lines a gouge leaves along its slope. */
function Ridge({ width, height, ys, tone, cut, lines, gap }: { width: number; height: number; ys: readonly number[]; tone: string; cut: string; lines: number; gap: number }) {
  const { hill, grooves } = useMemo(() => {
    const crest = crestOf(ys);
    return {
      hill: `${along(crest, width)} L${width} ${height} L0 ${height} Z`,
      grooves: CUTS.slice(0, lines).map(([a, b, d, e], k) => { const down = (k + 1) * gap + k * k * 0.8; return `${along(crest, width, a, b, down)} ${along(crest, width, d, e, down)}`; }).join(' '),
    };
  }, [width, height, ys, lines, gap]);
  return <><Path d={hill} fill={tone} />{!grooves ? null : <Path d={grooves} stroke={cut} strokeWidth={scene.hairline} strokeLinecap="round" fill="none" />}</>;
}
/** Poplars, cut with one light line each. */
const TREES = [[0.53, 1], [0.575, 0.74], [0.605, 0.9], [0.92, 0.7], [0.955, 0.52]] as const;

function Hills({ breath, width, height, near }: { breath: SharedValue<number>; width: number; height: number; near: number }) {
  const { short, large } = useDevice();
  const farAt = short ? near - height * 0.13 : height * scene.farAt;
  const midAt = short ? near - height * 0.075 : height * scene.midAt;
  const shape = useMemo(() => ({
    far: [farAt + 26, farAt - 8, farAt + 14, farAt - 20, farAt + 10], mid: [midAt - 6, midAt + 18, midAt - 4, midAt + 22, midAt + 4],
    near: [near + 14, near - 6, near + 4, near + 10, near - 12], front: [near + 120, near + 92, near + 108, near + 96, near + 70],
  }), [farAt, midAt, near]);
  const ground = crestOf(shape.mid);
  const deep = height + 40;
  return (
    <>
      <Layer breath={breath} rise={3}><Svg width={width} height={deep} style={s.free}><Ridge width={width} height={deep} ys={shape.far} tone={scene.far} cut={scene.farCut} lines={large ? 0 : 3} gap={6} /></Svg></Layer>
      <Layer breath={breath} rise={6}>
        <Svg width={width} height={deep} style={s.free}>
          {(large ? [] : TREES).map(([x, k]) => (
            <G key={x} transform={`translate(${width * x} ${ground(x) + 3}) scale(${k})`}>
              <Path d="M-0.900 0 L-0.500 -9 L0.500 -9 L0.900 0 Z M0 -58 C-3.500 -48 -7.500 -30 -6.200 -16 C-5.500 -8.500 -2.500 -5 0 -5 C2.500 -5 5.500 -8.500 6.200 -16 C7.500 -30 3.500 -48 0 -58 Z" fill={scene.poplar} />
              <Path d="M-2.300 -13 C-3.400 -23 -2.400 -34 -0.600 -44 M0.500 -11 C0.200 -19 0.600 -26 1.400 -33" stroke={scene.poplarCut} strokeWidth={0.9} strokeLinecap="round" fill="none" />
            </G>
          ))}
          <Ridge width={width} height={deep} ys={shape.mid} tone={scene.mid} cut={scene.midCut} lines={large ? 0 : 4} gap={7} />
        </Svg>
      </Layer>
      <Layer breath={breath} rise={9}>
        <Svg width={width} height={deep} style={s.free}>
          <Ridge width={width} height={deep} ys={shape.near} tone={scene.near} cut={scene.nearCut} lines={large ? 0 : 3} gap={8} />
          <Ridge width={width} height={deep} ys={shape.front} tone={scene.front} cut={scene.frontCut} lines={large ? 0 : 1} gap={9} />
        </Svg>
      </Layer>
    </>
  );
}
function Layer({ breath, rise, children }: { breath: SharedValue<number>; rise: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => { const b = breath.value <= 1 ? breath.value : 2 - breath.value; return { transform: [{ translateY: -b * rise }] }; });
  return <Reanimated.View style={[s.fill, style]}>{children}</Reanimated.View>;
}

/* ---------------- what your touch does ---------------- */

/** Blades and stems in a 60 by 80 box, rooted at the middle of its foot. */
const blade = (bend: number, tall: number, x = 30): string => `M${x - 1.2} 80 C${x + bend * 0.1} ${80 - tall * 0.5} ${x + bend * 0.45} ${80 - tall * 0.85} ${x + bend} ${80 - tall} C${x + bend * 0.6} ${80 - tall * 0.75} ${x + bend * 0.25 + 1.6} ${80 - tall * 0.45} ${x + 1.4} 80 Z`;
const HERBS = [
  { // wild oats
    blades: [blade(-20, 40), blade(17, 46), blade(-9, 52, 32)], front: [blade(24, 32, 32), blade(-26, 27, 28)],
    stem: 'M30 80 C31 58 33 36 41 18 M33.800 45 C36 41 39 39 42 38 M35.700 36 C34 31 32 28 29 26 M38 27 C41 25 44 24 47 24',
    seeds: [[43.500, 38.500, 62], [27.500, 23.500, -38], [49, 24.500, 72], [42.500, 14, 22]],
  },
  { // cow parsley
    blades: [blade(-15, 34), blade(21, 38)], front: [blade(12, 26, 32), blade(-22, 24, 29)],
    stem: 'M30 80 C29 60 30 44 30 28 M30 28 L17 17 M30 28 L23 12.500 M30 28 L30 10.500 M30 28 L37 12.500 M30 28 L43 17 M30 52 C35 47 39 44 42 38',
    umbel: [[17, 17], [23, 12.500], [30, 10.500], [37, 12.500], [43, 17], [42, 38]],
  },
  { // plantain
    blades: [blade(-24, 30), blade(22, 28), blade(8, 40)], front: [blade(-13, 24, 32), blade(27, 20, 31)],
    stem: 'M30 80 C28 60 25 46 21 34 M31 80 C32 58 35 40 38 26 M30 80 C30 64 30 56 30 48',
    seeds: [[19.800, 27, -16], [39.600, 18.500, 14], [30, 41.500, 0]],
  },
] as const;

/** A few wild stems come up where you touched and lean once in the breeze. Everything already standing leans with them. */
function Tuft({ g, beat, near, height }: { g: Grown; beat: number; near: number; height: number }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  const lean = useSharedValue(0);
  useEffect(() => { p.value = reduceMotion ? 1 : withTiming(1, glide(scene.growMs)); return () => cancelAnimation(p); }, [reduceMotion, p]);
  useEffect(() => {
    if (reduceMotion) return undefined;
    const soft = Easing.inOut(Easing.sin);
    lean.value = withSequence(withTiming(1, steady(700, soft)), withTiming(-0.45, steady(1100, soft)), withTiming(0.15, steady(1000, soft)), withTiming(0, steady(900, soft)));
    return () => cancelAnimation(lean);
  }, [beat, reduceMotion, lean]);
  const herb = HERBS[g.id % HERBS.length];
  // Nearer to you is larger.
  const size = 40 + 32 * Math.min(1, Math.max(0, (g.y - near + 22) / (height * 0.3))) + (g.id % 3) * 4;
  const k = size / 80;
  const box = { left: g.x - 30 * k, top: g.y - size, width: 60 * k, height: size };
  const flip = g.id % 2 ? 1 : -1;
  return (
    <View style={[s.free, box, { transform: [{ scaleX: flip }] }]}>
      <Sway p={p} lean={lean} from={0} by={5}><Svg width={60 * k} height={size} viewBox="0 0 60 80">{herb.blades.map((d) => <Path key={d} d={d} fill={scene.blade} />)}</Svg></Sway>
      <Sway p={p} lean={lean} from={0.2} by={3.4}>
        <Svg width={60 * k} height={size} viewBox="0 0 60 80">
          <Path d={herb.stem} stroke={scene.stem} strokeWidth={1.3} strokeLinecap="round" fill="none" />
          {'seeds' in herb ? herb.seeds.map(([x, y, turn]) => <Path key={x} d="M0 -7 C-3 -4 -3 4 0 7 C3 4 3 -4 0 -7 Z" transform={`translate(${x} ${y}) rotate(${turn})`} fill={scene.seed} />) : herb.umbel.map(([x, y], i) => <Path key={x} transform={`translate(${x} ${y}) scale(${i === 5 ? 0.75 : 1})`} d="M-4.200 0 a1.300 1.300 0 1 0 2.600 0 a1.300 1.300 0 1 0 -2.600 0 M-1.300 -1.600 a1.300 1.300 0 1 0 2.600 0 a1.300 1.300 0 1 0 -2.600 0 M1.600 0 a1.300 1.300 0 1 0 2.600 0 a1.300 1.300 0 1 0 -2.600 0 M-2.600 -3.400 a1.100 1.100 0 1 0 2.200 0 a1.100 1.100 0 1 0 -2.200 0 M0.400 -3.400 a1.100 1.100 0 1 0 2.200 0 a1.100 1.100 0 1 0 -2.200 0" fill={scene.umbel} />)}
        </Svg>
      </Sway>
      <Sway p={p} lean={lean} from={0.08} by={6.5}><Svg width={60 * k} height={size} viewBox="0 0 60 80">{herb.front.map((d) => <Path key={d} d={d} fill={scene.bladeLight} />)}</Svg></Sway>
    </View>
  );
}
function Sway({ p, lean, from, by, children }: { p: SharedValue<number>; lean: SharedValue<number>; from: number; by: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => { const t = Math.min(1, Math.max(0, (p.value - from) / (1 - from))); return { transform: [{ rotate: `${lean.value * by}deg` }, { scaleY: t }, { scaleX: 0.5 + 0.5 * t }] }; });
  return <Reanimated.View style={[s.free, rooted, style]}>{children}</Reanimated.View>;
}
const rooted = { transformOrigin: '50% 100%' } as const;

/** Two swallows, no more than a few strokes of ink, that cross the sky and leave the page. */
function Swallows({ g, width }: { g: Grown; width: number }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(0);
  const way = g.x < width / 2 ? 1 : -1;
  useEffect(() => { if (!reduceMotion) p.value = withTiming(1, steady(scene.birdMs, Easing.inOut(Easing.quad))); return () => cancelAnimation(p); }, [reduceMotion, p]);
  return <><Swallow p={p} g={g} way={way} width={width} size={36} behind={0} /><Swallow p={p} g={g} way={way} width={width} size={26} behind={0.09} /></>;
}
function Swallow({ p, g, way, width, size, behind }: { p: SharedValue<number>; g: Grown; way: number; width: number; size: number; behind: number }) {
  const { reduceMotion } = useApp();
  const fly = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (p.value - behind) / (1 - behind)));
    return {
      opacity: reduceMotion ? 1 : interpolate(t, [0, 0.05, 0.92, 1], [0, 1, 1, 0]),
      transform: [{ translateX: way * (t * width * 0.95 - behind * 260) }, { translateY: -Math.sin(t * Math.PI * 0.6) * 130 + Math.sin(t * 9 + behind * 30) * 6 + behind * 190 }, { rotate: `${way * (-14 + t * 16)}deg` }, { scaleX: way }],
    };
  });
  // A few beats, then a glide, the way swallows do.
  const beat = useAnimatedStyle(() => { const t = p.value * 5.5 + behind * 7; const part = t - Math.floor(t); return { transform: [{ scaleY: reduceMotion || part > 0.62 ? 1 : 0.62 + 0.38 * Math.cos((part / 0.62) * Math.PI * 4) }] }; });
  return (
    <Reanimated.View style={[s.free, { left: g.x - size / 2, top: g.y - size / 2 }, fly]}>
      <Reanimated.View style={beat}><Svg width={size} height={size * 0.6} viewBox="0 0 40 24"><Path d="M20.500 11 C17 5 10 1.500 1 2 C8.500 4 14 8 18 13.500 L11 21.500 L19 17 L20 22.500 L22 15.800 C25 16 27.300 15 29.500 13.300 L25.500 11.300 C28 7 32.500 4.300 38.500 3.300 C31 1.500 24 4.500 20.500 11 Z" fill={scene.bird} /></Svg></Reanimated.View>
    </Reanimated.View>
  );
}
