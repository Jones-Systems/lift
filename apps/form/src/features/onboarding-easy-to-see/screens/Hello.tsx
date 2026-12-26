// The first page. A sunny breakfast table fills the screen, a looking glass lies on it, and the words grow until they
// feel easy. Nothing is called a setting: the words, the glass and the button all answer the same fat control at once.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Easing, runOnJS, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass, MAX_ZOOM } from '../hello/lens';
import { Backdrop } from '../hello/scene';
import { lens as L, scenes, slide, stage, wordsAt as W } from '../hello/scenetokens';
import { SizeSlider } from '../hello/slider';
import { Say, useLook } from '../look';
import type { Answers } from '../model';
import { BigButton, Settle } from '../parts';
import { measure as M } from '../tokens';
import type { StepProps } from '../types';

/** The size control on its own, for the look sheet. */
export function SizePicker({ a, set }: { a: Answers; set: (patch: Partial<Answers>) => void }) {
  const { width } = useLook();
  return <SizeSlider a={a} set={set} width={width - M.gutter * 2} />;
}

/** `by` enlarges the copy that lies under the looking glass. */
function Words({ by = 1 }: { by?: number }) {
  const look = useLook();
  const sized = (role: 'title' | 'lead', times: number, leading: number) => ({ fontSize: look.px(role) * times * by, lineHeight: look.px(role) * times * leading * by });
  return (
    <View style={{ gap: W.gap * by }}>
      <Say role="title" color={look.c.soft} style={sized('title', W.name, W.nameLeading)}>form</Say>
      <Say role="title" accessibilityRole={by === 1 ? 'header' : undefined} style={[sized('title', W.hello, W.leading), { letterSpacing: look.px('title') * W.hello * W.tracking * by }]}>{'Good to\nsee you.'}</Say>
      <Say role="lead" style={sized('lead', 1, W.lead)}>Make the words bigger until they feel easy.</Say>
    </View>
  );
}

