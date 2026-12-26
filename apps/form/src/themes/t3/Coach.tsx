// The coach: a conversation in notes of paper. The box to write in never leaves the screen.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View, type TextInput as Input } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useDemo, useRoom } from '../t3t4-core/app';
import { COACH_HELLO, COACH_OPENERS, exerciseOf, sessionWorkout, todayWorkout, type ChatEntry } from '../t3t4-core/model';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { RevealArea, useRevealHub } from '../t3t4-core/reveal';
import { Bloom, flowerOf } from './flowers';
import { Button, Lay, Paper, pebblePath, Press, RoundButton, Txt } from './kit';
import { useSheet } from './stage';
import { c, motion, size, sp, type } from './tokens';
import { useBigText } from './WorkoutPaper';
import { SwapFor } from './WorkoutSheets';

const SLIPS = [c.blush, c.bluePale, c.butterPale, c.mint] as const;

export function Coach() {
  const { state, act, reduceMotion } = useDemo();
  const { width, height, tall, compact } = useRoom();
  const large = useBigText();
  const hub = useRevealHub();
  const scroller = useRef<ScrollView>(null);
  const { chat } = state;
  const say = (text: string) => act({ type: 'ask', text });
  const fresh = chat.length === 0;
  const live = !!state.session && state.session.phase !== 'finished';
  const big = fresh && tall && !large && !live;
  return (
    <View testID="t3-coach" style={s.fill}>
      <RevealArea hub={hub}>
        <ScrollView ref={scroller} style={s.fill} contentContainerStyle={s.talk} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} onScroll={hub.notify}
          onContentSizeChange={() => { if (!fresh) scroller.current?.scrollToEnd({ animated: !reduceMotion }); }}>
          {big ? (
            <View style={s.welcome}>
              <Lay turn={2.4} style={s.bubble}><Paper color={c.paper} seed={6} r={34} wander={5} style={s.bubblePaper}><Txt role="heading" accessibilityRole="header">{COACH_HELLO}</Txt></Paper></Lay>
              <View style={s.big}><Portrait dim={Math.min(width * 0.62, height * 0.3)} waves /></View>
            </View>
          ) : (
            <View style={s.hello}>
              {large ? null : <Portrait dim={compact ? 92 : 104} />}
              <Lay turn={3} style={s.fill}><Paper color={c.paper} seed={6} r={30} wander={4} style={s.first}><Txt role="aside" accessibilityRole="header">{COACH_HELLO}</Txt></Paper></Lay>
            </View>
          )}
          {fresh ? (
            <View style={s.slips}>
              {COACH_OPENERS.map((text, i) => (
                <Lay key={text} order={i + 1} turn={5} style={large ? s.slipWide : { width: (width - size.gutter * 2) * (i % 3 === 0 ? 0.46 : 0.5) }}>
                  <Press label={text} tip={2} onPress={() => say(text)}>
                    <Paper color={SLIPS[i]} seed={i + 81} r={28} wander={4} style={[s.slip, compact && s.slipCompact, live && s.slipLive]}><Txt role={compact ? 'strong' : 'heading'}>{text}</Txt></Paper>
                  </Press>
                </Lay>
              ))}
            </View>
          ) : chat.map((entry, i) => <Note key={entry.id} entry={entry} last={i === chat.length - 1} />)}
        </ScrollView>
      </RevealArea>
      {fresh || large ? null : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.strip} contentContainerStyle={s.stripRow} keyboardShouldPersistTaps="handled">
          {COACH_OPENERS.map((text, i) => <Press key={text} label={text} onPress={() => say(text)}><Paper color={SLIPS[i]} seed={i + 91} r={20} wander={2} lift={false} style={s.chip}><Txt role="noteStrong">{text}</Txt></Paper></Press>)}
        </ScrollView>
      )}
      <Ask onSay={say} />
    </View>
  );
}

/** One note. Yours are pinned right on coloured paper; the coach's land on the left, a moment later. */
function Note({ entry, last }: { entry: ChatEntry; last: boolean }) {
  const mine = entry.who === 'you';
  return (
    <View style={mine ? s.mine : s.theirs}>
      <Lay order={mine ? 0 : 4} turn={mine ? 4 : 7} from={sp[40]}>
        <Paper color={mine ? c.terracotta : c.paper} seed={entry.id + 15} r={26} wander={4} style={s.note}><Txt color={mine ? c.onDark : c.ink}>{entry.text}</Txt></Paper>
      </Lay>
      {!mine && last ? <After text={entry.text} /> : null}
    </View>
  );
}

