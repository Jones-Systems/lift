import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { Entrance, PressFeedback } from '../../features/shared/motionPrimitives';
import type { ScreenProps, Theme } from '../contract';
import { useTypeScale } from '../pace/shared';
import { useBackStep } from '../pace/web';
import { Face, Print } from './art';
import { choiceProps } from './choices';
import { aliases, availableGroups, invitation, join, listedAliases, visiblePosts, type Alias, type Listing, type Room } from './model';
import { JoinedGroup, knownAs } from '../pace/groupViews';
import { Caption, Entry, Heading, Link, Option, Page, s, softList } from './ui';
import { Action, said, Type } from './words';

export function AliasPicker({ theme, alias, listed, choose, toggle }: {
  theme: Theme; alias: Alias; listed: boolean; choose(alias: Alias): void; toggle(): void;
}) {
  const { width } = useWindowDimensions();
  const fontScale = useTypeScale(theme);
  const large = fontScale > 1.25 || width < 350;
  return (
    <View style={s.section}>
      <View>
        <Type theme={theme} role="strong">Your alias in this group</Type>
        {theme.id === 'pace' && <Type theme={theme} role="caption" color={theme.muted}>The group sees this, never your own name.</Type>}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={said(theme, 'Your alias in this group')}
        style={[styles.aliases, large && s.stacked, softList(theme)]}>
        {aliases.map(name => {
          const selected = alias === name;
          return (
            <PressFeedback key={name} accessibilityLabel={said(theme, name)}
              {...choiceProps('radio', selected, () => choose(name))}
              style={[styles.choice, large ? styles.horizontal : s.fill, {
                backgroundColor: selected ? theme.soft : theme.card,
                borderColor: selected ? theme.action : theme.line, borderRadius: theme.radius,
              }, theme.id === 'pace' && [styles.quiet, { backgroundColor: selected ? theme.card : 'transparent' }]]}>
              <Face theme={theme} who={name} size={46} />
              <Type theme={theme} role="caption" style={[s.shrink, { fontFamily: theme.bold }]}>{name}</Type>
              {selected && <Entrance from="up" distance={4} style={[styles.selected, { backgroundColor: theme.action }]}>
                <Icon name="check" size={14} color={theme.onAction} />
              </Entrance>}
            </PressFeedback>
          );
        })}
      </View>
      <Option theme={theme} checkBox label="List my alias in Members" selected={listed} onPress={toggle}
        detail="Optional. Your posts and replies always show your alias, even to members who join later." />
    </View>
  );
}

function Admission({ theme, group, creating, back, admit, cancel }: {
  theme: Theme; group: Listing; creating: boolean; back(): void; admit(room: Room): void; cancel?(): void;
}) {
  const [alias, choose] = useState<Alias>(aliases[0]);
  const [listed, setListed] = useState(false);
  return (
    <Page theme={theme} back={back} testID="groups-admission"
      trailing={cancel && <Link theme={theme} label="Cancel" onPress={cancel} />}>
      <Print theme={theme} art={group.art} />
      <View style={s.close}>
        <Caption theme={theme} icon={group.access === 'Open' ? 'users-round' : 'lock'}>
          Preview · {group.access} · Adults only (18+)
        </Caption>
        <Heading title={group.title} theme={theme} detail={group.about} />
      </View>
      <AliasPicker theme={theme} alias={alias} listed={listed} choose={choose} toggle={() => setListed(!listed)} />
      <Caption theme={theme} icon="shield-check">
        {creating ? 'You’ll be the only member.' : 'You can join just to read along.'}
        {' '}{cancel ? 'Nothing posts now. Next you can pick a win to preview for this group.'
          : 'Joining never shares a workout or posts a message.'}
      </Caption>
      <Action theme={theme} label={creating ? 'Create group' : 'Join group'} testID="groups-admit"
        onPress={() => admit(join(group, alias, listed, creating))} />
    </Page>
  );
}

