// The coach is a light in the room. It drifts while it listens, gathers itself while it thinks, and answers plainly.
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { MESSAGE_LIMIT, OPENERS } from '../lab/data';
import { useDevice } from '../lab/device';
import type { ChatEntry } from '../lab/model';
import { RevealScroll } from '../lab/reveal';
import { coach, inputType, orb } from './coach.tokens';
import { Give, Quiet, RoundBtn, spring, Swing, Txt } from './kit';
import { c } from './tokens';

export function Coach() {
  const { state, reduceMotion } = useApp();
  const { large, short, bottom } = useDevice();
  const scroll = useRef<ScrollView | null>(null);
  const size = state.chat.length * 2 + (state.asking ? 1 : 0);
  const first = useRef(size);
  // Nothing said yet: the openers fill the page as invitations. Afterwards they wait in a strip above the box.
  const fresh = state.chat.length === 1 && !state.asking;
  useEffect(() => {
    if (size === first.current) return undefined;
    // Once at once, and once more when the arriving answer has its full height.
    const timers = [60, 420].map((ms) => setTimeout(() => scroll.current?.scrollToEnd({ animated: !reduceMotion }), ms));
    return () => timers.forEach(clearTimeout);
  }, [size, reduceMotion]);
  return (
    <KeyboardAvoidingView style={coach.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <RevealScroll reduceMotion={reduceMotion} scrollRef={scroll} style={coach.fill} contentContainerStyle={coach.page}>
        <View style={[coach.head, short && coach.headShort, large && coach.headLarge]}>
          {large ? null : <Orb thinking={state.asking !== null} short={short} />}
          <Swing from="left" style={[coach.headWords, large && coach.headWordsLarge]}>
            <Txt kind="title" accessibilityRole="header">How is it going, Alex?</Txt>
          </Swing>
        </View>
        <View style={coach.thread} accessibilityLiveRegion="polite">
          {state.chat.map((entry) => <Message key={entry.id} entry={entry} />)}
          {state.asking ? <Thinking /> : null}
          {fresh ? (
            <View style={coach.starters}>
              {OPENERS.map((opener, i) => <Swing key={opener.id} order={i + 2} from="right" style={i % 2 ? coach.starterIn : coach.starterOut}><Opener {...opener} big /></Swing>)}
            </View>
          ) : null}
          <Txt kind="small" tone={c.soft}>Sample answers, kept on this device.</Txt>
        </View>
      </RevealScroll>
      <View style={coach.foot}>
        {fresh ? null : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={coach.openers} accessibilityLabel="Suggested questions">
            {OPENERS.map((opener, i) => <Swing key={opener.id} order={i} from="right"><Opener {...opener} /></Swing>)}
          </ScrollView>
        )}
        <AskBox />
      </View>
      <View style={[coach.aboveDock, { marginBottom: bottom }]} />
    </KeyboardAvoidingView>
  );
}

function Opener({ id, label, big }: { id: string; label: string; big?: boolean }) {
  const { state, act } = useApp();
  return (
    <Give testID={`t2-coach-${id}`} label={label} disabled={state.asking !== null} onPress={() => act({ type: 'ask', text: label })} style={[coach.opener, big && coach.openerBig]}>
      <Txt kind="strong" tone={big ? c.lilac : c.ink}>{label}</Txt>
    </Give>
  );
}

/** The always-open text box. It grows with what is written and keeps the words if sending has to wait. */
export function AskBox({ placeholder = 'Ask your coach' }: { placeholder?: string }) {
  const { state, act } = useApp();
  const { textScale, large } = useDevice();
  const [text, setText] = useState('');
  const ready = text.trim().length > 0 && state.asking === null;
  const send = () => { if (ready) { act({ type: 'ask', text }); setText(''); } };
  return (
    <View style={coach.box}>
      <TextInput testID="t2-coach-box" accessibilityLabel={placeholder} value={text} onChangeText={setText} onSubmitEditing={send} placeholder={large ? 'Ask here' : placeholder} placeholderTextColor={orb.placeholder}
        maxLength={MESSAGE_LIMIT} returnKeyType="send" style={[coach.input, { fontSize: inputType.fontSize * textScale, lineHeight: inputType.lineHeight * textScale }]} />
      <RoundBtn testID="t2-coach-send" icon="send" label="Send" disabled={!ready} onPress={send} fill={ready ? c.lime : c.lift3} tone={ready ? c.onLime : c.ink} />
    </View>
  );
}

