import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { Journey } from '../model';
import type { Move, Routine } from '../port';
import { civil, dayText } from '../dates';
import { aims, asMove, shorter, weighted } from '../sample/routine';
import { Action, Choice, CircleButton, Copy, Link, Row, Screen, useColors, Well } from './ui';
import { Thumbnail } from './Library';
import { targetText } from './Workout';
import { s } from './tokens';

const size = (plan: Routine) => plan.moves.reduce((n, m) => n + m.sets, 0);
const outline = (plan: Routine) => [plan.minutes + ' min', plan.moves.length + ' movements', size(plan) + ' sets'].join(' · ');

function MovementList({ plan, j }: { plan: Routine; j: Journey }) {
  return <View>
    {plan.moves.map(move => <Row key={move.key} start={<Thumbnail guide={move} />} label={move.name}
      detail={targetText(move, j.data.prefs.unit, j.variant === 'harbor') + (move.loadLabel ? '\n' + move.loadLabel : '')}
      onPress={() => j.go('guide', { guide: move })} />)}
  </View>;
}

export function Plan({ j }: { j: Journey }) {
  const { sample, account, prefs, paused, active, busy, plans, locked, historyLoading } = j.data;
  const root = j.route.page === 'plan';
  const session = active ?? paused;
  const plan = session?.routine ?? j.data.plan;
  const other = account?.unfinished?.sessions.filter(item => item.id !== session?.id) ?? [];
  const p = useColors();
  const [why, show] = useState(false);
  return <Screen title={root ? 'Your plan' : plan?.name ?? 'Workout preview'} root={root}
    onBack={root ? undefined : j.back}
    right={<CircleButton label="Settings" icon="options" onPress={() => j.go('settings')} />}
    footer={plan && !root && <Action label={busy ? 'Opening…' : session ? 'Resume workout' : 'Start workout'}
      icon="play" onPress={j.begin} disabled={locked || historyLoading} />}>
    {plan ? <>
      <Well tint style={s.stack}>
        <View style={s.pair}>
          <Copy variant={root ? 'title' : 'heading'}>{root ? plan.name : session ? 'In progress' : 'Your session'}</Copy>
          <Copy color={p.action} variant="label">{plan.minutes} min</Copy>
        </View>
        <Copy>{plan.moves.length} movements · {size(plan)} sets{sample ? ' · ' + sample.setup.days.length + ' days a week' : ''}</Copy>
        {session ? <Copy variant="note">{session.sets.length} {session.sets.length === 1 ? 'set' : 'sets'} logged so far. You can pick up right here.</Copy>
          : sample && <Copy variant="label">{aims[sample.setup.aim]} · {sample.setup.gear === 'bodyweight' ? 'No weights' : 'Dumbbells'}</Copy>}
        {root && <Action icon="play" label={busy ? 'Opening…' : session ? 'Resume workout' : 'Start workout'}
          onPress={j.begin} disabled={locked || historyLoading} />}
      </Well>
      {sample?.undoToday && !session && <View style={s.pair}>
        <Copy variant="label">Adjusted for today</Copy>
        <Link icon="replay" label="Undo" onPress={sample.undoToday} />
      </View>}
      {root && !active && (plans.length > 1 || plans.some(value => value.id !== plan.id)) && <View style={s.stack}>
        <Copy variant="heading">Choose a plan</Copy>
        {session && <Copy muted>A different plan opens for preview. This workout stays in progress.</Copy>}
        <View style={s.wrap}>{plans.map(value => <Choice key={value.id} label={value.name}
          selected={value.id === plan.id} disabled={locked} onPress={() => j.data.selectPlan(value.id)} />)}</View>
      </View>}
      {root && !!other.length && <View>
        <Copy variant="heading">Still in progress</Copy>
        {other.map(item => <Row key={item.id} label={'Resume ' + item.routine.name}
          detail={dayText(civil(item.startedAt, j.data.schedule?.value?.zone)) + ' · ' + item.sets.length +
            (item.sets.length === 1 ? ' set' : ' sets')}
          onPress={() => account?.unfinished?.resume(item.id)} disabled={locked || historyLoading} />)}
      </View>}
      {plan.note && <View>
        <Row label={sample ? 'Why this plan?' : 'Plan details'} icon="info" onPress={() => show(v => !v)}
          trailing={<Copy color={p.action} variant="label">{why ? 'Hide' : 'Show'}</Copy>} />
        {why && <View style={s.read}><Copy>{plan.note}</Copy>
          {sample && <Link icon="book" label="Read the research" onPress={() => j.go('evidence')} />}</View>}
      </View>}
      <View>
        <View style={s.pair}>
          <Copy variant="heading">Movements</Copy>
          {sample && !session && <Link icon="options" label="Adjust today" disabled={locked} onPress={() => j.go('adjust')} />}
        </View>
        <MovementList plan={plan} j={j} />
      </View>
      {(sample || j.beginBlock) && !session && plan.minutes > 5 &&
        <Action tint label={sample ? 'Shorten to 5 min' : 'Try a 5 min block'} icon="clock" onPress={() => j.go('shorten')} />}
    </> : <Well>
      <Copy variant="heading">Start with a plan</Copy>
      <Copy>Choose what you want to work on and how much time you have.</Copy>
      {account?.createFirst && <Action label="Review my answers" onPress={account.createFirst} />}
    </Well>}
    <View>
      <Row icon="day" label="This week" detail={j.week.label} onPress={() => j.go('week')} />
      {sample && !session && <Row icon="edit" label="Edit weekly plan"
        detail={sample.setup.days.map(n => j.week.days[n - 1].name).join(' · ')} onPress={() => j.go('setup')} />}
      {account && <Row icon="list" label="Manage plans" detail="Create or edit a saved plan" onPress={account.plans} />}
      <Row icon="book" label="Movement library" onPress={() => j.go('library')} />
    </View>
    {prefs.advanced && plan && <Copy variant="note" muted>Targets are a guide. Log the reps and weight you actually use. Each workout keeps the plan you started with.</Copy>}
  </Screen>;
}

