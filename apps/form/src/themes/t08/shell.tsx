// The notebook around every screen: page scrolling with a remembered place, the drawn tabs, and the slip with news.
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { InViewScroll } from '../core/inview';
import type { FormApp } from '../core/useFormApp';
import type { ScreenId } from '../../types';
import { Tap, Txt, useBox, useMotion } from './base';
import { Doodle, type DoodleName } from './doodles';
import { DECIDED, PencilCircle } from './ink';
import { BrushButton, PaperCard } from './paper';
import { smooth, jitter } from './paths';
import { c, layer, size, sp, time, type PaintName } from './tokens';

export type ScreenProps = { app: FormApp };
type Shell = { /** Room for the status bar and for what sits under the page. */ top: number; bottom: number; /** Scroll places by page name. */ places: Map<string, number>; /** Height of a page's own footer, so a message can sit above it. */ setFoot: (height: number) => void };
export const ShellContext = createContext<Shell>({ top: 0, bottom: 0, places: new Map(), setFoot: () => undefined });
export const useShell = () => useContext(ShellContext);

/** Faint dots across the whole page. */
export function DotGrid() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs><Pattern id="t08-dots" width={22} height={22} patternUnits="userSpaceOnUse"><Circle cx={11} cy={11} r={0.9} fill={c.dot} /></Pattern></Defs>
        <Rect width="100%" height="100%" fill="url(#t08-dots)" />
      </Svg>
    </View>
  );
}

export type PageProps = {
  /** Remembers the scroll place under this name. */
  name: string;
  children: ReactNode;
  /** Stays under the page and above the tabs (and above the keyboard): a composer, a main action. */
  footer?: ReactNode;
  /** False makes the content at least fill the height (`flex: 1` works inside), for a screen meant to need no scrolling. It still scrolls when larger text or a short phone leaves no other way. */
  scroll?: boolean;
  /** Space at the sides; on by default. */
  padded?: boolean;
  /** Changing this scrolls to the end, for a conversation. */
  followEnd?: number | string;
  style?: StyleProp<ViewStyle>;
};
/** Every screen's outermost part. */
export function Page({ name, children, footer, scroll = true, padded = true, followEnd, style }: PageProps) {
  const { top, bottom, places, setFoot } = useShell();
  useEffect(() => () => setFoot(0), [setFoot]);
  const { reduceMotion } = useMotion();
  const view = useRef<ScrollView | null>(null);
  const place = useRef(places.get(name) ?? 0);
  const first = useRef(true);
  const follow = () => { if (followEnd !== undefined) view.current?.scrollToEnd({ animated: !first.current && !reduceMotion }); first.current = false; };
  const inner = [padded ? styles.padded : null, { paddingTop: top + sp[8] }, style];
  const body = (
    <InViewScroll innerRef={view} style={styles.fill} contentOffset={{ x: 0, y: place.current }} onContentSizeChange={follow} bounces={scroll}
      onScroll={(event) => { places.set(name, event.nativeEvent.contentOffset.y); }}
      contentContainerStyle={[inner, scroll ? { paddingBottom: footer ? sp[28] : bottom + sp[64] } : [styles.tall, { paddingBottom: footer ? sp[8] : bottom + sp[8] }]]}>
      {children}
    </InViewScroll>
  );
  // The web scroll view ignores a starting offset, so put it back by hand.
  useEffect(() => { if (place.current && Platform.OS === 'web') view.current?.scrollTo({ y: place.current, animated: false }); }, []);
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
      {body}
      {footer ? <View onLayout={(event) => setFoot(event.nativeEvent.layout.height - bottom)} style={[styles.footer, { paddingBottom: bottom }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

/* ---------------- tabs ---------------- */

export const TABS: readonly { id: ScreenId; label: string; icon: DoodleName; tint: PaintName }[] = [
  { id: 'today', label: 'Today', icon: 'sun', tint: 'honey' },
  { id: 'plan', label: 'Plan', icon: 'calendar', tint: 'sage' },
  { id: 'workout', label: 'Workout', icon: 'dumbbell', tint: 'coral' },
  { id: 'coach', label: 'Coach', icon: 'chat', tint: 'sky' },
  { id: 'progress', label: 'Progress', icon: 'chart', tint: 'plum' },
];

export function TabRow({ tab, inset, live, onChange, onLayout }: { tab: ScreenId; inset: number; /** A workout is under way. */ live: boolean; onChange: (to: ScreenId) => void; onLayout?: (height: number) => void }) {
  const [box, measure] = useBox();
  const edge = smooth(Array.from({ length: 9 }, (_, i) => [(box.w * i) / 8, 5 + jitter(21, i) * 1.8] as const));
  return (
    <View onLayout={(event) => { measure(event); onLayout?.(event.nativeEvent.layout.height); }} accessibilityRole="tablist" style={[styles.tabs, { paddingBottom: inset }]}>
      {box.w ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={box.w} height={box.h}>
            <Path d={`${edge}L${box.w} ${box.h}L0 ${box.h}Z`} fill={c.card} />
            <Path d={edge} fill="none" stroke={c.pencilPale} strokeWidth={1.3} />
          </Svg>
        </View>
      ) : null}
      {TABS.map((item, i) => {
        const here = item.id === tab;
        return (
          <Tap key={item.id} accessibilityRole="tab" accessibilityLabel={item.id === 'workout' && live ? 'Workout, under way' : item.label} accessibilityState={{ selected: here }}
            aria-selected={here} onPress={() => onChange(item.id)} style={styles.tab}>
            <PencilCircle on={here} seed={i + 2} spread={7} width={2}>
              <View style={styles.tabIcon}><Doodle name={item.icon} size={size.icon} color={here ? c.ink : c.pencil} tint={here || (item.id === 'workout' && live) ? item.tint : undefined} /></View>
            </PencilCircle>
            <Txt role="tab" color={here ? c.ink : c.pencil} align="center">{item.label}</Txt>
          </Tap>
        );
      })}
    </View>
  );
}

/** The new screen settles onto the notebook from a small turn. Everything is readable from the first frame. */
export function Settle({ id, children }: { id: string; children: ReactNode }) {
  const { reduceMotion } = useMotion();
  const down = useSharedValue(1);
  const last = useRef(id);
  if (last.current !== id) {
    last.current = id;
    if (!reduceMotion) down.value = 0;
  }
  useEffect(() => { down.value = reduceMotion ? 1 : withTiming(1, { duration: time.settle, easing: DECIDED }); }, [id, reduceMotion, down]);
  const page = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - down.value) * 16 }, { translateX: (1 - down.value) * 10 }, { rotate: `${(1 - down.value) * 1}deg` }] }));
  return <Reanimated.View key={id} style={[styles.fill, page]}>{children}</Reanimated.View>;
}