function Featured({ theme, room, open }: { theme: Theme; room: Room; open(): void }) {
  const { width } = useWindowDimensions();
  const fontScale = useTypeScale(theme);
  const compact = width < 385 * fontScale;
  const shown = listedAliases(room);
  const count = visiblePosts(room).length;
  const summary = room.muted ? 'Muted' : count === 0 ? 'Be the first to say hello' : count === 1 ? '1 post' : `${count} posts`;
  const label = `Open ${room.group.title}. Joined. ${summary}.`;
  if (theme.id === 'pace') return <JoinedGroup room={room} label={label} open={open} />;
  return (
    <PressFeedback kind="card" accessibilityLabel={label}
      onPress={open} style={styles.featured} testID="groups-featured">
      <Print theme={theme} art={room.group.art} />
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <View style={[s.fill, s.close]}>
          <Type theme={theme} role="title">{room.group.title}</Type>
          <Caption theme={theme} icon={room.muted ? 'bell-off' : 'circle-check'}>Joined · {summary}</Caption>
        </View>
        {shown.length > 0 && <View style={[styles.stack, compact && styles.raised]}>
          {shown.slice(0, 3).map(name => (
            <View key={name} style={[styles.frame, { borderColor: theme.paper }]}>
              <Face theme={theme} who={name} size={36} />
            </View>
          ))}
        </View>}
        <Icon name="chevron-right" size={22} color={theme.action} />
      </View>
    </PressFeedback>
  );
}

type DirectoryProps = ScreenProps & { rooms: Room[]; admit(room: Room, creating: boolean): void } & (
  | { open(room: Room): void; cancel?: never }
  | { cancel(): void; open?: never }
);

