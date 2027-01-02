// How the checks live in the app afterwards: a way back in on Today, what comes next on Plan, and the first answers on Progress.
import { useEffect } from 'react';
import { View } from 'react-native';
import { Workout as PlainWorkout } from '../../whole/areas/workout/Workout';
import { longDay, shortDate } from '../../whole/core/dates';
import { stopWorkout } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Button, Icon, Row, Section, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { shortAnswer } from '../results';
import { firstSet, fitted, spreadOver, useFlow } from './flow';
import { FirstSet } from './First';
import { Rested } from './Start';
import { soft, sizes } from './tokens';

/** The app's own workout. Opened from Today after some checks, its sets are fitted the same way. */
export function Workout() {
  const { s, set } = useForm(), flow = useFlow(), { live } = s, raw = !!live && !live.snack && !flow.more.running && !flow.finished && flow.begun && Object.keys(flow.said).length > 0 && !Object.keys(live.done).length;
  // Feeling unwell ends everything for today, so Start on Today leads to the same calm page.
  const ill = flow.unwell && !(live && Object.keys(live.done).length); useEffect(() => { if (ill && live) set(stopWorkout); else if (raw && !ill) set(fitted); }, [ill, live, raw, set]);
  if (ill) return <Rested />;
  // The first real set is done: one question, then the workout goes on.
  if (!ill && firstSet(s)) return <FirstSet />;
  return <PlainWorkout />;
}
const Soft = ({ children, testID }: { children: React.ReactNode; testID: string }) => <View testID={testID} style={useStyles().soft}>{children}</View>;

export function Today() {
  const { s, go } = useForm(), flow = useFlow(), { next, more } = flow;
  if (s.live || s.profile.onHold) return null;
  if (flow.unwell) return <Soft testID="today-check"><Row icon="heart" title="Checks can wait" sub="Start again when you feel well." onPress={() => go('check-rested')} testID="today-check-go" /></Soft>;
  if (flow.finished && !flow.applied && flow.answered) return <Soft testID="today-check"><Row icon="list" title="Use today’s sets from now on?" sub="They were fitted to you in your first workout." onPress={() => go('check-finish', { step: 'plan' })} testID="today-check-go" /></Soft>;
  const planned = more.spread ? spreadOver(s, flow.others)[0] : undefined;
  if (planned) return <Soft testID="today-check"><Row left={<Pic id={flow.figure(planned.check.id)} plain />} title={`${longDay(planned.w.date)}: ${planned.check.name}`} sub="One more check before your sets. Or do it now." onPress={() => flow.add(planned.check.id, 'later')} testID="today-check-go" /></Soft>;
  if (flow.applied || flow.finished) return null;
  if (next && flow.begun) return <Soft testID="today-check"><Row left={<Pic id={flow.figure(next.id)} plain />} title={`Carry on with ${next.name}`} sub={flow.doneCount ? 'The last check. What you did is kept.' : 'Your place is kept.'} onPress={flow.resume} testID="today-check-go" /></Soft>;
  return flow.begun ? null : <Soft testID="today-check"><Row left={<Pic id="sit-to-stand" plain />} title="Find your starting point" sub="Two short checks. They count as your first sets." onPress={() => go('check-start')} testID="today-check-go" /></Soft>;
}
export function Plan() {
  const { s, go } = useForm(), flow = useFlow(), styles = useStyles();
  if (s.profile.onHold) return null; const planned = flow.more.spread ? spreadOver(s, flow.others)[0] : undefined;
  if (!flow.finished) return null;
  return <Soft testID="plan-check"><Row icon="calendar-days" title={`Next check, ${longDay(flow.again ?? '2027-02-10')}, ${shortDate(flow.again ?? '2027-02-10')}`} sub="At the start of that day’s workout. Tap to change the day." onPress={() => go('check-again')} testID="plan-again" />
    {planned ? <Row left={<Pic id={flow.figure(planned.check.id)} plain />} title={`${planned.check.name}, ${longDay(planned.w.date)}`} sub="One more check before your sets. Or do it now." onPress={() => flow.add(planned.check.id, 'later')} testID="plan-check-go" /> : null}
    {flow.applied ? <View style={styles.foot}><Icon name="check" tone="action" /><Txt style={styles.grow}>These sets follow your first workout.</Txt><Button kind="quiet" small label="Undo" spoken="Undo, back to the plan from before" testID="plan-check-undo" onPress={flow.undoPlan} style={styles.light} /></View> : null}</Soft>;
}
export function Progress() {
  const { s } = useForm(), flow = useFlow(), styles = useStyles(), { roomy } = useLook(), list = flow.mine.filter((c) => flow.known(c.id));
  if (!flow.finished || !list.length || s.profile.onHold) return null;
  return <Section title="Where you started" testID="progress-check"><View>{list.map((c, i) => { const said = flow.said[c.id]!; return <View key={c.id} accessible accessibilityLabel={c.sided ? `${c.name}. Left, ${shortAnswer(c.id, said.left)}. Right, ${shortAnswer(c.id, said.right)}` : `${c.name}. ${said.count} times`} style={[styles.started, roomy && styles.tall, i > 0 && styles.hair]}><Txt role="bodyStrong" style={roomy ? undefined : styles.grow}>{c.name}</Txt><Txt role="meta" digits style={roomy ? undefined : styles.values}>{c.sided ? `Left  ${shortAnswer(c.id, said.left)}\nRight  ${shortAnswer(c.id, said.right)}` : `${said.count} times`}</Txt></View>; })}</View>
    {flow.again ? <Txt tone="soft">{`You’ll see the new ones beside these around ${shortDate(flow.again)}.`}</Txt> : null}</Section>;
}
const useStyles = makeStyles(({ c }) => ({
  soft: { backgroundColor: soft.door, overflow: 'hidden', ...sizes.row }, tall: { flexDirection: 'column', alignItems: 'flex-start' as const, gap: 0 }, grow: { flex: 1, minWidth: 0 }, foot: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s16, paddingBottom: space.s12 }, light: { backgroundColor: c.panel },
  started: { flexDirection: 'row', gap: space.s12, paddingVertical: space.s12 }, hair: { borderTopWidth: size.line, borderTopColor: c.line }, values: sizes.values,
}));
