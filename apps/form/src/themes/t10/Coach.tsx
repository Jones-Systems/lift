// T10 Coach: a quiet light that brightens as it answers, suggested openers, and a text box that is always there.
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { OPENERS, type Opener } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { bridgeIn, isShort, squatKey, useDemo, type Chat } from '../t09t10core/store';
import { Beam, Btn, ease, Halo, Icon, Press, RoundBtn, Txt, useBreath, useScale10 } from './kit';
import { g, k, size10, type10, sp } from './kit.tokens';
import { coach10, cs } from './Coach.tokens';

export function CoachScreen() {
  const { top, bottom, compact } = useStage();
  const { state } = useDemo();
  const scroller = useRef<ScrollView>(null);
  const count = state.chat.length;
  const fresh = count === 1;
  useEffect(() => { if (count > 1) requestAnimationFrame(() => scroller.current?.scrollToEnd({ animated: true })); }, [count]);
  return (
    <KeyboardAvoidingView style={k.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scroller} style={k.fill} contentContainerStyle={[cs.thread, { paddingTop: top + (compact ? 0 : 12) }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <CoachLight size={compact || !fresh ? coach10.orbCompact : coach10.orb} beat={count} />
        {fresh ? <Txt role={compact ? 'title' : 'hero'} heading align="center">What would help today?</Txt> : <Thread />}
        {fresh ? <View style={{ gap: sp.s10 }}><Openers openers={OPENERS} inline center /></View> : null}
      </ScrollView>
      <View style={{ paddingBottom: size10.dock + bottom + 14 }}>
        {fresh ? null : <Openers openers={OPENERS} />}
        <View style={k.gutter}><Composer /></View>
      </View>
    </KeyboardAvoidingView>
  );
}
/** The coach is a light, not a face: it breathes slowly and flares once with each reply. */
function CoachLight({ size, beat }: { size: number; beat: number }) {
  const { reduce } = useStage();
  const breath = useBreath(true, 5200);
  const flare = useSharedValue(0);
  useEffect(() => { if (beat > 1 && !reduce) flare.value = withSequence(withTiming(1, { duration: 260, easing: ease }), withTiming(0, { duration: 900, easing: ease })); }, [beat, reduce, flare]);
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: 0.86 + breath.value * 0.14 + flare.value * 0.4 }] }));
  const core = useAnimatedStyle(() => ({ transform: [{ scale: 0.95 + breath.value * 0.05 + flare.value * 0.12 }] }));
  const heart = size * 0.36;
  return (
    <View style={[cs.orb, { height: size }]} aria-hidden>
      <Reanimated.View style={[k.absolute, halo]}><Halo size={size * 1.5} color={g.violet} opacity={0.7} /></Reanimated.View>
      <Reanimated.View style={[cs.core, { width: heart, height: heart, borderRadius: heart / 2 }, core]} />
    </View>
  );
}

/** The same conversation, openers first, for the workout's pause screen. */
export function CoachPanel({ openers }: { openers: readonly Opener[] }) {
  return (
    <View style={{ gap: sp.s16 }}>
      <Openers openers={openers} inline />
      <Thread recent />
      <Composer />
    </View>
  );
}
function Thread({ recent }: { recent?: boolean }) {
  const { state } = useDemo();
  const chat = recent ? state.chat.slice(-2) : state.chat;
  return <View style={{ gap: sp.s20 }} accessibilityLiveRegion="polite">{chat.map((message, index) => <Message key={message.id} message={message} newest={index === chat.length - 1} />)}</View>;
}
function Message({ message, newest }: { message: Chat; newest: boolean }) {
  const { state, act } = useDemo();
  if (message.who === 'you') return <View style={cs.you}><Txt>{message.text}</Txt></View>;
  const { offer } = message;
  const done = offer === 'short' ? isShort(state) && `Today is ${state.workouts.full.minutes} minutes` : offer === 'gentle' && bridgeIn(state) && 'Glute bridge is in';
  const squat = squatKey(state);
  return (
    <View style={cs.coach}>
      <Beam radius={12} color={g.violet} strength={0.35} on={newest}><Txt role="heading" style={{ fontFamily: type10.body.fontFamily }}>{message.text}</Txt></Beam>
      {offer && !state.session ? (
        <View style={{ marginTop: sp.s12, alignItems: 'flex-start' }}>
          {done ? <View style={[k.row, { gap: sp.s8 }]}><Icon name="check" size={size10.icon} color={g.mint} /><Txt role="strong" color={g.mint}>{done}</Txt></View> : offer === 'short' ? <Btn small tone="violet" label="Make today 20 minutes" onPress={() => act({ type: 'shorten' })} />
            : offer === 'snack' ? <Btn small tone="violet" label="Show me the two minutes" onPress={() => act({ type: 'choose', workoutId: 'snack-legs' })} />
              : offer === 'gentle' && squat ? <Btn small tone="violet" label="Swap in a glute bridge" onPress={() => act({ type: 'swap', workoutId: 'full', key: squat, exerciseId: 'glute-bridge' })} />
                : <Btn small tone="violet" label="Open the plan" onPress={() => act({ type: 'tab', to: 'plan' })} />}
        </View>
      ) : null}
    </View>
  );
}
function Openers({ openers, inline, center }: { openers: readonly Opener[]; inline?: boolean; center?: boolean }) {
  const { act } = useDemo();
  const chips = openers.map((opener) => <View key={opener.id} style={inline ? cs.chipMost : null}><Press label={opener.label} onPress={() => act({ type: 'ask', opener })} style={cs.opener}><Txt role="strong">{opener.label}</Txt></Press></View>);
  return inline ? <View style={[k.wrap, { gap: sp.s10, justifyContent: center ? 'center' : 'flex-start' }]}>{chips}</View>
    : <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={cs.strip} keyboardShouldPersistTaps="handled" accessibilityLabel="Suggested questions">{chips}</ScrollView>;
}
function Composer() {
  const { act } = useDemo();
  const { of } = useScale10();
  const [text, setText] = useState('');
  const send = () => { if (text.trim()) { act({ type: 'say', text }); setText(''); } };
  return (
    <View style={cs.composer}>
      <TextInput value={text} onChangeText={setText} onSubmitEditing={send} placeholder="Tell me anything" placeholderTextColor={g.soft} accessibilityLabel="Message your coach" maxLength={280} allowFontScaling={false}
        returnKeyType="send" style={[cs.input, { fontFamily: type10.body.fontFamily, fontSize: type10.body.fontSize * of('body') }]} />
      <RoundBtn icon="send" label="Send" onPress={send} tint={text.trim() ? g.mint : g.veil} ink={text.trim() ? g.dark : g.ink} />
    </View>
  );
}