/** What you can do about the coach's last note without hunting for it. */
function After({ text }: { text: string }) {
  const { state, act, go } = useDemo();
  const { open } = useSheet();
  const { session } = state;
  const live = !!session && session.phase !== 'finished';
  const workout = live ? sessionWorkout(state) : todayWorkout(state);
  const back = () => { act({ type: 'resume', now: Date.now() }); go('workout'); };
  const swaps = /swap/.test(text);
  const swap = () => (live
    ? open('Something else?', <SwapFor workoutId={workout.id} index={session.item} onSwapped={back} />)
    : open('Which one feels off?', <PickOne />));
  if (!live && !swaps && !/first three/.test(text)) return null;
  return (
    <Lay order={6} turn={2} style={s.after}>
      {live && state.coachFrom === 'workout' ? <Button small label="Back to my workout" onPress={back} style={s.whole} /> : null}
      {swaps ? <Button small tone="leaf" icon="repeat" label={live ? `Swap ${exerciseOf(workout.items[session.item].exerciseId).name.toLowerCase()}` : 'Swap an exercise'} onPress={swap} style={s.whole} /> : null}
      {!live && !swaps ? <Button small label="See today’s workout" onPress={() => go('workout')} style={s.whole} /> : null}
    </Lay>
  );
}
function PickOne() {
  const { state } = useDemo();
  const { open } = useSheet();
  const workout = todayWorkout(state);
  return (
    <View style={s.pick}>
      {workout.items.map((row, i) => {
        const { name } = exerciseOf(row.exerciseId);
        return (
          <Press key={row.uid} label={`Swap ${name}`} onPress={() => open('Something else?', <SwapFor workoutId={workout.id} index={i} />)}>
            <Paper color={i % 2 ? c.cream : c.paper} seed={i + 101} r={26} wander={3} lift={false} style={s.pickRow}><Bloom index={flowerOf(row.exerciseId)} size={sp[48]} sets={row.sets.map(() => true)} /><Txt role="strong" style={s.fill}>{name}</Txt></Paper>
          </Press>
        );
      })}
    </View>
  );
}

function Ask({ onSay }: { onSay: (text: string) => void }) {
  const { fontScale } = useRoom();
  const [text, setText] = useState('');
  const input = useRef<Input>(null);
  const send = () => { if (!text.trim()) { input.current?.focus(); return; } onSay(text); setText(''); };
  return (
    <View style={s.ask}>
      <Paper color={c.paper} seed={19} r={26} wander={2} style={s.askPaper}>
        <TextInput ref={input} value={text} onChangeText={setText} onSubmitEditing={send} blurOnSubmit={false} returnKeyType="send" placeholder="Ask me anything" placeholderTextColor={c.soft} accessibilityLabel="Message to your coach"
          allowFontScaling={false} style={[s.input, { fontSize: type.body.fontSize * Math.min(fontScale, 1.6) }]} testID="t3-coach-input" />
        <RoundButton icon="send" label="Send" color={c.terracotta} ink={c.onDark} seed={20} onPress={send} testID="t3-coach-send" />
      </Paper>
    </View>
  );
}

