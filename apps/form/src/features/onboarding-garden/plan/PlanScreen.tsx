// The plan: the person's whole garden in full light, what it means, and the first week growing from it.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { FlowerMark } from '../garden/FlowerMark';
import { plotX } from '../garden/types';
import { buildWeek, DAY_NAMES, DAY_SHORT, needsCheck, type Workout } from '../model';
import type { StepProps, StepView } from '../steps/types';
import { Question } from '../steps/shared';
import { layout as L, space } from '../tokens';
import { ActButton, QuietButton, Txt, useGardenUi } from '../ui';
import { GardenKey } from './GardenKey';
import { LookAhead } from './LookAhead';
import { corners } from './parts';
import { plan as P } from './plantokens';
import { Packets, WorkoutSlip } from './WorkoutSlip';
import { firstWithMoves, flowerOf, shortReason } from './words';

/* ---------------- on the picture ---------------- */

/** Every flower can be tapped to open its workout below. The sign explains the rest of the garden. */
function Over(props: StepProps) {
  const { answers, session, updateSession, breeze, size, go } = props;
  const { color, clear, large } = useGardenUi();
  const [key, setKey] = useState(false);
  const cell = plotX(1, size.width) - plotX(0, size.width);
  const week = buildWeek(answers);
  const resting = !firstWithMoves(answers);
  const gap = widestGap(answers.days);
  const beside = gap.length >= 2;
  return (
    <View style={s.fill} pointerEvents="box-none">
      {week.map((workout, turn) => {
        const chosen = !resting && turn === session.workout;
        return (
          <Pressable key={workout.day} disabled={resting} testID={`garden-plot-${workout.day}`} accessibilityRole={resting ? 'text' : 'button'} accessibilityState={resting ? undefined : { selected: chosen }}
            accessibilityLabel={resting ? `${DAY_NAMES[workout.day]}, resting` : `${DAY_NAMES[workout.day]}: ${workout.name}`} accessibilityHint={resting ? undefined : 'Opens this workout below'}
            onPress={() => { updateSession({ workout: turn }); breeze(); }}
            style={[s.plot, { left: plotX(workout.day, size.width) - cell / 2, width: cell }]}>
            {({ pressed }) => (
              <View style={[s.stake, { transform: [{ rotate: `${(turn % 2 ? 1 : -1) * 2}deg` }, { translateY: pressed ? L.press.sink : 0 }] }]}>
                <View style={[s.stakeTag, { backgroundColor: chosen ? color.chosen : color.paper, borderColor: chosen ? color.chosenEdge : clear ? color.ink : color.seedEdge, borderWidth: chosen ? P.strong : P.hair }]}>
                  <Txt role="label" align="center" maxFontSizeMultiplier={1.15}>{DAY_SHORT[workout.day]}</Txt>
                </View>
              </View>
            )}
          </Pressable>
        );
      })}
      <Pressable testID="garden-key-open" accessibilityRole="button" accessibilityLabel="What’s what in your garden" accessibilityHint="Opens a key to every part of the picture"
        onPress={() => setKey(true)}
        style={beside ? [s.sign, gap.start + gap.length === 7 ? { right: P.sign.side } : { left: Math.max(P.sign.side, plotX(gap.start, size.width) - cell / 2) }] : s.signUp}>
        {({ pressed }) => (
          <View style={[s.signBoard, { transform: [{ rotate: `${P.sign.tilt}deg` }, { translateY: pressed ? L.press.sink : 0 }] }]}>
            <View style={[s.signFace, corners([16, 10, 18, 12]), { backgroundColor: color.paper, borderColor: clear ? color.ink : color.seedEdge }]}>
              <Txt role="label" align="center">What’s what?</Txt>
            </View>
            {beside ? <View style={[s.signPost, (clear || large) && s.signTall, { backgroundColor: color.ink }]} /> : null}
          </View>
        )}
      </Pressable>
      <GardenKey visible={key} onClose={() => setKey(false)} answers={answers} go={go} />
    </View>
  );
}

/** The longest run of rest days: the sign stands there, clear of every flower. */
function widestGap(days: readonly boolean[]): { start: number; length: number } {
  let best = { start: 0, length: 0 };
  let start = 0;
  days.forEach((on, i) => {
    if (on) { start = i + 1; return; }
    if (i - start + 1 >= best.length) best = { start, length: i - start + 1 };
  });
  return best.length > 3 ? { start: best.start + best.length - 3, length: 3 } : best;
}

