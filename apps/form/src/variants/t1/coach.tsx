// The letters page. The coach writes in serif, you answer on a slip of yellow paper, and the box is always open.
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedProps, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { MESSAGE_LIMIT, OPENERS } from '../lab/data';
import { useDevice } from '../lab/device';
import type { ChatEntry } from '../lab/model';
import { RevealScroll } from '../lab/reveal';
import { coach, cup, ink, inputType, slipTilt, slipTint } from './coach.tokens';
import { drawEase, glide, Lay, Quiet, RoundBtn, SetLine, Txt } from './kit';
import { c, move } from './tokens';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);

export function Coach() {
  const { state, reduceMotion } = useApp();
  const { large, short } = useDevice();
  const scroll = useRef<ScrollView | null>(null);
  const size = state.chat.length * 2 + (state.asking ? 1 : 0);
  const first = useRef(size);
  // Nothing said yet: the openers fill the page as invitations. Afterwards they wait in a strip above the box.
  const fresh = state.chat.length === 1 && !state.asking;
  useEffect(() => {
    if (size === first.current) return undefined;
    // Once at once, and once more when the arriving letter has its full height.
    const timers = [60, 420].map((ms) => setTimeout(() => scroll.current?.scrollToEnd({ animated: !reduceMotion }), ms));
    return () => timers.forEach(clearTimeout);
  }, [size, reduceMotion]);
  return (
    <KeyboardAvoidingView style={coach.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <RevealScroll reduceMotion={reduceMotion} scrollRef={scroll} style={coach.fill} contentContainerStyle={coach.page}>
        <View style={[coach.head, short && coach.headShort]}>
          <View style={coach.headWords}>
            <SetLine><Txt kind="cover" accessibilityRole="header">Letters to</Txt></SetLine>
            <SetLine order={1}><Txt kind="cover">your coach</Txt></SetLine>
          </View>
          {large ? null : <TeaTable />}
        </View>
        <View style={coach.thread} accessibilityLiveRegion="polite">
          {state.chat.map((entry) => <Letter key={entry.id} entry={entry} />)}
          {state.asking ? <Writing /> : null}
          {fresh ? (
            <View style={coach.slips}>
              <Txt kind="aside" tone={c.clayInk}>You could begin with</Txt>
              {OPENERS.map((opener, i) => <Lay key={opener.id} order={i + 2} tilt={i % 2 ? 4 : -4} style={coach.slip}><Opener {...opener} index={i} /></Lay>)}
            </View>
          ) : null}
          <Txt kind="small" tone={c.soft}>Sample answers, kept on this device.</Txt>
        </View>
      </RevealScroll>
      <View style={coach.foot}>
        {fresh ? null : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={coach.openers} accessibilityLabel="Suggested questions">
            {OPENERS.map((opener) => <Opener key={opener.id} {...opener} />)}
          </ScrollView>
        )}
        <WriteBox />
      </View>
    </KeyboardAvoidingView>
  );
}

/** An opening line on a slip of paper. The four slips have their own tint and sit a little askew, as if just put down. */
function Opener({ id, label, index }: { id: string; label: string; index?: number }) {
  const { state, act } = useApp();
  const slip = index === undefined ? null : [coach.slipPaper, { backgroundColor: slipTint[index % slipTint.length], transform: [{ rotate: slipTilt[index % slipTilt.length] }] }];
  return (
    <Pressable testID={`t1-coach-${id}`} accessibilityRole="button" accessibilityLabel={label} disabled={state.asking !== null}
      onPress={() => act({ type: 'ask', text: label })} style={({ pressed }) => [coach.opener, slip, pressed && coach.openerPressed]}>
      <Txt kind={index === undefined ? 'aside' : 'lead'} tone={c.greenDeep}>{label}</Txt>
    </Pressable>
  );
}

/** The always-open text box. It grows with what is written and keeps the words if sending has to wait. */
export function WriteBox({ placeholder = 'Write to your coach' }: { placeholder?: string }) {
  const { state, act } = useApp();
  const { textScale, large } = useDevice();
  const [text, setText] = useState('');
  const ready = text.trim().length > 0 && state.asking === null;
  const send = () => { if (ready) { act({ type: 'ask', text }); setText(''); } };
  const type = { fontSize: inputType.fontSize * textScale, lineHeight: inputType.lineHeight * textScale };
  return (
    <View style={coach.box}>
      <TextInput testID="t1-coach-box" accessibilityLabel={placeholder} value={text} onChangeText={setText} onSubmitEditing={send} placeholder={large ? 'Write here' : placeholder} placeholderTextColor={ink.placeholder}
        maxLength={MESSAGE_LIMIT} returnKeyType="send" style={[coach.input, type]} />
      <RoundBtn testID="t1-coach-send" icon="send" label="Send" disabled={!ready} onPress={send} tone={ready ? c.onGreen : c.greenDeep} style={ready ? coach.send : coach.sendIdle} />
    </View>
  );
}

