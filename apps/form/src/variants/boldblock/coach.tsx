// Coach: the figure waves you in, a few big suggestions to tap, and a text box that is always there.
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { COACH_HELLO, COACH_NOTE, inWorkout, OPENERS, spotLabel, WORKOUT_OPENERS } from '../session/model';
import { useStage } from '../session/stage';
import { COACH as K } from './coach.tokens';
import { Mover } from './figure';
import { FIGURE } from './figure.tokens';
import type { ScreenProps } from './index';
import { Drop, Shove } from './motion';
import { Shape } from './shapes';
import { C, M, R, S, SIZE, TYPE } from './tokens';
import { BigButton, RoundButton, Squash, Txt } from './ui';

export function CoachScreen({ state, act }: ScreenProps) {
  const { compact, large, fontScale } = useStage();
  const [focused, setFocused] = useState(false);
  const scroll = useRef<ScrollView | null>(null);
  const busy = inWorkout(state);
  const spot = spotLabel(state);
  const openers = busy ? WORKOUT_OPENERS : OPENERS;
  const talking = state.chat.length > 0;
  const figure = compact ? K.figureCompact : K.figure;
  const ready = state.composer.trim().length > 0;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.page}>
      <ScrollView ref={scroll} style={s.fill} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.content}
        onContentSizeChange={() => { if (talking) scroll.current?.scrollToEnd({ animated: true }); }}>
        {busy && spot ? (
          <BigButton small label={`Back to ${spot.exercise.toLowerCase()}`} icon="arrow-right" fill={C.ink} style={s.back} onPress={() => act({ type: 'go', to: 'workout' })} />
        ) : null}
        <View style={s.hero}>
          <Shape name="disc" size={K.shape} fill={C.sun} style={s.heroShape} />
          <View style={s.fill}>
            <Txt as="title" accessibilityRole="header">Coach</Txt>
            <Txt as="lead" style={s.hello}>{COACH_HELLO}</Txt>
          </View>
          {large ? null : <Mover exerciseId="goblet-squat" mode={talking ? 'rest' : 'cheer'} width={figure * 0.7} height={figure} floor={false} label="Your coach, waving" paint={FIGURE.onCream} />}
        </View>
        {state.chat.map((line) => (
          <Shove key={line.id} from={line.who === 'you' ? 70 : -70} delay={line.who === 'you' ? 0 : M.slide / 2} style={line.who === 'you' ? s.mine : s.theirs}>
            <View accessible accessibilityLabel={`${line.who === 'you' ? 'You' : 'Coach'}: ${line.text}`} style={[s.bubble, line.who === 'you' ? s.bubbleMine : s.bubbleTheirs]}>
              <Txt as={line.who === 'you' ? 'strong' : 'body'} color={line.who === 'you' ? C.white : C.ink}>{line.text}</Txt>
            </View>
          </Shove>
        ))}
        {talking ? null : <View style={s.openers}>
          {openers.map((text, index) => (
            <Drop key={text} delay={index * M.dropStep} from={60} tilt={index % 2 ? 5 : -5}>
              <Squash accessibilityLabel={text} onPress={() => act({ type: 'send', text })} style={[s.opener, { backgroundColor: K.fills[index], transform: [{ rotate: large ? '0deg' : K.tilts[index] }] }]}>
                <Txt as="lead">{text}</Txt>
              </Squash>
            </Drop>
          ))}
        </View>}
      </ScrollView>
      {talking ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.more} contentContainerStyle={s.moreRow}>
          {openers.map((text, index) => (
            <Squash key={text} accessibilityLabel={text} onPress={() => act({ type: 'send', text })} style={[s.moreChip, { backgroundColor: K.fills[index] }]}><Txt as="strong">{text}</Txt></Squash>
          ))}
        </ScrollView>
      ) : null}
      <View style={s.dock}>
        <View style={[s.field, focused && s.fieldFocused]}>
          <TextInput accessibilityLabel="Message your coach" placeholder="Ask me anything" placeholderTextColor={C.quiet} value={state.composer} multiline numberOfLines={1} allowFontScaling={false}
            onChangeText={(text) => act({ type: 'compose', text })} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            style={[s.input, { fontSize: TYPE.body.size * fontScale, lineHeight: TYPE.body.line * fontScale, minHeight: Math.max(K.field, TYPE.body.line * fontScale + S.x32) }]} />
          <RoundButton icon="send" label="Send" fill={C.ink} color={C.cream} disabled={!ready} onPress={() => act({ type: 'send' })} />
        </View>
        <Txt as="small" center>{COACH_NOTE}</Txt>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, backgroundColor: C.leaf },
  content: { flexGrow: 1, paddingBottom: S.x16, overflow: 'hidden' },
  back: { marginHorizontal: S.gutter, marginTop: S.x4 },
  hero: { flexDirection: 'row', alignItems: 'flex-end', paddingLeft: S.gutter, paddingRight: S.x16, paddingBottom: S.x20 },
  heroShape: { position: 'absolute', right: K.shapeRight, top: K.shapeTop },
  hello: { maxWidth: K.helloWidth, paddingTop: S.x6 },
  mine: { alignItems: 'flex-end', paddingHorizontal: S.x16, paddingTop: S.x12 }, theirs: { alignItems: 'flex-start', paddingHorizontal: S.x16, paddingTop: S.x12 },
  bubble: { maxWidth: K.bubbleMax, borderRadius: R.tile, paddingHorizontal: S.x20, paddingVertical: S.x16 },
  bubbleMine: { backgroundColor: C.cobalt, borderBottomRightRadius: K.tail }, bubbleTheirs: { backgroundColor: C.cream, borderBottomLeftRadius: K.tail },
  openers: { flexDirection: 'row', flexWrap: 'wrap', gap: S.x12, paddingHorizontal: S.gutter, paddingTop: S.x16 },
  opener: { minHeight: SIZE.button, justifyContent: 'center', borderRadius: R.tile, paddingHorizontal: S.x20, paddingVertical: S.x12 },
  more: { flexGrow: 0 },
  moreRow: { paddingHorizontal: S.x12, paddingTop: S.x8, gap: S.x8 },
  moreChip: { minHeight: SIZE.target, justifyContent: 'center', borderRadius: R.full, paddingHorizontal: S.x16, paddingVertical: S.x8 },
  dock: { paddingHorizontal: S.x12, paddingTop: S.x8, paddingBottom: R.tile + S.x8, gap: S.x4 },
  field: { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: C.white, borderRadius: R.tile, paddingLeft: S.x20, paddingRight: S.x4, paddingVertical: S.x4 },
  fieldFocused: { backgroundColor: C.cream },
  input: { flex: 1, maxHeight: K.fieldMax, paddingVertical: S.x12, fontFamily: TYPE.body.family, color: C.ink },
});
