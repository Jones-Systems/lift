// First screen: an invitation and a clear yes or no before any movement. The person shows the movement, the
// stripe rises with them, and the easier choice sits beside the first one.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { cancelAnimation, ReduceMotion, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WhyMovement, UrgentHelp } from '../help';
import type { MinuteMove } from '../model';
import type { ScreenProps } from '../page';
import { Person } from '../person';
import { size, sp } from '../tokens';
import { Button, Pill, softEase, Txt, useSheet, useUi, Why } from '../ui';

const MOVES: readonly { id: MinuteMove; label: string; line: string }[] = [
  { id: 'stand', label: 'Stand up, sit down', line: 'Five slow stands from a chair.' },
  { id: 'reach', label: 'Easier: stay seated', line: 'Five slow reaches, sitting down.' },
];

export function HelloScreen({ answers, set, next, go, drive }: ScreenProps) {
  const ui = useUi();
  const sheet = useSheet();
  const insets = useSafeAreaInsets();
  const move = answers.move;
  useEffect(() => {
    cancelAnimation(drive);
    if (ui.reduce) { drive.value = move === 'reach' ? 0.9 : 0; return undefined; }
    const to = (v: number, wait: number) => withDelay(wait, withTiming(v, { duration: 1900, easing: softEase, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
    drive.value = withRepeat(withSequence(to(1, 500), to(0, 500)), -1, false, undefined, ReduceMotion.Never);
    return () => cancelAnimation(drive);
  }, [drive, move, ui.reduce]);
  const chosen = MOVES.find((m) => m.id === move)!;
  const figure = Math.min(ui.width * 0.86, (ui.height - (ui.short ? 330 : 470)) * 0.92);
  return (
    <View style={s.fill}>
      <View style={s.top}>
        <Txt role="hero" accessibilityRole="header">Got one minute?</Txt>
        <View style={s.lead}>
          <Txt role="lead" style={s.fill}>{`Let’s move first and talk after. ${chosen.line}`}</Txt>
          <Why label="Why movement matters" title="Why movement matters"><WhyMovement /></Why>
        </View>
      </View>
      <View style={s.stage}>{figure > 90 ? <Person move={move} size={figure} t={drive} reduce={ui.reduce} label={`A person ${move === 'stand' ? 'standing up from a chair' : 'sitting and reaching up'}`} /> : null}</View>
      <View style={[s.foot, { paddingBottom: insets.bottom + sp.s12 }]}>
        <View style={s.moves} accessibilityRole="radiogroup">
          {MOVES.map((m) => <Pill key={m.id} role="radio" label={m.label} on={m.id === move} onPress={() => set({ move: m.id })} testID={`on4-move-${m.id}`} style={s.move} />)}
        </View>
        <Txt role="meta" align="center">Use a steady chair, against a wall. Stop if anything hurts.</Txt>
        <Button label="I’m ready, let’s go" icon="play" onPress={() => next({ minute: null })} testID="on4-ready" />
        <View style={s.outs}>
          <Button kind="quiet" label="Skip the minute" onPress={() => next({ minute: 'skipped', reps: 0, seconds: 0, feel: null })} testID="on4-skip-minute" />
          <Button kind="quiet" label="Not feeling well?" onPress={() => sheet({ title: 'Get help now', body: <UrgentHelp /> })} testID="on4-unwell" />
        </View>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 },
  top: { paddingHorizontal: size.gutter, gap: sp.s4 },
  lead: { flexDirection: 'row', alignItems: 'center', gap: sp.s4 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  foot: { paddingHorizontal: size.gutter, gap: sp.s10 },
  moves: { flexDirection: 'row', gap: sp.s8, flexWrap: 'wrap' },
  move: { flexGrow: 1 },
  outs: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
});