function Letter({ entry }: { entry: ChatEntry }) {
  const { act } = useApp();
  if (entry.who === 'you') return <Lay tilt={-3} style={coach.mine}><Txt kind="body">{entry.text}</Txt></Lay>;
  const { offer } = entry;
  return (
    <Lay tilt={0.8} style={coach.letter}>
      <View style={coach.letterMark}><LeafMark /></View>
      <View style={coach.letterWords}>
        <Txt kind="lead">{entry.text}</Txt>
        {offer && !entry.taken ? <Quiet testID="t1-coach-offer" label={offer.label} onPress={() => act({ type: 'offer', id: offer.id, chat: entry.id, now: Date.now() })} /> : null}
        {offer && entry.taken ? <View style={coach.taken}><Icon name="check" size={20} color={c.green} /><Txt kind="aside" tone={c.green}>Done. You can undo it in Plan.</Txt></View> : null}
      </View>
    </Lay>
  );
}
function LeafMark() {
  return <Svg aria-hidden width={24} height={24} viewBox="0 0 24 24"><Path d="M3 21C3 10 9 3 21 3c0 12-7 18-18 18Z" fill={c.leaf} /><Path d="M3 21C8 15 12 11 17 7" stroke={c.paper} strokeWidth={1.4} fill="none" strokeLinecap="round" /></Svg>;
}

const SCRIBBLE = 'M3 15C8 3 12 3 11 12S17 21 21 10S29 4 29 13S36 20 41 11S50 5 50 13S58 19 63 10S72 6 72 13S80 18 92 9';
const SCRIBBLE_LENGTH = 176;
/** The coach is writing back: a line of ink that keeps running across the page. */
function Writing() {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (!reduceMotion) p.value = withRepeat(withTiming(1, glide(900, drawEase)), -1, false);
    return () => cancelAnimation(p);
  }, [reduceMotion, p]);
  const line = useAnimatedProps(() => ({ strokeDashoffset: SCRIBBLE_LENGTH * (1 - p.value) }));
  return (
    <View style={coach.letter} accessible accessibilityLabel="Your coach is writing back">
      <View style={coach.letterMark}><LeafMark /></View>
      <View style={coach.penRow}><Svg width={96} height={24} viewBox="0 0 96 24"><AnimatedPath animatedProps={line} d={SCRIBBLE} stroke={c.green} strokeWidth={2.2} strokeLinecap="round" fill="none" strokeDasharray={[SCRIBBLE_LENGTH, SCRIBBLE_LENGTH]} /></Svg></View>
    </View>
  );
}

const STEAM = ['M70 52C64 44 77 38 71 28C67 21 74 16 72 10', 'M84 54C79 47 90 41 85 33C81 27 88 22 86 17'] as const;
const STEAM_LENGTH = 52;
/** A cup of tea and a note half written: the whole mood of this page in one picture. */
function TeaTable() {
  return (
    <View aria-hidden style={coach.art}>
      <Svg width={168} height={140} viewBox="0 0 168 140">
        <Ellipse cx={112} cy={62} rx={50} ry={52} fill={cup.sun} />
        <Path d="M6 118C30 100 80 98 122 102C150 105 172 110 174 124C160 142 40 144 6 118Z" fill={cup.table} />
        <G rotation={-7} origin="124, 106"><Path d="M96 94L148 96L145 124L92 120Z" fill={cup.note} /><Path d="M102 102L138 104M101 109L130 110.500M100 115L118 116" stroke={cup.line} strokeWidth={2} strokeLinecap="round" /></G>
        <Ellipse cx={74} cy={110} rx={37} ry={8} fill={cup.saucer} />
        <Path d="M46 66C46 94 56 108 75 108S103 94 104 66C86 70 64 70 46 66Z" fill={cup.cup} />
        <Path d="M103 72C116 68 118 90 99 92" stroke={cup.cup} strokeWidth={6} fill="none" />
        <Ellipse cx={75} cy={67} rx={29} ry={5.500} fill={cup.tea} />
        <Path d="M56 84C62 76 72 78 74 88C66 92 59 91 56 84Z" fill={cup.leaf} />
        {STEAM.map((d, i) => <Steam key={d} d={d} order={i} />)}
      </Svg>
    </View>
  );
}
function Steam({ d, order }: { d: string; order: number }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? 1 : withDelay(500 + order * 350, withTiming(1, glide(move.grow * 1.6, drawEase))); }, [reduceMotion, order, p]);
  const rise = useAnimatedProps(() => ({ strokeDashoffset: STEAM_LENGTH * (1 - p.value) }));
  return <AnimatedPath animatedProps={rise} d={d} stroke={cup.steam} strokeWidth={3} strokeLinecap="round" fill="none" strokeDasharray={[STEAM_LENGTH, STEAM_LENGTH]} />;
}
