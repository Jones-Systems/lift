// Bold Block's Plan: the week as a skyline, the chosen day's exercises as big lying blocks that swell open, and what is
// coming up. "Edit workout" turns the same page into the editor.
import { StyleSheet, View } from 'react-native';
import { countSets, plural, TODAY_ID, WEEK, type Day } from '../session/catalog';
import { inWorkout, screenName } from '../session/model';
import { useStage } from '../session/stage';
import { Mover } from './figure';
import { FIGURE } from './figure.tokens';
import type { ScreenProps } from './index';
import { Drop, Shove } from './motion';
import { Ahead } from './plan-ahead';
import { Band, OpenBand } from './plan-band';
import { Editor, SaveBar } from './plan-edit';
import { MakesRoom, PlanScroll, steadyKeys } from './plan-scroll';
import { entriesOn, Skyline } from './plan-week';
import { PLAN as P } from './plan.tokens';
import { Shape } from './shapes';
import { C, S } from './tokens';
import { BigButton, Txt } from './ui';

export function PlanScreen({ state, act }: ScreenProps) {
  const day = WEEK.find((item) => item.id === state.day) ?? WEEK[2];
  if (state.editing) {
    return (
      <View style={p.root}>
        <PlanScroll key="edit" label={screenName(state)} contentStyle={p.editPage} covered={P.save.scrollTail}><Editor plan={state.editing} open={state.openMove} act={act} /></PlanScroll>
        <SaveBar act={act} />
      </View>
    );
  }
  return (
    <View style={p.root}>
      <PlanScroll key="view" label={screenName(state)} contentStyle={p.page} covered={P.tail}>
        <View style={p.head}>
          <Txt as="title" accessibilityRole="header" style={p.grow}>Your week</Txt>
          <Txt as="strong" color={C.quiet}>Oct 5 to 11</Txt>
        </View>
        <Skyline state={state} act={act} />
        <View key={day.id}>{day.workout ? <Workday state={state} act={act} day={day} /> : <FreeDay state={state} day={day} act={act} />}</View>
        <MakesRoom><Ahead /></MakesRoom>
      </PlanScroll>
    </View>
  );
}

function DayWords({ over, title }: { over: string; title: string }) {
  return (
    <>
      <Txt as="strong" color={C.quiet}>{over}</Txt>
      <Txt as="heading" accessibilityRole="header">{title}</Txt>
    </>
  );
}

function Workday({ state, act, day }: ScreenProps & { day: Day }) {
  const { width, large } = useStage();
  const today = day.id === TODAY_ID;
  const workout = today ? state.plan : day.workout!;
  const done = entriesOn(state, day).find((entry) => entry.kind === 'workout');
  const line = done ? `Done, ${done.minutes} minutes` : `${workout.minutes} minutes, ${plural(countSets(workout.moves), 'set')}`;
  const widest = P.band.widths.length - 1;
  const keys = steadyKeys(workout.moves.map((move) => move.exercise));
  return (
    <View>
      <View style={p.dayHead}>
        <DayWords over={today ? `Today, ${day.long}` : day.long} title={workout.title} />
        <View style={[p.dayLine, large && p.dayLineLarge]}>
          <Txt as="body" color={C.quiet} style={p.grow}>{line}</Txt>
          {today && !inWorkout(state) ? <BigButton small testID="t05-plan-edit" label="Edit workout" icon="pencil" fill={C.dune} color={C.ink} onPress={() => act({ type: 'edit' })} /> : null}
        </View>
      </View>
      <View style={p.bands}>
        {workout.moves.map((move, index) => {
          const open = state.openMove === index;
          const logged = today && inWorkout(state) ? state.session!.logged.filter((set) => set.move === index).length : 0;
          return (
            <MakesRoom key={keys[index]} open={open}>
              {open
                ? <OpenBand move={move} index={index} onClose={() => act({ type: 'open-move', move: null })} onSwap={today ? () => act({ type: 'ask-swap', move: index }) : undefined} />
                : <Band testID={`t05-plan-move-${index}`} move={move} index={index} done={logged} width={large ? width - S.x12 : width * P.band.widths[Math.min(move.sets.length, widest)]} hint="Shows the movement and every set" onPress={() => act({ type: 'open-move', move: index })} />}
            </MakesRoom>
          );
        })}
      </View>
    </View>
  );
}

const FREE_TITLE: Record<string, string> = { tue: 'A good little snack', thu: 'Rest up', sat: 'Free day', sun: 'Take it easy' };
/** A day without a workout still has something kind to look at. */
function FreeDay({ state, day, act }: ScreenProps & { day: Day }) {
  const { large } = useStage();
  const snack = day.kind === 'snack' ? entriesOn(state, day)[0] : undefined;
  return (
    <View style={p.free}>
      {large ? null : (
        <View style={p.freePicture}>
          <Drop from={200} tilt={0}><Shape name="disc" size={P.other.disc} fill={snack ? C.pink : C.sun} /></Drop>
          <View style={p.freeFigure}><Mover exerciseId={snack ? snack.moves[0].exercise : 'calf-raise'} mode={snack ? 'play' : 'rest'} paint={FIGURE.onBright} width={P.other.figureW} height={P.other.figureH} floor={false} label={snack ? undefined : 'The figure stands and breathes'} /></View>
        </View>
      )}
      <Shove from={-40} style={p.freeWords}>
        <DayWords over={day.long} title={FREE_TITLE[day.id] ?? 'Rest day'} />
        <Txt as="body" color={C.quiet}>{snack ? `${snack.title}, ${snack.minutes} minutes. Done.` : day.note}</Txt>
        <BigButton small label="Back to today" icon="arrow-right" fill={C.dune} color={C.ink} onPress={() => act({ type: 'day', id: TODAY_ID })} style={p.freeButton} />
      </Shove>
    </View>
  );
}

const p = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.page },
  page: { paddingBottom: P.tail },
  editPage: { paddingBottom: P.save.scrollTail },
  grow: { flex: 1 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', paddingHorizontal: S.gutter, paddingTop: P.week.titleTop },
  dayHead: { paddingHorizontal: S.gutter, paddingTop: P.day.top, paddingBottom: P.day.button },
  dayLine: { flexDirection: 'row', alignItems: 'center', gap: S.x12 },
  dayLineLarge: { flexDirection: 'column', alignItems: 'stretch' },
  bands: { gap: P.band.gap },
  free: { minHeight: P.other.height, justifyContent: 'center', overflow: 'hidden' },
  freePicture: { position: 'absolute', right: P.other.discRight, bottom: 0 },
  freeFigure: { position: 'absolute', left: S.x20, bottom: S.x12 },
  freeWords: { paddingHorizontal: S.gutter, width: P.other.words },
  freeButton: { alignSelf: 'flex-start', marginTop: S.x16 },
});
