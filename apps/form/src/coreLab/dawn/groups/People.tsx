import { useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions, type ScrollView } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { haptic } from '../../../features/shared/motion';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Caption, Link, s } from '../../groups/ui';
import { Words } from './lettering';
import { useStudioFontScale } from '../../typeScale';
import { HorizonScroll } from './HorizonScroll';
import { together } from './horizon.tokens';
import { newId, visibleRoster, type Identity, type Room } from './model';
import { PeopleCluster } from './PeopleCluster';
import { InvitePanel, JoinedLine } from './PeoplePanel';
import type { RoomProps } from './shared';

export type PeopleProps = RoomProps & {
  manage(): void;
  /** Opens someone's own page. */
  person(who: Identity): void;
  /** How far the whole landscape reaches over this page, and the value that slims it as the page scrolls. */
  cover: number; slim: SharedValue<number>;
};
const guest: Identity = 'Bumblebee';

const welcome = (room: Room): Room => ({
  ...room,
  roster: [...room.roster, guest],
  news: [{ id: newId('news'), icon: 'users-round', text: `${guest} joined the crew.`, when: 'Just now' }, ...room.news],
  messages: [...room.messages, { id: newId('message'), author: guest, text: 'Thanks for having me. Happy to be here.', when: 'Just now', cheers: [], replies: [] }],
});

/** Only the people who chose to be seen here. */
export function People({ theme, room, change, manage, person, cover, slim }: PeopleProps) {
  const { width } = useWindowDimensions();
  const padding = width < 365 || useStudioFontScale() > 1.3 ? v3.space.s16 : v3.space.s24;
  const [inviting, invite] = useState<'asking' | 'joined'>();
  const shown: Identity[] = [...visibleRoster(room), ...(room.listed ? [room.alias] : [])];
  const scroll = useRef<ScrollView>(null);
  return (
    <HorizonScroll scroll={scroll} testID="crew-people" follow={cover ? { value: slim, at: [0, cover], to: [0, 1] } : undefined}
      style={[styles.page, { paddingHorizontal: padding, paddingTop: cover + v3.space.s16 }]}>
      <View style={styles.intro}>
        <Words theme={theme} role="title">{shown.length ? 'Who’s here' : 'Room for company'}</Words>
        <Caption theme={theme}>{shown.length ? '' : 'Nobody is listed yet, and that’s fine. '}Everyone here is a fictional adult.</Caption>
      </View>
      <PeopleCluster theme={theme} shown={shown} alias={room.alias} person={person}
        invite={room.roster.includes(guest) ? undefined : () => invite('asking')}
        panel={inviting === 'asking' ? (
          <InvitePanel theme={theme} who={guest} close={() => invite(undefined)} add={() => { haptic('success'); change(welcome(room)); invite('joined'); }} />
        ) : inviting === 'joined' && <JoinedLine theme={theme} who={guest} person={() => person(guest)} />} />
      <View>
        <Caption theme={theme} icon={room.listed ? 'eye' : 'eye-off'}>
          {room.listed ? `You’re listed here as ${room.alias}.` : `You’re not listed here. Your messages still say ${room.alias}.`}
        </Caption>
        <View style={s.wrap}><Link theme={theme} label={room.listed ? 'Change this in Manage' : 'Choose to be listed'} onPress={manage} /></View>
        <Caption theme={theme} icon="shield-check">Tap a face for their page. If something isn’t right, you can hide, report or block them there.</Caption>
      </View>
    </HorizonScroll>
  );
}

const styles = StyleSheet.create({
  page: { gap: v3.space.s16, paddingBottom: v3.space.s44, alignSelf: 'center', width: '100%', maxWidth: together.max },
  intro: { gap: v3.space.s2 },
});