export function Directory({ design, reduced, rooms, back, open, admit, cancel }: DirectoryProps) {
  const { theme, Scene } = design;
  const { height } = useWindowDimensions();
  const fontScale = useTypeScale(theme);
  const [creating, setCreating] = useState(false);
  const [preview, setPreview] = useState<Listing>();
  useBackStep((creating ? 1 : 0) + (preview ? 1 : 0), () => { if (preview) setPreview(undefined); else setCreating(false); });
  const { open: remaining, templates: choices, invite } = availableGroups(rooms);
  const empty = rooms.length === 0;
  const cancelLink = cancel && <Link theme={theme} label="Cancel" onPress={cancel} />;

  if (preview) return (
    <Admission theme={theme} group={preview} creating={creating} back={() => setPreview(undefined)} cancel={cancel}
      admit={room => {
        setCreating(false);
        setPreview(undefined);
        admit(room, creating);
      }} />
  );

  if (creating) return (
    <Page theme={theme} back={() => setCreating(false)} trailing={cancelLink} testID="groups-create">
      <Heading theme={theme} title="Create a group" detail="Pick a name and a purpose for your invite-only group." />
      <View style={softList(theme)}>
        {choices.map(group => <Entry key={group.id} theme={theme} group={group} label="Choose"
          detail={group.about} onPress={() => setPreview(group)} />)}
      </View>
      <Caption theme={theme} icon="lock">Local demo for adults. You can add a sample member later.</Caption>
    </Page>
  );

  const showJoined = !!open && !empty;
  const title = showJoined ? 'Your groups' : cancel && empty ? 'Share a win' : 'Find a group';
  const invitationText = choices.length === 0 ? 'Join a group'
    : remaining.length || invite ? 'Join or create a group' : 'Create a group';
  return (
    <Page theme={theme} back={back} backLabel={cancel ? (empty ? 'Cancel' : 'Back') : 'Today'} testID="groups-directory"
      trailing={choices.length > 0 && <Link theme={theme} label="Create" icon="plus" onPress={() => setCreating(true)} />}>
      <View style={s.close}>
        <Heading theme={theme} title={title} />
        <Caption theme={theme}>Local demo for adults only (18+)</Caption>
      </View>
      {open && !empty ? (
        <View>
          <Featured theme={theme} room={rooms[0]} open={() => open(rooms[0])} />
          {rooms.length > 1 && <View style={theme.id === 'pace' && [softList(theme), styles.more]}>{rooms.slice(1).map(room => (
            <Entry key={room.group.id} theme={theme} group={room.group} label="Open"
              detail={room.muted ? 'Joined · Muted' : theme.id === 'pace' ? knownAs(room.alias) : `Joined as ${room.alias}`} onPress={() => open(room)} />
          ))}</View>}
        </View>
      ) : (
        <View style={s.section}>
          {theme.id !== 'pace' && <View style={{ borderRadius: theme.radius, overflow: 'hidden' }}>
            <Scene kind="community" reduced={reduced} height={height < 700 || fontScale > 1.3 ? 100 : 140} />
          </View>}
          <Type theme={theme}>{cancel
            ? `${invitationText}, then pick a short note to preview. Nothing posts until you confirm.`
            : 'Trade hellos, cheer someone on or start your own group. It’s fine to just read along.'}</Type>
          <Caption theme={theme} icon="lock">{cancel ? 'Your saved workout stays private.' : 'Joining never shares your workouts.'}</Caption>
        </View>
      )}
      {remaining.length > 0 && (
        <View style={theme.id === 'pace' && s.section}>
          <Type theme={theme} role="title">{showJoined ? 'Discover' : 'Preview a group'}</Type>
          <View style={softList(theme)}>{remaining.map(group => <Entry key={group.id} theme={theme} group={group} label="Preview"
            detail={group.about} onPress={() => setPreview(group)} />)}</View>
        </View>
      )}
      {invite && (
        <PressFeedback kind="row" accessibilityLabel={said(theme, 'Open sample invite to Night Owls')}
          style={[styles.invite, { backgroundColor: theme.soft, borderRadius: theme.radius }]}
          onPress={() => setPreview(invitation)}>
          <Icon name="mail" color={theme.action} />
          <View style={[s.fill, s.close]}>
            <Type theme={theme} role="strong">Sample invite</Type>
            <Type theme={theme} role="caption" color={theme.muted}>{invitation.title} · Invite only</Type>
          </View>
          <Icon name="chevron-right" color={theme.action} size={22} />
        </PressFeedback>
      )}
      {cancel ? <Action theme={theme} kind="quiet" label="Back to recap" onPress={cancel} />
        : !empty && <Caption theme={theme} icon="lock">Joining never shares your workouts. Everything stays on this device.</Caption>}
    </Page>
  );
}

const styles = StyleSheet.create({
  aliases: { flexDirection: 'row', gap: v3.space.s8 },
  choice: { gap: v3.space.s6, paddingVertical: v3.space.s12, paddingHorizontal: v3.space.s4, alignItems: 'center', borderWidth: v3.stroke.outline },
  quiet: { borderWidth: 0, borderRadius: v3.radius.r16 },
  more: { marginTop: v3.space.s12 },
  horizontal: { flexDirection: 'row', gap: v3.space.s12, paddingLeft: v3.space.s12, paddingRight: v3.space.s30 },
  selected: { position: 'absolute', top: v3.offset.pt6, right: v3.offset.pt6, borderRadius: v3.radius.r12, height: v3.size.pt21, width: v3.size.pt21,
    alignItems: 'center', justifyContent: 'center' },
  featured: { gap: v3.space.s12, paddingBottom: v3.space.s4 },
  stack: { flexDirection: 'row', paddingLeft: v3.space.s12 },
  raised: { position: 'absolute', right: v3.offset.pt10, top: -v3.offset.pt60 },
  frame: { borderWidth: v3.stroke.focus, borderRadius: v3.radius.r24, marginLeft: -v3.space.s12 },
  invite: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s14, padding: v3.space.s16, minHeight: v3.size.pt64 },
});
