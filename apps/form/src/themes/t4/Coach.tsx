// Talking on a walk: the coach walks beside you at the top, what you both say follows the path below, and there is always
// somewhere to type. The answers are ready-made, so the coach is called a demo coach wherever it speaks or is spoken to.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, TextInput, View, type TextStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useDemo } from '../t3t4-core/app';
import { rng } from '../t3t4-core/draw';
import { COACH_HELLO, COACH_OPENERS, doneCount, exerciseOf, sessionWorkout, type ChatEntry } from '../t3t4-core/model';
import { WalkTogether } from './CoachGuide';
import { breeze, Hill, Press, Rise, RoundButton, SignButton, Txt } from './kit';
import { Footprint } from './land';
import { useSheet } from './stage';
import { c, motion, size, sp, type } from './tokens';
import { useOutdoors } from './WorkoutLive';
import { EndSheet, SwapFor } from './WorkoutSheets';

const NAME = 'Demo coach';
const UNWELL = /not feeling|unwell|sick|\bill\b|dizz|pain|hurt|faint/i;
export function Coach() {
  const { state, act, reduceMotion } = useDemo();
  const out = useOutdoors();
  const view = useRef<ScrollView>(null);
  /** Where your last message and the answer to it are, so both, and what you can do next, can be brought into view. */
  const spot = useRef({ asked: 0, answer: 0, end: 0, room: 0 });
  const talking = state.chat.length > 0;
  const live = !!state.session && state.session.phase !== 'finished';
  const say = (text: string) => {
    // Feeling unwell stops the clock at once; nothing else changes until you choose.
    if (live && UNWELL.test(text)) act({ type: 'pause', now: Date.now() });
    act({ type: 'ask', text, from: live ? 'workout' : 'coach' });
  };
  // During a workout the answer and what you can do about it come first, so the view above them gives way.
  const bare = out.large || (out.compact && live && talking);
  const inline = out.compact || out.large || live;
  const scene = bare ? 0 : talking ? (out.compact ? 84 : live ? 96 : 136) : out.compact ? (live ? 164 : 190) : live ? 230 : 284;
  // Your last message goes to the top. When that would leave the answer's buttons out of sight, it scrolls just far enough to
  // show them, but not past the start of an answer that big text has made longer than the screen.
  const toLatest = () => {
    if (!talking) return;
    const { asked, answer, end, room } = spot.current;
    const need = end - room;
    const y = need <= asked ? asked : need > answer + sp[48] ? answer : Math.max(answer, need);
    view.current?.scrollTo({ y: Math.max(0, y + sp[6]), animated: !reduceMotion });
  };
  const place = (fromLast: number, y: number, height: number) => {
    if (fromLast === 1) { spot.current.answer = y; spot.current.end = y + height; } else spot.current.asked = y;
    toLatest();
  };
  const openers = COACH_OPENERS.filter((opener) => !state.chat.some((entry) => entry.text === opener));
  const chips = talking && openers.length ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={[s.more, inline && s.moreAfter]} keyboardShouldPersistTaps="handled">
      {openers.map((opener) => <Press key={opener} label={opener} onPress={() => say(opener)}><View style={s.chip}><Txt role="noteStrong">{opener}</Txt></View></Press>)}
    </ScrollView>
  ) : null;
  return (
    <View testID="t4-coach" style={s.fill}>
      {bare ? null : <WalkTogether width={out.width} height={scene} top={out.top} steps={state.chat.length} />}
      {bare ? null : <View style={s.nameSpot}><Name /></View>}
      <ScrollView ref={view} style={[s.fill, { marginTop: talking ? scene : 0 }]} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        onContentSizeChange={toLatest} onLayout={(event) => { spot.current.room = event.nativeEvent.layout.height; toLatest(); }}>
        {talking ? <><Bubble who="coach" seed={1}>{COACH_HELLO}</Bubble>{state.chat.map((entry, i) => <View key={entry.id} onLayout={(event) => { const fromLast = state.chat.length - i; if (fromLast <= 2) place(fromLast, event.nativeEvent.layout.y, event.nativeEvent.layout.height); }}><Said entry={entry} last={i === state.chat.length - 1} live={live} plain={bare} /></View>)}{inline ? chips : null}</> : (
          <>
            <View style={[s.hello, out.large ? null : [s.helloBeside, { height: scene }]]}>{out.large ? <Name /> : null}<Txt role={out.compact ? 'strong' : 'heading'} accessibilityRole="header" accessibilityLabel={`${NAME}: ${COACH_HELLO}`}>{COACH_HELLO}</Txt></View>
            <View style={[s.openers, out.compact && s.openersTight]}>{COACH_OPENERS.map((opener, i) => <Rise key={opener} order={i} style={[s.opener, { marginRight: (i % 2) * sp[28] }]}><Press label={opener} onPress={() => say(opener)}><Bubble who="you" seed={i + 3} quiet><Txt role="strong">{opener}</Txt></Bubble></Press></Rise>)}</View>
            <Txt role="note" color={c.soft} style={s.sample}>Sample replies, on this device.</Txt>
          </>
        )}
      </ScrollView>
      <Hill color={c.mist} seed={11} crest={14} flush style={s.foot}>
        {inline ? null : chips}
        <Box onSay={say} />
      </Hill>
    </View>
  );
}

