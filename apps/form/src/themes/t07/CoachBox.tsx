// The text box: always there, grows with what is being written, and says kindly when space is running out.
import { useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet, TextInput, View } from 'react-native';
import { Round, Txt, useShell, useTypeRole } from './kit';
import { c, radius, sp } from './tokens';

const LONGEST = 280;
const NEAR = 40;
const PLACEHOLDER = 'Ask me anything';

/** `lift` makes room for a short confirmation above the navigation, so it never covers the box. */
export function Box({ onSay, lift }: { onSay: (text: string) => void; lift: number }) {
  const { bottom } = useShell();
  const spec = useTypeRole('body');
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const typing = useKeyboardUp();
  const left = LONGEST - text.length;
  const ready = text.trim().length > 0;
  const send = () => {
    if (!ready) return;
    onSay(text);
    setText('');
  };
  return (
    <View style={[s.foot, { paddingBottom: typing ? sp[12] : bottom + sp[10] + lift }]}>
      {left <= NEAR ? <Txt role="small" color={c.soft} align="right" live style={s.count}>{left ? `${left} ${left === 1 ? 'letter' : 'letters'} left` : 'That’s all that fits. Send it and carry on in the next one.'}</Txt> : null}
      <View style={s.row}>
        <View style={[s.box, focused && s.focus]}>
          {/* Same words, same width: it gives the box its height on every platform. */}
          <Txt role="body" color={c.clear} hidden style={s.words}>{`${text || PLACEHOLDER}\u200b`}</Txt>
          <TextInput testID="t07-coach-input" accessibilityLabel="Message the coach" placeholder={PLACEHOLDER} placeholderTextColor={c.soft} multiline maxLength={LONGEST} value={text}
            onChangeText={setText} submitBehavior="submit" onSubmitEditing={send} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            onKeyPress={(event) => {
              const key = event.nativeEvent as { key: string; shiftKey?: boolean; isComposing?: boolean };
              if (Platform.OS === 'web' && key.key === 'Enter' && !key.shiftKey && !key.isComposing) { event.preventDefault(); send(); }
            }}
            allowFontScaling={spec.native} maxFontSizeMultiplier={spec.cap} style={[spec.style, s.words, s.input]} />
        </View>
        <Round icon="send" label="Send" onPress={send} disabled={!ready} fill={c.ink} ink={c.white} size={sp[56]} />
      </View>
    </View>
  );
}

function useKeyboardUp(): boolean {
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    const shown = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setUp(true));
    const gone = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setUp(false));
    return () => { shown.remove(); gone.remove(); };
  }, []);
  return up;
}

const s = StyleSheet.create({
  foot: { paddingHorizontal: sp[16], paddingTop: sp[8], gap: sp[4], backgroundColor: c.paper },
  count: { paddingHorizontal: sp[72] },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: sp[8] },
  box: { flex: 1, minHeight: sp[56], maxHeight: sp[160], borderRadius: radius.card - sp[4], backgroundColor: c.mist, overflow: 'hidden', justifyContent: 'center' },
  focus: { outlineWidth: sp[3], outlineColor: c.ink, outlineStyle: 'solid' },
  words: { paddingHorizontal: sp[20], paddingVertical: sp[16], minHeight: sp[56] },
  input: { ...StyleSheet.absoluteFill, color: c.ink, textAlignVertical: 'top', outlineWidth: 0 },
});
