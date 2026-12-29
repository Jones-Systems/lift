import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePace } from './app';
import { Button, Page, Txt, useLarge } from './kit';
import { minutesOf, plural, type PacePlan } from './model';
import { p } from './pace.tokens';
import { ExerciseList } from './readyMoves';
import { Snacks } from './readySnacks';
import { SetList } from './recapSets';
import { Settling } from './Settling';
import { FigureCredit } from './TurnFigure';
import { skippedIn } from './workout/useSession';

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
        <View style={s.words}>
          <Txt role="hero" header>{unwell ? 'Take it easy today' : share >= 1 ? 'All done for today' : 'You moved today'}</Txt>
          <Txt color={p.theme.muted}>
            {`${latest.plan.name}, ${plural(latest.entries.length, 'set')} in ${plural(minutesOf(latest.seconds), 'minute')}.${unwell ? '' : ' Enjoy the rest of your day.'}`}
          </Txt>
          {resumeSaved && !unwell && <Button compact kind="soft" icon="plus" label="Do a little more" onPress={resumeSaved} testID="ready-more" style={s.more} />}
        </View>
        {!unwell && <SetList moves={(latest.plan as PacePlan).moves} entries={latest.entries} unit={profile.unit} />}
        {large && again}
        {!unwell && <Snacks />}
        {!unwell && <FigureCredit />}
      </Page>
    );
  }
  if (!plan.total) {
    return (
      <Page testID="ready-paused" foot={<Button label="Choose what suits me" onPress={() => go('intake')} testID="ready-intake" />}>
        <View style={s.words}>
          <Txt role="hero" header>Taking it easy</Txt>
          <Txt color={p.theme.muted}>Your workouts are on pause, and that is fine. Come back whenever it feels right, and tell us what suits you.</Txt>
        </View>
      </Page>
    );
  }
  const left = plan.total - entries.length;
  const change = <Button compact kind="soft" label="Edit workout" onPress={() => go('edit')} testID="ready-edit" />;
  return (
    <>
      <Page testID="ready" foot={(
        <View style={[s.pair, large && s.stacked]}>
          {active ? <Button grow={!large} icon="play" label="Pick up where you left off" onPress={start} testID="ready-resume" /> : (
            <>
              <Button grow={!large} label="Start workout" text={large ? 'Start' : undefined} onPress={start} testID="ready-start" style={s.start} />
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
        <ExerciseList started={!!active} skipped={active ? skippedIn(active) : undefined} moves={plan.moves} unit={profile.unit} done={id => entries.filter(entry => entry.moveId === id).length} />
        {!active && large && change}
        {!active && <Snacks />}
        <FigureCredit />
      </Page>
      {another && <Settling />}
    </>
  );
}

const s = StyleSheet.create({
  pair: { flexDirection: 'row', gap: p.space.s, alignItems: 'center' },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  strong: { fontFamily: p.theme.bold },
  words: { gap: p.space.xs, paddingTop: p.space.m },
  more: { alignSelf: 'flex-start', marginTop: p.space.s },
  start: { paddingHorizontal: p.space.m },
});
