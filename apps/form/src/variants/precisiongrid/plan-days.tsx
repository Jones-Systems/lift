// Days without a workout to do: a rest day that breathes, and a day that held a small exercise snack.
import { StyleSheet, View } from 'react-native';
import { addDays, exercise, plural, setText, TODAY_DATE, TODAY_ID, WEEK, type Day } from '../session/catalog';
import { useStage } from '../session/stage';
import { Mover } from './figure';
import type { ScreenProps } from './index';
import { Align, Swell } from './motion';
import { PLAN as P } from './plan.tokens';
import { Floor } from './today-floor';
import { C, G } from './tokens';
import { Button, Txt } from './ui';

const dateOf = (day: Day) => addDays(TODAY_DATE, WEEK.indexOf(day) - WEEK.findIndex((item) => item.id === TODAY_ID));

export function QuietDay({ day, state, act }: ScreenProps & { day: Day }) {
  const { width, compact } = useStage();
  const snack = day.kind === 'snack';
  const entry = state.entries.find((item) => item.date === dateOf(day));
  const move = entry?.moves[0];
  const next = WEEK.slice(WEEK.indexOf(day) + 1).find((item) => item.workout);
  const tall = Math.round((snack ? P.snackFigure : P.restFigure) * (compact ? P.compactShare : 1));
  const wide = Math.round(width * P.figureShare);
  return (
    <View>
      <Align x={P.slide} style={s.title}>
        <Txt as="figure" accessibilityRole="header">{snack ? entry?.title ?? 'A small snack' : day.id === 'sat' ? 'Free day' : 'Rest day'}</Txt>
        <Txt color={C.quiet}>{snack && entry && move ? `${day.long}. ${entry.minutes} minutes, ${plural(move.sets.length, 'set')} of ${setText(move.exercise, move.sets[0])}. Small ones count.` : `${day.long}. ${day.note.replace(/^(Rest|Free) day\. /, '')}`}</Txt>
      </Align>
      <View style={{ height: tall }}>
        <Floor width={width} from={wide * P.restAcross} style={[s.floor, { top: tall - P.restFloor }]} />
        <Swell style={[s.figure, { left: wide * (P.restAcross - 1 / 2) }]}>
          <Mover exerciseId={move?.exercise ?? 'bodyweight-squat'} mode={snack ? 'play' : 'rest'} width={wide} height={tall - P.restFloor + P.feet} floor={false}
            label={snack && move ? `${exercise(move.exercise).name}, shown by a moving figure` : 'A figure standing and breathing slowly'} />
        </Swell>
      </View>
      <View style={s.after}>
        {snack ? <WayBack state={state} act={act} date={dateOf(day)} />
          : next ? <Button small tone="quiet" icon="arrow-right" label={`Next: ${next.workout?.title}`} hint={next.long} onPress={() => act({ type: 'day', id: next.id })} />
            : <Txt color={C.quiet}>A new week starts tomorrow.</Txt>}
      </View>
    </View>
  );
}

/** Opens the record of that day in the history. */
export function WayBack({ state, act, date }: ScreenProps & { date: string }) {
  const entry = state.entries.find((item) => item.date === date);
  if (!entry) return null;
  return <Button small tone="quiet" icon="arrow-right" label="See it in your history" onPress={() => { act({ type: 'go', to: 'progress' }); act({ type: 'history', change: { open: true, entry: entry.id } }); }} />;
}

const s = StyleSheet.create({
  title: { paddingHorizontal: G.gutter, marginTop: G.m5, gap: G.m2 },
  floor: { position: 'absolute', left: 0 },
  figure: { position: 'absolute', top: 0, transformOrigin: '50% 95%' },
  after: { paddingHorizontal: G.gutter, marginTop: G.m5, alignItems: 'flex-start' },
});
