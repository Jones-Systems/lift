// The plan: what the week holds and why, under the person's own garden. The first workout is open and ready to read.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { plotX } from '../garden/types';
import { buildWeek, DAY_NAMES, DAY_SHORT, needsCheck, type Workout } from '../model';
import type { StepProps, StepView } from '../steps/types';
import { Question } from '../steps/shared';
import { layout as L, space } from '../tokens';
import { ActButton, QuietButton, Txt, useGardenUi } from '../ui';
import { GardenKey } from './GardenKey';
import { LookAhead } from './LookAhead';
import { Planted, Pushed } from './parts';
import { plan as P } from './plantokens';
import { WorkoutSlip } from './WorkoutSlip';
import { firstWithMoves, planLine, shortReason } from './words';

/** Counts taps on the flowers, so the same flower can open its workout again after it was folded away below. */
let asked = 0;

/* ---------------- on the picture ---------------- */

/** Every flower can be tapped to open its workout below. The label explains the rest of the picture. */
function Over(props: StepProps) {
  const { answers, session, updateSession, size, go } = props;
  const { color, clear, large } = useGardenUi();
  const cell = plotX(1, size.width) - plotX(0, size.width);
  const week = buildWeek(answers);
  const resting = !firstWithMoves(answers);
  const gap = widestGap(answers.days);
  const beside = gap.length >= 2;
  const atEnd = gap.start + gap.length === 7;
  return (
    <Planted style={s.fill}>
      {week.map((workout, turn) => {
        const chosen = !resting && turn === session.workout;
        return (
          <Pressable key={workout.day} disabled={resting} testID={`garden-plot-${workout.day}`} accessibilityRole={resting ? 'text' : 'button'} aria-selected={resting ? undefined : chosen}
            accessibilityLabel={resting ? `${DAY_NAMES[workout.day]}, on hold until checked` : `${DAY_NAMES[workout.day]}: ${workout.name}`} accessibilityHint={resting ? undefined : 'Opens this workout below'}
            onPress={() => { asked += 1; updateSession({ workout: turn }); }}
            style={[s.plot, { left: plotX(workout.day, size.width) - cell / 2, width: cell }]}>
            {({ pressed }) => (
              <View style={[s.stake, { transform: [{ translateY: pressed ? L.press.sink : 0 }], backgroundColor: chosen ? color.chosen : color.paper, borderColor: chosen ? color.chosenEdge : clear ? color.ink : color.seedEdge, borderWidth: chosen ? P.strong : P.hair }]}>
                <Txt role="label" align="center" maxFontSizeMultiplier={1.15}>{DAY_SHORT[workout.day]}</Txt>
              </View>
            )}
          </Pressable>
        );
      })}
      {large ? null : (
        <View pointerEvents="box-none" style={beside ? [s.sign, { maxWidth: gap.length > 2 ? size.width : (gap.length + (clear ? P.sign.spareClear : P.sign.spare)) * cell }, atEnd ? { right: P.sign.side } : { left: Math.max(P.sign.side, plotX(gap.start, size.width) - cell / 2) }] : s.signUp}>
          <KeyButton answers={answers} go={go} />
        </View>
      )}
    </Planted>
  );
}

/** Opens the key to the picture. It lies on the picture, or among the words when the text is large and would cover it. */
function KeyButton({ answers, go }: Pick<StepProps, 'answers' | 'go'>) {
  const { color, clear } = useGardenUi();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable testID="garden-key-open" accessibilityRole="button" accessibilityLabel="What each part means" accessibilityHint="Opens a key to every part of the picture" onPress={() => setOpen(true)} style={s.keyHit}>
        {({ pressed }) => (
          <View style={[s.signFace, { transform: [{ translateY: pressed ? L.press.sink : 0 }], backgroundColor: color.paper, borderColor: clear ? color.ink : color.seedEdge }]}>
            <Txt role="label" align="center">What each part means</Txt>
          </View>
        )}
      </Pressable>
      <GardenKey visible={open} onClose={() => setOpen(false)} answers={answers} go={go} />
    </>
  );
}