function Message({ entry }: { entry: ChatEntry }) {
  const { act } = useApp();
  if (entry.who === 'you') return <Swing from="right" style={coach.mine}><Txt tone={c.night}>{entry.text}</Txt></Swing>;
  const { offer } = entry;
  return (
    <Swing from="left" style={coach.theirs}>
      <View style={coach.theirBubble}><Txt>{entry.text}</Txt></View>
      {offer && !entry.taken ? <Quiet testID="t2-coach-offer" label={offer.label} tone={c.lime} style={coach.offer} onPress={() => act({ type: 'offer', id: offer.id, chat: entry.id, now: Date.now() })} /> : null}
      {offer && entry.taken ? <View style={coach.taken}><Icon name="check" size={20} color={c.lime} /><Txt kind="strong" tone={c.lime}>Done. You can undo it in Plan.</Txt></View> : null}
    </Swing>
  );
}

function Thinking() {
  return <View accessible accessibilityLabel="Your coach is thinking" style={[coach.theirBubble, coach.theirs]}><View style={coach.dots}>{[0, 1, 2].map((i) => <Dot key={i} order={i} />)}</View></View>;
}
function Dot({ order }: { order: number }) {
  const { reduceMotion } = useApp();
  const y = useSharedValue(0);
  useEffect(() => {
    if (!reduceMotion) y.value = withDelay(order * 110, withRepeat(withSequence(withTiming(-9, { duration: 170, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }), withSpring(0, spring('snap'))), -1, false));
    return () => cancelAnimation(y);
  }, [reduceMotion, order, y]);
  const hop = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Reanimated.View style={[coach.dot, hop]} />;
}

const HALOS = [{ color: orb.core, x: 125, y: 122, r: 96, turn: 26, ms: 15_000 }, { color: orb.warm, x: 98, y: 142, r: 74, turn: -44, ms: 21_000 }, { color: orb.cool, x: 150, y: 104, r: 64, turn: 60, ms: 18_000 }] as const;
/** Three soft lights turning slowly round each other. They draw in and quicken while the coach is thinking. */
function Orb({ thinking, short }: { thinking: boolean; short: boolean }) {
  const { reduceMotion } = useApp();
  const gather = useSharedValue(1);
  useEffect(() => { gather.value = reduceMotion ? 1 : withSpring(thinking ? 0.72 : 1, spring('swing')); }, [thinking, reduceMotion, gather]);
  const pull = useAnimatedStyle(() => ({ transform: [{ scale: gather.value }] }));
  return (
    <Reanimated.View aria-hidden pointerEvents="none" style={[coach.orb, short && coach.orbShort, pull]}>
      {HALOS.map((halo, i) => <Halo key={halo.color} index={i} still={reduceMotion} />)}
    </Reanimated.View>
  );
}
function Halo({ index, still }: { index: number; still: boolean }) {
  const halo = HALOS[index];
  const turn = useSharedValue(0);
  useEffect(() => {
    if (!still) turn.value = withRepeat(withTiming(1, { duration: halo.ms, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.Never }), -1, true);
    return () => cancelAnimation(turn);
  }, [still, halo, turn]);
  const drift = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * halo.turn}deg` }, { scale: 1 + turn.value * 0.08 }] }));
  const id = `t2-halo-${index}`;
  return (
    <Reanimated.View style={[coach.halo, drift]}>
      <Svg width={250} height={250} viewBox="0 0 250 250">
        <Defs><RadialGradient id={id}><Stop offset="0" stopColor={halo.color} stopOpacity={0.95} /><Stop offset="0.45" stopColor={halo.color} stopOpacity={0.5} /><Stop offset="1" stopColor={halo.color} stopOpacity={0} /></RadialGradient></Defs>
        <Circle cx={halo.x} cy={halo.y} r={halo.r} fill={`url(#${id})`} />
      </Svg>
    </Reanimated.View>
  );
}
