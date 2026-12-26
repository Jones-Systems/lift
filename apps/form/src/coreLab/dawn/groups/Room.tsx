import { useId, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { s } from '../../groups/ui';
import { useStudioFontScale } from '../../typeScale';
import { Chat, type ChatProps } from './Chat';
import { useGive } from './HorizonGive';
import { HorizonHeader, forgetSun } from './HorizonHeader';
import { HorizonTabs, type TabItem } from './HorizonTabs';
import { horizon } from './horizon.tokens';
import { People } from './People';
import type { HeaderMode } from './shared';
import { Together } from './Together';

export type Tab = 'chat' | 'together' | 'people';
export type RoomPageProps = Omit<ChatProps, 'together' | 'cover' | 'header'> & {
  tab: Tab; select(tab: Tab): void; back(): void; backLabel: string; manage(): void;
};
const items: readonly TabItem<Tab>[] = [
  { id: 'chat', label: 'Chat' }, { id: 'together', label: 'Together' }, { id: 'people', label: 'People' },
];

/**
 * The crew's landscape and its three pages. Every page is laid out for the slim header, and the whole landscape lies
 * over its first `cover` points. So the header can give way without anything on the page being laid out again.
 */
export function RoomPage({ tab, select, back, backLabel, manage, ...chat }: RoomPageProps) {
  const panel = `crew${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  const { width, height } = useWindowDimensions();
  const still = useReduceMotion();
  const scale = useStudioFontScale();
  const large = scale > 1.3;
  const short = width < 360 || height < 640;
  const size = short ? horizon.short : horizon.tall;
  const cramped = large && height < horizon.cramped;
  const bar = large ? horizon.slim.barLarge : horizon.slim.bar;
  const [land, setLand] = useState<number>(size.height);
  const [tabs, setTabs] = useState(52);
  const under = bar + tabs + horizon.slim.gap;
  const cover = cramped ? 0 : Math.max(0, land - size.overlap - bar);
  // Chat says how much of the header it wants. It keeps its place while another page shows, and so does its header.
  const [asked, header] = useState<HeaderMode>('full');
  const wanted = tab === 'chat' ? asked : tab === 'together' ? 'slim' : 'full';
  const give = useGive({ page: tab, mode: cramped && wanted === 'full' ? 'slim' : wanted, sky: tab === 'together', still, tall: land, bar, under });
  // The conversation stays mounted once opened, so its place and a half-written message are still there.
  const [talked, setTalked] = useState(tab === 'chat');
  if (tab === 'chat' && !talked) setTalked(true);
  const leave = () => { forgetSun(chat.room.group.id); back(); };
  const below = [s.fill, { marginTop: under }];
  return (
    <View style={s.fill} testID="crew-room">
      <HorizonHeader theme={chat.theme} room={chat.room} back={leave} backLabel={backLabel} manage={manage} give={give} short={short} large={large} writing={wanted === 'writing'} door={!cramped}
        measured={(what, value) => (what === 'land' ? setLand : setTabs)(value)}
        tabs={<HorizonTabs theme={chat.theme} items={items} selected={tab} select={select} panel={panel} />} />
      <View style={s.fill} nativeID={panel}
        {...(Platform.OS === 'web' && { role: 'tabpanel' as const, 'aria-labelledby': `${panel}-${tab}` })}>
        {talked && <View style={tab === 'chat' ? below : styles.away}>
          <Chat {...chat} together={() => select('together')} cover={cover} header={header} />
        </View>}
        {tab === 'together' && <Together {...chat} short={short} under={under} sky={give.land} chat={() => select('chat')} />}
        {tab === 'people' && <View style={below}>
          <People {...chat} manage={manage} cover={cover} slim={give.slim} />
        </View>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  away: { display: 'none' },
});
