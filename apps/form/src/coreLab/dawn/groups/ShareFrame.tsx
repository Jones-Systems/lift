// The page around a choice: a short headline, the choice itself, and one docked button that says what it will do.
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { IconName } from '../../../features/shared/icons';
import type { Theme } from '../../contract';
import { s } from '../../groups/ui';
import { Action, Back, DockEdge, useScrollEdge } from '../../kit';
import { useStudioFontScale } from '../../typeScale';
import { Words } from './lettering';
import { shareArt as art } from './workout.tokens';

export function useSharePage() {
  const { width, height } = useWindowDimensions();
  const large = useStudioFontScale() > 1.3;
  return { inset: width < 365 || large ? 16 : 24, large, short: height < 640, height };
}

export function ShareFrame({ theme, back, backLabel, title, children, button, icon, onPress, note, extra, testID }: {
  theme: Theme; back(): void; backLabel?: string; title?: string; children: ReactNode;
  button: string; icon?: IconName; onPress(): void; note?: string; extra?: ReactNode; testID: string;
}) {
  const edge = useScrollEdge(testID);
  const { inset, short } = useSharePage();
  return (
    <View style={s.fill} testID={testID}>
      <View style={{ paddingHorizontal: inset }}><Back theme={theme} label={backLabel} onPress={back} /></View>
      <ScrollView key={testID} style={s.fill} keyboardShouldPersistTaps="handled" {...edge.scrollProps}>
        <View style={[styles.page, { paddingHorizontal: inset }, short && styles.short]}>
          {!!title && <Words theme={theme} role="title" style={styles.headline}>{title}</Words>}
          {children}
        </View>
      </ScrollView>
      <View>
        <DockEdge theme={theme} beneath={edge.beneath} />
        <View style={[styles.dock, { paddingHorizontal: inset }]}>
          <Action theme={theme} label={button} icon={icon} onPress={onPress} testID={`${testID}-confirm`} />
          {extra}
          {!!note && <Words theme={theme} role="note" color={theme.muted} style={styles.note}>{note}</Words>}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: art.block, paddingBottom: art.block },
  short: { gap: art.gap },
  headline: { fontSize: art.headline, lineHeight: art.headlineLead, letterSpacing: art.headlineTrack },
  dock: { paddingTop: art.dockTop, paddingBottom: art.dockBottom, gap: art.dockTop },
  note: { textAlign: 'center' },
});
