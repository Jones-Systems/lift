import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { chat } from './chat.tokens';
import { crew } from './crew.tokens';
import { Words } from './lettering';
import { goal, visibleCheckIns, type Room } from './model';
import { Rise } from './motion';

const useSafeId = (name: string) => name + useId().replace(/\W/g, '');

/** Lets the conversation melt into the page instead of being cut by a line. */
export function Melt({ theme, edge }: { theme: Theme; edge: 'top' | 'bottom' }) {
  const id = useSafeId('melt');
  const top = edge === 'top';
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.melt, top ? s.under : s.over]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1={top ? '0' : '1'} x2="0" y2={top ? '1' : '0'}>
            <Stop offset="0" stopColor={theme.paper} stopOpacity={1} /><Stop offset="1" stopColor={theme.paper} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** The crew's morning in miniature: one ray for each hello so far. */
function LittleSun({ count }: { count: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={chat.today.sunWidth} height={chat.today.sunHeight} viewBox="0 0 34 20">
        <Path d="M9.5 18a7.5 7.5 0 0 1 15 0Z" fill={count ? crew.color.sun : chat.color.unlit} />
        {[-68, -34, 0, 34, 68].map((angle, i) => (
          <Path key={angle} d="M17 7V2" transform={`rotate(${angle} 17 18)`} strokeWidth={2.6} strokeLinecap="round"
            stroke={i < count ? crew.color.sunDeep : chat.color.unlit} />
        ))}
        <Path d="M3 18.8H31" stroke={crew.color.hill} strokeWidth={1.8} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/** The one quiet way over to Together. It says what happened and asks for nothing. */
export function TodayLine({ theme, room, onPress }: { theme: Theme; room: Room; onPress(): void }) {
  const count = visibleCheckIns(room).length;
  const text = count >= goal ? 'All five dropped in today' : count ? `${count} of ${goal} dropped in today` : 'A quiet day so far';
  return (
    <PressFeedback kind="row" accessibilityLabel={`${text}. Open Together.`} onPress={onPress} style={s.today}>
      <LittleSun count={Math.min(count, goal)} />
      <Words theme={theme} role="note" color={theme.muted} style={s.shrink}>{text}</Words>
      <Icon name="chevron-right" size={16} color={theme.muted} />
    </PressFeedback>
  );
}

export function DayStart({ theme, room }: { theme: Theme; room: Room }) {
  return (
    <View style={s.day}>
      <View style={s.dayRow}>
        <View style={s.dash} />
        <Words theme={theme} role="noteStrong" color={theme.muted}>Today</Words>
        <View style={s.dash} />
      </View>
      <Words theme={theme} role="note" color={theme.muted} style={s.center}>
        Anyone who joins {room.group.title} later can read what’s here.
      </Words>
    </View>
  );
}

/** For the reader alone: something they logged from here and kept. It is not a message, so it has no bubble and no name. */
export const keptText = (name: string, gap = ' ') => `${name} is saved to your history.${gap}Only you can see it.`;
export function KeptLine({ theme, name }: { theme: Theme; name: string }) {
  return (
    <Rise distance={34}>
      <View style={s.kept}>
        <Icon name="lock" size={17} color={theme.muted} />
        <Words theme={theme} role="note" color={theme.muted} style={s.keptWords}>{keptText(name, '\n')}</Words>
      </View>
    </Rise>
  );
}

/** An empty room is a fine place to be: the sun is simply not up yet. */
export function EmptyChat({ theme, hidden, quiet, short, hello }: {
  theme: Theme; hidden: boolean; quiet: boolean; short: boolean; hello(text: string): void;
}) {
  const clip = useSafeId('dawn');
  return (
    <View style={s.empty}>
      <Rise distance={34}>
        <Svg width={chat.scene.width} height={short ? chat.scene.short : chat.scene.height} viewBox="0 0 220 104" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Defs><ClipPath id={clip}><Path d="M0 0H220V70Q160 46 108 66T0 74Z" /></ClipPath></Defs>
          <G clipPath={`url(#${clip})`}>
            {[-72, -48, -24, 0, 24, 48, 72].map(angle => (
              <Path key={angle} d="M110 24V8" transform={`rotate(${angle} 110 72)`} stroke={chat.color.unlit} strokeWidth={7} strokeLinecap="round" />
            ))}
            <Circle cx={110} cy={72} r={34} fill={crew.color.sun} />
          </G>
          <Path d="M8 78Q58 86 108 66T212 72Q214 96 190 98H30Q6 96 8 78Z" fill={crew.color.hill} />
          <Path d="M26 90Q80 74 130 84T206 86Q204 98 190 98H30Q24 97 26 90Z" fill={crew.color.hillDeep} />
        </Svg>
      </Rise>
      <Words theme={theme} role="title" style={s.center}>{hidden ? 'Nothing to show just now' : 'It’s quiet here. That’s\u00a0fine.'}</Words>
      <Words theme={theme} color={theme.muted} style={s.center}>
        {hidden ? 'What you flagged or blocked stays out of sight. Manage has the list.' : quiet ? 'Messages will land here when there are some.' : 'Leave a hello for the next person, or come back another day.'}
      </Words>
      {!quiet && !hidden && (
        <PressFeedback accessibilityLabel="Start with a hello. You can change it before you send it." onPress={() => hello('Good morning! Glad to be here.')}
          style={[s.hello, { backgroundColor: crew.color.warmSoft }]}>
          <Icon name="sun" size={20} color={theme.action} />
          <Words theme={theme} role="strong" color={theme.action} style={s.shrink}>Start with a hello</Words>
        </PressFeedback>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  melt: { position: 'absolute', left: 0, right: 0, height: chat.today.fade },
  under: { top: '100%' },
  over: { bottom: '100%' },
  today: { alignSelf: 'center', maxWidth: '100%', minHeight: chat.today.height, flexDirection: 'row', alignItems: 'center', gap: v3.space.s8, paddingHorizontal: v3.space.s12 },
  shrink: { flexShrink: 1 },
  center: { textAlign: 'center' },
  day: { alignItems: 'center', gap: v3.space.s4, paddingTop: v3.space.s12, paddingBottom: v3.space.s20, paddingHorizontal: v3.space.s16 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12 },
  dash: { width: v3.size.pt24, height: chat.thread.width, borderRadius: chat.thread.width, backgroundColor: chat.thread.line },
  kept: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: v3.space.s8, paddingVertical: v3.space.s12, paddingHorizontal: v3.space.s12 },
  keptWords: { flexShrink: 1, textAlign: 'center' },
  empty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: v3.space.s10, paddingHorizontal: v3.space.s12, paddingBottom: v3.space.s24 },
  hello: { minHeight: v3.size.pt50, borderRadius: crew.radius.pill, flexDirection: 'row', alignItems: 'center', gap: v3.space.s8, paddingHorizontal: v3.space.s20, marginTop: v3.space.s8 },
});
