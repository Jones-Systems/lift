// Two numbers at most, and each one shows what it changes: age sets how long the rest bubble breathes, weight sets
// the first dumbbell. Both rest on the stripe, which gives under them.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import Reanimated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import type { Answers } from '../model';
import { startWeight, fromKg, heldFor, restFor, toKg, weightedMove } from '../plan';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { BODY_NOTE, BODY_TITLE, bodyLayout, heft, restSize } from '../shapes/later';
import { STRIPE_SPRING } from '../shapes/curve';
import { easy, edge, round, shadow, size, sp, white } from '../tokens';
import { softEase, Tap, Txt, useUi, Why } from '../ui';
import { Dial } from './laterDial';
import { late, paint } from './later.tokens';

export function BodyScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const weights = weightedMove(answers) !== null;
  const b = bodyLayout(ui, weights);
  // The words may need more room than planned (another typeface, larger text). The first row gives way, and only what
  // it cannot give moves the rest down, so the bubble always starts under the last line.
  const [read, setRead] = useState(0);
  const extra = Math.max(0, read - b.words);
  const ageH = Math.max(Math.min(b.stage, late.ageRow), b.stage - extra), push = extra - (b.stage - ageH);
  const bubble = Math.min(b.bubble, ageH - 2), bubbleX = b.bubbleX + (b.bubble - bubble) / 2;
  const w = answers.weightKg === null ? null : fromKg(answers.weightKg, answers.unit);
  const weightW = ui.large ? ui.width * 0.3 : Math.min(ui.width * 0.42, Math.max(b.stage * 1.1, ui.width * 0.36));
  const kg = answers.unit === 'kg';
  const held = heldFor(answers) === 'kettlebell' ? 'kettlebell' : 'dumbbell';
  const pounds = kg ? 'kilograms' : 'pounds';
  return (
    <Page heroH={Math.min(heroHeight('body', ui), Math.max(b.hero, 1)) + push} scrollY={scrollY} footer={<NextBar onNext={() => next()} skip="I’d rather not say" onSkip={() => next({ age: null, weightKg: null })} />}
      hero={<View style={s.fill}>
        <View style={{ minHeight: b.words }} onLayout={(e) => setRead(e.nativeEvent.layout.height)}><View style={s.head}><Txt role="title" accessibilityRole="header" style={s.fill}>{BODY_TITLE[weights ? 1 : 0]}</Txt>
          <Why label="Why we ask" title="What these change"><Txt>Age sets how long we suggest you rest between sets.</Txt>{weights ? <Txt>{`Your weight helps us guess a light first ${held}. You correct it in the first set.`}</Txt> : null}<Txt>Nothing else uses them, and you can leave them empty.</Txt></Why></View>
          {ui.short ? null : <Txt style={s.note}>{BODY_NOTE[weights ? 1 : 0]}</Txt>}</View>

        <View style={[s.stage, { height: ageH }]}>
          <View style={s.said}><Txt role="strong" tone="soft">Age</Txt><Value value={answers.age} id="age" /></View>
        </View>
        <View pointerEvents="none" style={[s.on, { left: bubbleX - bubble / 2, top: b.words + extra + (ageH - bubble) / 2 }]}><Rest answers={answers} size={bubble} /></View>
        <View style={s.dial}><Dial id="age" name="age" value={answers.age} spoken={answers.age === null ? 'Not given' : `${answers.age}. Rest ${restFor(answers)} seconds`} start={60} min={16} max={100} onChange={(age) => set({ age })} /></View>

        {weights ? <>
          <View style={[s.stage, s.end, { height: b.stage, marginTop: b.gap * 2 }]}>
            <View style={s.said}>
              <View style={[s.units, ui.large && s.wrap]} accessibilityRole="radiogroup"><Txt role="strong" tone="soft">Weight</Txt>
                {(['lb', 'kg'] as const).map((u) => { const on = u === answers.unit; return <Tap key={u} role="radio" on={on} label={u === 'lb' ? 'Pounds' : 'Kilograms'} onPress={() => set({ unit: u })} testID={`on4-unit-${u}`} style={[s.unit, { backgroundColor: on ? ui.action : white, borderColor: ui.ink, borderWidth: ui.easier ? easy.edge : 0 }]}><Txt role="strong" tone={on ? 'white' : 'ink'}>{u}</Txt></Tap>; })}</View>
              <Value value={w} id="weight" />
            </View>
          </View>
          <View pointerEvents="none" style={[s.on, { left: b.weightX - weightW / 2, top: b.weightY + push - b.stage / 2, width: weightW, height: b.stage }]}><FirstWeight answers={answers} room={b.stage} wide={weightW} /></View>
          <View style={s.dial}><Dial id="weight" name={`weight in ${pounds}`} value={w} spoken={w === null ? 'Not given' : `${w} ${pounds}. Start near ${startWeight(answers)}`} start={kg ? 70 : 155} min={kg ? 30 : 66} max={kg ? 220 : 485} jump={kg ? 1 : 2}
            onChange={(v) => set({ weightKg: toKg(v, answers.unit) })} /></View>
        </> : null}
      </View>}>
      {null}
    </Page>
  );
}
function Value({ value, id }: { value: number | null; id: string }) {
  const ui = useUi();
  return value === null ? <Txt role="heading" testID={`on4-${id}-value`}>Not given</Txt> : <Txt role={ui.short ? 'title' : 'number'} testID={`on4-${id}-value`}>{value}</Txt>;
}

