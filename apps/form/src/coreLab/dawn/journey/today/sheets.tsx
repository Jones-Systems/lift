import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { PaperFigure } from '../../../../features/shared/illustration';
import { useAppActive } from '../../../../features/training/useAppActive';
import { PlannedGrip } from '../../../athlete/PlannedGrip';
import type { Move, Plan } from '../../../contract';
import { sameDay } from '../../../demoStore';
import { duration } from '../../common';
import { areaOf, countOf, loadText, moveLabel, targetsOf, type DayMark } from '../model';
import { Rise } from '../motion';
import { useDawn } from '../state';
import { Button, Card, d, light, Sheet, Sun, theme, Txt } from '../ui';
import { HalfSun } from './HalfSun';
import { KeyFigure } from './KeyFigure';
import { longDate } from './WeekSuns';

/** The movement itself, moving, with its cues and every set. */
export function MoveSheet({ move, close, edit }: { move: Move; close(): void; edit(): void }) {
  const { profile, cues } = useDawn();
  const active = useAppActive();
  const size = useWindowDimensions().height < d.today.short ? d.today.sheetArtSmall : d.today.sheetArt;
  const main = cues[move.id] ?? move.cue;
  const others = (move.cues ?? []).filter(cue => cue !== main);
  return (
    <Sheet title={move.name} detail={areaOf(move)} close={close} testID="dawn-move"
      footer={<Button kind="soft" label="Edit workout" icon="pencil" onPress={edit} />}>
      <View style={s.art}>
        <HalfSun height={size} index={2} />
        <PlannedGrip move={move}><PaperFigure movement={move.movement} size={size} state="demo" paused={!active} decorative /></PlannedGrip>
      </View>
      <Txt role="title" center>{main}</Txt>
      <View style={s.cues}>{others.map(cue => <Txt key={cue} tone="muted" center>{cue}</Txt>)}</View>
      <View style={s.sets}>
        {targetsOf(move).map((set, i) => (
          <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${countOf(set.reps, 'rep')}, ${loadText(set.kg, profile.unit)}`} style={s.set}>
            <Rise index={i + 2} tilt={i % 2 ? 4 : -4}><Sun size={d.today.face} level={1} /></Rise>
            <Txt role="small" tone="muted" center>{`Set ${i + 1}`}</Txt>
            <Txt role="strong" center>{countOf(set.reps, 'rep')}</Txt>
            <Txt role="small" tone="muted" center>{loadText(set.kg, profile.unit)}</Txt>
          </View>
        ))}
      </View>
    </Sheet>
  );
}

/** What a coming workout holds. Reading it changes nothing. */
export function WorkoutSheet({ plan, date, close, edit }: { plan: Plan; date: Date; close(): void; edit(): void }) {
  const { profile } = useDawn();
  return (
    <Sheet title={plan.name} detail={`${longDate(date)} · ${plan.minutes} min · ${countOf(plan.total, 'set')}`} close={close} testID="dawn-ahead"
      footer={<Button label="Edit workout" icon="pencil" onPress={edit} />}>
      {plan.moves.map((move, i) => (
        <Rise key={move.id} index={i} tilt={i % 2 ? 1 : -1}>
          <View style={s.row}>
            <View style={s.small}>
              <HalfSun height={d.today.figure + d.gap.sm} index={i} />
              <KeyFigure move={move} size={d.today.figure} />
            </View>
            <View style={s.words}><Txt role="strong">{move.name}</Txt><Txt role="small" tone="muted">{moveLabel(move, profile.unit)}</Txt></View>
          </View>
        </Rise>
      ))}
    </Sheet>
  );
}

/** A day that has passed, or a rest day. */
export function DaySheet({ day, close }: { day: DayMark; close(): void }) {
  const { history, snacks, go } = useDawn();
  const at = day.date.getTime();
  const workouts = history.filter(item => item.savedAt && sameDay(item.savedAt, at));
  const breaks = snacks.filter(item => sameDay(item.at, at));
  const [first] = workouts;
  return (
    <Sheet title={longDate(day.date)} close={close} testID="dawn-day"
      footer={first ? <Button label="See this workout" onPress={() => go.history(first.id)} /> : undefined}>
      {workouts.map(item => (
        <View key={item.id} style={s.row}>
          <Sun size={d.touch} level={1} check />
          <View style={s.words}>
            <Txt role="strong">{item.plan.name}</Txt>
            <Txt role="small" tone="muted">{`${countOf(item.entries.length, 'set')} in ${duration(item.seconds)}`}</Txt>
          </View>
        </View>
      ))}
      {breaks.map((item, i) => (
        <View key={item.id} style={s.row}>
          <View style={s.small}>
            <HalfSun height={d.today.figure + d.gap.sm} index={i + 1} />
            <KeyFigure movement={item.movement} size={d.today.figure} />
          </View>
          <View style={s.words}>
            <Txt role="strong">{item.name}</Txt>
            <Txt role="small" tone="muted">{`Movement snack · ${duration(item.seconds)}`}</Txt>
          </View>
        </View>
      ))}
      {!workouts.length && !breaks.length && (
        <Card flat color={light.foam} cut="b"><Txt role="lead" color={theme.ink}>A rest day. Rest is when you get stronger.</Txt></Card>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  art: { alignSelf: 'center', width: d.today.sheetArt + d.gap.xxl, alignItems: 'center' },
  cues: { gap: d.gap.xs },
  sets: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: d.gap.md, paddingVertical: d.gap.sm },
  set: { alignItems: 'center', minWidth: d.today.porthole },
  row: { flexDirection: 'row', alignItems: 'center', gap: d.gap.lg },
  small: { width: d.today.figure + d.gap.lg, alignItems: 'center' },
  words: { flex: 1, gap: d.gap.hair },
});
