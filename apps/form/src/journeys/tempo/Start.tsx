import React from 'react';
import { Image, View } from 'react-native';
import type { Journey } from '../model';
import { pictures } from './pictures';
import type { Move } from '../port';
import { count } from '../progress/records';
import { targetText } from '../shared/Workout';
import { Icon } from './Icon';
import { Arrive } from './motion';
import { Sheet } from './Sheet';
import { todayOf, useCovers, useCredited, workoutName } from './SnackCredits';
import { Quiet } from './SnackParts';
import { useStage } from './stage';
import { planText, targetsFor, useExtras } from './store';
import { color, s } from './tokens';
import { st as t } from './start.tokens';
import { Action, pending, T } from './ui';

/** One exercise of a workout: what it is, how much, and what a snack has already done. */
export function Bead({ j, move, index, done = 0, logged = 0 }: { j: Journey; move: Move; index: number; last: boolean; /** Sets a snack covers. */ done?: number; /** Sets already in an open workout. */ logged?: number }) {
  const extras = useExtras();
  const { sample, prefs } = j.data;
  const detail = sample ? planText(move, targetsFor(move, extras), prefs.unit) : targetText(move, prefs.unit);
  const covered = done > 0 ? `${done === move.sets ? done === 1 ? 'Done' : done === 2 ? 'Both sets done' : 'All sets done' : `${done} of ${count(move.sets, 'set')} done`} in your snack`
    : logged > 0 ? `${logged} of ${count(move.sets, 'set')} logged` : null;
  return <Arrive index={index + 1} from="below" style={[t.row, !!covered && t.rowCovered]}>
    {move.movement ? <Image accessible={false} source={pictures[move.movement]} resizeMode="contain" style={t.picture} />
      : <View style={t.plain}><Icon name="bell" size={24} tint={color.action} /></View>}
    <View accessible accessibilityLabel={`${move.name}. ${detail}${covered ? '. ' + covered : ''}`} style={t.words}>
      <T kind="action">{move.name}</T>
      <T kind="detail" style={s.muted}>{detail}</T>
      {!!covered && <View style={t.covered}><Icon name="check" size={16} tint={color.doneInk} /><T kind="small" style={t.ink}>{covered}</T></View>}
    </View>
  </Arrive>;
}

/** The only way into a new workout: it names the workout, lists what is in it and waits for a yes. */
export function StartSheet({ j, open, onClose }: { j: Journey; open: boolean; onClose(): void }) {
  return open ? <StartBody j={j} onClose={onClose} /> : null;
}
function StartBody({ j, onClose }: { j: Journey; onClose(): void }) {
  const stage = useStage();
  const { data } = j;
  const covers = useCovers(j), today = todayOf(j);
  const { credits, snacks, credit } = useExtras();
  const paused = data.paused;
  const plan = paused?.routine ?? data.plan;
  const reason = pending(data) ?? (data.historyLoading ? 'Checking your workout history.'
    : plan && !plan.moves.length ? 'Choose a plan with exercises first.' : undefined);
  const go = () => { onClose(); j.begin(); };
  // Snack sets kept for a later day can come along when someone trains early.
  const later = snacks.filter(snack => credits[snack.id] && !credits[snack.id].session && credits[snack.id].day > today);
  const now = useCredited(j, today);
  if (!plan) return null;
  const sets = plan.moves.reduce((sum, move) => sum + move.sets, 0), left = sets - covers.length - (paused?.sets.length ?? 0);
  return <Sheet open onClose={onClose} name="start" title={plan.name}
    footer={<>
      <Action label={paused ? 'Resume workout' : 'Start now'} icon="play" onPress={go} reason={reason} />
      <View style={t.links}>
        {!!data.sample && !paused && <Quiet label="Edit workout" icon="edit" onPress={() => { onClose(); stage.edit(); }} />}
        <Quiet label="Not now" onPress={onClose} />
      </View>
    </>}>
    <T kind="label" style={s.muted}>{paused ? `${paused.sets.length} of ${count(sets, 'set')} logged. Pick up where you left off.`
      : `${covers.length ? 'About ' + Math.max(5, Math.round(plan.minutes * left / sets)) : plan.minutes} min · ${count(plan.moves.length, 'exercise')} · ${covers.length ? `${count(left, 'set')} left of ${sets}` : count(sets, 'set')}`}</T>
    {!now.length && later.length > 0 && !paused && <View style={t.later}>
      <T kind="detail" style={s.muted}>{`Your snack is saved for ${workoutName(credits[later[0].id].day, today)}.`}</T>
      <Action kind="chip" label="Use it in this workout" style={s.start} onPress={() => later.forEach(snack => credit(snack.id, today))} />
    </View>}
    <View style={t.list}>
      {plan.moves.map((move, i) => <Bead key={move.key} j={j} move={move} index={i} last={i === plan.moves.length - 1}
        done={covers.filter(row => row.key === move.key).length} logged={paused?.sets.filter(set => set.key === move.key).length} />)}
    </View>
  </Sheet>;
}
