import { useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions, type ScrollView } from 'react-native';
import { haptic } from '../../../features/shared/motion';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Caption, Link, s } from '../../groups/ui';
import { Words } from './lettering';
import { useStudioFontScale } from '../../typeScale';
import { HorizonScroll } from './HorizonScroll';
import { together } from './horizon.tokens';
import { newId, visibleRoster, type Identity, type Room } from './model';
import { PeopleCluster } from './PeopleCluster';
import { InvitePanel, PersonPanel } from './PeoplePanel';
import type { RoomProps } from './shared';
import { cheerHello } from './TogetherToday';

export type PeopleProps = RoomProps & { manage(): void };
const guest: Identity = 'Bumblebee';

const welcome = (room: Room): Room => ({
  ...room,
  roster: [...room.roster, guest],
  news: [{ id: newId('news'), icon: 'users-round', text: `${guest} joined the crew.`, when: 'Just now' }, ...room.news],
  messages: [...room.messages, { id: newId('message'), author: guest, text: 'Thanks for the invite! Happy to be here.', when: 'Just now', cheers: [], replies: [] }],
});

/** Only the people who chose to be seen here. */
export function People({ theme, room, change, manage }: PeopleProps) {
  const { width } = useWindowDimensions();
  const padding = width < 365 || useStudioFontScale() > 1.3 ? v3.space.s16 : v3.space.s24;
  const [open, setOpen] = useState<Identity | 'invite'>();
  const shown: Identity[] = [...visibleRoster(room), ...(room.listed ? [room.alias] : [])];
  const scroll = useRef<ScrollView>(null);
  const close = () => setOpen(undefined);
  return (
    <HorizonScroll scroll={scroll} style={[styles.page, { paddingHorizontal: padding }]} testID="crew-people">
      <View style={styles.intro}>
        <Words theme={theme} role="title">{shown.length ? 'Who’s here' : 'Room for company'}</Words>
        <Caption theme={theme}>{shown.length ? '' : 'Nobody is listed yet, and that’s fine. '}Everyone here is a fictional adult.</Caption>
      </View>
      <PeopleCluster theme={theme} shown={shown} alias={room.alias} open={open === 'invite' ? undefined : open} select={setOpen}
        invite={room.roster.includes(guest) ? undefined : () => setOpen('invite')}
        panel={open === 'invite' ? (
          <InvitePanel theme={theme} who={guest} close={close} add={() => { haptic('success'); change(welcome(room)); setOpen(guest); }} />
        ) : open && <PersonPanel key={open} theme={theme} room={room} who={open} close={close} cheer={id => change(cheerHello(room, id))} />} />
      <View>
        <Caption theme={theme} icon={room.listed ? 'eye' : 'eye-off'}>
          {room.listed ? `You’re listed here as ${room.alias}.` : `You’re not listed here. Your messages still say ${room.alias}.`}
        </Caption>
        <View style={s.wrap}><Link theme={theme} label={room.listed ? 'Change this in Manage' : 'Choose to be listed'} onPress={manage} /></View>
        <Caption theme={theme} icon="shield-check">To flag or block someone, use the menu on their message.</Caption>
      </View>
    </HorizonScroll>
  );
}

const styles = StyleSheet.create({
  page: { gap: v3.space.s16, paddingTop: v3.space.s16, paddingBottom: v3.space.s44, alignSelf: 'center', width: '100%', maxWidth: together.max },
  intro: { gap: v3.space.s2 },
});
