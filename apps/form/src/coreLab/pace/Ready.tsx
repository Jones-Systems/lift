import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { usePace } from './app';
import { Button, Page, Txt, useLarge, useTextScale } from './kit';
import { minutesOf, plural, type PacePlan } from './model';
import { p } from './pace.tokens';
import { r } from './ready.tokens';
import { ExerciseLane } from './readyLanes';
import { Snacks } from './readySnacks';
import { CalmScene } from './recapCalm';

/** The athlete on a finished lane, or on their way to it, across the whole page. */
function Scene({ share }: { share: number }) {
  const { width: screen, height: tall } = useWindowDimensions();
  const [width, setWidth] = useState(Math.min(screen, 440));
  const height = Math.min(r.scene.most, Math.max(r.scene.least, tall * r.scene.share)) / Math.min(1.3, useTextScale());
  return (
    <View style={s.scene} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      <CalmScene width={width} height={height} share={share} />
    </View>
  );
}

/** The Workout tab: today's workout and what is in it. Opening it starts nothing. */
export function Ready() {
  const { active, plan: today, latest, profile, start, go, openRecap, resumeSaved, moved, unwell } = usePace();
  const [another, setAnother] = useState(false);
  const large = useLarge();
  const plan = (active?.plan ?? today) as PacePlan;
  const entries = active?.entries ?? [];

  if (!active && latest && !another) {
    const share = latest.entries.length / Math.max(1, latest.plan.total);
    const again = <Button compact kind={unwell ? 'plain' : 'soft'} label={unwell ? 'Show the workout' : 'Go again'} hint="Shows the workout first" onPress={() => setAnother(true)} testID="ready-another" />;
    return (
      <Page testID="ready-finished" foot={(
        <View style={[s.pair, large && s.stacked]}>
          <Button grow={!large} label="See how it went" onPress={() => openRecap(latest.id)} testID="ready-recap" style={s.start} />
          {!large && again}
        </View>
      )}>
        <Scene share={share} />
        <View style={s.happy}>
          <Txt role="display" center>{unwell ? 'Take it easy today' : share >= 1 ? 'All done for today' : 'You moved today'}</Txt>
          <Txt center color={p.theme.muted}>
            {`${latest.plan.name}, ${plural(latest.entries.length, 'set')} in ${plural(minutesOf(latest.seconds), 'minute')}.${unwell ? '' : ' Enjoy the rest of your day.'}`}
          </Txt>
          {resumeSaved && !unwell && <Button compact kind="soft" icon="plus" label="Do a little more" onPress={resumeSaved} testID="ready-more" />}
        </View>
        {large && again}
        {!unwell && <Snacks />}
      </Page>
    );
  }
  if (!plan.total) {
    return (
      <Page testID="ready-paused" foot={<Button label="Choose what suits me" onPress={() => go('intake')} testID="ready-intake" />}>
        <Scene share={0} />
        <View style={s.happy}>
          <Txt role="display" center>Taking it easy</Txt>
          <Txt center color={p.theme.muted}>Your workouts are on pause, and that is fine. Come back whenever it feels right, and tell us what suits you.</Txt>
        </View>
      </Page>
    );
  }
  const left = plan.total - entries.length;
  const change = <Button compact kind="soft" label="Edit workout" onPress={() => go('edit')} testID="ready-edit" />;
  return (
    <Page testID="ready" foot={(
      <View style={[s.pair, large && s.stacked]}>
        {active ? <Button grow={!large} icon="play" label="Pick up where you left off" onPress={start} testID="ready-resume" /> : (
          <>
            <Button grow={!large} label="Start workout" onPress={start} testID="ready-start" style={s.start} />
            {!large && change}
          </>
        )}
      </View>
    )}>
      <View>
        <Txt role="detail" color={p.theme.accent} style={s.strong}>{active ? 'Your workout is waiting' : another ? 'Once more, if you like' : 'Today’s workout'}</Txt>
        <Txt role="display">{plan.name}</Txt>
        <Txt color={p.theme.muted}>
          {active ? left > 0 ? `Set ${entries.length + 1} of ${plan.total}` : `All ${plan.total} sets done. Only the finish is left.`
            : `About ${plural(plan.minutes, 'minute')} · ${plural(plan.moves.length, 'exercise')} · ${plural(plan.total, 'set')}`}
        </Txt>
        {!active && !!moved && <Txt role="detail" color={p.theme.muted}>{`Moved to ${moved}. You can still do it now.`}</Txt>}
      </View>
      <ExerciseLane started={!!active} moves={plan.moves} unit={profile.unit} done={id => entries.filter(entry => entry.moveId === id).length} />
      {!active && large && change}
      {!active && <Snacks />}
    </Page>
  );
}

const s = StyleSheet.create({
  pair: { flexDirection: 'row', gap: p.space.s, alignItems: 'center' },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  strong: { fontFamily: p.theme.bold },
  happy: { alignItems: 'center', gap: p.space.s },
  scene: { marginHorizontal: -p.space.l },
  start: { paddingHorizontal: p.space.m },
});