function Box({ onSay }: { onSay: (text: string) => void }) {
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const { fontScale } = useOutdoors();
  const send = () => { if (!text.trim()) return; onSay(text); setText(''); };
  return (
    <View style={[s.box, focused && s.boxOn]}>
      <TextInput value={text} onChangeText={setText} onSubmitEditing={send} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} placeholder="Ask the demo coach" placeholderTextColor={c.soft} accessibilityLabel="Message the demo coach"
        returnKeyType="send" submitBehavior="submit" allowFontScaling={false} style={[s.input, { fontSize: type.body.fontSize * Math.min(fontScale, 1.5) }]} />
      <RoundButton icon="send" label="Send" color={text.trim() ? c.ochre : c.dayDeep} onPress={send} disabled={!text.trim()} />
    </View>
  );
}

/* ---------------- what has been said ---------------- */

/** A line of the conversation. After yours, a few footprints lead over to the answer. */
function Said({ entry, last, live, plain }: { entry: ChatEntry; last: boolean; live: boolean; /** No room for the footprints. */ plain: boolean }) {
  if (entry.who === 'you') return <Rise style={s.mine} from={sp[24]}><Bubble who="you" seed={entry.id + 2}><Txt role="strong" color={c.onForest}>{entry.text}</Txt></Bubble></Rise>;
  return (
    <View>
      {plain ? null : <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.steps}>{[0, 1, 2].map((i) => <Step key={i} order={i} fresh={last} />)}</View>}
      <View accessibilityLiveRegion="polite"><Bubble who="coach" seed={entry.id + 2}>{entry.text}</Bubble></View>
      {last ? <Ways said={entry.text} live={live} /> : null}
    </View>
  );
}
function Step({ order, fresh }: { order: number; fresh: boolean }) {
  const { reduceMotion } = useDemo();
  const down = useSharedValue(reduceMotion || !fresh ? 1 : 0);
  useEffect(() => { down.value = withDelay(order * 170, withTiming(1, { duration: motion.step, easing: breeze })); }, [order, down]);
  const pressed = useAnimatedStyle(() => ({ opacity: down.value, transform: [{ scale: 1.7 - down.value * 0.7 }] }));
  return <Reanimated.View style={[{ marginTop: order % 2 ? sp[10] : 0 }, pressed]}><Footprint size={20} color={c.moss} angle={order % 2 ? 254 : 286} /></Reanimated.View>;
}
/** What you can do about the answer, straight from the conversation. The first one is the kindest. */
function Ways({ said, live }: { said: string; live: boolean }) {
  const { state, act, go } = useDemo();
  const { open } = useSheet();
  const workout = sessionWorkout(state);
  const row = workout.items[state.session?.item ?? 0];
  const unwell = /medical help/.test(said);
  const tired = /good choice/.test(said);
  const short = /^Twenty minutes/.test(said);
  const swap = /swap this one/.test(said);
  const long = workout.items.length > 3 || workout.minutes > 20;
  const finish = () => open(doneCount(state.session) ? 'Finish here?' : 'Leave this workout?', <EndSheet />);
  const trim = () => { act({ type: 'shorten', workoutId: workout.id }); go('workout'); };
  return (
    <Rise order={2} style={s.ways}>
      {live && (unwell || tired) ? <SignButton small label="Finish here and rest" onPress={finish} /> : null}
      {long && unwell ? <SignButton small tone="forest" label="Make it gentler" onPress={trim} /> : null}
      {long && short ? <SignButton small label="Make it 20 minutes" onPress={trim} /> : null}
      {live && swap ? <SignButton small label="Swap exercise" hint={exerciseOf(row.exerciseId).name} onPress={() => open('Swap this exercise', <SwapFor workoutId={workout.id} uid={row.uid} />)} /> : null}
      {live ? <SignButton small tone="quiet" label="Back to my workout" onPress={() => go('workout')} />
        : unwell || tired || swap ? <SignButton small tone={unwell && long ? 'quiet' : 'main'} label="Open my plan" onPress={() => go('plan')} />
          : <SignButton small tone={short && long ? 'quiet' : 'main'} label="See today’s workout" onPress={() => go('workout')} />}
    </Rise>
  );
}

