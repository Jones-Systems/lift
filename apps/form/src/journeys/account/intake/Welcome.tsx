import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { guides } from '../../catalog';
import { Player } from '../../shared/Player';
import { Appearance } from '../../shared/ui';
import { Quantity } from '../../wheel';
import type { Direction } from '../../port';
import { intake } from './controls';
import { Scene } from './Scenery';
import { palettes as shared } from '../../shared/tokens';
import { palettes, sheets } from './tokens';

function Practice({ variant, close }: { variant: Direction; close: () => void }) {
  const s = sheets[variant];
  const { Screen, Nav, Gutter, Title, PlainAction, PrimaryAction } = intake[variant];
  const reduced = useReduceMotion();
  const harbor = variant === 'harbor';
  const [play, setPlay] = useState(false);
  const [low, setLow] = useState(false);
  const [reps, setReps] = useState(1);
  const [confirmed, setConfirmed] = useState(false);

  return (
    <Screen testID="intake-practice" nav={<Nav back="Sign in" onBack={close} />}>
      <Gutter style={s.space}>
        <Text style={s.step}>Practice only</Text>
        <Title text="Bodyweight squat" />
        <Text style={s.body}>Watch the movement and try logging a set. You can stay seated.</Text>
      </Gutter>
      {harbor ? <Appearance value={{ variant, large: false }}>
        <Gutter style={s.block}><Player quiet={reduced} guide={guides['bodyweight-squat']} compact="compact" /></Gutter>
      </Appearance> : <Scene practice playing={!reduced && play} phase={reduced ? (low ? 0.5 : 0) : undefined} />}
      <Gutter style={s.block}>
        <Text style={s.body}>The hips move back as the knees bend. Standing tall again completes one rep.</Text>
        {harbor ? null : reduced ? <PlainAction label={low ? 'Show standing position' : 'Show squat position'} onPress={() => setLow(!low)} />
          : <PlainAction label={play ? 'Pause movement' : 'Play movement'} onPress={() => setPlay(!play)} />}
        {confirmed ? (
          <View style={s.panel} accessibilityLiveRegion="polite" testID="practice-receipt">
            <Text style={s.subhead}>{`One practice set · ${reps} ${reps === 1 ? 'rep' : 'reps'}`}</Text>
            <Text style={s.body}>Nothing was added to your account or workout history.</Text>
            <PlainAction label="Edit reps" onPress={() => setConfirmed(false)} />
          </View>
        ) : (
          <>
            <View style={s.space}>
              <Text style={s.label}>Repetitions</Text>
              <Quantity variant={variant} kind="reps" unit="kg" value={reps} onChange={setReps}
                {...(harbor ? { accent: palettes.harbor.action, ink: palettes.harbor.ink, surface: shared.harbor.light } : null)} />
              <Text style={s.meta}>{harbor ? 'Tap the number to scroll to a value or type it in. Nothing here is saved.'
                : 'Tap the number to spin the wheel or type. This practice set stays here.'}</Text>
            </View>
            <PrimaryAction label="Log practice set" captureId="practice-log" onPress={() => { setPlay(false); setConfirmed(true); }} />
          </>
        )}
        {confirmed ? <PrimaryAction label="Return to sign in" onPress={close} /> : <PlainAction label="Skip practice" onPress={close} />}
      </Gutter>
    </Screen>
  );
}

export function Welcome({ variant, children, busy }: { variant: Direction; children: ReactNode; busy: boolean }) {
  const [practice, setPractice] = useState(false);
  const { Screen, Nav, Gutter, Title, Subtitle, PlainAction } = intake[variant];
  const s = sheets[variant];
  const harbor = variant === 'harbor';
  if (practice) return <Practice variant={variant} close={() => setPractice(false)} />;
  return (
    <Screen testID="screen-sign-in" nav={<Nav />}>
      <Gutter>
        <Title display text={harbor ? 'Strength for everyday life.' : 'Stronger, set by set.'} testID="a-signin-title" />
        <Subtitle text={harbor ? 'Follow each movement at your own pace. Sign in to keep your plans and sets together.'
          : 'Follow a movement, log your reps and pick up where you left off.'} />
      </Gutter>
      {!harbor && <Scene phase={0.44} />}
      <Gutter style={[s.space, harbor && s.first]}>
        {children}
        <PlainAction label="Try a practice set" captureId="intake-try" disabled={busy} onPress={() => setPractice(true)} />
        <Text style={[s.meta, s.center]}>Practice stays on this screen. Sign in to save workouts.</Text>
      </Gutter>
    </Screen>
  );
}
