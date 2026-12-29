// Writing to the group. What a message can carry is always in view, and what you attached is shown before it goes.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type TextInput } from 'react-native';
import { MOVES, setsOf } from './data';
import { canSend, emptyDraft, findMessage, mentioned, type Flow } from './model';
import type { Send, Sheet } from './nav';
import { color, radius, size, space } from './tokens';
import { Arrive, Button, Field, IconButton, Link, T, useScale } from './ui';

type StepperProps = { label: string; value: number; onChange: (value: number) => void; step?: number; least?: number; most?: number; deep?: boolean; testID: string };
export function Stepper({ label, value, onChange, step = 1, least = 1, most = 99, deep, testID }: StepperProps) {
  const tone = deep ? 'onDeep' : 'ink';
  return (
    <View style={[c.stepper, { backgroundColor: deep ? color.deepRaised : color.field }]}>
      <IconButton testID={`${testID}-less`} name="minus" tone={tone} label={`Less, ${label}`} onPress={() => onChange(Math.max(least, value - step))} />
      <View style={c.value} accessible accessibilityLabel={`${value} ${label}`} accessibilityLiveRegion="polite"><T as="value" tone={tone}>{String(value)}</T><T as="small" tone={deep ? 'onDeepSoft' : 'soft'}>{label}</T></View>
      <IconButton testID={`${testID}-more`} name="plus" tone={tone} label={`More, ${label}`} onPress={() => onChange(Math.min(most, value + step))} />
    </View>
  );
}

export function Composer({ s, send, sheet, bottom }: { s: Flow; send: Send; sheet: (x: Sheet) => void; bottom: number }) {
  const d = s.drafts[s.group], input = useRef<TextInput | null>(null), to = d.replyTo ? findMessage(s, d.replyTo) : undefined, a = d.attach;
  const patch = (x: Partial<typeof d>) => send({ do: 'draft', patch: x }), named = a || d.replyTo || d.editing ? null : mentioned(d.text), ready = canSend(d), { large } = useScale();
  useEffect(() => { if (d.replyTo || d.editing) input.current?.focus(); }, [d.replyTo, d.editing]);
  // The box grows with what is written, up to a few lines, and is small again once it is sent.
  const [tall, setTall] = useState(0);
  useEffect(() => { if (!d.text) setTall(0); }, [d.text]);
  // Large text drops the icons and keeps the three on one line that slides, so the conversation keeps its room.
  const kinds = (
    <>
      <Link testID="share-exercise" icon={large ? undefined : 'dumbbell'} label="Exercise" a11y="Share an exercise" onPress={() => sheet({ at: 'exercise' })} />
      <Link testID="share-workout" icon={large ? undefined : 'list-checks'} label="Workout" a11y="Share a workout" onPress={() => sheet({ at: 'workout' })} />
      <Link testID="share-question" icon={large ? undefined : 'circle-question-mark'} label="Question" a11y="Ask a question" onPress={() => sheet({ at: 'question' })} />
    </>
  );
  const stop = () => send({ do: 'draft', patch: emptyDraft });
  return (
    <View style={[c.box, { paddingBottom: bottom + space.s }]}>
      {to ? <View style={c.line}><T as="small" lines={2} style={c.grow}>{`Replying to ${to.from}: ${to.text}`}</T><IconButton testID="stop-reply" name="x" label="Stop replying" tone="soft" onPress={stop} /></View>
        : d.editing ? <View style={c.line}><T as="small" style={c.grow}>Editing your message</T><IconButton testID="stop-edit" name="x" label="Stop editing" tone="soft" onPress={stop} /></View>
        : a ? (
          <Arrive style={c.attached}>
            <View style={c.line}>
              <View style={c.grow}><T as="strong">{a.kind === 'exercise' ? MOVES[a.move].name : a.name}</T><T as="small" tone="soft">{a.kind === 'exercise' ? 'The weight you use is not shared.' : `${a.items.map((i) => MOVES[i.move].name).join(', ')}. Your weights are not shared.`}</T></View>
              <IconButton testID="detach" name="x" label="Take it out of the message" tone="soft" onPress={() => patch({ attach: null })} />
            </View>
            {a.kind === 'exercise' ? <View style={c.steps}><Stepper testID="draft-sets" label="sets" value={a.sets} most={8} onChange={(sets) => patch({ attach: { ...a, sets } })} /><Stepper testID="draft-reps" label="reps" value={a.reps} most={30} onChange={(reps) => patch({ attach: { ...a, reps } })} /></View> : null}
          </Arrive>
        ) : large ? <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={c.slide} contentContainerStyle={c.slideRow}>{kinds}</ScrollView>
          : <View style={c.kinds}>{kinds}</View>}
      {named ? <Link testID="attach-named" icon="plus" label={`Attach ${named.name.toLowerCase()}, ${setsOf({ sets: named.lastSets, reps: named.lastReps })}`} onPress={() => patch({ attach: { kind: 'exercise', move: named.id, sets: named.lastSets, reps: named.lastReps } })} /> : null}
      <View style={c.write}>
        <Field inputRef={input} testID="write" accessibilityLabel={to ? `Reply to ${to.from}` : 'Message'} placeholder={to ? 'Write a reply' : a ? 'Say something about it' : large ? 'Message' : 'Write to the group'} value={d.text} onChangeText={(text) => patch({ text })} multiline numberOfLines={1} onContentSizeChange={(e) => { const h = e.nativeEvent.contentSize.height; if (d.text && h > tall) setTall(h); }} style={[c.field, tall > size.field && { minHeight: Math.min(tall, size.fieldMax) }]} />
        <Button testID="send" label={d.editing ? 'Save' : 'Send'} off={!ready} hint={ready ? undefined : 'Write something first'} onPress={() => send({ do: 'send' })} />
      </View>
    </View>
  );
}
const c = StyleSheet.create({
  box: { backgroundColor: color.paper, paddingHorizontal: space.xl, paddingTop: space.xs, gap: space.xs }, grow: { flex: 1 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  slide: { flexGrow: 0, marginHorizontal: -space.xl }, slideRow: { gap: space.l, paddingHorizontal: space.xl },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  attached: { backgroundColor: color.quiet, borderRadius: radius.panel, padding: space.m, gap: space.s, marginBottom: space.xs },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  stepper: { flexGrow: 1, flexBasis: size.stepWide, minHeight: size.step, borderRadius: radius.control, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  value: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'baseline', columnGap: space.xs },
  write: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s }, field: { flex: 1, maxHeight: size.fieldMax },
});