export function HelloStep({ a, set, next, go }: StepProps) {
  const look = useLook();
  const { c, width, still, size } = look;
  const insets = useSafeAreaInsets();
  const p = scenes[look.light];
  const scale = width / stage.width;
  const [view, setView] = useState(look.height);
  const [page, setPage] = useState(look.height);
  const [words, setWords] = useState(insets.top + look.height * 0.27);
  const [control, setControl] = useState(look.height * 0.7);
  const [held, setHeld] = useState(false);
  const moved = useRef(false);

  // The table stands on the control and the glass fits between it and the words, whatever size those are.
  const room = (control - words) / scale;
  const want = L.r[size] + L.rim / scale;
  const front = room > stage.front - stage.restY + L.minR + L.rim;
  const table = control - (front ? stage.front : stage.middle) * scale;
  const least = (L.minR + L.rim) * scale;
  const above = table + stage.restY * scale - words - L.clear;
  const outer = Math.min(want * scale, Math.max(least, above));
  const r = outer - L.rim * (outer / (want * scale));
  const restX = stage.restX * scale;
  const restY = Math.max(table + stage.restY * scale, words + L.clear + outer);
  const zoom = L.zoom[size];

  const x = useSharedValue(still ? restX : -r);
  const y = useSharedValue(still ? restY : table + stage.front * scale * 0.8);
  const radius = useSharedValue(r);
  const power = useSharedValue(zoom);
  const hold = useSharedValue(0);
  const line = useSharedValue(table);
  const drift = useSharedValue(0);
  const from = useSharedValue({ x: 0, y: 0 });
  const at = useMemo(() => ({ x, y, r: radius, zoom: power, held: hold }), [hold, power, radius, x, y]);

  const glided = useRef(false);
  useEffect(() => {
    if (still) { x.value = restX; y.value = restY; radius.value = r; power.value = zoom; line.value = table; return; }
    radius.value = withSpring(r, L.settle);
    power.value = withSpring(zoom, L.settle);
    line.value = withSpring(table, L.slide);
    if (moved.current) { y.value = withSpring(Math.min(y.value, control), L.settle); return; }
    const spring = glided.current ? L.settle : L.glide;
    x.value = withSpring(restX, spring);
    y.value = withSpring(restY, spring);
    const timer = setTimeout(() => { glided.current = true; }, L.arriveMs);
    return () => clearTimeout(timer);
  }, [control, line, power, r, radius, restX, restY, still, table, x, y, zoom]);
  useEffect(() => {
    drift.value = 0;
    if (!still) drift.value = withDelay(L.arriveMs, withRepeat(withTiming(1, { duration: L.steamMs, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [drift, still]);

  const { drag, tap } = useMemo(() => {
    const mark = (on: boolean) => { moved.current = true; setHeld(on); };
    const low = { x: width * L.edge, y: insets.top + r * 0.5 };
    const high = { x: width * (1 - L.edge), y: control - r * 0.2 };
    const clamp = (v: number, a0: number, b0: number) => { 'worklet'; return Math.min(b0, Math.max(a0, v)); };
    return {
      drag: Gesture.Pan().minDistance(0)
        .onBegin(() => { from.value = { x: x.value, y: y.value }; hold.value = withSpring(1, L.settle); runOnJS(mark)(true); })
        .onUpdate((e) => { x.value = clamp(from.value.x + e.translationX, low.x, high.x); y.value = clamp(from.value.y + e.translationY, low.y, high.y); })
        .onEnd((e) => {
          x.value = withSpring(clamp(x.value + e.velocityX * L.throw, low.x, high.x), L.settle);
          y.value = withSpring(clamp(y.value + e.velocityY * L.throw, low.y, high.y), L.settle);
        })
        .onFinalize(() => { hold.value = withSpring(0, L.settle); runOnJS(mark)(false); }),
      // A tap does the same as a drag, for anyone who would rather not hold on.
      tap: Gesture.Tap().onEnd((e) => {
        x.value = withSpring(clamp(e.x, low.x, high.x), L.glide);
        y.value = withSpring(clamp(e.y, low.y, high.y), L.glide);
        runOnJS(mark)(false);
      }),
    };
  }, [control, from, hold, insets.top, r, width, x, y]);

  const backdrop = { p, scale, line, sunR: stage.sunR, front, drift };
  return (
    <View testID="ets-step-hello" style={s.fill} onLayout={(e) => setView(e.nativeEvent.layout.height)}>
      <ScrollView style={s.fill} scrollEnabled={!held && page > view + 1} showsVerticalScrollIndicator={false} bounces={false}>
        <View style={{ minHeight: view }} onLayout={(e) => setPage(e.nativeEvent.layout.height)}>
          <GestureDetector gesture={tap} touchAction="pan-y">
            <View style={s.behind} accessible accessibilityRole="image" accessibilityLabel="A sunny breakfast table with lemons, a steaming mug, trainers, a rolled towel and a dumbbell, seen through a looking glass">
              <Backdrop {...backdrop} height={page} reach={Math.max(stage.front, (page - table) / scale + stage.spare)} />
            </View>
          </GestureDetector>
          <View style={[s.words, { paddingTop: insets.top + W.top }]} pointerEvents="none" onLayout={(e) => setWords(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
            <Settle key={size} from={glided.current ? W.grow : W.arrive} style={s.anchored}><Words /></Settle>
          </View>
          <View style={[s.picture, { minHeight: W.room * scale }]} pointerEvents="none" />
          <Glass at={at} p={p} drag={drag}>
            <Backdrop {...backdrop} height={page} reach={stage.front + stage.spare} by={MAX_ZOOM} />
            <View style={[s.copy, { left: W.side * MAX_ZOOM, top: (insets.top + W.top) * MAX_ZOOM, width: (width - W.side * 2) * MAX_ZOOM }]}><Words by={MAX_ZOOM} /></View>
          </Glass>
          <View style={[s.controls, { paddingBottom: insets.bottom + W.bottom }]} onLayout={(e) => setControl(e.nativeEvent.layout.y)}>
            <SizePicker a={a} set={set} />
            <BigButton label="That’s easy to read" onPress={next} testID="ets-next" />
            <Pressable testID="ets-account" accessibilityRole="link" accessibilityLabel="I already have an account" onPress={() => go('ready')} style={s.link}>
              <Say role="small" color={c.ink} align="center" style={s.under}>I already have an account</Say>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  behind: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  words: { paddingHorizontal: W.side },
  anchored: { transformOrigin: 'left center' },
  picture: { flexGrow: 1 },
  copy: { position: 'absolute' },
  controls: { paddingHorizontal: M.gutter, gap: W.stack },
  link: { minHeight: slide.link, justifyContent: 'center', alignSelf: 'center', paddingHorizontal: M.gap },
  under: { textDecorationLine: 'underline' },
});