/** The longest run of rest days: the label sits there, clear of every flower. */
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
  const { answers, session, update, updateSession, size } = props;
  const { large } = useGardenUi();
  const week = buildWeek(answers);
  const first = firstWithMoves(answers);
  const chosen = Math.min(session.workout, week.length - 1);
  // A tap on a flower brings its workout up under the garden and opens it alone. A tap on a slip opens it where it lies.
  const [open, setOpen] = useState<readonly number[]>([chosen]);
  const [top, setTop] = useState(chosen);
  const order = [top, ...week.map((_, i) => i).filter((i) => i !== top)];
  // The slips under the one that was just opened or closed settle into their new places.
  const [moved, setMoved] = useState({ place: 0, count: 0, folding: false });
  const tap = asked;
  useEffect(() => {
    if (!tap) return;
    setOpen([chosen]);
    setTop(chosen);
    setMoved((last) => ({ place: 0, count: last.count + 1, folding: false }));
  }, [tap]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (index: number) => {
    const on = open.includes(index);
    setMoved((last) => ({ place: order.indexOf(index), count: last.count + 1, folding: on }));
    setOpen(on ? open.filter((item) => item !== index) : [...open, index]);
    if (!on && index !== chosen) updateSession({ workout: index });
  };
  // On a short phone the goal alone says why; the rest is one tap away behind the question mark.
  const short = size.height < L.window.mediumFrom;
  if (!week.length) return null;
  return (
    <View style={s.stack}>
      {first ? (
        <>
          <Planted><LookAhead {...props} /></Planted>
          <Txt role="small" tone="earth" testID="garden-reason">{shortReason(answers, short || large ? 1 : 2)}</Txt>
          {large ? <KeyButton answers={answers} go={props.go} /> : null}
        </>
      ) : null}
      {first ? (
        <View style={s.week}>
          {order.map((i, place) => (
            <Pushed key={week[i].day} by={moved.count} order={place - moved.place} folding={moved.folding}>
              <WorkoutSlip workout={week[i]} index={i} first={i === first.index} open={open.includes(i)} answers={answers} width={Math.min(size.width, L.maxWidth)}
                onToggle={() => toggle(i)} onSwap={(id, option) => update({ swaps: { ...answers.swaps, [id]: option } })} />
            </Pushed>
          ))}
        </View>
      ) : <AllResting workout={week[0]} {...props} />}
    </View>
  );
}

/** Nothing safe to offer yet. Said kindly, with the way back, and no workout on the screen. */
function AllResting({ workout, answers, go }: StepProps & { workout: Workout }) {
  const { color } = useGardenUi();
  return (
    <View style={[s.allResting, { backgroundColor: color.paper }]} testID="garden-all-resting">
      <Txt role="heading" accessibilityRole="header">On hold until checked</Txt>
      <Txt>{'Every movement we would suggest loads an area you asked us to be careful with, so there is no workout to start yet. Your answers are kept.'}</Txt>
      <Txt role="small" tone="soft">{`${workout.resting.length} movements are waiting. Once a clinician has checked it, update this answer and they come back.`}</Txt>
      {needsCheck(answers) ? <QuietButton on="paper" label="Change this answer" onPress={() => go('care-check')} testID="garden-change-care" /> : null}
    </View>
  );
}

function Footer({ answers, go }: StepProps) {
  const { large } = useGardenUi();
  if (!firstWithMoves(answers)) return <ActButton label="Save my plan for later" icon="bookmark" onPress={() => go('save')} testID="garden-continue" />;
  return (
    <View style={large ? s.footStack : s.foot}>
      <ActButton label="See my first workout" onPress={() => go('first-workout')} testID="garden-continue" />
      <QuietButton label="Save" hint="Keeps your plan for later" onPress={() => go('save')} testID="garden-save-later" />
    </View>
  );
}

export const plan: StepView = {
  window: 0.34,
  // A short phone keeps the room for the first workout, whose own sheet says how long it takes.
  Sky: ({ why, answers, size }) => <Question title="Your plan" lead={size.height < L.window.mediumFrom && firstWithMoves(answers) ? undefined : planLine(answers)} whyLabel="How this plan was made" onWhy={() => why('plan')} />,
  Over, Earth, Footer,
};

const s = StyleSheet.create({
  fill: { flex: 1 },
  stack: { gap: space.s12, marginTop: -space.s6 },
  plot: { position: 'absolute', top: 0, bottom: -P.stake.tuck, alignItems: 'center', justifyContent: 'flex-end' },
  stake: { minWidth: P.stake.minW, paddingHorizontal: P.stake.padX, paddingVertical: P.stake.padY, borderRadius: P.stake.radius },
  sign: { position: 'absolute', bottom: P.sign.lift },
  signUp: { position: 'absolute', top: 0, right: L.gutter },
  keyHit: { minHeight: L.target, justifyContent: 'center' },
  signFace: { paddingHorizontal: P.sign.padX, paddingVertical: P.sign.padY, borderWidth: P.hair, borderRadius: P.sign.radius },
  allResting: { padding: P.slip.pad, borderRadius: P.slip.radius, gap: space.s12, marginTop: space.s14 },
  week: { gap: space.s10 },
  foot: { flexDirection: 'row', gap: space.s10, alignItems: 'center' },
  footStack: { gap: space.s10 },
});
