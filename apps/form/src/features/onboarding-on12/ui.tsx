// The small parts every screen of ON12 is made of. Colours come from the ground the screen stands on; sizes from the look.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Animated, Easing, Linking, Modal, Platform, Pressable, ScrollView, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../shared/icons';
import { SOURCES, type SourceId } from './sources';
import { CLEAR_TONES, K, T, TONES, TYPE, sp, st, type Face, type GroundId, type Tone, type TypeRole } from './tokens';

export type Setting = { tone: Tone; ground: GroundId; face: Face; scale: number; large: boolean; still: boolean; clear: boolean; short: boolean; narrow: boolean };
export const SettingContext = createContext<Setting | null>(null);
export function useSetting(): Setting { const s = useContext(SettingContext); if (!s) throw new Error('ON12 parts need a setting'); return s; }

export function Txt({ role = 'body', tone = 'ink', color, strong, children, style, header, center, live, testID, lines }: {
  role?: TypeRole; tone?: 'ink' | 'soft' | 'action'; color?: string; strong?: boolean; children: ReactNode; style?: StyleProp<TextStyle>; header?: boolean; center?: boolean; live?: boolean; testID?: string; lines?: number;
}) {
  const { tone: c, face, scale, large, short } = useSetting(), [size, line] = TYPE[role === 'display' && short ? 'displayShort' : role], head = role === 'display' || role === 'title';
  // Headings are already large, so the largest text setting raises them less than the words people read.
  const k = head && large ? Math.min(scale, 1.4) : scale;
  return (
    <Text testID={testID} accessibilityRole={header ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} numberOfLines={lines} maxFontSizeMultiplier={2}
      style={[{ fontSize: size * k, lineHeight: line * k, color: color ?? (tone === 'soft' ? c.soft : tone === 'action' ? c.action : c.ink), fontFamily: head ? face.head : strong || role === 'strong' ? face.strong : face.body, letterSpacing: head ? face.headTrack : undefined }, center && st.center2, style]}>
      {children}
    </Text>
  );
}

export function Button({ label, onPress, disabled, icon, quiet, testID, hint }: { label: string; onPress: () => void; disabled?: boolean; icon?: IconName; quiet?: boolean; testID?: string; hint?: string }) {
  const { tone: c } = useSetting(), ink = quiet ? c.ink : disabled ? c.soft : c.onAction;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} aria-disabled={Boolean(disabled)} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [quiet ? st.quiet : st.button, { backgroundColor: quiet ? (pressed ? c.press : undefined) : disabled ? c.chosenSoft : pressed ? c.actionPressed : c.action }]}>
      <Txt role="strong" color={ink} center style={quiet ? st.under : undefined}>{label}</Txt>
      {icon ? <Icon name={icon} size="inline" color={ink} /> : null}
    </Pressable>
  );
}

/** One answer of several. The chosen one fills; its reason opens right under it, so the answer explains itself where it was given. */
export function Choice({ title, sub, on, onPress, testID, children, multi }: { title: string; sub?: string; on: boolean; onPress: () => void; testID: string; children?: ReactNode; multi?: boolean }) {
  const { tone: c, still } = useSetting();
  return (
    <View style={[st.move, st.edged, { backgroundColor: on ? c.chosen : c.rest, borderColor: c.line }]}>
      <Pressable testID={testID} accessibilityRole={multi ? 'checkbox' : 'radio'} aria-checked={on} accessibilityLabel={title} onPress={onPress}
        style={({ pressed }) => [st.choice, pressed && !on && { backgroundColor: c.press }]}>
        <View style={st.fill}><Txt role="strong" color={on ? c.onChosen : c.ink}>{title}</Txt>{sub ? <Txt role="small" color={on ? c.onChosen : c.soft}>{sub}</Txt> : null}</View>
        {on ? <Icon name="check" size="inline" color={c.onChosen} /> : null}
      </Pressable>
      {on && children ? <Unfold still={still}>{children}</Unfold> : null}
    </View>
  );
}

/** Opens downward from the thing that was tapped. */
export function Unfold({ children, still }: { children: ReactNode; still: boolean }) {
  // Measured while it takes no room, then opened from the top: it never flashes at full height and falls shut again.
  const [at] = useState(() => new Animated.Value(still ? 1 : 0)), [high, setHigh] = useState(0), measured = high > 0;
  useEffect(() => { if (measured) Animated.timing(at, { toValue: 1, duration: still ? 0 : T.slide, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: false }).start(); }, [at, measured, still]);
  return (
    <Animated.View style={[st.clip, { height: at.interpolate({ inputRange: [0, 1], outputRange: [0, high] }) }]}>
      <View onLayout={(e) => { const h = Math.ceil(e.nativeEvent.layout.height); if (Math.abs(h - high) > 1) setHigh(h); }} style={st.pinned}>{children}</View>
    </Animated.View>
  );
}