/** Who is talking, on a small board beside the path. */
function Name() {
  return <View style={s.name}><Txt role="strong" color={c.onForest}>{NAME}</Txt></View>;
}
/** A river stone with words on it. The coach's are pale and lean left; yours are dark and lean right. */
function Bubble({ who, seed, quiet, children }: { who: 'coach' | 'you'; seed: number; quiet?: boolean; children: ReactNode }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const fill = who === 'coach' ? c.mist : quiet ? c.sage : c.forest;
  return (
    <View onLayout={(event) => setBox({ w: event.nativeEvent.layout.width, h: event.nativeEvent.layout.height })} style={[s.bubble, who === 'coach' ? s.theirs : s.yours, !box.w && { backgroundColor: fill, borderRadius: size.crest }]}>
      {box.w ? <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width={box.w} height={box.h}><Path d={stonePath(box.w, box.h, seed, who)} fill={fill} /></Svg></View> : null}
      {typeof children === 'string' ? <View accessible accessibilityLabel={`${NAME}: ${children}`}><Txt role="noteStrong" color={c.forest}>{NAME}</Txt><Txt>{children}</Txt></View> : <View>{children}</View>}
    </View>
  );
}
function stonePath(w: number, h: number, seed: number, who: 'coach' | 'you'): string {
  const next = rng(seed * 31 + 7);
  const r = () => Math.min(h * 0.5, 20 + next() * 14);
  const [tl, tr, br, bl] = [r(), r(), who === 'you' ? 7 : r(), who === 'coach' ? 7 : r()];
  const bow = () => 1 + next() * 3;
  const [t, b] = [bow(), bow()];
  return `M${tl} ${t} Q${w / 2} ${-t * 0.6} ${w - tr} ${t} Q${w} ${t} ${w} ${tr} L${w - 1} ${h - br} Q${w} ${h - b} ${w - br} ${h - b} Q${w / 2} ${h + b * 0.4} ${bl} ${h - b} Q0 ${h - b} 1 ${h - bl} L0 ${tl} Q0 ${t} ${tl} ${t} Z`;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, page: { flexGrow: 1, paddingHorizontal: size.gutter, paddingBottom: sp[24] }, hello: { paddingTop: sp[12], gap: sp[8] }, helloBeside: { width: size.words, paddingTop: sp[56] },
  nameSpot: { position: 'absolute', left: size.gutter, top: sp[12], pointerEvents: 'none' }, name: { alignSelf: 'flex-start', backgroundColor: c.bark, borderRadius: size.crest, paddingHorizontal: sp[12], paddingVertical: sp[4] }, sample: { paddingTop: sp[14] },
  openers: { gap: sp[10], paddingTop: sp[8] }, openersTight: { gap: sp[4], paddingTop: 0 }, opener: { alignSelf: 'flex-end' },
  bubble: { maxWidth: size.said, paddingHorizontal: sp[18], paddingVertical: sp[14], minHeight: size.touch, justifyContent: 'center' }, theirs: { alignSelf: 'flex-start', marginTop: sp[10] }, yours: { alignSelf: 'flex-end', maxWidth: '100%' },
  mine: { marginTop: sp[18], alignSelf: 'flex-end', maxWidth: size.said }, steps: { flexDirection: 'row-reverse', alignSelf: 'center', gap: sp[14], marginTop: sp[8] },
  ways: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[10], marginTop: sp[14] },
  foot: { paddingHorizontal: size.gutter, paddingTop: sp[20], paddingBottom: sp[24], marginBottom: -sp[14], gap: sp[10] }, bleed: { marginHorizontal: -size.gutter, flexGrow: 0 }, more: { paddingHorizontal: size.gutter, gap: sp[10] }, moreAfter: { paddingTop: sp[14] },
  chip: { minHeight: size.touch, justifyContent: 'center', paddingHorizontal: sp[16], borderRadius: size.crest, backgroundColor: c.sage },
  box: { flexDirection: 'row', alignItems: 'center', gap: sp[8], borderRadius: size.button, backgroundColor: c.day, paddingLeft: sp[20], paddingRight: sp[4], borderWidth: size.line, borderColor: c.sage, minHeight: size.touch + sp[10] }, boxOn: { borderColor: c.forest, outlineColor: c.forest, outlineWidth: size.line, outlineStyle: 'solid' },
  input: { flex: 1, minHeight: size.touch, color: c.ink, fontFamily: type.body.fontFamily, minWidth: 0, outlineStyle: 'none' } as unknown as TextStyle,
});
