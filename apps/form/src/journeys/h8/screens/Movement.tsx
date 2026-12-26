import { useCallback, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useApp, useTheme } from '../app';
import { loadText, moves, number, weightOf, type MoveId } from '../data/sample';
import { Figure } from '../parts/Figure';
import { Icon } from '../parts/Icon';
import { gradient, shadow } from '../parts/paint';
import { Button, Page, T, Tap } from '../parts/ui';
import { base } from '../theme.tokens';
import { Columns, lately } from './movementParts';
import { movement as s } from './movement.tokens';
import { count, listOf, Sets } from './planParts';

export function Movement() {
  const { state, route, go, calm } = useApp();
  const { c, shape, shadow: shade, composed, scale } = useTheme();
  const { width, height } = useWindowDimensions();
  const { settings, live } = state;
  const id = (route.params?.move && route.params.move in moves ? route.params.move : 'goblet-squat') as MoveId;
  const m = moves[id], more = settings.detail === 'advanced';
  const [step, setStep] = useState(0);
  const [hold, setHold] = useState<number | null>(null);
  const moves_ = settings.figure.moving && !calm;
  const on = hold ?? step;
  const follow = useCallback((n: number) => setStep(n), []);
  const today = live?.workout ?? state.plan.full, item = today.moves.find(x => x.move === id);
  const past = lately(id, more ? 14 : 6);
  const tall = Math.round(Math.min(330, Math.max(206, height * 0.36)));
  return <Page back>
    {settings.figure.shown && <View style={[s.plate, shape.panel, { height: tall, backgroundColor: c.deep }, shadow(shade.deep),
      gradient(`radial-gradient(70% 78% at 50% 46%, ${c.deepHi} 0%, ${c.deep} 62%, ${c.deepLo} 128%)`)]}>
      <View style={s.plateTop}>
        <T role="note" tone="onDeepSoft" style={base.shrink}>{m.focus}</T>
        {moves_ && <Tap label={hold === null ? 'Hold this position' : 'Keep moving'} style={[s.hold, !composed && s.holdLight]} onPress={() => setHold(hold === null ? step : null)} testID="hold">
          <Icon name={hold === null ? 'pause' : 'play'} color={c.onDeep} size={20} /><T role="note" tone="onDeep">{hold === null ? 'Hold' : 'Keep moving'}</T>
        </Tap>}
      </View>
      <Figure move={id} size={Math.min(tall, width - 24)} edge={c.deep} hold={hold ?? (moves_ ? null : on)} onStep={follow} />
    </View>}
    <T role="hero" accessibilityRole="header" style={s.name}>{m.name}</T>
    <T role="lead" tone="soft" style={s.cue}>{m.cue}</T>

    <View style={s.steps}>{m.steps.map((words, i) => <Tap key={words} label={'Step ' + (i + 1) + '. ' + words} hint={settings.figure.shown ? 'Holds the figure here' : undefined} selected={on === i}
      onPress={() => { setStep(i); setHold(hold === i && moves_ ? null : i); }} style={[s.step, shape.small, { backgroundColor: hold === i ? c.accentWash : 'transparent' }]} testID={'step-' + (i + 1)}>
      {/* The numeral opens the paragraph, as a raised initial, and inks in while the figure is on it. */}
      <T><T role="figure" color={on === i ? c.accentInk : c.chart2}>{i + 1}</T>{'  ' + words}</T>
    </Tap>)}</View>

    <View style={s.part}>
      <T role="note" tone="soft">What it works</T>
      <T role="heading">{listOf(m.muscles.map((x, i) => i ? x.toLowerCase() : x))}</T>
      <T style={s.why}>{m.why}</T>
    </View>

    {item && <View style={s.part}>
      <T role="heading">{live ? 'In this workout' : 'In today’s workout'}</T>
      <T tone="soft">{count(item.sets.length, 'set') + ', with ' + item.rest + ' seconds of rest between.' + (more ? ' ' + (m.bodyweight ? item.sets.reduce((n, x) => n + x.reps, 0) + ' repetitions in all.' : number(weightOf(item.sets)) + ' lb in all.') : '')}</T>
      <View style={s.sets}><Sets move={id} sets={item.sets} /></View>
      <Button kind="quiet" icon="edit" label="Change these sets" onPress={() => go('edit-workout', { workout: today.id, move: id })} style={base.shrink} />
    </View>}

    <View style={s.part}>
      <T role="heading">Lately</T>
      {past ? <>
        <T tone="soft">{past.summary}</T>
        <View style={s.chart}><T role="note" tone="soft">{past.title + (m.pair ? ', in each hand (lb)' : past.unit === 'lb' ? ' (lb)' : '')}</T></View>
        <Columns points={past.points} unit={past.unit} summary={past.title + '. ' + past.summary} pair={m.pair} />
        {more && <View style={s.facts}>
          <Fact value={String(past.visits.length)} label="times so far" />
          <Fact value={number(past.sets.reduce((n, x) => n + x.reps, 0))} label="repetitions so far" />
          {!m.bodyweight && <Fact value={number(weightOf(past.sets))} label="pounds so far" />}
          {!m.bodyweight && <Fact value={loadText(id, Math.max(...past.sets.map(x => x.load)))} label="heaviest set" />}
        </View>}
      </> : <T tone="soft">You have not done this one yet. Once you have, it shows here.</T>}
    </View>

    <View style={s.part}>
      <T role="heading">Instead of this</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.swapsOut} contentContainerStyle={s.swaps}>
        {m.swaps.map(x => <Tap key={x} label={'See ' + moves[x].name} style={s.swap} onPress={() => go('movement', { move: x })}>
          {settings.figure.shown && <Figure move={x} size={132} still />}
          <T role="subheading">{moves[x].name}</T><T role="note" tone="soft">{moves[x].bodyweight ? 'Bodyweight' : moves[x].equipment}</T>
        </Tap>)}
      </ScrollView>
    </View>
    <Button kind="soft" icon="coach" label="Ask the coach about this" onPress={() => go('coach', { move: id })} style={s.ask} />
  </Page>;
}
const Fact = ({ value, label }: { value: string; label: string }) => <View><T role="figure">{value}</T><T role="note" tone="soft">{label}</T></View>;