/** Plain sentences for what is different today. */
function changesBetween(before: Routine, after: Routine) {
  const lines = after.moves.flatMap(move => {
    const was = before.moves.find(item => item.key === move.key);
    if (!was) return [];
    return [was.id !== move.id && `${move.name} replaces ${was.name}.`,
      was.sets !== move.sets && `${move.name}: ${move.sets} ${move.sets === 1 ? 'set' : 'sets'} instead of ${was.sets}.`];
  }).filter((line): line is string => !!line);
  if (before.moves.some((move, i) => move.key !== after.moves[i]?.key)) lines.push(`New order: ${after.moves.map(move => move.name).join(', ')}.`);
  return lines;
}

function Adjustments({ j, original }: { j: Journey; original: Routine }) {
  const { data } = j;
  const sample = data.sample!;
  const brief = j.route.page === 'shorten';
  const [plan, update] = useState(() => brief ? shorter(original, data.history, data.schedule?.value?.today) : original);
  const [changing, select] = useState<string>();
  const [review, next] = useState(brief);
  const [sent, submit] = useState(false);
  const [locked, lock] = useState<string[]>([]);
  const p = useColors();
  const active = plan.moves.find(move => move.key === changing);
  const different = original.moves.some((m, i) => m.key !== plan.moves[i]?.key || m.id !== plan.moves[i]?.id || m.sets !== plan.moves[i]?.sets);
  useEffect(() => {
    if (sent && !data.busy && !data.problem && data.plan === plan) {
      j.home();
    }
  }, [sent, data.busy, data.problem, data.plan, plan]);
  function move(from: number, to: number) {
    const list = plan.moves.slice();
    const item = list[from];
    list[from] = list[to];
    list[to] = item;
    update({ ...plan, moves: list });
  }
  function replace(item: Move, patch: Partial<Move>) {
    update({ ...plan, moves: plan.moves.map(m => m.key === item.key ? { ...m, ...patch } : m) });
  }
  if (active) {
    const alternatives = data.catalog.filter(g => g.movement && g.id !== 'forearm-plank' &&
      (sample.setup.gear === 'dumbbells' || !weighted(g.movement)) && !plan.moves.some(m => m.id === g.id));
    // The closest substitutes come first.
    if (j.variant === 'harbor') alternatives.sort((a, b) => Number(b.focus === active.focus) - Number(a.focus === active.focus));
    return <Screen title={'Swap ' + active.name.toLowerCase()} onBack={() => select(undefined)} kicker="Today only">
      <Copy>Choose a movement for this block. Check the equipment and training focus before swapping.</Copy>
      <View>{alternatives.map(g => <Row key={g.id} label={g.name} detail={g.focus + ' · ' + g.equipment} start={<Thumbnail guide={g} />}
        onPress={() => {
          if (!g.movement) return;
          replace(active, asMove(g.movement, active.key, sample.setup, active.sets, active.restSeconds));
          select(undefined);
        }} />)}</View>
      <Link label="Keep original" onPress={() => select(undefined)} />
    </Screen>;
  }
  if (review) return <Screen title={brief ? 'Five minutes today' : 'Review changes'} onBack={brief ? j.back : () => next(false)}
    kicker="Today only" footer={<>
      <Action label={data.busy ? 'Saving…' : brief ? 'Use 5 min today' : 'Apply for today'} disabled={data.locked}
        onPress={() => { submit(true); sample.changeToday(plan); }} />
      <Link label={brief ? 'Keep ' + original.minutes + ' min' : 'Keep original'} onPress={j.back} disabled={data.locked} />
    </>}>
    <Well tint>
      <Copy muted variant="label">Originally · {outline(original)}</Copy>
      <Copy variant="heading">{outline(plan)}</Copy>
      {!brief && j.variant === 'harbor' ? changesBetween(original, plan).map(line => <Copy key={line}>{line}</Copy>)
        : <Copy>{brief ? plan.note : 'Review the new movements and targets before you begin.'}</Copy>}
    </Well>
    <MovementList plan={plan} j={j} />
    <Copy>Changes apply to this workout only. Your weekly plan stays the same. You can undo this before starting.</Copy>
  </Screen>;
  return <Screen title="Make it fit" onBack={j.back} kicker="Today only"
    footer={<Action label="Review changes" disabled={!different} onPress={() => next(true)} />}>
    <Copy>Move a lift earlier, change its sets or try a different movement. Pin one to keep it in place as you edit.</Copy>
    {plan.moves.map((m, i) => {
      const fixed = locked.includes(m.key);
      return <Well key={m.key}>
        <View style={s.row}>
          <Thumbnail guide={m} />
          <View style={s.fill}><Copy variant="action">{m.name}</Copy><Copy muted variant="note">{m.focus}</Copy></View>
          <CircleButton label={(fixed ? 'Unpin ' : 'Pin ') + m.name} active={fixed} icon="pin"
            onPress={() => lock(fixed ? locked.filter(k => k !== m.key) : [...locked, m.key])} />
        </View>
        {!fixed && <>
          <View style={s.pair}>
            <View style={s.row}>
              <CircleButton label="Fewer sets" icon="minus" disabled={m.sets <= 1} onPress={() => replace(m, { sets: m.sets - 1 })} />
              <Copy variant="label">{m.sets} {m.sets === 1 ? 'set' : 'sets'}</Copy>
              <CircleButton label="More sets" icon="plus" disabled={m.sets >= 5} onPress={() => replace(m, { sets: m.sets + 1 })} />
            </View>
            <Link icon="swap" label="Swap" onPress={() => select(m.key)} />
          </View>
          <View style={s.wrap}>
            {i > 0 && <Link icon="up" label="Earlier" disabled={locked.includes(plan.moves[i - 1].key)} onPress={() => move(i, i - 1)} />}
            {i + 1 < plan.moves.length && <Link icon="down" label="Later" disabled={locked.includes(plan.moves[i + 1].key)} onPress={() => move(i, i + 1)} />}
          </View>
        </>}
        {fixed && <Copy color={p.action} variant="label">Pinned here</Copy>}
      </Well>;
    })}
    <Copy muted variant="note">Your time budget stays the same. Adding sets can make this workout longer.</Copy>
  </Screen>;
}

