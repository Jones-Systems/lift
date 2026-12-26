// What matters most. The stripe is woven around five answers. Each one holds a thread of its own colour; picking it
// widens the thread into a full band, and the same band widens along the whole stripe.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { GOALS, ready, toggleGoal, type Goal } from '../model';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { ownBand, stacks, WANT_WHOLE, wantAt, wantLayout, wantPoints } from '../shapes/questions';
import { edge, round, size, sp, state, stripe, type, white } from '../tokens';
import { Pop, Tap, Txt, useUi, Why } from '../ui';
import { onBand, q } from './questions.tokens';
import { LAND, Spread, useLand } from './questionsRide';

export function WantScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const heroH = heroHeight('want', ui);
  const { top, pitch, wide } = wantLayout(ui);
  const land = useLand(wantPoints(ui, answers.goals), ui.reduce);
  const [last, setLast] = useState({ times: 0, i: 0 });
  const choose = (goal: Goal, i: number) => {
    const goals = toggleGoal(answers.goals, goal);
    if (goals.includes(goal) && !stacks(ui) && !ui.reduce) setLast((x) => ({ times: x.times + 1, i }));
    set({ goals });
  };
  const tint = GOALS[last.i].tint;
  const own = ownBand(answers, ui, WANT_WHOLE, tint);
  const each = answers.reps ? 'Each widens a band.' : 'Each adds a band.';
  // Wide lettering can need two lines for the title; the line under it then makes way, and the answers never move.
  const [titleH, setTitleH] = useState(0);
  const room = stacks(ui) || titleH + type.lead[1] * ui.scale <= top + sp.s4;
  const head = (
    <View style={!stacks(ui) && s.head}>
      <View style={s.title} onLayout={(e) => setTitleH(e.nativeEvent.layout.height)}><Txt role="title" accessibilityRole="header" style={[s.fill, s.near]}>{ui.short && !stacks(ui) ? 'Your goals' : 'What matters most?'}</Txt>
        <Why label="Why we ask" title="Why we ask"><Txt>{`Your first pick decides which movements come first in your plan. The others add to it. ${answers.reps ? 'Each one widens its own band in your stripe.' : 'Each one adds a band to your stripe.'}`}</Txt></Why></View>
      {room ? <Txt role="lead" accessibilityLiveRegion="polite">{answers.goals.length ? 'Your first pick leads the plan.' : ui.scale > 1.1 ? 'Pick up to three.' : `Pick up to three. ${each}`}</Txt> : null}
    </View>
  );
  const rows = GOALS.map((g, i) => {
    const row = <GoalRow goal={g} at={answers.goals.indexOf(g.id)} right={!stacks(ui) && i % 2 === 1} wide={wide} onPress={() => choose(g.id, i)} />;
    return <Pop key={g.id} index={i} style={stacks(ui) ? undefined : [s.row, { height: pitch, top: top + pitch * i }]}>{row}</Pop>;
  });
  return (
    <Page heroH={heroH} scrollY={scrollY} footer={<NextBar onNext={() => next()} note={ready('want', answers)} />}
      hero={stacks(ui) ? null : (
        <View style={s.fill}>
          <Spread land={land} at={wantAt(last.i)} times={last.times} color={stripe[tint]} offset={own.at} wide={own.wide} width={ui.width} height={heroH} />
          {head}
          {rows}
        </View>
      )}>
      {stacks(ui) ? <>{head}<View style={s.list}>{rows}</View></> : null}
    </Page>
  );
}

function GoalRow({ goal, at, right, wide, onPress }: { goal: (typeof GOALS)[number]; at: number; right: boolean; wide: number; onPress: () => void }) {
  const ui = useUi();
  const on = at >= 0;
  // The thread enters from the side the stripe passes.
  const left = right || stacks(ui);
  return (
    <View style={stacks(ui) ? undefined : { width: wide, alignSelf: right ? 'flex-end' : 'flex-start' }}>
      <Tap role="checkbox" on={on} label={`${goal.title}. ${goal.detail}`} onPress={onPress} testID={`on4-goal-${goal.id}`}
        style={[s.goal, { flexDirection: left ? 'row' : 'row-reverse', borderColor: on || ui.easier ? ui.ink : state.clear }]}>
        <Thread on={on} at={at} color={stripe[goal.tint]} tone={onBand[goal.tint]} />
        <View style={[s.words, left ? s.after : s.ahead]}>
          <Txt role="strong">{goal.title}</Txt>
          {ui.short && !stacks(ui) ? null : <Txt role="meta" tone="soft">{at === 0 ? 'First in your plan' : goal.detail}</Txt>}
        </View>
      </Tap>
    </View>
  );
}

/** A fine line in the goal's colour; picked, it opens to the full height of the answer and carries its place. */
function Thread({ on, at, color, tone }: { on: boolean; at: number; color: string; tone: 'ink' | 'white' }) {
  const ui = useUi();
  const [tall, setTall] = useState<number>(q.answer);
  const open = useSharedValue(on ? 1 : 0);
  useEffect(() => { open.value = ui.reduce ? Number(on) : withSpring(Number(on), LAND); }, [on, open, ui.reduce]);
  const fine = q.thread / tall;
  const band = useAnimatedStyle(() => ({ transform: [{ scaleY: fine + (1 - fine) * open.value }] }));
  return (
    <View style={s.thread} onLayout={(e) => setTall(Math.max(1, e.nativeEvent.layout.height))}>
      <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: color }, band]} />
      {on ? <Txt role="heading" tone={tone} align="center">{at + 1}</Txt> : null}
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, near: { marginRight: -sp.s10 }, title: { flexDirection: 'row', alignItems: 'center' }, head: { paddingHorizontal: size.gutter }, list: { gap: sp.s10 },
  row: { position: 'absolute', left: 0, right: 0, justifyContent: 'center', paddingHorizontal: q.side },
  goal: { alignItems: 'stretch', borderRadius: round.m, borderWidth: edge.thin, minHeight: q.answer, backgroundColor: white, overflow: 'hidden' },
  thread: { width: q.tab, justifyContent: 'center' },
  words: { flex: 1, justifyContent: 'center', paddingVertical: sp.s10 }, ahead: { paddingLeft: sp.s16, paddingRight: sp.s8 }, after: { paddingLeft: sp.s12, paddingRight: sp.s12 },
});
