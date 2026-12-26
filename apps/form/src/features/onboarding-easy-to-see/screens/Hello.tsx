// The first page. A sunny breakfast table fills the screen, a looking glass lies on it, and the words grow until they
// feel easy. Nothing is called a setting: the words, the glass and the button all answer the same fat control at once.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Easing, runOnJS, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass, MAX_ZOOM } from '../hello/lens';
import { Backdrop, FRONT_SPOT, LOW_SPOT, SPOTS } from '../hello/scene';
import { lens as L, scenes, slide, stage, wordsAt as W } from '../hello/scenetokens';
import { SizeSlider } from '../hello/slider';
import { Say, useLook } from '../look';
import type { Answers } from '../model';
import { BigButton, Settle, type Explain } from '../parts';
import { measure as M } from '../tokens';
import type { StepProps } from '../types';

/** The size control on its own, for the look sheet. */
export function SizePicker({ a, set }: { a: Answers; set: (patch: Partial<Answers>) => void }) {
  const { width } = useLook();
  return <SizeSlider a={a} set={set} width={width - M.gutter * 2} />;
}

const BACK: Explain = {
  title: 'Welcome back.',
  body: ['Sign in and your plan is where you left it.'],
  choices: [
    { label: 'Continue with Apple', said: 'This is a preview, so nothing was opened. In the app, Apple’s sign-in would open now.' },
    { label: 'Continue with email', said: 'This is a preview, so nothing was opened. In the app, you would type your email now.' },
  ],
  close: 'I’m new here',
};

/** `by` enlarges the copy that lies under the looking glass. */
function Words({ by = 1 }: { by?: number }) {
  const look = useLook();
  const hello = look.small ? W.helloSmall : W.hello;
  const sized = (role: 'title' | 'lead', times: number, leading: number) => ({ fontSize: look.px(role) * times * by, lineHeight: look.px(role) * times * leading * by });
  return (
    <View style={{ gap: W.gap * by }}>
      <Say role="title" color={look.c.soft} style={sized('title', W.name, W.nameLeading)}>form</Say>
      <Say role="title" accessibilityRole={by === 1 ? 'header' : undefined} style={[sized('title', hello, W.leading), { letterSpacing: look.px('title') * hello * W.tracking * by }]}>{'Good to\nsee you.'}</Say>
      <Say role="lead" style={sized('lead', 1, W.lead)}>Make the words bigger until they feel easy.</Say>
    </View>
  );
}

