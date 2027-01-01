// Voice-review transcript confirmation. In `confirm` mode the person edits what we heard and confirms it; nothing
// leaves this view until then, and Use this stays in place with a stated reason while the text is empty or too long.
// In `readOnly` mode it shows a finished coaching turn (what we heard and the reply) without any action.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { LightSurface } from '../../features/shared/light';
import { Entrance } from '../../features/shared/motionPrimitives';
import { L, t } from '../../features/shared/tokens';
import { Txt } from '../../features/shared/ui';
import { useEssentialOutline, useInputType } from '../../variants/a/theme';
import { PillAction } from './controls';
import { transcriptGate, VOICE_COPY } from './presentation';

export const TRANSCRIPT_LIMIT = 12000;

export function TranscriptReview(props: {
  mode: 'confirm'; text: string; limit?: number; busy?: boolean; note?: string;
  onConfirm: (text: string) => void; onRetry?: () => void; onDiscard: () => void; testID?: string;
} | {
  mode: 'readOnly'; text: string; reply?: string | null; testID?: string;
}) {
  const testID = props.testID ?? 'voice-transcript';
  if (props.mode === 'readOnly') {
    return (
      <Entrance from="up" testID={testID}>
        <LightSurface level="e1" style={s.card}>
          <Txt role="caption" tone="secondary">{VOICE_COPY.transcriptLabel}</Txt>
          <Txt role="body" testID={`${testID}-heard`}>{props.text}</Txt>
          {props.reply ? (
            <View style={s.reply} accessible accessibilityLabel={`${VOICE_COPY.replyLabel}. ${props.reply}`}>
              <Icon name="message-square-text" size="inline" color={t.color.secondary} />
              <View style={s.flex}>
                <Txt role="caption" tone="secondary">{VOICE_COPY.replyLabel}</Txt>
                <Txt role="body" testID={`${testID}-reply`}>{props.reply}</Txt>
              </View>
            </View>
          ) : null}
        </LightSurface>
      </Entrance>
    );
  }
  return <ConfirmTranscript {...props} testID={testID} />;
}

function ConfirmTranscript({ text: initial, limit = TRANSCRIPT_LIMIT, busy = false, note = VOICE_COPY.transcriptLocal, onConfirm, onRetry, onDiscard, testID }: {
  text: string; limit?: number; busy?: boolean; note?: string; onConfirm: (text: string) => void; onRetry?: () => void; onDiscard: () => void; testID: string;
}) {
  const [text, setText] = useState(initial);
  const outline = useEssentialOutline();
  const inputType = useInputType('body');
  const gate = transcriptGate(text, limit);
  const nearLimit = text.length > limit * 0.9;
  return (
    <Entrance from="up" testID={testID}>
      <LightSurface level="e2" style={s.card}>
        <Txt role="sectionTitle" accessibilityRole="header">{VOICE_COPY.transcriptTitle}</Txt>
        <TextInput testID={`${testID}-input`} value={text} onChangeText={setText} multiline editable={!busy}
          accessibilityLabel={VOICE_COPY.transcriptLabel} selectionColor={t.color.action}
          {...inputType.scaling} style={[inputType.style, s.input, outline, !gate.enabled && text.length > limit && s.inputError]} />
        <View style={s.meta}>
          <Txt role="meta" tone="secondary" style={s.flex}>{note}</Txt>
          {nearLimit ? <Txt role="meta" tone={text.length > limit ? 'error' : 'secondary'} testID={`${testID}-count`}>{`${text.length}/${limit}`}</Txt> : null}
        </View>
        <PillAction label={VOICE_COPY.confirm} icon="check" kind="primary" haptic="light" busy={busy}
          reason={busy ? null : gate.reason} onPress={() => { if (gate.enabled) onConfirm(text); }} testID={`${testID}-confirm`} />
        <View style={s.secondary}>
          {onRetry ? <PillAction label={VOICE_COPY.tryAgain} icon="undo-2" kind="plain" haptic="selection" disabled={busy} onPress={onRetry} testID={`${testID}-retry`} /> : null}
          <PillAction label={VOICE_COPY.discard} icon="x" kind="plain" haptic="light" disabled={busy} onPress={onDiscard} testID={`${testID}-discard`} />
        </View>
      </LightSurface>
    </Entrance>
  );
}

const s = StyleSheet.create({
  card: { gap: t.space.s12 },
  flex: { flex: 1 },
  reply: { flexDirection: 'row', gap: t.space.s8, paddingTop: t.space.s12, borderTopWidth: t.stroke.divider, borderTopColor: t.color.line },
  input: {
    minHeight: L.voice.transcriptMinHeight, borderRadius: t.radius.field, borderWidth: t.stroke.focus, borderColor: t.color.ink,
    backgroundColor: t.color.surface, padding: L.field.padding, color: t.color.ink, textAlignVertical: 'top',
  },
  inputError: { borderColor: t.color.error },
  meta: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s12 },
  secondary: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: t.space.s8 },
});
