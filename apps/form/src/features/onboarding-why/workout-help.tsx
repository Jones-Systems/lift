// Pause and help. The clock stands still while this is open. Safety comes first, then a way to change what isn't working.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../shared/icons';
import { variant, type VariantId } from './model';
import { SWAPS } from './model';
import { size as Z, space as S, type } from './tokens';
import { Button, T, useUi } from './ui';
import type { WorkItem } from './workout-logic';

type Part = 'unwell' | 'change' | 'coach' | 'leave';
export type HelpProps = { item: WorkItem; done: number; /** Only versions this person has the equipment for. */ fits: (id: VariantId) => boolean; onSwap: (id: VariantId) => void; onLighter: () => void; onFinish: () => void; /** They feel unwell and stop. Nothing is celebrated after this. */ onStop: () => void; onLeave: () => void; onClose: () => void; /** Runs when the sheet goes away, however it was closed. */ onGone: () => void };

export function Help({ item, done, fits, onSwap, onLighter, onFinish, onStop, onLeave, onClose, onGone }: HelpProps) {
  const { c } = useUi(), [part, setPart] = useState<Part | null>(null), v = variant(item.variant);
  useEffect(() => onGone, []);
  const lines: { id: Part; name: string }[] = [{ id: 'unwell', name: 'I’m not feeling well' }, { id: 'change', name: 'This isn’t working for me' }, { id: 'coach', name: 'Ask the coach' }, { id: 'leave', name: 'Stop for today' }];
  const left = item.sets.filter((y) => !y.done), others = SWAPS[item.pattern].filter((id) => id !== item.variant && fits(id));
  return (
    <View>
      {lines.map((x) => (
        <View key={x.id}>
          <Pressable testID={`why-help-${x.id}`} accessibilityRole="button" accessibilityState={{ expanded: part === x.id }} accessibilityLabel={x.name} onPress={() => setPart(part === x.id ? null : x.id)} style={({ pressed }) => [s.line, pressed && { backgroundColor: c.quiet }]}>
            <T role="heading" style={s.fill}>{x.name}</T><Icon name={part === x.id ? 'chevron-up' : 'chevron-down'} size="notice" color={c.soft} />
          </Pressable>
          {part !== x.id ? null : x.id === 'unwell' ? (
            <View style={s.part}>
              <T role="strong">Stop and call your local emergency number (911 in the US) if you have chest pain or pressure, severe breathlessness, fainting, or sudden weakness.</T>
              <T>If you feel lightheaded or sick, sit down, breathe slowly and stop here for today. If it doesn’t pass, call a clinician.</T>
              <T>If something hurts in a sharp new way, leave this exercise.</T>
              <Button label="Stop here for today" onPress={onStop} testID="why-help-stop" />
            </View>
          ) : x.id === 'change' ? (
            <View style={s.part}>
              <T tone="soft">{left.length ? `${v.name} trains ${v.trains.toLowerCase()}. Change it for the sets that are left.` : 'Every set of this one is done, so there is nothing left to change today.'}</T>
              {left.length ? <Button kind="second" label={left.some((y) => y.load) ? 'Make it lighter' : 'Make it shorter'} onPress={onLighter} testID="why-help-lighter" /> : null}
              {(left.length ? others : []).map((id) => <Button key={id} kind="second" label={`Do ${variant(id).name.toLowerCase()} instead`} onPress={() => onSwap(id)} testID={`why-help-swap-${id}`} />)}
            </View>
          ) : x.id === 'coach' ? <Coach item={item} /> : (
            <View style={s.part}>
              {done ? <Button label="Finish here and keep it" onPress={onFinish} testID="why-help-finish" /> : null}
              <Button kind={done ? 'plain' : 'second'} label="Leave without saving" onPress={onLeave} testID="why-help-leave" />
            </View>
          )}
        </View>
      ))}
      <View style={s.on}><Button kind={part === 'unwell' ? 'second' : 'main'} label="Carry on" onPress={onClose} testID="why-help-close" /></View>
    </View>
  );
}

function Coach({ item }: { item: WorkItem }) {
  const { c, scale } = useUi(), [asked, setAsked] = useState<{ q: string; a: string } | null>(null), [text, setText] = useState(''), cue = variant(item.variant).cues[0].toLowerCase();
  const openers = [
    { q: 'How heavy should this be?', a: item.sets.some((x) => x.load) ? 'Light enough that you could do one or two more when you stop. If you couldn’t, take 5 lb off the next set.' : 'Your own weight is enough here. Stop when you could still do one or two more.' },
    { q: 'It feels awkward', a: `That’s common at first. Slow it down and keep to one thing: ${cue}.` },
    { q: 'I’m short of time', a: 'Do one set of each exercise that’s left.' },
  ];
  const send = () => { const q = text.trim(); if (!q) return; setAsked({ q, a: 'In the app the coach answers what you write, and knows which exercise you are on. This preview only has answers to the three questions above.' }); setText(''); };
  return (
    <View style={s.part}>
      <View style={s.openers}>{openers.map((x, i) => <Pressable key={x.q} testID={`why-coach-${i}`} accessibilityRole="button" accessibilityLabel={x.q} onPress={() => setAsked(x)} style={({ pressed }) => [s.opener, { backgroundColor: pressed || asked?.q === x.q ? c.pressed : c.quiet }]}><T>{x.q}</T></Pressable>)}</View>
      {asked ? <View style={s.answer} accessibilityLiveRegion="polite"><T role="strong">{asked.q}</T><T>{asked.a}</T><T role="small" tone="soft">Preview answer, written in advance.</T></View> : null}
      <View style={s.ask}>
        <TextInput testID="why-coach-text" value={text} onChangeText={setText} onSubmitEditing={send} placeholder="Ask about this exercise" placeholderTextColor={c.soft} accessibilityLabel="Your question" returnKeyType="send"
          style={[s.input, { fontFamily: type.body.fontFamily, fontSize: type.body.fontSize * scale, color: c.ink, backgroundColor: c.quiet }]} />
        <Button label="Ask" onPress={send} disabled={!text.trim()} testID="why-coach-send" style={s.send} />
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, line: { minHeight: Z.button, flexDirection: 'row', alignItems: 'center', gap: S.m, marginHorizontal: -S.m, paddingHorizontal: S.m, borderRadius: Z.radius }, part: { gap: S.m, paddingTop: S.xs, paddingBottom: S.l }, on: { paddingTop: S.m },
  openers: { flexDirection: 'row', flexWrap: 'wrap', gap: S.s }, opener: { maxWidth: '100%', minHeight: Z.target, justifyContent: 'center', paddingHorizontal: S.l, borderRadius: Z.radius }, answer: { gap: S.xs }, ask: { flexDirection: 'row', gap: S.s }, input: { flex: 1, minWidth: 0, minHeight: Z.button, borderRadius: Z.radius, paddingHorizontal: S.l }, send: { paddingHorizontal: S.l },
});