export function Chip({ title, on, onPress, testID, multi = true, onWhite }: { title: string; on: boolean; onPress: () => void; testID: string; multi?: boolean; /** Standing on something white already. */ onWhite?: boolean }) {
  const { tone: c } = useSetting();
  return (
    <Pressable testID={testID} accessibilityRole={multi ? 'checkbox' : 'radio'} aria-checked={on} accessibilityLabel={title} onPress={onPress}
      style={({ pressed }) => [st.chip, st.edged, { backgroundColor: on ? c.chosen : pressed ? c.press : onWhite ? c.chosenSoft : c.rest, borderColor: c.line }]}>
      <Txt role="strong" color={on ? c.onChosen : c.ink}>{title}</Txt>
    </Pressable>
  );
}

export function Segments<V extends string | number>({ options, value, onChange, testID, label }: { options: readonly { id: V; title: string; /** Said in full by a screen reader. */ say?: string }[]; value: V | null; onChange: (v: V) => void; testID: string; label: string }) {
  const { tone: c, large, narrow, clear } = useSetting(), tight = options.length > 2 && (narrow || clear);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={large ? st.stack4 : [st.seg, st.edged, { backgroundColor: c.rest, borderColor: c.line }]}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable key={String(o.id)} testID={`${testID}-${o.id}`} accessibilityRole="radio" aria-checked={on} accessibilityLabel={o.say ?? o.title} onPress={() => onChange(o.id)}
            style={({ pressed }) => [large ? st.chip : st.segItem, large && st.edged, { backgroundColor: on ? c.chosen : pressed ? c.press : large ? c.rest : undefined, borderColor: c.line }]}>
            <Txt role={tight ? 'small' : 'strong'} strong color={on ? c.onChosen : c.ink} center>{o.title}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Left and right arrows for something that is dragged. Phones use the reader's own up and down actions. */
export function useArrowKeys(box: RefObject<View | null>, move: (by: 1 | -1) => void) {
  const latest = useRef(move); useEffect(() => { latest.current = move; });
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const el = box.current as unknown as HTMLElement | null; if (!el?.addEventListener) return undefined;
    const key = (e: KeyboardEvent) => { const by = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0; if (by) { e.preventDefault(); latest.current(by); } };
    el.addEventListener('keydown', key); return () => el.removeEventListener('keydown', key);
  }, [box]);
}

/** In a browser: the space bar works every choice, a page reached by keyboard is read from its title, and Undo from what it says. */
export function useKeyboard(screen: string, undone: string | null) {
  const keys = useRef(false), seen = useRef(screen);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const down = (e: KeyboardEvent) => {
      keys.current = true; const el = e.target as HTMLElement | null, role = el?.getAttribute?.('role') ?? '';
      if (e.key === ' ' && el?.getAttribute('data-testid')?.startsWith('on12-') && ['radio', 'checkbox', 'switch'].includes(role)) { e.preventDefault(); el.click(); }
    };
    const point = () => { keys.current = false; };
    document.addEventListener('keydown', down); document.addEventListener('pointerdown', point);
    return () => { document.removeEventListener('keydown', down); document.removeEventListener('pointerdown', point); };
  }, []);
  useEffect(() => {
    const moved = seen.current !== screen; seen.current = screen;
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !keys.current || (!moved && !undone)) return undefined;
    const id = setTimeout(() => {
      const el = document.querySelector<HTMLElement>(moved ? '[data-testid="onboarding-on12"] [role="heading"]' : '[data-testid="on12-caption"]'); if (!el) return;
      el.tabIndex = -1; el.focus({ preventScroll: true });
    }, T.settle);
    return () => clearTimeout(id);
  }, [screen, undone]);
}

/** Small filled question mark. Opens a short explanation. */
export function Help({ onPress, label, testID }: { onPress: () => void; label: string; testID?: string }) {
  const { tone: c, large } = useSetting();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={st.helpHit}>
      {({ pressed }) => <View style={[st.helpDot, large && st.helpDotLarge, { backgroundColor: pressed ? c.press : c.help }]}><Txt role="small" strong color={c.onHelp}>?</Txt></View>}
    </Pressable>
  );
}

export function Title({ children, help, sub }: { children: string; help?: ReactNode; sub?: string }) {
  return (
    <View style={st.stack4}>
      <View style={[st.row, st.top]}><Txt role="title" header style={st.fill}>{children}</Txt>{help}</View>
      {sub ? <Txt tone="soft">{sub}</Txt> : null}
    </View>
  );
}

