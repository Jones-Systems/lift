// The two ways out: the first movement, shown before anything is counted, or a plan put by for later with the
// account offered last and only then.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Counter } from './Counter';
import { MoveFigure } from './figure/MoveFigure';
import { doseLabel, toolFor, upcoming, type Answers, type LoadUnit, type Plan, type Weekday } from './model';
import { Mug } from './scene/Mug';
import { Sky } from './scene/Sky';
import { color, layout, radius, space, target } from './tokens';
import { MainButton, QuietButton, Rise, RoundButton, T, Tap, useLook, type Explain } from './ui';

export function FirstMove({ plan, answers, unit, width, height, onBack, onExplain }: { plan: Plan; answers: Answers; unit: LoadUnit; width: number; height: number; onBack: () => void; onExplain: (topic: Explain) => void }) {
  const look = useLook();
  const insets = useSafeAreaInsets();
  const first = plan.moves[0];
  if (!first) return null;
  const art = Math.min(width * 0.86, height * 0.42);
  return (
    <View style={s.fill} testID="minute-first-move">
      <Sky stage={3} width={width} height={height} still={look.still} plain={look.easy} />
      <View style={[s.top, { paddingTop: insets.top + space.s8 }]}>
        <RoundButton icon="arrow-left" label="Back to the plan" onPress={onBack} testID="minute-back" />
        <T role="smallStrong">{`Move 1 of ${plan.moves.length}`}</T>
      </View>
      <ScrollView style={s.fill} contentContainerStyle={s.grow} showsVerticalScrollIndicator={false}>
        <View style={s.words}>
          <T role="hero" accessibilityRole="header">{first.move.name}</T>
          <T>Watch one first. There’s no clock running.</T>
        </View>
        <View style={s.stage}><MoveFigure art={first.move.art} size={art} playing={!look.still} still={look.still} tool={toolFor(first.move, answers.kit)} outdoors={answers.place === 'out'} /></View>
        <Counter width={width}>
          <Rise style={s.pad}>
            <T role="bodyStrong">{first.move.setup}</T>
            <T>{`${first.move.cues[0]}. ${first.move.cues[1]}.`}</T>
            <T role="body" soft>{doseLabel(first, unit)}</T>
            <MainButton label="I’m ready, begin set 1" icon="play" testID="minute-begin"
              onPress={() => onExplain({ title: 'Your workout opens here', body: ['In the app, this is where set 1 begins. This preview covers getting started, so it stops at the door.'] })} />
          </Rise>
        </Counter>
      </ScrollView>
    </View>
  );
}

export function Ending({ plan, day: first, setDay: setFirst, width, height, onBack, onOpenPlan }: {
  plan: Plan; day: number; setDay: (day: number) => void; width: number; height: number; onBack: () => void; onOpenPlan: () => void;
}) {
  const look = useLook();
  const insets = useSafeAreaInsets();
  const [note, setNote] = useState<string | null>(null);
  const today = new Date().getDay() as Weekday;
  const choices = [0, 1, 2].map((offset) => upcoming(1, today, offset)[0]);
  const day = choices[first].label;
  return (
    <View style={s.fill} testID="minute-saved">
      <Sky stage={1} width={width} height={height} still={look.still} plain={look.easy} />
      <View style={[s.top, { paddingTop: insets.top + space.s8 }]}><RoundButton icon="arrow-left" label="Back" onPress={onBack} testID="minute-back" /></View>
      <ScrollView style={s.fill} contentContainerStyle={s.grow} showsVerticalScrollIndicator={false}>
        <View style={s.words}>
          <T role="hero" accessibilityRole="header">{day === 'Today' ? 'See you later today.' : `See you ${day === 'Tomorrow' ? 'tomorrow' : `on ${day}`}.`}</T>
          <T>{`${plan.name} will be waiting. ${plan.moves.length} moves, about ${plan.minutes} minutes.`}</T>
        </View>
        <View style={s.stage}><Mug size={Math.min(width * 0.42, height * 0.22)} full still={look.still} /></View>
        <Counter width={width}>
          <Rise style={s.pad}>
            <T role="question" accessibilityRole="header">A better day?</T>
            <View style={s.days} accessibilityRole="radiogroup">
              {choices.map((c) => {
                const on = c.offset === first;
                return (
                  <Tap key={c.offset} testID={`minute-first-${c.offset}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={c.label} onPress={() => setFirst(c.offset)}
                    style={[s.day, { backgroundColor: on ? color.action : look.creamDeep }]}><T role="option" tint={on ? color.white : look.ink}>{c.label}</T></Tap>
                );
              })}
            </View>
            <T role="question" accessibilityRole="header">Keep it safe?</T>
            <T>An account means your plan and history follow you to a new phone. It’s optional, and you can do it any time.</T>
            <View style={s.days}>
              <QuietButton filled label="Continue with Apple" onPress={() => setNote('Sign in with Apple would open here.')} testID="minute-apple" />
              <QuietButton filled label="Use email" onPress={() => setNote('Email sign-up would open here.')} testID="minute-email" />
            </View>
            {note ? <T role="smallStrong" tint={color.leaf} accessibilityLiveRegion="polite">{`${note} This is a preview: nothing is created.`}</T> : null}
            <T role="small" soft>By continuing you agree to the Terms and Privacy Policy.</T>
            <MainButton label="Not now, show my plan" onPress={onOpenPlan} testID="minute-open-plan" />
          </Rise>
        </Counter>
        <View style={{ height: insets.bottom + space.s8, backgroundColor: look.cream }} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: layout.gutter, minHeight: layout.topBar },
  words: { paddingHorizontal: layout.gutter, paddingTop: space.s12, gap: space.s6 },
  stage: { flexGrow: 1, alignItems: 'center', justifyContent: 'flex-end', minHeight: layout.openArt },
  pad: { gap: space.s8, paddingTop: space.s4 },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  day: { minHeight: target.min, borderRadius: radius.pill, paddingHorizontal: space.s16, justifyContent: 'center' },
});