/** The coach, cut from paper. `waves` lifts a hand and waves it three times on arrival. */
function Portrait({ dim, waves }: { dim: number; waves?: boolean }) {
  const { reduceMotion } = useDemo();
  const wave = useSharedValue(0);
  useEffect(() => {
    if (!waves || reduceMotion) return undefined;
    wave.value = withDelay(350, withRepeat(withSequence(withTiming(1, { duration: 210 }), withTiming(-0.4, { duration: 210 })), 3, false, () => { wave.value = withSpring(0, motion.lay); }));
    return () => cancelAnimation(wave);
  }, [waves, reduceMotion, wave]);
  const waving = useAnimatedStyle(() => ({ transform: [{ translateY: dim * 0.25 }, { rotate: `${8 + wave.value * 17}deg` }, { translateY: -dim * 0.25 }] }), [dim]);
  return (
    <View aria-hidden style={{ width: dim, height: dim }}>
      <Svg width={dim} height={dim} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Path d={pebblePath(100, 100, 3, 0.06, 8)} fill={c.bluePale} />
        {waves ? <Path d="M72 84 Q82 92 90.5 87" stroke={c.leafDeep} strokeWidth={17} strokeLinecap="round" fill="none" /> : null}
      </Svg>
      {waves ? (
        <Reanimated.View style={[{ position: 'absolute', left: dim * 0.72, top: dim * 0.36, width: dim * 0.36, height: dim * 0.5 }, waving]}>
          <Svg width={dim * 0.36} height={dim * 0.5} viewBox="0 0 36 50" style={s.spill}>
            <Path d="M10 50 L12 26 C16 24 21 24 25 26 L27 50 A8.5 8.5 0 0 1 10 50 Z" fill={c.leafDeep} />
            <Path d="M13 28 C9 22 8 18 5 15 C3 12 6 10 9 13 L12 16 L11 5 C11 2 15 2 15 5 L16 12 L17 3 C18 0 21 1 21 4 L21 13 L24 6 C25 3 29 4 28 7 L25 20 C25 24 25 26 24 28 Z" fill={c.skin} />
          </Svg>
        </Reanimated.View>
      ) : null}
      <Svg width={dim} height={dim} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Path d="M16 99 C16 76 32 67 50 66 C68 67 84 76 84 99 Z" fill={c.leaf} />
        <Path d="M38 67 C42 76 58 76 62 67 L60 80 C54 84 46 84 40 80 Z" fill={c.butter} />
        <Path d="M43 54 L42 69 C46 75 56 75 59 69 L58 54 Z" fill={c.skinFar} />
        <Path d="M31 40 C30 24 41 18 51 18 C63 18 71 26 70 41 C69 54 60 63 50.5 63 C41 63 32 54 31 40 Z" fill={c.skin} />
        <Path d="M27 46 C19 22 36 8 53 10 C71 9 80 24 75 45 C72 42 71 36 67 32 C58 34 47 32 42 26 C40 32 34 34 32 37 C30 40 29 43 27 46 Z" fill={c.hair} />
        <Path d="M38 38.5 q4 -3 7.5 -1 M55 37.5 q4 -2 7.5 1" stroke={c.hair} strokeWidth={2} strokeLinecap="round" fill="none" />
        <Circle cx={42} cy={44} r={2.3} fill={c.ink} /><Circle cx={59} cy={44} r={2.3} fill={c.ink} />
        <Path d="M50.5 44 C49 48 49 50 52 50" stroke={c.skinFar} strokeWidth={2} strokeLinecap="round" fill="none" />
        <Path d="M42.5 53 C46 59 56 59 59.5 53 C54 55 48 55 42.5 53 Z" fill={c.terracottaDeep} />
        <Circle cx={37} cy={51} r={3.6} fill={c.coral} opacity={0.45} /><Circle cx={64.5} cy={51} r={3.6} fill={c.coral} opacity={0.45} />
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  talk: { paddingHorizontal: size.gutter, paddingTop: sp[8], paddingBottom: sp[16], gap: sp[14], flexGrow: 1 },
  welcome: { flexGrow: 1, minHeight: sp[72] * 4 },
  spill: { overflow: 'visible' },
  bubble: { zIndex: 1, marginRight: sp[24] },
  bubblePaper: { paddingHorizontal: sp[24], paddingVertical: sp[20] },
  big: { alignSelf: 'center', marginTop: -sp[14], marginBottom: -sp[24] },
  hello: { flexDirection: 'row', alignItems: 'center' },
  first: { marginLeft: -sp[10], paddingHorizontal: sp[20], paddingVertical: sp[16] },
  slips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: sp[14] },
  slipWide: { width: '100%' },
  slip: { paddingHorizontal: sp[18], paddingVertical: sp[20], minHeight: sp[72] * 1.6, justifyContent: 'flex-end' },
  slipCompact: { paddingHorizontal: sp[16], paddingVertical: sp[12], minHeight: sp[72] * 1.5 },
  slipLive: { minHeight: sp[72] },
  mine: { alignItems: 'flex-end', paddingLeft: sp[48] },
  theirs: { alignItems: 'flex-start', paddingRight: sp[20] },
  note: { paddingHorizontal: sp[20], paddingVertical: sp[14] },
  after: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8], marginTop: sp[12] },
  whole: { maxWidth: '100%' },
  pick: { gap: sp[8] },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: sp[14], paddingVertical: sp[6] },
  strip: { flexGrow: 0, flexShrink: 0 },
  stripRow: { gap: sp[8], paddingHorizontal: size.gutter, paddingVertical: sp[4] },
  chip: { minHeight: size.touch, paddingHorizontal: sp[16], justifyContent: 'center' },
  ask: { paddingHorizontal: size.gutter - sp[6], paddingTop: sp[6], paddingBottom: sp[8] },
  askPaper: { flexDirection: 'row', alignItems: 'center', gap: sp[8], paddingLeft: sp[18], paddingRight: sp[6], paddingVertical: sp[4], minHeight: size.button },
  input: { flex: 1, minHeight: size.touch, fontFamily: type.body.fontFamily, color: c.ink, minWidth: 0 },
});
