// T9 Coach: a sunny hello, suggested openers, the conversation, and a text box that is always there.
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { OPENERS, type Opener } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { bridgeIn, isShort, squatKey, useDemo, type Chat } from '../t09t10core/store';
import { AaButton, Btn, Closer, Figure, Press, RoundBtn, Tick, Txt, useScale09 } from './kit';
import { c, k, type09, sp } from './kit.tokens';
import { cs } from './Coach.tokens';

export function CoachScreen() {
  const { top, compact } = useStage();
  const { state } = useDemo();
  const { large } = useScale09();
  const scroller = useRef<ScrollView>(null);
  const count = state.chat.length;
  const fresh = count === 1;
  const { scale } = useScale09();
  useEffect(() => { if (count > 1) requestAnimationFrame(() => scroller.current?.scrollToEnd({ animated: true })); }, [count, scale]);
  return (
    <KeyboardAvoidingView style={k.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[cs.top, { paddingTop: top + 8, minHeight: top + (compact || !fresh ? 84 : 150) }, !fresh && cs.topTalking]}>
        {large ? null : <View style={[cs.coachArt, !fresh && cs.coachNear]} pointerEvents="none" aria-hidden><Figure exerciseId="bicep-curl" size={compact || !fresh ? 120 : 176} playing={false} shirt={c.coralDeep} /></View>}
        <View style={k.between}><View style={k.fill}><Txt role={fresh ? 'hero' : 'title'} heading>Coach</Txt></View><AaButton /></View>
        {compact || !fresh ? null : <Txt role="body" style={{ maxWidth: large ? undefined : 190 }}>Let’s make today fit you.</Txt>}
      </View>
      <ScrollView ref={scroller} style={k.fill} contentContainerStyle={cs.thread} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"><Thread />
        {fresh ? <View style={{ marginTop: sp.s8, gap: sp.s10 }}><Txt role="label" color={c.soft}>People often start with</Txt><Openers openers={OPENERS} inline /></View> : null}
      </ScrollView>
      <View style={cs.dock}>{fresh ? null : <Openers openers={OPENERS} />}<View style={k.gutter}><Composer /></View></View>
    </KeyboardAvoidingView>
  );
}

/** The same conversation, openers first, for the workout's pause screen. */
export function CoachPanel({ openers }: { openers: readonly Opener[] }) {
  return (
    <View style={{ gap: sp.s12 }}>
      <Openers openers={openers} inline />
      <Thread recent />
      <Composer />
    </View>
  );
}

function Thread({ recent }: { recent?: boolean }) {
  const { state } = useDemo();
  const chat = recent ? state.chat.slice(-2) : state.chat;
  return <View style={{ gap: sp.s12 }} accessibilityLiveRegion="polite">{chat.map((message) => <Bubble key={message.id} message={message} />)}</View>;
}
function Bubble({ message }: { message: Chat }) {
  const { state, act } = useDemo();
  const you = message.who === 'you';
  const { offer } = message;
  const busy = !!state.session;
  const done = offer === 'short' ? isShort(state) && `Today is ${state.workouts.full.minutes} minutes` : offer === 'gentle' && bridgeIn(state) && 'Glute bridge is in';
  const squat = squatKey(state);
  return (
    <Closer from={0.7} lift={10} delay={you ? 0 : 160}>
      <View style={[cs.bubble, you ? cs.you : cs.coach]}>
        <Txt color={you ? c.white : c.ink}>{message.text}</Txt>
        {offer && !busy ? (
          <View style={{ marginTop: sp.s12 }}>
            {done ? <View style={[k.row, { gap: sp.s8 }]}><Tick size={28} /><Txt role="strong">{done}</Txt></View> : offer === 'short' ? <Btn small tone="sun" label="Make today 20 minutes" onPress={() => act({ type: 'shorten' })} />
              : offer === 'snack' ? <Btn small tone="sun" label="Show me the two minutes" onPress={() => act({ type: 'choose', workoutId: 'snack-legs' })} />
                : offer === 'gentle' && squat ? <Btn small tone="sun" label="Swap in a glute bridge" onPress={() => act({ type: 'swap', workoutId: 'full', key: squat, exerciseId: 'glute-bridge' })} />
                  : <Btn small tone="sun" label="Open the plan" onPress={() => act({ type: 'tab', to: 'plan' })} />}
          </View>
        ) : null}
      </View>
    </Closer>
  );
}
function Openers({ openers, inline }: { openers: readonly Opener[]; inline?: boolean }) {
  const { act } = useDemo();
  const chips = openers.map((opener) => (
    <View key={opener.id} style={inline ? cs.chipMost : null}><Press label={opener.label} onPress={() => act({ type: 'ask', opener })} style={cs.opener}><Txt role="strong">{opener.label}</Txt></Press></View>
  ));
  return inline ? <View style={[k.wrap, { gap: sp.s8 }]}>{chips}</View>
    : <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={cs.openers} keyboardShouldPersistTaps="handled" accessibilityLabel="Suggested questions">{chips}</ScrollView>;
}
function Composer() {
  const { act } = useDemo();
  const { of } = useScale09();
  const [text, setText] = useState('');
  const send = () => { if (text.trim()) { act({ type: 'say', text }); setText(''); } };
  return (
    <View style={cs.composer}>
      <TextInput value={text} onChangeText={setText} onSubmitEditing={send} placeholder="Ask me anything" placeholderTextColor={c.soft} accessibilityLabel="Message your coach" maxLength={280} allowFontScaling={false}
        returnKeyType="send" style={[cs.input, { fontFamily: type09.body.fontFamily, fontSize: type09.body.fontSize * of('body') }]} />
      <RoundBtn icon="send" label="Send" onPress={send} tint={text.trim() ? c.blue : c.sunWash} ink={text.trim() ? c.white : c.ink} />
    </View>
  );
}