/** Explanations are always read on the light page, also while the lights are down behind them. */
export function Sheet(props: SheetProps) {
  const setting = useSetting();
  return <SettingContext.Provider value={{ ...setting, ground: 'light', tone: (setting.clear ? CLEAR_TONES : TONES).light }}><SheetBody {...props} /></SettingContext.Provider>;
}
type SheetProps = { open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; testID?: string };
function SheetBody({ open, title, onClose, children, footer, testID }: SheetProps) {
  const { tone: c, still } = useSetting(), insets = useSafeAreaInsets(), [at] = useState(() => new Animated.Value(0)), [kept, setKept] = useState(open);
  useEffect(() => {
    if (open) setKept(true);
    const move = Animated.timing(at, { toValue: open ? 1 : 0, duration: still ? T.calm : T.sheet, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: false });
    move.start(({ finished }) => { if (finished && !open) setKept(false); });
    return () => move.stop();
  }, [open, at, still]);
  if (!open && !kept) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <SheetFrame>
        <Animated.View style={[st.abs, { opacity: at }]}><Pressable focusable={false} aria-hidden accessible={false} onPress={onClose} style={st.scrim} /></Animated.View>
        <Animated.View testID={testID} accessibilityViewIsModal aria-label={title} style={[st.sheet, st.sheetMost, { backgroundColor: c.bottom, opacity: still ? at : 1, transform: still ? [] : [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [K.sheetFrom, 0] }) }] }]}>
          <View style={st.sheetHead}>
            <Txt role="title" header style={[st.fill, st.sheetTitle]}>{title}</Txt>
            <Pressable testID={testID ? `${testID}-close` : undefined} accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={st.iconHit}><Icon name="x" color={c.ink} /></Pressable>
          </View>
          <ScrollView style={st.shrink} contentContainerStyle={[st.sheetBody, !footer && { paddingBottom: insets.bottom + sp.n28 }]}>{children}</ScrollView>
          {footer ? <View style={[st.page, st.stack4, { paddingBottom: insets.bottom + sp.n12 }]}>{footer}</View> : null}
        </Animated.View>
      </SheetFrame>
    </Modal>
  );
}
/** A web modal fills the browser window; this keeps the sheet inside the phone. */
function SheetFrame({ children }: { children: ReactNode }) { return <View style={st.sheetFrame}>{children}</View>; }

/** A finding with its kind of study, its limit and its links. Opens on demand. */
export function SourceRow({ id, open, onToggle, lead, sheet }: { id: SourceId; open: boolean; onToggle: () => void; lead?: string; sheet?: boolean }) {
  const { tone: c, still } = useSetting(), s = SOURCES[id];
  return (
    <View style={[st.move, st.edged, { backgroundColor: sheet ? c.chosenSoft : c.rest, borderColor: c.line }]}>
      <Pressable testID={`on12-source-${id}`} accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${s.title}. ${lead ?? s.finding}`} onPress={onToggle} style={({ pressed }) => [st.moveHead, pressed && { backgroundColor: c.press }]}>
        {lead && open ? <Txt role="strong" style={st.fill}>{s.title}</Txt> : <View style={st.fill}><Txt role="small" tone="soft">{s.title}</Txt><Txt>{lead ?? s.finding}</Txt></View>}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="inline" color={c.soft} />
      </Pressable>
      {open ? <Unfold still={still}><View style={st.moveOpen}>{lead ? <><Txt role="lead">{s.finding}</Txt><View style={st.tight}><Txt role="small" tone="soft">So in your plan</Txt><Txt role="strong">{lead}</Txt></View></> : null}<SourceDetail id={id} /></View></Unfold> : null}
    </View>
  );
}
export function SourceDetail({ id, withFinding }: { id: SourceId; withFinding?: boolean }) {
  const s = SOURCES[id];
  return (
    <View style={st.stack8}>
      {withFinding ? <Txt>{s.finding}</Txt> : null}
      <Txt role="small" tone="soft">{`${s.kind}. ${s.limit}`}</Txt>
      {s.cites.map((x) => <LinkText key={x.url} text={x.text} url={x.url} />)}
    </View>
  );
}
export function LinkText({ text, url }: { text: string; url: string }) {
  const { tone: c } = useSetting();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`Open the source: ${text}`} onPress={() => void Linking.openURL(url)} style={[st.row, st.link]}>
      <Txt role="small" tone="action" style={[st.fill, st.under]}>{text}</Txt><Icon name="arrow-up-right" size="status" color={c.action} />
    </Pressable>
  );
}

export function Notice({ title, children, testID }: { title: string; children: ReactNode; testID?: string }) {
  const { tone: c } = useSetting();
  return <View testID={testID} accessibilityLiveRegion="polite" style={[st.notice, { backgroundColor: c.warn }]}><Txt role="strong" color={c.warnInk}>{title}</Txt>{children}</View>;
}
export type Box = StyleProp<ViewStyle>;