/** The rest between sets, as a bubble that breathes: longer rests are rounder, fuller and slower. */
function Rest({ answers, size: d }: { answers: Answers; size: number }) {
  const ui = useUi();
  const seconds = restFor(answers);
  const k = restSize(answers);
  const grown = useSharedValue(k);
  const breath = useSharedValue(0);
  useEffect(() => { grown.value = ui.reduce ? k : withSpring(k, { stiffness: 130, damping: 18, mass: 1, reduceMotion: ReduceMotion.Never }); }, [grown, k, ui.reduce]);
  useEffect(() => {
    if (ui.reduce) return undefined;
    const half = seconds * 34;
    breath.value = withRepeat(withSequence(withTiming(1, { duration: half, easing: softEase, reduceMotion: ReduceMotion.Never }), withTiming(0, { duration: half * 1.2, easing: softEase, reduceMotion: ReduceMotion.Never })), -1, false, undefined, ReduceMotion.Never);
    return () => cancelAnimation(breath);
  }, [breath, seconds, ui.reduce]);
  const inner = useAnimatedStyle(() => ({ transform: [{ scale: 0.8 + grown.value * 0.12 + breath.value * 0.035 }] }));
  const outer = useAnimatedStyle(() => ({ transform: [{ scale: 0.86 + grown.value * 0.12 + breath.value * (0.03 + grown.value * 0.05) }] }));
  const round100 = { width: d, height: d, borderRadius: d / 2 };
  return (
    <View style={[s.center, { width: d, height: d }]}>
      <Reanimated.View style={[s.pinned, round100, s.halo, outer]} />
      <Reanimated.View style={[s.pinned, round100, { backgroundColor: paint.bubble, borderColor: ui.easier ? ui.ink : paint.bubbleRing, borderWidth: ui.easier ? easy.edge : edge.bold }, inner]} />
      <View style={s.center}>{d > 100 ? <Txt role="meta" tone="soft">Rest</Txt> : null}<Txt role={d > 130 && !ui.large ? 'title' : 'heading'} testID="on4-rest">{ui.large ? `${seconds} s` : seconds}</Txt>{ui.large ? null : <Txt role="meta" tone="soft">{d > 100 ? 'seconds' : 'sec rest'}</Txt>}</View>
    </View>
  );
}