/* ---------------- in the earth ---------------- */

function Earth(props: StepProps) {
  const { answers, session, update, updateSession, breeze, size } = props;
  const { clear, large } = useGardenUi();
  const week = buildWeek(answers);
  const first = firstWithMoves(answers);
  const index = Math.min(session.workout, week.length - 1);
  const workout = week[index];
  // On a short phone the goal alone says why; the rest is one tap away behind the question mark.
  const short = size.height < L.window.mediumFrom;
  if (!workout) return null;
  return (
    <View style={s.stack}>
      {first ? (
        <>
          <LookAhead {...props} />
          <View style={s.reason}>
            {short || large ? null : <FlowerMark kind={flowerOf(answers, 0)} size={P.mark.big} clear={clear} />}
            <Txt role="small" tone="earth" style={s.fill} testID="garden-reason">{shortReason(answers, short ? 1 : 2)}</Txt>
          </View>
        </>
      ) : null}
      {first ? (
        <View>
          <Packets week={week} chosen={index} first={first.index} answers={answers} width={Math.min(size.width, L.maxWidth)} onChoose={(i) => { updateSession({ workout: i }); breeze(); }} />
          <WorkoutSlip key={workout.day} workout={workout} index={index} answers={answers} width={Math.min(size.width, L.maxWidth)}
            onSwap={(id, option) => update({ swaps: { ...answers.swaps, [id]: option } })} />
        </View>
      ) : <AllResting workout={workout} {...props} />}
    </View>
  );
}

/** Nothing safe to offer yet. Said kindly, with the way back, and no workout on the screen. */
function AllResting({ workout, answers, go }: StepProps & { workout: Workout }) {
  const { color } = useGardenUi();
  return (
    <View style={[s.allResting, corners(P.slip.corners), { backgroundColor: color.paper }]} testID="garden-all-resting">
      <Txt role="heading" accessibilityRole="header">Your garden is resting</Txt>
      <Txt>{`Every movement we’d pick asks something of the places you told us about, so there’s no workout to start yet. That’s all right. Your answers and your garden will keep.`}</Txt>
      <Txt role="small" tone="soft">{`${workout.resting.length} movements are waiting. Once a clinician has had a look, change this answer and they come back.`}</Txt>
      {needsCheck(answers) ? <QuietButton on="paper" label="Change this answer" onPress={() => go('care-check')} testID="garden-change-care" /> : null}
    </View>
  );
}

function Footer({ answers, go }: StepProps) {
  const { large } = useGardenUi();
  if (!firstWithMoves(answers)) return <ActButton label="Save my garden for later" icon="bookmark" onPress={() => go('save')} testID="garden-continue" />;
  return (
    <View style={large ? s.footStack : s.foot}>
      <ActButton label="See my first workout" onPress={() => go('first-workout')} testID="garden-continue" />
      <QuietButton label="Save" hint="Keeps your garden and plan for later" onPress={() => go('save')} testID="garden-save-later" />
    </View>
  );
}

export const plan: StepView = {
  window: 0.34,
  Sky: ({ why }) => <Question title="Look what you grew" whyLabel="How this plan was made" onWhy={() => why('plan')} />,
  Over, Earth, Footer,
};

const s = StyleSheet.create({
  fill: { flex: 1 },
  stack: { gap: space.s12, marginTop: -space.s6 },
  plot: { position: 'absolute', top: 0, bottom: -P.stake.tuck, alignItems: 'center', justifyContent: 'flex-end' },
  stake: { alignItems: 'center' },
  stakeTag: { minWidth: P.stake.minW, paddingHorizontal: P.stake.padX, paddingVertical: P.stake.padY, borderRadius: P.stake.radius },
  sign: { position: 'absolute', bottom: -space.s2, minHeight: L.target, alignItems: 'center', justifyContent: 'flex-end' },
  signUp: { position: 'absolute', top: 0, right: L.gutter, minHeight: L.target, justifyContent: 'center' },
  signBoard: { alignItems: 'center' },
  signFace: { paddingHorizontal: P.sign.padX, paddingVertical: P.sign.padY, borderWidth: P.sign.edge },
  signPost: { width: P.sign.postW, height: P.sign.postH },
  signTall: { height: P.sign.postTall },
  allResting: { padding: P.slip.pad, gap: space.s12 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: space.s10 },
  foot: { flexDirection: 'row', gap: space.s10, alignItems: 'center' },
  footStack: { gap: space.s10 },
});
