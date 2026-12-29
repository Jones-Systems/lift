import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { Chat, type Desk } from './Chat';
import type { ChatStart } from './index';
import { look } from './look.tokens';
import { checkedIn, visibleCheckIns, type SharedMove } from './model';
import { settle } from './motion';
import { People } from './People';
import { Backdrop, Deep, IconButton, styles as p, T, TextLink, toneOf, useRoomy, type RoomProps } from './parts';
import { Together } from './Together';

const { s, r, size, color: c } = look;
/** The room gets darker around the words: the light is there at once and then draws back. It never touches the text. */
function Fall({ color, play }: { color: string; play: boolean }) {
  const reduced = useReduceMotion();
  const light = useSharedValue(play && !reduced ? 1 : 0);
  useEffect(() => { light.value = withTiming(0, { duration: 900, easing: Easing.out(Easing.quad) }); return () => cancelAnimation(light); }, [light]);
  const style = useAnimatedStyle(() => ({ opacity: light.value * 0.6 }));
  return <Animated.View style={[StyleSheet.absoluteFill, p.still, { backgroundColor: color }, style]} />;
}
/** Opens out from the middle of the chosen tab, behind its name, so no name is ever covered on the way. */
function Mark() {
  const reduced = useReduceMotion();
  const wide = useSharedValue(reduced ? 1 : 0.7);
  useEffect(() => { wide.value = withSpring(1, settle); return () => cancelAnimation(wide); }, [wide]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: wide.value }] }));
  return <Animated.View style={[styles.pill, style]} />;
}
export const tabs = ['chat', 'together', 'people'] as const;
export type Tab = typeof tabs[number];
const names: Record<Tab, string> = { chat: 'Chat', together: 'Together', people: 'People' };

/** One group. Its color fills the top, and the whole screen in Together, so the two places never feel alike. */
export function RoomPage(props: RoomProps & {
  tab: Tab; start?: ChatStart; desk: Desk; select(tab: Tab, start?: ChatStart): void; back(): void; backLabel: string; manage(): void;
  safety(messageId: string, replyId?: string): void; log(): void; share(): void; logToo(move: SharedMove): void;
}) {
  const { theme, room, tab, select, back, backLabel, manage } = props;
  const { inset, width: window, large } = useRoomy();
  const tone = toneOf(room);
  const [box, setBox] = useState({ width: window, height: 0 });
  const [head, setHead] = useState(0);
  // While the keyboard leaves little room, the top gives its space to the words being answered.
  const [typing, type] = useState(false);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  const onTyping = (yes: boolean) => { clearTimeout(wait.current); if (yes) type(true); else wait.current = setTimeout(() => type(false), 160); };
  const slim = tab === 'chat' && typing && (Platform.OS !== 'web' || (box.height > 0 && box.height < size.lowRoom));
  return (
    <View style={p.fill} testID="room" onLayout={({ nativeEvent: { layout } }) => setBox(old => old.height === layout.height && old.width === layout.width ? old : { width: layout.width, height: layout.height })}>
      <Backdrop theme={theme} tone={tone} />
      <View style={[styles.cover, tab !== 'together' && styles.edge, { backgroundColor: tone.deep, height: tab === 'together' ? '100%' : head }]}>
        <View style={{ width: box.width, height: box.height || window * 2 }}><Backdrop theme={theme} tone={tone} deep /></View>
        <Fall key={tab} color={tone.lift} play={tab === 'together'} />
      </View>
      <Deep>
        <View onLayout={event => setHead(event.nativeEvent.layout.height)} style={[styles.head, { paddingHorizontal: inset - s.x10 }]}>
          <View style={styles.bar}>
            <IconButton theme={theme} icon="chevron-left" label={backLabel} onPress={back} />
            <View style={p.fill}>
              <T theme={theme} role={room.group.title.length > 22 ? 'head' : 'title'} numberOfLines={2}>{room.group.title}</T>
              {!slim && <T theme={theme} role="note" soft>{room.quiet ? 'Just reading' : checkedIn(visibleCheckIns(room).length)}</T>}
            </View>
            {large ? <IconButton theme={theme} icon="settings-2" label="Manage" onPress={manage} /> : <TextLink theme={theme} icon="settings-2" label="Manage" onPress={manage} style={styles.manage} />}
          </View>
          {!slim && <View style={styles.tabs} accessibilityRole="tablist">
            {tabs.map(name => (
              <PressFeedback key={name} accessibilityRole="tab" accessibilityLabel={names[name]} accessibilityState={{ selected: tab === name }} onPress={() => { if (tab !== name) select(name); }} style={[styles.tab, large && styles.tabWide]}>
                {tab === name && <Mark />}
                <T theme={theme} role={tab === name ? 'strong' : 'body'} color={tab === name ? theme.ink : c.onDeep} style={p.center}>{names[name]}</T>
              </PressFeedback>
            ))}
          </View>}
        </View>
      </Deep>
      {tab === 'chat' ? <Chat key={JSON.stringify(props.start ?? null)} {...props} slim={slim} onTyping={onTyping} invite={() => select('people', { invite: true })} />
        : tab === 'together' ? <Deep><Together {...props} /></Deep>
          : <People {...props} hello={who => select('chat', { words: `${who}, ` })} />}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  edge: { borderBottomLeftRadius: r.sheet, borderBottomRightRadius: r.sheet },
  head: { paddingTop: s.x8, paddingBottom: s.x12, gap: s.x6 },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: s.x56 },
  manage: { paddingHorizontal: s.x10 },
  tabs: { flexDirection: 'row', marginHorizontal: s.x10, padding: s.x4, borderRadius: r.full, backgroundColor: c.veil },
  pill: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: r.full, backgroundColor: c.onDeep },
  /** With larger text each tab takes the room its own word needs. */
  tabWide: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', paddingHorizontal: s.x6 },
  tab: { flex: 1, minHeight: size.tab, alignItems: 'center', justifyContent: 'center' },
});