/* ---------------- notice ---------------- */

/** Above the tabs and any footer, or, in a workout, under its header: never over the button in use. */
export function Notice({ app, place }: { app: FormApp; place: { top?: number; bottom?: number } }) {
  const from = place.top === undefined ? 1 : -1;
  const { notice } = app.state;
  const { act } = app;
  const { reduceMotion } = useMotion();
  const slid = useSharedValue(1);
  const id = notice?.id;
  const text = notice?.text;
  const undo = !!notice?.undo;
  useEffect(() => {
    if (id === undefined || !text) return undefined;
    if (!reduceMotion) { slid.value = 0; slid.value = withTiming(1, { duration: time.sheet, easing: DECIDED }); }
    if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(text);
    const timer = setTimeout(() => act({ type: 'dismiss-notice' }), undo ? time.noticeUndo : time.notice);
    return () => clearTimeout(timer);
  }, [id, text, undo, act, reduceMotion, slid]);
  const slip = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - slid.value) * 90 * from }, { rotate: `${(1 - slid.value) * 5}deg` }] }));
  return (
    <View pointerEvents="box-none" accessibilityLiveRegion="polite" style={[styles.notice, place]}>
      {notice ? (
        <Reanimated.View style={slip}>
          <PaperCard seed={notice.id + 3} tilt={-0.7} tone="sky" style={styles.slip}>
            <Txt role="label" style={styles.fillText}>{notice.text}</Txt>
            {undo ? <BrushButton variant="quiet" label="Undo" onPress={() => act({ type: 'undo' })} /> : null}
            <BrushButton variant="icon" icon="close" iconSize={20} label="Dismiss" onPress={() => act({ type: 'dismiss-notice' })} />
          </PaperCard>
        </Reanimated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tall: { flexGrow: 1 },
  padded: { paddingHorizontal: size.page },
  footer: { zIndex: layer.nav },
  tabs: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: layer.nav, flexDirection: 'row', paddingHorizontal: sp[6], paddingTop: sp[12] },
  tab: { flex: 1, minHeight: size.nav - sp[8], alignItems: 'center', justifyContent: 'center', gap: sp[8] },
  tabIcon: { paddingHorizontal: sp[8] },
  notice: { position: 'absolute', left: sp[14], right: sp[14], zIndex: layer.notice },
  slip: { flexDirection: 'row', alignItems: 'center', gap: sp[4], paddingLeft: sp[18], paddingRight: sp[6], paddingVertical: sp[6] },
  fillText: { flex: 1, paddingVertical: sp[8] },
});
