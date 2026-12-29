import React, { useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { HomeSlotContext } from '../../features/contract';
import { civil, dayText } from '../dates';
import { toneOf } from '../harbor/tone';
import type { Journey } from '../model';
import type { Move, Routine, Session } from '../port';
import { Icon } from '../shared/Icon';
import { d, harborWeb, s } from '../shared/tokens';
import { Action, Appearance, CircleButton, Copy, Link, Row, useColors } from '../shared/ui';
import { Bands } from '../tempo/Bands';
import { Research } from './Research';
import { coachFor, decorativeBands } from './tokens';

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

function target(move: Move) {
  const reps = move.reps === null ? 'Practice' : move.repMax && move.repMax !== move.reps
    ? `${move.reps}–${move.repMax} reps` : count(move.reps, 'rep');
  return `${count(move.sets, 'set')} · ${reps}`;
}

function Answer({ question, children, j }: { question: string; children: ReactNode; j: Journey }) {
  const [open, setOpen] = useState(false);
  const p = useColors();
  const t = coachFor(j.variant, toneOf(j));
  return <View style={t.divider}>
    <Pressable accessibilityRole="button" accessibilityLabel={question} accessibilityState={{ expanded: open }}
      onPress={() => setOpen(value => !value)} style={({ pressed }) => [t.prompt, pressed && s.pressed]}>
      <View style={s.fill}><Copy variant="action" style={t.label}>{question}</Copy></View>
      <Icon name={open ? 'minus' : 'plus'} color={p.action} />
    </Pressable>
    {open && <View style={t.answer}>{children}</View>}
  </View>;
}

function WeekAnswer({ j }: { j: Journey }) {
  const { completed, label, days } = j.week;
  const today = days.findIndex(day => day.today);
  const next = today >= 0 && days.slice(today).find(day => day.planned && !day.done && !day.skipped);
  return <Answer j={j} question="How’s my week going?">
    <Copy>{`${label} · ${count(completed, 'day')} marked complete`}</Copy>
    {next && <Copy>{`Next on your calendar, ${next.today ? 'today' : next.name} · ${next.planName || 'Workout'}`}</Copy>}
    {j.data.historyLoading && <Copy live muted>Updating your workout history…</Copy>}
    {!!j.data.moreHistory && <Copy muted>Only loaded workouts are included.</Copy>}
    <Link label="View progress" onPress={() => j.select('progress')} />
  </Answer>;
}

function LastTime({ j, move }: { j: Journey; move: Move }) {
  for (const workout of j.data.history) {
    if (!workout.completedAt) continue;
    const keys = new Set(workout.routine.moves.filter(item => item.id === move.id).map(item => item.key));
    const sets = workout.sets.filter(set => keys.has(set.key));
    if (!sets.length) continue;
    const date = dayText(civil(workout.completedAt, j.data.schedule?.value?.zone), { month: 'short', day: 'numeric', year: 'numeric' });
    return <Answer j={j} question="What did I log last time?">
      <Copy>{`${date} · ${move.name}`}</Copy>
      <Copy>{`${count(sets.length, 'confirmed set')} in ${workout.routine.name}.`}</Copy>
      <Link label="View workout" onPress={() => j.go('detail', { session: workout })} />
    </Answer>;
  }
  return null;
}

function Workout({ j, routine, session, roomy }: {
  j: Journey; routine: Routine; session: Session | null; roomy: boolean;
}) {
  const p = useColors();
  const t = coachFor(j.variant, toneOf(j));
  const harbor = j.variant === 'harbor';
  const { moves } = routine;
  const [picked, pick] = useState<string>();
  const focus = session && j.run?.session.id === session.id ? j.run.move.key : undefined;
  const move = moves.find(m => m.key === picked) ?? moves.find(m => m.key === focus)
    ?? moves.find(m => (session?.sets.filter(set => set.key === m.key).length ?? 0) < m.sets) ?? moves[0];
  const index = moves.indexOf(move);
  const cue = j.data.primary[move.id] ?? move.cues[0];
  const hasGuide = move.movement || move.steps.length || move.constraints.length || move.cues.length;
  const opening = j.data.active ? 'In progress' : session ? 'Paused' : 'Your plan';
  const shorter = j.data.sample && routine.minutes > 5;
  const hold = session ? 'Finish your current workout before changing the plan.'
    : j.data.busy || j.data.locked ? 'Wait for the current change to finish.' : undefined;
  const rest = move.restSeconds;
  return <>
    <View style={t.hero}>
      <View style={s.pair}>
        <View style={[s.fill, s.close]}>
          {!harbor && <View style={t.accent} />}
          <Copy variant="label" color={p.action}>{`${opening} · ${routine.name}`}</Copy>
          <Copy variant="heading" style={t.label}>{move.name}</Copy>
          <Copy muted>{target(move)}</Copy>
        </View>
        {roomy && !harbor && <View style={t.art}><Bands days={decorativeBands} quiet={j.quiet || j.data.prefs.reducedMotion} /></View>}
      </View>
      {!!cue && <Copy variant="title" style={t.cue} live>{harbor ? `“${cue}”` : cue}</Copy>}
      {move.constraints.map(line => <Copy key={line} muted>{line}</Copy>)}
      <View style={t.foot}>
        {hasGuide ? <Link label="Open movement guide" icon="book" onPress={() => j.go('guide', { guide: move })} />
          : <Copy muted>Guide unavailable for this move.</Copy>}
        {moves.length > 1 && <View style={s.row}>
          <Copy muted variant="note">{`${index + 1} of ${moves.length}`}</Copy>
          <CircleButton label="Next movement" icon="arrow" onPress={() => pick(moves[(index + 1) % moves.length].key)} />
        </View>}
      </View>
      {shorter && <View style={s.close}>
        <Action label="Review a 5-minute workout" icon="clock" disabled={!!hold} hint={hold}
          onPress={() => { if (!hold) j.go('shorten'); }} />
        {hold && <Copy live muted variant="note">{hold}</Copy>}
      </View>}
    </View>
    <View>
      <Copy variant="title" style={t.section}>Quick answers</Copy>
      <Answer j={j} question="What’s in this workout?">
        <Copy>{`${routine.name} · ${count(moves.length, 'movement')}`}</Copy>
        <Copy muted>{routine.note && !j.data.sample ? routine.note : `About ${count(routine.minutes, 'minute')}`}</Copy>
        {moves.map(item => <Copy key={item.key}>{`${item.name} · ${target(item)}`}</Copy>)}
        {j.data.sample && routine.note && <Copy muted>{routine.note}</Copy>}
        {session && <Copy>{`${count(session.sets.length, 'confirmed set')} so far.`}</Copy>}
      </Answer>
      <Answer j={j} question="How much rest is planned?">
        <Copy>{rest ? `${move.name} has ${count(rest, 'second')} of planned rest after a set.`
          : `There’s no timed rest in the plan for ${move.name}.`}</Copy>
        {session && <Copy muted>{`${count(session.sets.filter(set => set.key === move.key).length, 'set')} logged for this movement.`}</Copy>}
      </Answer>
      <LastTime j={j} move={move} />
      <WeekAnswer j={j} />
    </View>
  </>;
}

function Content({ j, ctx }: { j: Journey; ctx?: HomeSlotContext }) {
  const { width, height, fontScale } = useWindowDimensions();
  const t = coachFor(j.variant, toneOf(j));
  const preview = j.variant === 'harbor' && Platform.OS === 'web';
  const page = [t.page, preview && height >= harborWeb.tall && { paddingTop: harborWeb.top }];
  const { active, paused, plan, sample } = j.data;
  const session = active ?? paused;
  const routine = session?.routine ?? plan;
  const roomy = !j.large && !j.data.prefs.largeText && width / fontScale >= d.hero;
  if (!sample && ctx && !ctx.isCurrentSession()) return <SafeAreaView edges={['top']} style={page}>
    <View style={t.content}><Copy live>This session has ended. Sign in to see Coach again.</Copy></View>
  </SafeAreaView>;
  return <SafeAreaView edges={['top']} style={page}>
    <ScrollView style={preview && harborWeb.dissolve} contentContainerStyle={t.content} keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets keyboardDismissMode="on-drag" contentInsetAdjustmentBehavior="never">
      <View style={s.pair}>
        <View style={[s.fill, s.tiny]}>
          <Copy variant="hero" style={t.title}>Coach</Copy>
          {sample && <Copy variant="note" muted>Sample answers · On this device</Copy>}
        </View>
        <CircleButton label="Settings" icon="options" onPress={() => j.go('settings')} />
      </View>
      {routine?.moves.length ? <Workout key={session?.id ?? routine.id} j={j} routine={routine} session={session} roomy={roomy} />
        : <View style={s.stack}>
          <Copy variant="title" style={t.section}>Start with a movement</Copy>
          <Copy>Choose a guide in the library to see the steps and cues. Your workout will appear here when you have a plan.</Copy>
          <WeekAnswer j={j} />
        </View>}
      <View>
        <Row label="Movement library" icon="book" onPress={() => j.go('library')} />
        <Row label="Training research" icon="info" onPress={() => j.go('evidence')} />
      </View>
      {ctx && !sample && <Research ctx={ctx} t={t} large={j.data.prefs.largeText} />}
    </ScrollView>
  </SafeAreaView>;
}

export function Coach({ j, ctx }: { j: Journey; ctx?: HomeSlotContext }) {
  return <Appearance value={{ variant: j.variant, large: j.data.prefs.largeText, mood: j.variant === 'harbor' ? toneOf(j) : undefined }}>
    <Content j={j} ctx={ctx} />
  </Appearance>;
}
