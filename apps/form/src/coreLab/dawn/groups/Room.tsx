import { useId, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { s } from '../../groups/ui';
import { Chat, type ChatProps } from './Chat';
import { HorizonHeader, forgetSun } from './HorizonHeader';
import { HorizonTabs, Veil, type TabItem } from './HorizonTabs';
import { horizon } from './horizon.tokens';
import { People } from './People';
import { Together } from './Together';

export type Tab = 'chat' | 'together' | 'people';
export type RoomPageProps = Omit<ChatProps, 'together'> & {
  tab: Tab; select(tab: Tab): void; back(): void; backLabel: string; manage(): void;
};
const items: readonly TabItem<Tab>[] = [
  { id: 'chat', label: 'Chat' }, { id: 'together', label: 'Together' }, { id: 'people', label: 'People' },
];

/** The crew's landscape and its three pages. The header stays put; each page scrolls on its own beneath it. */
export function RoomPage({ tab, select, back, backLabel, manage, ...chat }: RoomPageProps) {
  const panel = `crew${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  const { width, height } = useWindowDimensions();
  const { overlap } = width < 360 || height < 640 ? horizon.short : horizon.tall;
  // The conversation stays mounted once opened, so its place and a half-written message are still there.
  const [talked, setTalked] = useState(tab === 'chat');
  if (tab === 'chat' && !talked) setTalked(true);
  const leave = () => { forgetSun(chat.room.group.id); back(); };
  return (
    <View style={s.fill} testID="crew-room">
      <HorizonHeader theme={chat.theme} room={chat.room} back={leave} backLabel={backLabel} manage={manage} />
      <View style={[styles.tabs, { marginTop: -overlap }]}>
        <HorizonTabs theme={chat.theme} items={items} selected={tab} select={select} panel={panel} />
      </View>
      <View style={s.fill} nativeID={panel}
        {...(Platform.OS === 'web' && { role: 'tabpanel' as const, 'aria-labelledby': `${panel}-${tab}` })}>
        <Veil theme={chat.theme} />
        {talked && <View style={tab === 'chat' ? s.fill : styles.away}><Chat {...chat} together={() => select('together')} /></View>}
        {tab === 'together' && <Together {...chat} chat={() => select('chat')} />}
        {tab === 'people' && <People {...chat} manage={manage} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { paddingHorizontal: v3.space.s16, zIndex: 2 },
  away: { display: 'none' },
});
