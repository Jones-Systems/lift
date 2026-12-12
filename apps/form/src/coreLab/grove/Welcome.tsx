import { tokens as v3 } from '../../features/shared/editions.tokens';
import { StyleSheet, Text, View } from 'react-native';
import type { WelcomeProps } from '../contract';
import { Action, Type } from '../kit';
import { useStudioFontScale } from '../typeScale';
import { Link, Masthead, Page, styles, usePage } from './elements';
import { Scene } from './Scene';
import { theme } from './theme';

export function Welcome({ reduced, onStart, onQuick, onSignIn }: WelcomeProps) {
  const { onLayout, height, width, compact, gutter } = usePage();
  const fontScale = useStudioFontScale();
  const large = fontScale > 1.3;
  const fontSize = Math.round(Math.min(54, width * (large ? 0.1 : 0.124), (width - 24) / (4.8 * fontScale)));
  const landscape = Math.round(Math.min(width * 0.9, height * (large ? 0.28 : compact ? 0.36 : 0.455),
    Math.max(160, height - 304 - fontSize * 2.1)));
  const inset = { paddingHorizontal: large ? 16 : gutter };
  return (
    <Page onLayout={onLayout}>
      <View style={inset}>
        <Masthead title="Form">
          <Link label="Sign in" onPress={onSignIn} />
        </Masthead>
      </View>
      <View style={[s.poster, { paddingTop: compact || large ? 8 : 20 }]}>
        <Text accessibilityRole="header"
          style={[s.heading, { fontSize, lineHeight: Math.round(fontSize * 1.05) }]}>
          Grow stronger{'\n'}at your pace.
        </Text>
        <Scene kind="welcome" height={landscape} reduced={reduced} />
        <View style={inset}>
          <Type theme={theme} style={s.lead}>
            Build a strength plan with the time and equipment you have.
          </Type>
        </View>
      </View>
      <View style={[inset, { paddingTop: compact || large ? 16 : 24 }]}>
        <Action theme={theme} label="Get started" onPress={onStart} testID="grove-start" />
        <View style={styles.actions}><Link label="Try a quick demo" icon="circle-play" onPress={onQuick} /></View>
      </View>
    </Page>
  );
}

const s = StyleSheet.create({
  poster: { flexGrow: 1, justifyContent: 'space-evenly', gap: v3.space.s4 },
  heading: { fontFamily: theme.display, color: theme.ink, letterSpacing: v3.tracking.tight180, textAlign: 'center', paddingHorizontal: v3.space.s12 },
  lead: { fontSize: v3.typeSize.pt19, lineHeight: v3.leading.pt26, textAlign: 'center', color: theme.ink },
});
