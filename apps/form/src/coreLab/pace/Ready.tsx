import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Session } from '../contract';
import { usePace } from './app';
import { Button, Page, Txt, useLarge } from './kit';
import { minutesOf, plural, type PacePlan } from './model';
import { p } from './pace.tokens';
import { r } from './ready.tokens';
import { StartLine } from './readyLanes';
import { Snacks } from './readySnacks';
import { Finish } from './recapFinish';
import { lanesOf } from './SetTrack';
import { SunriseLap } from './welcomeLap';

/** The lap so far, the lap just finished, or an easy stroll when there is no workout, across the whole page. */
function Scene({ session, mood = 'waiting' }: { session?: Session; mood?: 'waiting' | 'happy' }) {
  const { width: screen, height: tall } = useWindowDimensions();
  const [width, setWidth] = useState(Math.min(screen, 440));
  const sets = useMemo(() => session ? lanesOf(session) : [], [session]);
  const height = Math.min(r.scene.most, Math.max(r.scene.least, tall * r.scene.share));
  return (
    <View style={s.scene} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {session ? <Finish sets={sets} planned={session.plan.total} width={width} height={height} mood={mood} />
        : <SunriseLap width={width} height={height * r.scene.stroll} figure={height * r.scene.stroller} reduced={false} />}
    </View>
  );
}

/** The Workout tab: who is on the start line today. Opening it starts nothing. */
export function Ready() {
  const { active, plan: today, latest, profile, start, go, openRecap, resumeSaved, moved } = usePace();
  const [another, setAnother] = useState(false);
  const large = useLarge();
  const plan = (active?.plan ?? today) as PacePlan;
  const entries = active?.entries ?? [];

  if (!active && latest && !another) {
    return (
      <Page testID="ready-finished" foot={(
        <View style={[s.pair, large && s.stacked]}>
          <Button grow={!large} label="See how it went" onPress={() => openRecap(latest.id)} testID="ready-recap" />
          <Button compact kind="soft" label="Go again" hint="Shows the workout first" onPress={() => setAnother(true)} testID="ready-another" />
        </View>
      )}>
        <Scene session={latest} mood="happy" />
        <View style={s.happy}>
          <Txt role="display" center>{latest.entries.length >= latest.plan.total ? 'All done for today' : 'You moved today'}</Txt>
          <Txt center color={p.theme.muted}>
            {`${latest.plan.name}, ${plural(latest.entries.length, 'set')} in ${plural(minutesOf(latest.seconds), 'minute')}. Enjoy the rest of your day.`}
          </Txt>
          {resumeSaved && <Button compact kind="sun" icon="footprints" label="Do a little more" onPress={resumeSaved} testID="ready-more" />}
        </View>
        <Snacks />
      </Page>
    );
  }
  if (!plan.total) {
    return (
      <Page testID="ready-paused" foot={<Button label="Choose what suits me" onPress={() => go('intake')} testID="ready-intake" />}>
        <Scene />
        <View style={s.happy}>
          <Txt role="display" center>Taking it easy</Txt>
          <Txt center color={p.theme.muted}>Your workouts are on pause, and that is fine. Come back whenever it feels right, and tell us what suits you.</Txt>
        </View>
      </Page>
    );
  }
  const left = plan.total - entries.length;
  return (
    <Page testID="ready" foot={(
      <View style={[s.pair, large && s.stacked]}>
        {active ? <Button grow={!large} icon="play" label="Pick up where you left off" onPress={start} testID="ready-resume" /> : (
          <>
            <Button grow={!large} label="Start workout" onPress={start} testID="ready-start" style={s.start} />
            <Button compact kind="soft" label="Edit workout" onPress={() => go('edit')} testID="ready-edit" />
          </>
        )}
      </View>
    )}>
      <View>
        <Txt role="detail" color={p.theme.accent} style={s.strong}>{active ? 'Your workout is waiting' : another ? 'Ready for another lap' : 'On your marks'}</Txt>
        <Txt role="display">{plan.name}</Txt>
        <Txt color={p.theme.muted}>
          {active ? left > 0 ? `Set ${entries.length + 1} of ${plan.total}` : `All ${plan.total} sets done. Only the finish line is left.`
            : `About ${plural(plan.minutes, 'minute')} · ${plural(plan.moves.length, 'exercise')} · ${plural(plan.total, 'set')}`}
        </Txt>
        {!active && !!moved && <Txt role="detail" color={p.theme.muted}>{`Moved to ${moved}. You can still do it now.`}</Txt>}
      </View>
      {active && <Scene session={active} mood="waiting" />}
      <StartLine started={!!active} moves={plan.moves} unit={profile.unit} done={id => entries.filter(entry => entry.moveId === id).length} />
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
