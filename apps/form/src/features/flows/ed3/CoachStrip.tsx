// Coach is this strip and nothing more: one line of what it is doing, a few answers to tap, and a place to say or type.
// It keeps its height while it listens and works, so the workout above it stays where it is.
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { message, suggestions, type Action, type State } from './flow';
import { Button, Chip, IconButton, T, useGrow } from './parts';
import { understand } from './model';
import { c, s, type } from './tokens';

export function CoachStrip({ state, act, raised, onFocus, onBlur }: { state: State; act: (a: Action) => void; /** On the blue-grey room, where the strip needs a deeper tone to stand apart. */ raised: boolean; onFocus: () => void; onBlur: () => void }) {
  const { phase } = state, input = useRef<TextInput>(null), k = useGrow('body'), busy = phase !== 'rest', typed = state.draft.trim().length > 0, [focused, setFocused] = useState(false);
  const send = () => { act({ type: 'say', text: state.draft }); input.current?.blur(); };
  const steps = state.order.length;
  if (busy) {
    const heard = phase === 'listening' ? understand(state.heard, []).asks.map((a) => a.label) : [];
    return (
      <View testID="ed3-strip" style={[st.strip, st.deep]}>
        <View style={st.hear} accessibilityLiveRegion="polite">
          {phase === 'listening' ? <>
            <T as="hear" color={state.heard ? c.onDeep : c.onDeepSoft} numberOfLines={3} testID="ed3-message">{state.heard || 'Listening. Say it your way.'}</T>
            <T as="chip" color={c.onDeepSoft} numberOfLines={1}>{state.sample ? 'Sample words: no microphone here' : heard.length ? 'Marking what will change' : 'For example: easy on my knee'}</T>
          </> : <>
            <T as="chip" color={c.onDeepSoft} numberOfLines={phase === 'thinking' ? 2 : 1}>{phase === 'thinking' ? `“${state.said}”` : `${state.step + 1} of ${steps}`}</T>
            <T as="hear" color={c.onDeep} numberOfLines={2} testID="ed3-message">{phase === 'thinking' ? 'Finding what to change' : message(state)}</T>
          </>}
        </View>
        <View style={st.controls}>
          {phase === 'listening' ? <>
            <Button testID="ed3-edit-words" tone="deep" label="Edit" onPress={() => { act({ type: 'edit-words' }); setTimeout(() => input.current?.focus(), 0); }} style={st.short} hint="Stops listening and lets you change the words" />
            <Button testID="ed3-done-talking" tone="light" label="Done" onPress={() => act({ type: 'say', text: state.heard })} disabled={!state.heard} style={st.grow} />
          </> : phase === 'thinking'
            ? <Button testID="ed3-stop" tone="deep" label="Stop" onPress={() => act({ type: 'stop' })} style={st.grow} />
            : <View style={st.track} accessible={false}><View style={[st.fill, { flex: state.step + 1 }]} /><View style={{ flex: Math.max(0, steps - state.step - 1) }} /></View>}
        </View>
      </View>
    );
  }
  const urgent = state.note.kind === 'care' && !typed;
  return (
    <View testID="ed3-strip" style={[st.strip, raised && st.raised]}>
      <View style={st.line} accessibilityLiveRegion="polite">
        <T as="say" testID="ed3-message" color={urgent ? c.alert : c.ink}>{message(state)}</T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={st.chipsBox} contentContainerStyle={st.chips}>
        {suggestions(state).map((x) => <Chip key={x.id} testID={`ed3-suggest-${x.id}`} label={x.label} onPress={() => act(x.act)} />)}
      </ScrollView>
      <View style={[st.field, focused && st.focused]}>
        <TextInput ref={input} testID="ed3-field" accessibilityLabel="Tell Coach what to change" value={state.draft} onChangeText={(text) => act({ type: 'draft', text })} onSubmitEditing={send} onFocus={() => { setFocused(true); onFocus(); }} onBlur={() => { setFocused(false); onBlur(); }}
          placeholder={state.request.wishes.length ? 'Anything else?' : 'Say it or type it'} placeholderTextColor={c.soft} returnKeyType="send" enterKeyHint="send" allowFontScaling={false}
          style={[st.input, type.body, { fontSize: type.body.fontSize * k, lineHeight: type.body.lineHeight * k }]} />
        {typed
          ? <IconButton testID="ed3-send" icon="arrow-right" label="Make this change" fill={c.green} color={c.onGreen} onPress={send} />
          : <IconButton testID="ed3-mic" icon="mic" label="Say it out loud" fill={c.green} color={c.onGreen} onPress={() => act({ type: 'listen' })} />}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  strip: { marginHorizontal: s.s12, borderRadius: s.stripRadius, borderCurve: 'continuous', paddingVertical: s.s12, gap: s.s8, backgroundColor: c.wash },
  raised: { backgroundColor: c.washDown },
  deep: { backgroundColor: c.deep },
  line: { minHeight: s.s24, paddingHorizontal: s.s16 },
  hear: { minHeight: s.target + s.s8 + s.s24, paddingHorizontal: s.s16, justifyContent: 'center', gap: s.s4 },
  chipsBox: { flexGrow: 0 },
  chips: { gap: s.s8, paddingHorizontal: s.s12 },
  field: { marginHorizontal: s.s12, minHeight: s.field, borderRadius: s.stripRadius, backgroundColor: c.field, borderWidth: s.line, borderColor: c.fieldLine, flexDirection: 'row', alignItems: 'center', paddingRight: s.s2 },
  focused: { borderColor: c.green, borderWidth: s.s2 },
  // The field itself shows where the cursor is, so the browser's own box inside it is not needed.
  input: { ...({ outlineStyle: 'none' } as object), flex: 1, minWidth: 0, minHeight: s.target, paddingHorizontal: s.s16, color: c.ink },
  controls: { minHeight: s.field, marginHorizontal: s.s12, flexDirection: 'row', alignItems: 'center', gap: s.s8 },
  short: { minHeight: s.field },
  grow: { flex: 1, minHeight: s.field },
  track: { flex: 1, height: s.s4, borderRadius: s.s2, backgroundColor: c.deepButton, flexDirection: 'row', overflow: 'hidden' },
  fill: { backgroundColor: c.onDeep },
});
