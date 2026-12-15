import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ScreenHead as OriginalHead } from '../../../features/onboarding/v3/controls';
import { Gutter } from '../../../features/shared/ui';
import { maxMultiplier, useTextScale } from '../../../variants/a/theme';
import { useLiveDesign } from '../context';

export function ScreenHead(props: ComponentProps<typeof OriginalHead> & { welcome?: boolean; aside?: ReactNode }) {
  const design = useLiveDesign();
  const { width } = useWindowDimensions();
  const { large, fontScale } = useTextScale();
  if (!design) return <OriginalHead {...props} />;
  const { title, titleTestID, titleRef, eyebrow, sub, display, welcome, aside } = props;
  const { theme } = design;
  const pace = theme.id === 'pace';
  const grove = theme.id === 'grove';
  const center = grove && s.center;
  const small = large || width < 365;
  const dawnWelcome = welcome && theme.id === 'dawn';
  const welcomeSize = small ? 40 : pace ? 58 : grove ? 48 : 60;
  const fontSize = welcome ? welcomeSize : small ? 30 : display ? 38 : 34;
  const subtitle = sub && <Text style={[s.body, welcome && s.intro, center, { color: theme.muted, fontFamily: theme.body }]}>{sub}</Text>;
  return (
    <Gutter style={[s.head, !!aside && s.withAside]}>
      {eyebrow && <Text style={[s.eyebrow, center, { fontFamily: theme.bold, color: theme.accent }]}>{eyebrow}</Text>}
      <Text ref={titleRef} testID={titleTestID ?? 'a-question'} accessibilityRole="header"
        accessibilityLabel={dawnWelcome ? title : undefined}
        maxFontSizeMultiplier={maxMultiplier(display ? 'display' : 'pageTitle')}
        style={[center, {
          fontFamily: theme.display, color: theme.ink, fontSize, lineHeight: fontSize + (dawnWelcome ? 4 : 5),
          letterSpacing: dawnWelcome && !small ? -2.2 : -fontSize * (pace ? 0.042 : 0.03),
        }]}>
        {welcome && pace ? <>Strength,{'\n'}<Text style={{ color: theme.action }}>set by set.</Text></>
          : welcome && grove ? 'Grow stronger at your pace.'
          : dawnWelcome && fontScale <= 1.2 ? 'Step onto\nthe mat.' : title}
      </Text>
      {aside ? <View style={[s.instruction, grove && s.centerRow]}>{subtitle}{aside}</View> : subtitle}
    </Gutter>
  );
}

const s = StyleSheet.create({
  head: { paddingTop: v3.space.s10, paddingBottom: v3.space.s18, gap: v3.space.s10 },
  withAside: { paddingTop: v3.space.s8, paddingBottom: v3.space.s12, gap: v3.space.s8 },
  instruction: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: v3.space.s16, rowGap: v3.space.s4 },
  centerRow: { justifyContent: 'center' },
  center: { textAlign: 'center' },
  eyebrow: { fontSize: v3.typeSize.pt15, lineHeight: v3.leading.pt20 },
  body: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt23 },
  intro: { fontSize: v3.typeSize.pt19, lineHeight: v3.leading.pt26 },
});
