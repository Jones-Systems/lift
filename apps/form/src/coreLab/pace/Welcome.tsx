import { tokens as v3 } from '../../features/shared/editions.tokens';
import { StyleSheet, Text, View } from 'react-native';
import type { WelcomeProps } from '../contract';
import { useStudioFontScale } from '../typeScale';
import { Link, Masthead, Page, Primary, gutter, print, theme, useColumn } from './print';
import { Scene } from './Scene';

export function Welcome({ reduced, onStart, onQuick, onSignIn }: WelcomeProps) {
  const { width, height, onLayout } = useColumn();
  const fontScale = useStudioFontScale();
  const large = fontScale > 1.2;
  const size = Math.floor(Math.min(70, (width - gutter * 2) / Math.max(5.35, 5.2 * fontScale)));
  const stage = Math.round(Math.min(344, width * 0.8, height * (large ? 0.28 : 0.42)));
  const paired = width >= 380 && !large;
  return (
    <Page onLayout={onLayout}>
      <View style={print.masthead}>
        <Masthead title="Form" />
        <Link label="Sign in" onPress={onSignIn} testID="pace-sign-in" />
      </View>
      <View style={s.poster}>
        <Scene kind="welcome" height={stage} reduced={reduced} />
        <View style={[print.inset, s.copy]}>
          <Text accessibilityRole="header"
            style={[s.headline, { fontSize: size, lineHeight: size + 4, letterSpacing: -size * 0.045 }]}>
            Strength,{'\n'}<Text style={s.emphasis}>set by set.</Text>
          </Text>
          <Text style={print.body}>
            Pick the days you can train. Form builds a plan that fits your week.
          </Text>
        </View>
      </View>
      <View style={[print.inset, s.actions, paired && s.paired]}>
        <View style={paired && s.fill}>
          <Primary label="Get started" onPress={onStart} testID="pace-start" />
        </View>
        <Link label="Quick demo" icon="circle-play" onPress={onQuick} testID="pace-quick" />
      </View>
    </Page>
  );
}

const s = StyleSheet.create({
  poster: { flexGrow: 1, justifyContent: 'space-evenly', gap: v3.space.s16, paddingTop: v3.space.s12, paddingBottom: v3.space.s24 },
  copy: { gap: v3.space.s16 },
  headline: { color: theme.ink, fontFamily: theme.display },
  emphasis: { color: theme.action },
  actions: { gap: v3.space.s8 },
  paired: { flexDirection: 'row', gap: v3.space.s20, alignItems: 'center' },
  fill: { flex: 1 },
});
