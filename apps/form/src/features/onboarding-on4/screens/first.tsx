import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dayName } from '../model';
import { makePlan } from '../plan';
import type { ScreenProps } from '../page';
import { Person } from '../person';
import { round, size, sp, white } from '../tokens';
import { Button, Txt, useUi } from '../ui';

export function FirstScreen({ answers, restart }: ScreenProps) {
  const ui = useUi();
  const insets = useSafeAreaInsets();
  const plan = makePlan(answers);
  const [phase, setPhase] = useState<'offer' | 'confirm' | 'ready' | 'later'>('offer');
  const figure = Math.min(ui.width * 0.72, (ui.height - 480) * 0.9);
  const day = plan.days[0] ? dayName(plan.days[0]) : 'your first day';
  return (
    <View style={s.fill}>
      <View style={s.top}><Txt role="hero" accessibilityRole="header">{phase === 'later' ? `See you ${day}` : phase === 'ready' ? 'Whenever you’re ready' : 'You’ve already begun'}</Txt>
        <Txt role="lead">{phase === 'offer' ? `One minute down. ${plan.name} is waiting, today or on ${day}.` : phase === 'confirm' ? 'Here’s what’s in it. Nothing starts until you say so.' : phase === 'ready' ? 'Your workout would open here, paused on the first movement. This preview stops here.' : 'Your plan is on Today. One quiet place to begin.'}</Txt></View>
      <View style={s.stage}>{figure > 80 ? <Person move="stand" size={figure} reduce={ui.reduce} /> : null}</View>
      <View style={[s.foot, { paddingBottom: insets.bottom + sp.s16 }]}>
        {phase === 'confirm' ? <View style={s.card} testID="on4-confirm"><Txt role="heading">{`${plan.name}, ${plan.minutes} minutes`}</Txt>{plan.moves.map((m) => <Txt key={m.id}>{`${m.name} · ${m.sets.length} × ${m.sets[0].reps}`}</Txt>)}</View> : null}
        {phase === 'offer' ? <><Button label="Look at my first workout" icon="arrow-right" onPress={() => setPhase('confirm')} testID="on4-open-first" /><Button kind="soft" label={`I’ll start on ${day}`} onPress={() => setPhase('later')} testID="on4-first-later" /></> : null}
        {phase === 'confirm' ? <><Button label={`Start ${plan.name}`} icon="play" onPress={() => setPhase('ready')} testID="on4-start-first" /><Button kind="quiet" label="Not yet" onPress={() => setPhase('offer')} testID="on4-not-yet" /></> : null}
        {phase === 'ready' || phase === 'later' ? <Button kind="soft" label="Start over" icon="rotate-ccw" onPress={restart} testID="on4-restart" /> : null}
      </View>
    </View>
  );
}
const s = StyleSheet.create({ fill: { flex: 1 }, top: { paddingHorizontal: size.gutter, gap: sp.s4 }, stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' }, foot: { paddingHorizontal: size.gutter, gap: sp.s8 }, card: { backgroundColor: white, borderRadius: round.l, padding: sp.s20, gap: sp.s4 } });
