// The coach: a conversation in notes of paper. The box to write in never leaves the screen.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View, type TextInput as Input } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useDemo, useRoom } from '../t3t4-core/app';
import { COACH_HELLO, COACH_OPENERS, exerciseOf, sessionWorkout, todayWorkout, type ChatEntry } from '../t3t4-core/model';
import { RevealArea, useRevealHub } from '../t3t4-core/reveal';
import { Bloom } from './flowers';
import { Button, Lay, Paper, pebblePath, Press, RoundButton, Txt } from './kit';
import { useSheet } from './stage';
import { c, size, sp, type } from './tokens';
import { SwapFor } from './WorkoutSheets';

const SLIPS = [c.blush, c.bluePale, c.butterPale, c.mint] as const;

export function Coach() {
  const { state, act, reduceMotion } = useDemo();
  const { width, compact, large } = useRoom();
  const hub = useRevealHub();
  const scroller = useRef<ScrollView>(null);
  const { chat } = state;
  const say = (text: string) => act({ type: 'ask', text });
  const fresh = chat.length === 0;
  return (
    <View testID="t3-coach" style={s.fill}>
      <RevealArea hub={hub}>
        <ScrollView ref={scroller} style={s.fill} contentContainerStyle={s.talk} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} onScroll={hub.notify}
          onContentSizeChange={() => { if (!fresh) scroller.current?.scrollToEnd({ animated: !reduceMotion }); }}>
          <View style={s.hello}>
            <Portrait dim={compact ? 92 : 124} />
            <Lay turn={3} style={s.fill}><Paper color={c.paper} seed={6} r={30} wander={4} style={s.first}><Txt role={compact || large || !fresh ? 'aside' : 'heading'} accessibilityRole="header">{COACH_HELLO}</Txt></Paper></Lay>
          </View>
          {fresh ? (
            <View style={s.slips}>
              {COACH_OPENERS.map((text, i) => (
                <Lay key={text} order={i + 1} turn={5} style={large ? s.slipWide : { width: (width - size.gutter * 2) * (i % 3 === 0 ? 0.46 : 0.5) }}>
                  <Press label={text} tip={2} onPress={() => say(text)}>
                    <Paper color={SLIPS[i]} seed={i + 81} r={28} wander={4} style={[s.slip, compact && s.slipCompact]}><Txt role={compact ? 'strong' : 'heading'}>{text}</Txt></Paper>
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
      {live && state.coachFrom === 'workout' ? <Button small label="Back to my workout" onPress={back} /> : null}
      {swaps ? <Button small tone="leaf" icon="repeat" label={live ? `Swap ${exerciseOf(workout.items[session.item].exerciseId).name.toLowerCase()}` : 'Swap an exercise'} onPress={swap} /> : null}
      {!live && !swaps ? <Button small label="See today’s workout" onPress={() => go('workout')} /> : null}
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
            <Paper color={i % 2 ? c.cream : c.paper} seed={i + 101} r={26} wander={3} lift={false} style={s.pickRow}><Bloom index={i} size={sp[48]} sets={row.sets.map(() => true)} /><Txt role="strong" style={s.fill}>{name}</Txt></Paper>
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

/** The coach, cut from paper, waving from the corner of the first note. */
function Portrait({ dim }: { dim: number }) {
  return (
    <View aria-hidden style={{ width: dim, height: dim }}>
      <Svg width={dim} height={dim} viewBox="0 0 100 100">
        <Path d={pebblePath(100, 100, 3, 0.06, 8)} fill={c.bluePale} />
        <Path d="M18 98 C18 74 34 66 50 66 C68 66 84 74 84 98 Z" fill={c.leaf} />
        <Path d="M43 56 L42 70 C46 76 56 76 60 70 L58 56 Z" fill={c.skinFar} />
        <Path d="M31 40 C30 24 42 18 52 18 C64 18 72 26 71 41 C70 54 61 63 51 63 C41 63 32 54 31 40 Z" fill={c.skin} />
        <Path d="M27 44 C20 20 38 8 54 10 C72 10 80 26 74 42 C72 34 66 29 58 30 C48 32 38 30 34 34 C31 37 30 41 27 44 Z" fill={c.hair} />
        <Circle cx={43} cy={43} r={2.4} fill={c.ink} /><Circle cx={60} cy={43} r={2.4} fill={c.ink} />
        <Path d="M44 51 C48 56 55 56 59 51" stroke={c.ink} strokeWidth={2.6} strokeLinecap="round" fill="none" />
        <Circle cx={38} cy={50} r={3.6} fill={c.coral} opacity={0.5} /><Circle cx={64} cy={50} r={3.6} fill={c.coral} opacity={0.5} />
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  talk: { paddingHorizontal: size.gutter, paddingTop: sp[8], paddingBottom: sp[16], gap: sp[14], flexGrow: 1 },
  hello: { flexDirection: 'row', alignItems: 'center' },
  first: { marginLeft: -sp[10], paddingHorizontal: sp[20], paddingVertical: sp[16] },
  slips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: sp[14] },
  slipWide: { width: '100%' },
  slip: { paddingHorizontal: sp[18], paddingVertical: sp[20], minHeight: sp[72] * 1.6, justifyContent: 'flex-end' },
  slipCompact: { paddingHorizontal: sp[16], paddingVertical: sp[12], minHeight: sp[72] },
  mine: { alignItems: 'flex-end', paddingLeft: sp[48] },
  theirs: { alignItems: 'flex-start', paddingRight: sp[20] },
  note: { paddingHorizontal: sp[20], paddingVertical: sp[14] },
  after: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8], marginTop: sp[12] },
  pick: { gap: sp[8] },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: sp[14], paddingVertical: sp[6] },
  strip: { flexGrow: 0, flexShrink: 0 },
  stripRow: { gap: sp[8], paddingHorizontal: size.gutter, paddingVertical: sp[4] },
  chip: { minHeight: size.touch, paddingHorizontal: sp[16], justifyContent: 'center' },
  ask: { paddingHorizontal: size.gutter - sp[6], paddingTop: sp[6], paddingBottom: sp[8] },
  askPaper: { flexDirection: 'row', alignItems: 'center', gap: sp[8], paddingLeft: sp[18], paddingRight: sp[6], paddingVertical: sp[4], minHeight: size.button },
  input: { flex: 1, minHeight: size.touch, fontFamily: type.body.fontFamily, color: c.ink, minWidth: 0 },
});