export function EditPlan({ j }: { j: Journey }) {
  if (j.beginBlock && j.route.page === 'shorten' && j.data.plan) {
    return <Screen title="Have five minutes?" kicker={j.data.plan.name} onBack={j.back}
      footer={<Action label={j.data.busy ? 'Opening…' : 'Start a 5 min block'} icon="clock" onPress={j.beginBlock}
        disabled={j.data.locked || j.data.historyLoading} />}>
      <Well tint>
        <Copy variant="heading">Use your usual plan</Copy>
        <Copy>Start at your own pace. A reminder will appear after five minutes. You can keep going, save the sets you’ve logged or leave and resume later.</Copy>
      </Well>
      <Copy>Nothing is shortened on your account. Your original exercises, targets and rest times stay in place. Leaving the workout stops the reminder.</Copy>
      <MovementList plan={j.data.plan} j={j} />
    </Screen>;
  }
  return j.data.sample && j.data.plan && !j.data.paused && !j.data.active
    ? <Adjustments j={j} original={j.data.plan} />
    : <Screen title="Keep your plan" onBack={j.back}>
      <Copy>Use the saved plan to start. You can finish early and keep the sets you log.</Copy>
      {j.data.account && <Action label="Open saved plans" onPress={j.data.account.plans} />}
    </Screen>;
}
