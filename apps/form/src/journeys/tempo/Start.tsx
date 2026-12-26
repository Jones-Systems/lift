import React from 'react';
import { Image, View } from 'react-native';
import type { Journey } from '../model';
import { portraits } from '../portraits';
import type { Move } from '../port';
import { count } from '../progress/records';
import { targetText } from '../shared/Workout';
import { Icon } from './Icon';
import { Arrive } from './motion';
import { Sheet } from './Sheet';
import { useStage } from './stage';
import { planText, targetsFor, useExtras } from './store';
import { color, s } from './tokens';
import { startKit as t, tone } from './today.tokens';
import { Snap } from './todayBand';
import { Quiet } from './todayHero';
import { Action, pending, T, useLayout } from './ui';

/** One exercise threaded on the band, its sets as slanted ticks. */
export function Bead({ j, move, index, last }: { j: Journey; move: Move; index: number; last: boolean }) {
  const extras = useExtras();
  const { scale } = useLayout();
  const { sample, prefs } = j.data;
  const detail = sample ? planText(move, targetsFor(move, extras), prefs.unit) : targetText(move, prefs.unit);
  return <Arrive index={index + 1} from={index % 2 ? 'left' : 'right'} style={t.row}>
    {!last && <View style={[t.link, { backgroundColor: index % 2 ? color.plan : tone.sunEdge }]} />}
    <View style={[t.bead, { backgroundColor: index % 2 ? color.ice : color.done }]}>
      {move.movement ? <Image accessible={false} source={portraits[move.movement]} resizeMode="contain" style={t.picture} />
        : <Icon name="bell" size={24} />}
    </View>
    <View accessible accessibilityLabel={`${move.name}. ${detail}`} style={[t.words, { minHeight: t.row.minHeight as number }]}>
      <T kind="action">{move.name}</T>
      <T kind="detail" style={s.muted}>{detail}</T>
    </View>
    {scale === 1 && <View style={t.ticks} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: Math.min(move.sets, 5) }, (_, n) => <Snap key={n} index={index + n + 2}><View style={t.tick} /></Snap>)}
    </View>}
  </Arrive>;
}

/** The only way into a new workout: it names the workout, lists what is in it and waits for a yes. */
export function StartSheet({ j, open, onClose }: { j: Journey; open: boolean; onClose(): void }) {
  const stage = useStage();
  const { data } = j;
  const paused = data.paused;
  const plan = paused?.routine ?? data.plan;
  const reason = pending(data) ?? (data.historyLoading ? 'Checking your workout history.'
    : plan && !plan.moves.length ? 'Choose a plan with exercises first.' : undefined);
  const go = () => { onClose(); j.begin(); };
  if (!plan) return null;
  const sets = plan.moves.reduce((sum, move) => sum + move.sets, 0);
  return <Sheet open={open} onClose={onClose} name="start" title={plan.name}
    footer={<>
      <Action label={paused ? 'Resume workout' : 'Start now'} icon="play" onPress={go} reason={reason} />
      <View style={t.quiet}>
        {!!data.sample && !paused && <Quiet label="Edit workout" icon="edit" ink={color.action} onPress={() => { onClose(); stage.edit(); }} />}
        <Quiet label="Not now" ink={color.muted} onPress={onClose} />
      </View>
    </>}>
    <T kind="label" style={s.muted}>{paused ? `${paused.sets.length} of ${count(sets, 'set')} logged. Pick up where you left off.`
      : `${plan.minutes} min · ${count(plan.moves.length, 'exercise')} · ${count(sets, 'set')}`}</T>
    <View style={t.list}>
      {plan.moves.map((move, i) => <Bead key={move.key} j={j} move={move} index={i} last={i === plan.moves.length - 1} />)}
    </View>
  </Sheet>;
}
