// Coach: a small field of dots with the red dot at its heart. It swells when there is something to say, the
// suggestions are plain large words, and the text box is always there.
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { COACH_HELLO, COACH_NOTE, inWorkout, OPENERS, spotLabel, WORKOUT_OPENERS } from '../session/model';
import { useStage } from '../session/stage';
import { COACH as K } from './coach.tokens';
import { Dot, DotField } from './dots';
import type { ScreenProps } from './index';
import { Align, Swell } from './motion';
import { C, G, M, R, SIZE, TYPE } from './tokens';
import { Button, RoundButton, Tap, Txt } from './ui';

const CENTRE = (K.presence - 1) / 2;
/** The coach: a round field, largest near the red heart. After each answer the rings swap sizes, as if it had spoken. */
function Presence({ beat }: { beat: number }) {
  return (
    <DotField columns={K.presence} rows={K.presenceRows} size={K.presenceDot} gap={K.presenceGap} origin={[CENTRE, CENTRE]} enter
      cell={(column, row) => {
        const ring = Math.hypot(column - CENTRE, row - CENTRE);
        if (ring === 0) return { scale: 1.5, color: C.red };
        if (ring > CENTRE + 0.3) return { scale: 0, color: C.rest };
        return { scale: (Math.round(ring) + beat) % 2 ? 1 : K.medium, color: ring < 1.6 ? C.redSoft : C.rest };
      }} />
  );
}

export function CoachScreen({ state, act }: ScreenProps) {
  const { compact, large, fontScale } = useStage();
  const [focused, setFocused] = useState(false);
  const scroll = useRef<ScrollView | null>(null);
  const spot = spotLabel(state);
  const busy = inWorkout(state);
  const openers = busy ? WORKOUT_OPENERS : OPENERS;
  const talking = state.chat.length > 0;
  const ready = state.composer.trim().length > 0;
  const last = state.chat.length - 1;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill}>
      <ScrollView ref={scroll} style={s.fill} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.content}
        onContentSizeChange={() => { if (talking) scroll.current?.scrollToEnd({ animated: true }); }}>
        {busy && spot ? <Button small tone="ink" icon="arrow-left" label={`Back to ${spot.exercise.toLowerCase()}`} onPress={() => act({ type: 'go', to: 'workout' })} style={s.back} /> : null}
        <View style={s.hero}>
          <View style={s.heroWords}>
            <Txt as="title" accessibilityRole="header">Coach</Txt>
            <Txt as="lead" color={C.quiet}>{COACH_HELLO}</Txt>
          </View>
          {large || compact ? null : <Presence beat={state.chat.length / 2} />}
        </View>
        {state.chat.map((line, index) => (line.who === 'you' ? (
          <Align key={line.id} x={G.m10} style={s.mine}><View accessible accessibilityLabel={`You: ${line.text}`} style={s.bubble}><Txt as="strong" color={C.white}>{line.text}</Txt></View></Align>
        ) : (
          <View key={line.id} accessible accessibilityLabel={`Coach: ${line.text}`} style={s.theirs}>
            <Dot size={SIZE.dot} color={index === last ? C.red : C.planned} enter delay={K.replyDelay} style={s.voice} />
            <Align y={G.m2} delay={K.replyDelay / 2} style={s.fill}><Txt as="body" style={s.fill}>{line.text}</Txt></Align>
          </View>
        )))}
        {talking ? null : (
          <View style={s.openers}>
            {openers.map((text, index) => (
              <Tap key={text} accessibilityLabel={text} onPress={() => act({ type: 'send', text })} style={[s.opener, { marginLeft: large ? 0 : (index % 2) * G.m8 }]}>
                <Swell delay={index * M.waveStep * 3}><Dot size={K.openerDot} color={C.red} /></Swell>
                <Txt as="lead" style={s.shrink}>{text}</Txt>
              </Tap>
            ))}
          </View>
        )}
      </ScrollView>
      {talking ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.more} contentContainerStyle={s.moreRow}>
          {openers.map((text) => <Tap key={text} accessibilityLabel={text} onPress={() => act({ type: 'send', text })} style={s.moreItem}><Dot size={K.openerDot} color={C.red} /><Txt as="strong">{text}</Txt></Tap>)}
        </ScrollView>
      ) : null}
      <View style={s.dock}>
        <View style={[s.field, focused && s.fieldFocused]}>
          <TextInput accessibilityLabel="Message your coach" placeholder="Ask me anything" placeholderTextColor={C.quiet} value={state.composer} multiline numberOfLines={1} allowFontScaling={false}
            onChangeText={(text) => act({ type: 'compose', text })} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            style={[s.input, { fontSize: TYPE.body.size * fontScale, lineHeight: TYPE.body.line * fontScale, minHeight: Math.max(SIZE.target, TYPE.body.line * fontScale + G.m6) }]} />
          <RoundButton icon="send" label="Send" fill={C.red} color={C.white} disabled={!ready} onPress={() => act({ type: 'send' })} />
        </View>
        <Txt as="small" color={C.quiet} center>{COACH_NOTE}</Txt>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 },
  content: { flexGrow: 1, paddingBottom: G.m4 },
  back: { alignSelf: 'flex-start', marginLeft: G.gutter, marginBottom: G.m3 },
  hero: { flexDirection: 'row', alignItems: 'flex-start', gap: G.m4, paddingLeft: G.gutter, paddingRight: G.m4, paddingTop: G.m2 },
  heroWords: { flex: 1, gap: G.m2 },
  mine: { alignItems: 'flex-end', paddingHorizontal: G.gutter, paddingTop: G.m5 },
  bubble: { maxWidth: K.bubbleMax, backgroundColor: C.ink, borderRadius: R.soft, borderBottomRightRadius: K.tail, paddingHorizontal: G.m5, paddingVertical: G.m3 },
  theirs: { flexDirection: 'row', gap: G.m4, paddingLeft: G.gutter, paddingRight: G.m10, paddingTop: G.m4 }, voice: { marginTop: G.m1 },
  openers: { paddingHorizontal: G.gutter, paddingTop: G.m8, gap: G.m2 },
  opener: { minHeight: SIZE.target + G.m2, flexDirection: 'row', alignItems: 'center', gap: G.m4 },
  more: { flexGrow: 0 }, moreRow: { paddingHorizontal: G.gutter, gap: G.m6 }, moreItem: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', gap: G.m2 },
  dock: { paddingHorizontal: G.m4, paddingBottom: G.m3, gap: G.m1 },
  field: { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: C.mist, borderRadius: R.sheet, paddingLeft: G.m5, paddingRight: G.m1, paddingVertical: G.m1 },
  fieldFocused: { backgroundColor: C.haze },
  input: { flex: 1, maxHeight: K.fieldMax, paddingVertical: G.m3, fontFamily: TYPE.body.family, color: C.ink },
});