export function HelloStep({ a, set, next, ask }: StepProps) {
  const look = useLook();
  const { c, width, still, size, small } = look;
  const insets = useSafeAreaInsets();
  const p = scenes[look.light];
  const scale = width / stage.width;
  const [view, setView] = useState(look.height);
  const [words, setWords] = useState(insets.top + look.height * W.guess);
  const [foot, setFoot] = useState(look.height * W.footGuess);
  const [held, setHeld] = useState(false);
  const moved = useRef(false);
  const last = useRef({ size, up: true });
  if (last.current.size !== size) { last.current = { size, up: size > last.current.size }; moved.current = false; }

  // The control and the button always stay in view. The table stands on them, the glass fits between them and the
  // words, and when there is little room it is the table that gives way: it sinks behind the control.
  const page = Math.max(view, words + W.room + foot);
  const control = page - foot;
  const want = L.r[size] + L.rim;
  const front = (control - words) / scale > stage.front - stage.restY + want;
  const table = Math.max(control - (front ? stage.front : stage.middle) * scale, words + stage.sky * scale);
  const above = table + stage.restY * scale - words - L.clear;
  const outer = Math.min(want * scale, Math.max((L.minR + L.rim) * scale, above));
  const r = outer * (L.r[size] / want);
  const restX = stage.restX * scale;
  const restY = Math.max(table + stage.restY * scale, words + L.clear + outer);
  const zoom = Math.min(L.zoom[size], Math.max(L.zoomLeast, r / (L.window * scale)));

  const x = useSharedValue(still ? restX : -r);
  const y = useSharedValue(still ? restY : table + stage.front * scale * 0.8);
  const radius = useSharedValue(r);
  const power = useSharedValue(zoom);
  const hold = useSharedValue(0);
  const floor = useSharedValue(words + L.clear);
  const free = useSharedValue(false);
  const line = useSharedValue(table);
  const away = useSharedValue(front ? 0 : 1);
  const drift = useSharedValue(0);
  const from = useSharedValue({ x: 0, y: 0 });
  const at = useMemo(() => ({ x, y, r: radius, zoom: power, held: hold, floor, free }), [floor, free, hold, power, radius, x, y]);

  const glided = useRef(false);
  useEffect(() => {
    floor.value = words + L.clear;
    if (still) { radius.value = r; power.value = zoom; line.value = table; away.value = front ? 0 : 1; } else {
      radius.value = withSpring(r, L.settle);
      power.value = withSpring(zoom, L.settle);
      // On a short phone the table steps aside at once, so nothing passes behind the growing words.
      line.value = small && table > line.value ? table : withSpring(table, L.slide);
      away.value = withSpring(front ? 0 : 1, L.slide);
    }
    if (moved.current) return;
    free.value = false;
    const spring = glided.current ? L.settle : L.glide;
    x.value = still ? restX : withSpring(restX, spring);
    y.value = still ? restY : withSpring(restY, spring);
    const timer = setTimeout(() => { glided.current = true; }, L.arriveMs);
    return () => clearTimeout(timer);
  }, [away, floor, free, front, line, power, r, radius, restX, restY, small, still, table, words, x, y, zoom]);
  useEffect(() => {
    drift.value = 0;
    if (!still) drift.value = withDelay(L.arriveMs, withRepeat(withTiming(1, { duration: L.steamMs, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [drift, still]);

  // While the glass is elsewhere the ladybird walks on, so there is always someone to find again.
  const [bug, setBug] = useState(0);
  const { drag, tap } = useMemo(() => {
    const mark = (on: boolean) => { moved.current = true; setHeld(on); };
    const left = (toX: number, toY: number) => setBug((now) => {
      if (Math.hypot(toX / scale - SPOTS[now][0], (toY - table) / scale - SPOTS[now][1]) < L.near) return now;
      return (now + 1) % (front ? FRONT_SPOT + 1 : FRONT_SPOT);
    });
    const low = { x: width * L.edge, y: insets.top + r * 0.5 };
    const high = { x: width * (1 - L.edge), y: control - r * 0.2 };
    // It may be held over the words to read them larger; let go there and it slides back below them.
    const under = Math.min(high.y, words + L.clear + outer);
    const clamp = (v: number, min: number, max: number) => { 'worklet'; return Math.min(max, Math.max(min, v)); };
    return {
      drag: Gesture.Pan().minDistance(0)
        .onBegin(() => { y.value = Math.max(y.value, low.y); from.value = { x: x.value, y: y.value }; free.value = true; hold.value = withSpring(1, L.settle); runOnJS(mark)(true); })
        .onUpdate((e) => { x.value = clamp(from.value.x + e.translationX, low.x, high.x); y.value = clamp(from.value.y + e.translationY, low.y, high.y); })
        .onEnd((e) => {
          const toX = clamp(x.value + e.velocityX * L.throw, low.x, high.x);
          const toY = clamp(y.value + e.velocityY * L.throw, under, high.y);
          x.value = withSpring(toX, L.settle);
          y.value = withSpring(toY, L.settle);
          runOnJS(left)(toX, toY);
        })
        .onFinalize(() => { hold.value = withSpring(0, L.settle); runOnJS(mark)(false); }),
      // A tap does the same as a drag, for anyone who would rather not hold on.
      tap: Gesture.Tap().onEnd((e) => {
        const to = { x: clamp(e.x, low.x, high.x), y: clamp(e.y, under, high.y) };
        free.value = true;
        x.value = withSpring(to.x, L.glide);
        y.value = withSpring(to.y, L.glide);
        runOnJS(mark)(false);
        runOnJS(left)(to.x, to.y);
      }),
    };
  }, [control, free, from, front, hold, insets.top, outer, r, scale, table, width, words, x, y]);

  const head = (table - words) / scale;
  const setting = { p, scale, line, away, drift, head, bug: bug === 0 && head < stage.lowHead ? LOW_SPOT : bug };
  const account = (label: string, style: StyleProp<ViewStyle>) => (
    <Pressable testID="ets-account" accessibilityRole="link" accessibilityLabel="I already have an account" onPress={() => ask(BACK)} style={[s.link, style]}>
      <Say role="small" color={c.ink} align="center" style={s.under}>{label}</Say>
    </Pressable>
  );
  return (
    <View testID="ets-step-hello" style={s.fill} onLayout={(e) => setView(e.nativeEvent.layout.height)}>
      <ScrollView style={s.fill} scrollEnabled={!held && page > view + 1} showsVerticalScrollIndicator={false} bounces={false}>
        <View style={{ height: page }}>
          <GestureDetector gesture={tap} touchAction="pan-y">
            <View style={s.behind} accessible accessibilityRole="image" accessibilityLabel="A sunny breakfast table with lemons, a steaming mug, flowers, trainers, a rolled towel and a dumbbell, seen through a looking glass">
              <Backdrop {...setting} height={page} reach={Math.max(stage.front, (page - table) / scale + stage.spare)} />
            </View>
          </GestureDetector>
          <View style={[s.words, { paddingTop: insets.top + W.top }]} pointerEvents="none" onLayout={(e) => setWords(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
            <Settle key={size} from={glided.current && last.current.up ? W.grow : W.arrive} style={s.anchored}><Words /></Settle>
          </View>
          <Glass at={at} p={p} drag={drag}>
            <Backdrop {...setting} height={page} reach={stage.front + stage.spare} by={MAX_ZOOM} />
            <View style={[s.copy, { left: W.side * MAX_ZOOM, top: (insets.top + W.top) * MAX_ZOOM, width: (width - W.side * 2) * MAX_ZOOM }]}><Words by={MAX_ZOOM} /></View>
          </Glass>
          {small ? account('Sign in', [s.corner, { top: insets.top + W.bottom }]) : null}
        </View>
      </ScrollView>
      <View style={[s.controls, small && s.controlsSmall, { paddingBottom: insets.bottom + (small ? W.stack : W.bottom) }]} onLayout={(e) => setFoot(e.nativeEvent.layout.height)}>
        <SizeSlider a={a} set={set} width={width - (small ? slide.narrowSide : M.gutter) * 2} />
        <BigButton label={small || look.roomy ? 'Easy to read' : 'That’s easy to read'} onPress={next} testID="ets-next" />
        {small ? null : account('I already have an account', s.centered)}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  behind: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  words: { paddingHorizontal: W.side },
  anchored: { transformOrigin: 'left top' },
  copy: { position: 'absolute' },
  controls: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: M.gutter, gap: W.stack },
  controlsSmall: { paddingHorizontal: slide.narrowSide },
  link: { minHeight: slide.link, justifyContent: 'center', paddingHorizontal: M.gap },
  centered: { alignSelf: 'center' },
  corner: { position: 'absolute', right: M.tight },
  under: { textDecorationLine: 'underline' },
});
