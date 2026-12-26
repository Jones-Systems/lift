import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PaperFigure } from '../../features/shared/illustration';
import { usePace } from './app';
import { Button, Page, Txt, useLarge } from './kit';
import { minutesOf, plural, type PacePlan } from './model';
import { p } from './pace.tokens';
import { StartLine } from './readyLanes';
import { Snacks } from './readySnacks';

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
        <View style={s.happy}>
          <PaperFigure decorative movement="stand" state="celebrate" size={190} />
          <Txt role="display" center>Today’s workout is done</Txt>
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
        <View style={s.happy}>
          <PaperFigure decorative movement="stand" size={190} />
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
            <Button grow={!large} icon="play" label="Start workout" onPress={start} testID="ready-start" />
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
      <StartLine moves={plan.moves} unit={profile.unit} done={id => entries.filter(entry => entry.moveId === id).length} />
      {!active && <Snacks />}
    </Page>
  );
}

const s = StyleSheet.create({
  pair: { flexDirection: 'row', gap: p.space.s, alignItems: 'center' },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  strong: { fontFamily: p.theme.bold },
  happy: { alignItems: 'center', gap: p.space.s, paddingTop: p.space.m },
});
