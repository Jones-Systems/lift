import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { WelcomeProps } from '../contract';
import { Action } from '../kit';
import { useStudioFontScale } from '../typeScale';
import { Link, Mark, s, theme, usePage } from './common';
import { Scene } from './Scene';

export function Welcome({ reduced, onStart, onSignIn, onQuick }: WelcomeProps) {
  const { compact, narrow, gutter, width, height, measure } = usePage();
  const fontScale = useStudioFontScale();
  const large = fontScale > 1.25;
  const titleSize = Math.floor(Math.min(42, (width - gutter * 2) / (4.7 * fontScale)));
  const sceneHeight = Math.round(Math.min(width * 0.78, height * (large ? 0.28 : compact ? 0.36 : 0.44)));
  return (
    <ScrollView style={s.page} onLayout={measure} contentContainerStyle={s.content}>
      <View style={[s.header, large && styles.wrap, { marginHorizontal: gutter }]}>
        <View style={s.brand}>
          <Mark />
          <Text style={[s.brandText, large && styles.smallBrand]}>Form</Text>
        </View>
        <Link label="Sign in" onPress={onSignIn} testID="dawn-sign-in" />
      </View>
      <View style={styles.picture}>
        <Scene kind="welcome" height={sceneHeight} reduced={reduced} />
      </View>
      <View style={[styles.copy, { paddingHorizontal: gutter }]}>
        <Text accessibilityRole="header"
          style={[s.heading, styles.title, (compact || narrow) && styles.shortTitle,
            large && { fontSize: titleSize, lineHeight: titleSize + 4, letterSpacing: -1 }]}>
          {'Step onto\nthe mat.'}
        </Text>
        <Text style={s.lead}>Build a strength plan around your week. Get guidance for every set.</Text>
      </View>
      <View style={[styles.actions, { paddingHorizontal: gutter, paddingTop: compact || large ? 16 : 28 }]}>
        <Action theme={theme} label="Get started" onPress={onStart} testID="dawn-start" />
        <Link icon="circle-play" label="Try a quick demo" onPress={onQuick} testID="dawn-quick" />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexWrap: 'wrap' },
  picture: { flexGrow: 1, justifyContent: 'center', paddingVertical: 8 },
  copy: { gap: 12, justifyContent: 'center' },
  smallBrand: { fontSize: 25, lineHeight: 31 },
  title: { fontSize: 60, lineHeight: 64, letterSpacing: -2.2 },
  shortTitle: { fontSize: 49, lineHeight: 51, letterSpacing: -1.8 },
  actions: { gap: 4 },
});
