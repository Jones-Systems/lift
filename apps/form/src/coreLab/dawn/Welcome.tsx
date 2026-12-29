import { StyleSheet, View, useWindowDimensions } from 'react-native';
import type { WelcomeProps } from '../contract';
import { BodyCredit, Turnable } from './journey/Turnable';
import { DawnScroll, Rise } from './journey/motion';
import { Button, d, Txt, useGutter, useLarge } from './journey/ui';

/** The first page a new person sees. It stands on the same full-screen color as the rest of the app. */
export function Welcome({ reduced, onStart, onSignIn, onQuick }: WelcomeProps) {
  const gutter = useGutter();
  const large = useLarge();
  const { height } = useWindowDimensions();
  const shown = !large || height >= 700;
  return (
    <View style={s.page}>
      <DawnScroll contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        <View style={s.top}>
          <Txt role="title">Form</Txt>
          <Button label="Sign in" kind="plain" onPress={onSignIn} testID="dawn-sign-in" />
        </View>
        {shown && (
          <View style={[s.person, { minHeight: height * (large ? d.welcome.large : height < 700 ? d.welcome.small : d.welcome.person) }]}>
            <Turnable move={{ movement: 'squat', id: 'squat', name: 'Squat' }} playing={!reduced} rounds={6} hint={false} label="A person doing a slow squat" />
          </View>
        )}
        <Rise style={s.words}><View style={s.copy}>
          <Txt role={large ? 'big' : 'huge'} header>Strength that fits your week.</Txt>
          <Txt role={large ? 'body' : 'lead'} tone="muted">A plan built around your time, your equipment and how you feel, with clear guidance for every set.</Txt>
        </View></Rise>
        {shown && <BodyCredit />}
      </DawnScroll>
      <View style={[s.dock, { paddingHorizontal: gutter }]}>
        <Button label="Get started" onPress={onStart} testID="dawn-start" />
        <Button label="Try a quick demo" icon="circle-play" kind="plain" onPress={onQuick} testID="dawn-quick" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: d.touch + d.gap.md },
  person: { flexGrow: 1 },
  words: { paddingTop: d.gap.lg, paddingBottom: d.gap.sm },
  copy: { gap: d.gap.md },
  dock: { paddingVertical: d.gap.sm, gap: d.gap.xs },
});
