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
import { BlockedLine, InvitePanel, PersonPanel } from './PeoplePanel';
import type { RoomProps } from './shared';

export type PeopleProps = RoomProps & {
  manage(): void;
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
export function People({ theme, room, change, manage, cover, slim }: PeopleProps) {
  const { width } = useWindowDimensions();
  const padding = width < 365 || useStudioFontScale() > 1.3 ? v3.space.s16 : v3.space.s24;
  const [open, setOpen] = useState<Identity | 'invite'>();
  const shown: Identity[] = [...visibleRoster(room), ...(room.listed ? [room.alias] : [])];
  const scroll = useRef<ScrollView>(null);
  const [blocked, setBlocked] = useState<Identity>();
  const select = (who?: Identity | 'invite') => { setBlocked(undefined); setOpen(who); };
  const block = (who: Identity) => { change({ ...room, blocked: [...room.blocked, who] }); setOpen(undefined); setBlocked(who); };
  const unblock = (who: Identity) => { change({ ...room, blocked: room.blocked.filter(name => name !== who) }); select(who); };
  return (
    <HorizonScroll scroll={scroll} testID="crew-people" follow={cover ? { value: slim, at: [0, cover], to: [0, 1] } : undefined}
      style={[styles.page, { paddingHorizontal: padding, paddingTop: cover + v3.space.s16 }]}>
      <View style={styles.intro}>
        <Words theme={theme} role="title">{shown.length ? 'Who’s here' : 'Room for company'}</Words>
        <Caption theme={theme}>{shown.length ? '' : 'Nobody is listed yet, and that’s fine. '}Everyone here is a fictional adult.</Caption>
      </View>
      <PeopleCluster theme={theme} shown={shown} alias={room.alias} open={open === 'invite' ? undefined : open} select={select}
        invite={room.roster.includes(guest) ? undefined : () => select('invite')}
        panel={open === 'invite' ? (
          <InvitePanel theme={theme} who={guest} close={() => select()} add={() => { haptic('success'); change(welcome(room)); select(guest); }} />
        ) : open ? <PersonPanel key={open} theme={theme} room={room} who={open} close={() => select()} block={() => block(open)} />
          : blocked && <BlockedLine theme={theme} who={blocked} undo={() => unblock(blocked)} />} />
      <View>
        <Caption theme={theme} icon={room.listed ? 'eye' : 'eye-off'}>
          {room.listed ? `You’re listed here as ${room.alias}.` : `You’re not listed here. Your messages still say ${room.alias}.`}
        </Caption>
        <View style={s.wrap}><Link theme={theme} label={room.listed ? 'Change this in Manage' : 'Choose to be listed'} onPress={manage} /></View>
        <Caption theme={theme} icon="shield-check">To flag a message, use the menu on it in Chat.</Caption>
      </View>
    </HorizonScroll>
  );
}

const styles = StyleSheet.create({
  page: { gap: v3.space.s16, paddingBottom: v3.space.s44, alignSelf: 'center', width: '100%', maxWidth: together.max },
  intro: { gap: v3.space.s2 },
});
