import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { Chat } from './Chat';
import type { ChatStart } from './index';
import { look } from './look.tokens';
import { checkedIn, visibleCheckIns, type SharedMove } from './model';
import { useGlide } from './motion';
import { People } from './People';
import { Backdrop, Deep, IconButton, styles as p, T, TextLink, toneOf, useRoomy, type RoomProps } from './parts';
import { Together } from './Together';

const { s, r, size, color: c } = look;
export const tabs = ['chat', 'together', 'people'] as const;
export type Tab = typeof tabs[number];
const names: Record<Tab, string> = { chat: 'Chat', together: 'Together', people: 'People' };

/** One group. Its color fills the top, and the whole screen in Together, so the two places never feel alike. */
export function RoomPage(props: RoomProps & {
  tab: Tab; start?: ChatStart; select(tab: Tab, start?: ChatStart): void; back(): void; backLabel: string; manage(): void;
  safety(messageId: string, replyId?: string): void; log(): void; share(): void; logToo(move: SharedMove): void;
}) {
  const { theme, room, tab, select, back, backLabel, manage } = props;
  const { inset, width: window } = useRoomy();
  const tone = toneOf(room);
  const [box, setBox] = useState({ width: window, height: 0 });
  const [head, setHead] = useState(0);
  const [lane, setLane] = useState(0);
  const cover = useGlide(tab === 'together' ? box.height : head);
  const at = useGlide(tabs.indexOf(tab));
  // The first measurements are a fact, not a change to be shown.
  const [ready, setReady] = useState(false);
  useEffect(() => { if (head > 0 && box.height > 0 && !ready) { cover.value = tab === 'together' ? box.height : head; setReady(true); } }, [head, box.height, ready, cover, tab]);
  const deep = useAnimatedStyle(() => ({ height: cover.value }));
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * lane / tabs.length }] }));
  return (
    <View style={p.fill} testID="room" onLayout={({ nativeEvent: { layout } }) => setBox(old => old.height === layout.height && old.width === layout.width ? old : { width: layout.width, height: layout.height })}>
      <Backdrop theme={theme} tone={tone} />
      <Animated.View style={[styles.cover, tab !== 'together' && styles.edge, { backgroundColor: tone.deep }, ready ? deep : { height: tab === 'together' ? '100%' : head }]}>
        <View style={{ width: box.width, height: box.height || window * 2 }}><Backdrop theme={theme} tone={tone} deep /></View>
      </Animated.View>
      <Deep>
        <View onLayout={event => setHead(event.nativeEvent.layout.height)} style={[styles.head, { paddingHorizontal: inset - s.x10 }]}>
          <View style={styles.bar}>
            <IconButton theme={theme} icon="chevron-left" label={backLabel} onPress={back} />
            <View style={p.fill}>
              <T theme={theme} role="title">{room.group.title}</T>
              <T theme={theme} role="note" soft>{room.quiet ? 'Just reading' : checkedIn(visibleCheckIns(room).length)}</T>
            </View>
            <TextLink theme={theme} icon="settings-2" label="Manage" onPress={manage} style={styles.manage} />
          </View>
          <View style={styles.tabs} accessibilityRole="tablist" onLayout={event => setLane(event.nativeEvent.layout.width - s.x4 * 2)}>
            {lane > 0 && <Animated.View style={[styles.pill, { width: lane / tabs.length }, pill]} />}
            {tabs.map(name => (
              <PressFeedback key={name} accessibilityRole="tab" accessibilityLabel={names[name]} accessibilityState={{ selected: tab === name }} onPress={() => select(name)} style={styles.tab}>
                <T theme={theme} role={tab === name ? 'strong' : 'body'} color={tab === name ? theme.ink : c.onDeep} style={p.center}>{names[name]}</T>
              </PressFeedback>
            ))}
          </View>
        </View>
      </Deep>
      {tab === 'chat' ? <Chat key={JSON.stringify(props.start ?? null, (name, value) => name === 'before' ? undefined : value)} {...props} />
        : tab === 'together' ? <Deep><Together {...props} openMessage={id => select('chat', { open: id })} /></Deep>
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
  pill: { position: 'absolute', top: s.x4, bottom: s.x4, left: s.x4, borderRadius: r.full, backgroundColor: c.onDeep },
  tab: { flex: 1, minHeight: size.tab, alignItems: 'center', justifyContent: 'center' },
});
