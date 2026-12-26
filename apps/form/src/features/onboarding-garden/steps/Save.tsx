// Keeping the garden. The account comes last, says what it does, and can wait. Nothing sensitive is kept without a tick.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PartMark } from '../garden/FlowerMark';
import { careList, REMINDERS } from '../model';
import { space } from '../tokens';
import { ActButton, QuietButton, Seed, Txt, useGardenUi } from '../ui';
import { EarthLabel, Question, Stack } from './shared';
import type { StepProps, StepView } from './types';

function Sky({ why, session }: StepProps) {
  return (
    <Question title={session.bloomed ? 'Your first flower is open. Keep it?' : 'Keep your garden'} lead="Until you save, your answers stay on this phone." whyLabel="What saving does" onWhy={() => why('save')} />
  );
}

function Earth({ answers, update }: StepProps) {
  const { clear } = useGardenUi();
  const [keep, setKeep] = useState(false);
  return (
    <Stack>
      <EarthLabel>A quiet reminder on training days?</EarthLabel>
      <View style={s.scatter} accessibilityRole="radiogroup">
        {REMINDERS.map((option, i) => (
          <Seed key={option.id} compact index={i} title={option.title} chosen={answers.reminder === option.id} testID={`garden-reminder-${option.id}`}
            mark={option.id === 'none' ? undefined : <PartMark part={option.id === 'morning' ? 'robin' : 'fireflies'} size={26} clear={clear} />}
            onPress={() => update({ reminder: option.id })} />
        ))}
      </View>
      {answers.care.length ? (
        <Seed kind="checkbox" index={4} title={`Save my note about my ${careList(answers)}`} detail="Left out unless you tick this. Your plan stays the same either way."
          chosen={keep} onPress={() => setKeep((on) => !on)} testID="garden-consent-care" />
      ) : null}
    </Stack>
  );
}

function Footer({ startOver }: StepProps) {
  const [said, setSaid] = useState<string | null>(null);
  return (
    <View style={s.foot}>
      {said ? <Txt role="small" tone="earth" accessibilityLiveRegion="polite" testID="garden-save-said">{`${said} This is a preview, so nothing is created.`}</Txt> : null}
      <ActButton label="Continue with Apple" icon="lock-keyhole" onPress={() => setSaid('Sign in with Apple would open here.')} testID="garden-apple" />
      <View style={s.row}>
        <QuietButton label="Use email" icon="mail" style={s.fill} onPress={() => setSaid('Email sign-up would open here.')} testID="garden-email" />
        <QuietButton label="Not now" style={s.fill} onPress={() => setSaid('Your garden would be waiting on Today. You can save it from Settings.')} testID="garden-later" />
      </View>
      {said ? <QuietButton plain label="Start again from bare ground" onPress={startOver} testID="garden-start-over" /> : null}
    </View>
  );
}

export const save: StepView = { Sky, Earth, Footer };

const s = StyleSheet.create({
  fill: { flex: 1 },
  scatter: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  row: { flexDirection: 'row', gap: space.s10 },
  foot: { gap: space.s10 },
});
