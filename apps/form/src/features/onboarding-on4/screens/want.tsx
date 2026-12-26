// What it is all for. The stripe is woven around five answers; each pick plugs in and sends its colour along it.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { GOALS, MAX_GOALS, ready, type Goal } from '../model';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { bundle, WANT_WHOLE, wantAt, wantLayout, wantPoints } from '../shapes/questions';
import { edge, round, size, sp, stripe, white } from '../tokens';
import { Pop, Tap, Txt, useUi, Why } from '../ui';
import { art, q } from './questions.tokens';
import { GoalArt } from './questionsArt';
import { Hop, Splash, useRide } from './questionsRide';

/** A fourth pick takes the last place, so the one that leads the plan is never pushed out by surprise. */
const pick = (list: readonly Goal[], goal: Goal): Goal[] => (list.includes(goal) ? list.filter((g) => g !== goal) : [...list.slice(0, MAX_GOALS - 1), goal]);

export function WantScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const heroH = heroHeight('want', ui);
  const { top, pitch, wide } = wantLayout(ui);
  const [splash, setSplash] = useState({ times: 0, i: 0 });
  const choose = (goal: Goal, i: number) => {
    const goals = pick(answers.goals, goal);
    if (goals.includes(goal) && !ui.large && !ui.reduce) setSplash((x) => ({ times: x.times + 1, i }));
    set({ goals });
  };
  const head = (
    <View style={!ui.large && [s.head, { minHeight: top }]}>
      <View style={s.title}><Txt role="title" accessibilityRole="header" style={s.fill}>What’s it all for?</Txt>
        <Why label="Why we ask" title="Why we ask"><Txt>Your first pick decides which movements come first in your plan. Each one adds its colour to your stripe.</Txt></Why></View>
      {ui.short && !ui.large ? null : <Txt role="lead">{answers.goals.length ? 'The first one leads your plan.' : 'Pick up to three.'}</Txt>}
    </View>
  );
  const rows = GOALS.map((g, i) => {
    const row = <GoalRow goal={g} at={answers.goals.indexOf(g.id)} right={!ui.large && i % 2 === 1} wide={wide} onPress={() => choose(g.id, i)} />;
    return <Pop key={g.id} index={i} style={ui.large ? undefined : [s.row, { height: pitch }]}>{row}</Pop>;
  });
  return (
    <Page heroH={heroH} scrollY={scrollY} footer={<NextBar onNext={() => next()} note={ready('want', answers)} />}
      hero={ui.large ? null : (
        <View style={s.fill}>
          <Splash points={wantPoints(ui, answers.goals)} at={wantAt(splash.i)} times={splash.times} color={stripe[GOALS[splash.i].tint]} wide={bundle(answers, ui, WANT_WHOLE)} width={ui.width} height={heroH} />
          {head}
          {rows}
        </View>
      )}>
      {ui.large ? <>{head}<View style={s.list}>{rows}</View></> : null}
    </Page>
  );
}

function GoalRow({ goal, at, right, wide, onPress }: { goal: (typeof GOALS)[number]; at: number; right: boolean; wide: number; onPress: () => void }) {
  const ui = useUi();
  const on = at >= 0;
  const disc = ui.short ? q.discShort : q.disc;
  const badge = Math.round(q.badge * Math.min(1.7, ui.scale));
  // A picked answer leans out to meet the stripe as the stripe leans in.
  const lean = useRide(on && !ui.large ? (right ? -q.lift : q.lift) : 0, ui.reduce);
  const plug = useAnimatedStyle(() => ({ transform: [{ translateX: lean.value }] }));
  return (
    <Reanimated.View style={[ui.large ? undefined : { width: wide, alignSelf: right ? 'flex-end' : 'flex-start' }, plug]}>
      <Tap role="checkbox" on={on} label={`${goal.title}. ${goal.detail}`} onPress={onPress} testID={`on4-goal-${goal.id}`}
        style={[s.goal, { flexDirection: right || ui.large ? 'row' : 'row-reverse', backgroundColor: on ? ui.action : white, borderColor: ui.ink, borderWidth: ui.easier ? q.slim : 0 }, ui.large && s.tall]}>
        <Hop on={on} by={0.22} style={[s.disc, { width: disc, height: disc, borderRadius: disc / 2, backgroundColor: stripe[goal.tint] }]}>
          <View style={{ borderRadius: disc / 2, overflow: 'hidden' }}><GoalArt goal={goal.id} size={disc} /></View>
          {on ? <View style={[s.badge, { minWidth: badge, minHeight: badge, borderRadius: badge / 2 }, right || ui.large ? s.badgeRight : s.badgeLeft]}><Txt role="meta" align="center">{at + 1}</Txt></View> : null}
        </Hop>
        <View style={[s.words, right || ui.large ? s.after : s.ahead]}>
          <Txt role="strong" tone={on ? 'white' : 'ink'}>{goal.title}</Txt>
          {ui.short && !ui.large ? null : <Txt role="meta" tone={on ? 'white' : 'soft'}>{at === 0 ? 'First in your plan' : goal.detail}</Txt>}
        </View>
      </Tap>
    </Reanimated.View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, title: { flexDirection: 'row', alignItems: 'center' }, head: { paddingHorizontal: size.gutter }, list: { gap: sp.s10 },
  row: { justifyContent: 'center', paddingHorizontal: q.side },
  goal: { alignItems: 'center', gap: sp.s6, borderRadius: round.pill, minHeight: q.answer, padding: sp.s6 },
  // Double-size words run to many lines; softer corners keep them inside.
  tall: { borderRadius: round.l, paddingVertical: sp.s12, paddingLeft: sp.s16 },
  words: { flex: 1, paddingVertical: sp.s2 }, ahead: { paddingLeft: sp.s16 }, after: { paddingLeft: sp.s6, paddingRight: sp.s12 },
  disc: { alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -sp.s8, backgroundColor: art.gold, borderWidth: edge.bold, borderColor: white, alignItems: 'center', justifyContent: 'center' },
  badgeRight: { left: -sp.s8 }, badgeLeft: { right: -sp.s8 },
});
