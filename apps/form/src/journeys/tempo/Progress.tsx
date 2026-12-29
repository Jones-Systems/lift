import React, { useMemo, useRef } from 'react';
import { View } from 'react-native';
import type { Journey } from '../model';
import type { Session } from '../port';
import { count } from '../progress/records';
import { Body } from './Body';
import { Bar } from './ChartBars';
import { Icon } from './Icon';
import { Squeeze, useSeen } from './motion';
import { chart, inks, p, waiting } from './progress.tokens';
import { ProgressChart } from './ProgressChart';
import { ProgressExercises } from './ProgressExercises';
import { Field } from './ProgressParts';
import { ProgressPast } from './ProgressPast';
import { useStage } from './stage';
import { activity, useRows } from './stats';
import { useExtras } from './store';
import { color, s } from './tokens';
import { Action, Page, T } from './ui';

/** The chart before there is anything in it: pale marks waiting their turn. */
function Waiting({ j }: { j: Journey }) {
  const ref = useRef<View>(null);
  const seen = useSeen(ref);
  return <Field>
    <View ref={ref} style={p.empty} aria-hidden>
      {waiting.map((height, i) => <Bar key={height} height={height} index={i} seen={seen} width={chart.slimBar}
        tint={i === waiting.length - 1 ? inks.field.main : inks.field.base} />)}
    </View>
    <T kind="title" style={p.white}>Your first workout goes here.</T>
    <T style={p.ice}>Finish a workout, long or short, and it shows up on this chart.</T>
    <Action kind="lime" label="See today’s plan" style={s.top16} onPress={() => j.select('today')} />
  </Field>;
}

function Resting({ j, session }: { j: Journey; session: Session }) {
  return <View style={p.section}>
    <View style={p.resting}>
      <T kind="label">{`${session.routine.name} is on pause`}</T>
      <T kind="detail">{`${count(session.sets.length, 'set')} saved so far. They join your totals once you finish.`}</T>
      <Action kind="link" label="See saved sets" style={s.start} onPress={() => j.go('detail', { session })} />
    </View>
  </View>;
}

export function Progress({ j }: { j: Journey }) {
  const stage = useStage();
  const { credits, snacks } = useExtras();
  const { rows, today } = useRows(j);
  const acts = useMemo(() => activity(rows, snacks, credits, j.data.prefs.unit, today), [credits, j.data.prefs.unit, rows, snacks, today]);
  const paused = j.data.paused ?? j.data.active;
  return <Page id="tempo-progress" tab flush>
    <View style={[s.header, p.pad]}>
      <T kind="page" testID="heading" accessibilityRole="header" style={s.shrink}>Progress</T>
      {acts.length > 0 && <Squeeze accessibilityRole="button" accessibilityLabel="History" onPress={() => stage.history()} style={p.filter}>
        <Icon name="history" size={20} tint={color.action} /><T kind="label" style={s.accent}>History</T>
      </Squeeze>}
    </View>
    {acts.length ? <ProgressChart j={j} acts={acts} today={today} /> : <Waiting j={j} />}
    {paused && !paused.completedAt && <Resting j={j} session={paused} />}
    {rows.length > 0 && <ProgressExercises j={j} rows={rows} today={today} />}
    <Body j={j} today={today} />
    {acts.length > 0 && <ProgressPast acts={acts} />}
  </Page>;
}
