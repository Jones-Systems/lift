// Bottom sheet for the precision controls (weight wheel, reschedule). A scrim, a grabber, a title row with a
// 44 pt close target, a scrolling body and a footer that always clears the home indicator. Entrance is a short
// spring up from below; Reduce Motion fades only. The sheet never covers the status bar area: it stops `topReserve`
// below the top safe area, and its body scrolls at large text sizes instead of clipping. At large text the subtitle
// scrolls with the body, and on short windows (below `stickyFooterMinHeight`) the footer does too, so the choices
// keep most of the sheet instead of a tall pinned header and footer.
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../icons';
import { motionEasing, springConfig } from '../motion';
import { light } from '../tokens';
import { CText, useControls } from './skin';
import { controlLayout as L, controlMotion, hairline, space } from './tokens';

export type ControlSheetProps = {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  testID?: string;
  /** Renders in place (absolute fill of the nearest positioned parent) instead of a native Modal. */
  inline?: boolean;
};

export function ControlSheet({ visible, title, subtitle, onClose, children, footer, testID, inline }: ControlSheetProps) {
  if (!visible) return null;
  const body = <SheetBody title={title} subtitle={subtitle} onClose={onClose} footer={footer} testID={testID}>{children}</SheetBody>;
  if (inline) return <View style={StyleSheet.absoluteFill}>{body}</View>;
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {body}
    </Modal>
  );
}

function SheetBody({ title, subtitle, onClose, footer, testID, children }: Omit<ControlSheetProps, 'visible' | 'inline'>) {
  const { skin, reduceMotion, large } = useControls();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const progress = useSharedValue(0);
  const shade = useSharedValue(0);
  useEffect(() => {
    const fade = { duration: reduceMotion ? controlMotion.reduced : controlMotion.sheet, easing: motionEasing.out };
    shade.value = withTiming(1, fade);
    progress.value = reduceMotion ? withTiming(1, fade) : withSpring(1, springConfig('sheet', false));
  }, [progress, shade, reduceMotion]);
  const scrim = useAnimatedStyle(() => ({ opacity: shade.value }));
  const panel = useAnimatedStyle(() => ({
    opacity: reduceMotion ? progress.value : 1,
    transform: [{ translateY: reduceMotion ? 0 : (1 - progress.value) * controlMotion.sheetRise }],
  }));
  const maxHeight = Math.max(L.sheet.topReserve * 4, height - insets.top - L.sheet.topReserve);
  const subtitleInBody = large && !!subtitle;
  const footerInBody = large && !!footer && height < L.sheet.stickyFooterMinHeight;
  const footerPad = insets.bottom + L.sheet.paddingBottom;
  // A hairline under the title appears once the body scrolls, so clipped rows read as passing under the header.
  const [scrolled, setScrolled] = useState(false);
  return (
    <View style={s.root} testID={testID}>
      <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: skin.color.scrim }, scrim]}>
        <Pressable style={s.fill} accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} />
      </Reanimated.View>
      <Reanimated.View
        accessibilityViewIsModal
        style={[
          s.panel,
          {
            maxHeight,
            backgroundColor: skin.color.surface,
            borderTopLeftRadius: skin.radius.sheet,
            borderTopRightRadius: skin.radius.sheet,
            borderColor: skin.color.line,
          },
          panel,
        ]}
      >
        <View style={s.grabberRow}>
          <View style={[s.grabber, { backgroundColor: skin.color.line }]} />
        </View>
        <View style={[s.header, { borderBottomColor: scrolled ? skin.color.line : skin.color.transparent }]}>
          <View style={s.headerText}>
            <CText role="title" accessibilityRole="header">{title}</CText>
            {subtitle && !subtitleInBody ? <CText role="meta" tone="secondary">{subtitle}</CText> : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Close ${title}`} onPress={onClose} hitSlop={space.s8}
            testID={testID ? `${testID}-close` : undefined}
            style={({ pressed }) => [s.close, { borderRadius: skin.radius.small, backgroundColor: pressed ? skin.color.selection : skin.color.sunken }]}>
            <Icon name="x" size="nav" color={skin.color.ink} />
          </Pressable>
        </View>
        <ScrollView testID={testID ? `${testID}-body` : undefined} style={s.scroll} contentContainerStyle={[s.content, subtitleInBody && s.contentAfterSubtitle, footerInBody && { paddingBottom: footerPad }]}
          keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} scrollEventThrottle={16}
          onScroll={(event) => { const next = event.nativeEvent.contentOffset.y > 0; if (next !== scrolled) setScrolled(next); }}>
          {subtitleInBody ? <CText role="meta" tone="secondary">{subtitle}</CText> : null}
          {children}
          {footerInBody ? <View style={[s.footerInBody, { borderTopColor: skin.color.line }]}>{footer}</View> : null}
        </ScrollView>
        {footer && !footerInBody ? (
          <View style={[s.footer, { paddingBottom: footerPad, borderTopColor: skin.color.line }]}>{footer}</View>
        ) : footerInBody ? null : (
          <View style={{ height: footerPad }} />
        )}
      </Reanimated.View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  fill: { flex: 1 },
  panel: {
    width: '100%',
    maxWidth: L.sheet.maxWidth,
    alignSelf: 'center',
    borderWidth: hairline,
    borderBottomWidth: 0,
    overflow: 'hidden',
    boxShadow: light.elevation.sheet,
  },
  grabberRow: { alignItems: 'center', paddingTop: L.sheet.paddingTop },
  grabber: { width: L.sheet.handleWidth, height: L.sheet.handleHeight, borderRadius: L.sheet.handleHeight },
  header: {
    flexDirection: 'row', alignItems: 'flex-start', gap: space.s12, paddingHorizontal: L.sheet.paddingX, paddingTop: space.s12,
    paddingBottom: space.s8, borderBottomWidth: hairline,
  },
  headerText: { flex: 1, gap: space.s2 },
  close: { width: L.target, height: L.target, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0 },
  content: { paddingHorizontal: L.sheet.paddingX, paddingTop: space.s8, paddingBottom: space.s16, gap: L.sheet.gap },
  contentAfterSubtitle: { paddingTop: 0 },
  footer: { paddingHorizontal: L.sheet.paddingX, paddingTop: space.s12, borderTopWidth: hairline },
  footerInBody: { paddingTop: space.s16, borderTopWidth: hairline },
});
