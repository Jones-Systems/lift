// The one place everything about a report lives: a tray at the foot of the screen, like Coach. It goes down to show what is under it.
import { useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, ScrollView, View, useWindowDimensions } from 'react-native';
import { L } from '../../../variants/a/theme';
import { IconButton, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useKeyboard } from './page';
import { sizes } from './tokens';

export function Tray({ title, sub, note, side, children, footer, low, full, half, onLower, onRaise, onClose, onHeight, waiting, testID }: {
  title: string; sub?: string; /** Shown under the title while the tray is down. */ note?: ReactNode; /** A small control beside Close. */ side?: ReactNode; children?: ReactNode; /** Always in view. */ footer?: ReactNode; /** Down: only its first line shows. */ low?: boolean; /** May take nearly the whole screen. */ full?: boolean; /** Leaves the picture in view above it. */ half?: boolean;
  onLower?: () => void; onRaise?: () => void; onClose?: () => void; onHeight: (height: number) => void; /** Only says to wait: nothing in it to use or to move to. */ waiting?: boolean; testID: string;
}) {
  const styles = useStyles(), { roomy, short } = useLook(), { height } = useWindowDimensions(), keys = useKeyboard(), [pull] = useState(() => new Animated.Value(0)), ways = useRef({ onLower, onRaise }); ways.current = { onLower, onRaise };
  const settle = () => Animated.timing(pull, { toValue: 0, duration: 160, useNativeDriver: false }).start();
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx), onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => pull.setValue(Math.max(-space.s24, g.dy)), onPanResponderTerminate: settle,
    onPanResponderRelease: (_, g) => { settle(); if (g.dy > sizes.drag) ways.current.onLower?.(); else if (g.dy < -sizes.drag) ways.current.onRaise?.(); },
  })).current;
  const move = low ? onRaise : onLower, most = Math.round((height - keys) * (full && (short || roomy || keys) ? 1 : half ? sizes.half : sizes.most)) - (full && (short || roomy || keys) ? sizes.band : 0);
  return <Animated.View testID={testID} role={waiting ? 'status' : 'dialog'} aria-modal={waiting ? undefined : true} aria-label={`Report a problem. ${title}. ${sub ?? ''}`} onLayout={(e) => onHeight(Math.round(e.nativeEvent.layout.height))} style={[styles.tray, { maxHeight: most, bottom: keys, paddingBottom: keys ? space.s8 : L.viewport.safeBottom, transform: [{ translateY: pull }] }]}>
    <View {...pan.panHandlers}>
      {onLower || onRaise ? <Tap testID="tray-move" label={low ? 'Show the whole tray' : 'Lower the tray, to see what is under it'} onPress={move} disabled={!move} style={styles.grab}><View style={styles.grabLine} /></Tap> : <View style={styles.noGrab} />}
      <View style={styles.head}><View testID={waiting ? undefined : 'tray-title'} tabIndex={waiting ? undefined : -1} style={styles.title}><Txt role={low || short || roomy ? 'bodyStrong' : 'sectionTitle'} accessibilityRole="header">{title}</Txt>{low && note ? note : sub && !(short && (low || roomy)) ? <Txt role="caption" tone="soft">{sub}</Txt> : null}</View>{low && onRaise ? <IconButton bare icon="chevron-up" testID="tray-up" label="Show the whole tray" onPress={onRaise} /> : side}{onClose ? <IconButton icon="x" label="Close the report" testID="tray-close" onPress={onClose} /> : null}</View>
    </View>
    {low ? null : <>{children ? <ScrollView testID="tray-scroll" keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.body}>{children}</ScrollView> : null}{footer ? <View style={styles.footer}>{footer}</View> : null}</>}
  </Animated.View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  tray: { position: 'absolute', left: 0, right: 0, backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, borderTopWidth: size.line, borderColor: c.line, shadowColor: c.ink, ...sizes.lifted },
  grab: { ...sizes.grab, alignItems: 'center', justifyContent: 'center' }, grabLine: { ...sizes.grabLine, backgroundColor: c.soft }, noGrab: { height: space.s12 },
  head: { flexDirection: 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s8, paddingLeft: size.gutter, paddingRight: space.s12, paddingBottom: space.s8, minHeight: size.target }, title: { flex: 1, minWidth: 0, outlineStyle: 'none' as never },
  scroll: { flexGrow: 0, flexShrink: 1 }, body: { paddingHorizontal: size.gutter, paddingBottom: space.s12, gap: space.s12 }, footer: { paddingHorizontal: size.gutter, paddingTop: space.s8, paddingBottom: space.s8, gap: space.s8 },
}));