/** The first weight, drawn as heavy as it is, with its number tied on. */
function FirstWeight({ answers, room, wide }: { answers: Answers; room: number; wide: number }) {
  const ui = useUi();
  const k = heft(answers);
  const kettle = heldFor(answers) === 'kettlebell';
  const v = useSharedValue(k);
  const land = useSharedValue(0);
  const words = startWeight(answers);
  useEffect(() => { v.value = ui.reduce ? k : withSpring(k, STRIPE_SPRING); }, [k, ui.reduce, v]);
  useEffect(() => { if (!ui.reduce) land.value = withSequence(withTiming(1, { duration: 80, reduceMotion: ReduceMotion.Never }), withSpring(0, { stiffness: 240, damping: 24, mass: 1, reduceMotion: ReduceMotion.Never })); }, [land, ui.reduce, words]);
  // It sits on the stripe, so it sinks with it.
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: room * (v.value * 0.24 - 0.06) }, { scaleX: 0.52 + v.value * 0.54 + land.value * 0.05 }, { scaleY: 0.52 + v.value * 0.54 - land.value * 0.06 }] }));
  const w = wide, h = wide * 0.56;
  return (
    <View style={[s.fill, s.center]}>
      <Reanimated.View style={[s.center, { width: w, height: h }, motion]}>
        <Svg width={w} height={h} viewBox="0 0 200 112" style={s.pinned}>
          {kettle ? <>
            <Path d="M74 52 C62 14 74 6 100 6 C126 6 138 14 126 52" stroke={paint.iron} strokeWidth={15} fill="none" strokeLinecap="round" />
            <Path d="M100 34 C136 34 148 60 144 82 C141 100 130 108 100 108 C70 108 59 100 56 82 C52 60 64 34 100 34Z" fill={paint.iron} /><Path d="M66 74 C68 58 78 48 90 45" stroke={paint.ironLight} strokeWidth={6} strokeLinecap="round" fill="none" />
          </> : <>
            <Rect x={60} y={47} width={80} height={20} rx={6} fill={paint.ironLight} />
            <Rect x={4} y={26} width={14} height={62} rx={7} fill={paint.ironLight} /><Rect x={182} y={26} width={14} height={62} rx={7} fill={paint.ironLight} />
            <Rect x={14} y={8} width={48} height={98} rx={15} fill={paint.iron} /><Rect x={138} y={8} width={48} height={98} rx={15} fill={paint.iron} />
            <Path d="M25 26V84M150 26V84" stroke={paint.ironLight} strokeWidth={6} strokeLinecap="round" />
          </>}
        </Svg>
      </Reanimated.View>
      <Tag words={words} room={room} k={k} drop={ui.large ? h * -0.72 : 0} />
    </View>
  );
}
// With very large words the tag floats above the weight, so it never hides it.
function Tag({ words, room, k, drop }: { words: string; room: number; k: number; drop: number }) {
  const ui = useUi();
  const y = useSharedValue(k);
  useEffect(() => { y.value = ui.reduce ? k : withSpring(k, STRIPE_SPRING); }, [k, ui.reduce, y]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: room * (y.value * 0.24 - 0.06) + drop }] }));
  return <Reanimated.View style={[s.pinned, s.fillAll, s.center, motion]}><View style={[s.tag, { borderColor: ui.ink }]}><Txt role="strong" testID="on4-first-weight">{words}</Txt></View></Reanimated.View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, center: { alignItems: 'center', justifyContent: 'center' }, pinned: { position: 'absolute' }, fillAll: { left: 0, top: 0, right: 0, bottom: 0 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: size.gutter }, note: { paddingHorizontal: size.gutter }, stage: { paddingHorizontal: size.gutter, justifyContent: 'center', alignItems: 'flex-start' }, end: { alignItems: 'flex-end' },
  said: { maxWidth: late.said }, on: { position: 'absolute' }, dial: { paddingHorizontal: size.gutter }, wrap: { flexWrap: 'wrap' }, units: { flexDirection: 'row', alignItems: 'center', gap: sp.s6 },
  unit: { minWidth: size.dot, minHeight: size.dot, borderRadius: round.pill, alignItems: 'center', justifyContent: 'center' },
  halo: { backgroundColor: paint.bubbleRing, opacity: late.quietOpacity }, tag: { backgroundColor: paint.tagFace, borderRadius: round.pill, borderWidth: edge.thin, paddingHorizontal: sp.s10, paddingVertical: sp.s2, boxShadow: shadow.low },
});
