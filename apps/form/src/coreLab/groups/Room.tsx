import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useId, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { PressFeedback } from '../../features/shared/motionPrimitives';
import type { Direction, Theme } from '../contract';
import { useBackStep } from '../pace/web';
import { roomy, useTypeScale } from '../pace/shared';
import { Activity, CheckIn } from './Activity';
import { Face, Print } from './art';
import { GroupGoal, KnownAs, useTabLine } from '../pace/groupViews';
import { choiceProps } from './choices';
import { Manage, Safety } from './Manage';
import { addPost, goal, listedAliases, sampleGuest, visibleCheckIns, type PeerPost, type Room } from './model';
import { Caption, Confirmation, Heading, Link, Page, s, softList } from './ui';
import { Action, Type } from './words';

const tabs = ['Activity', 'Together', 'Members'] as const;
type Tab = typeof tabs[number];
type Destination = 'room' | 'manage' | 'compose' | 'invite' | { post: PeerPost };

function Tabs({ theme, tab, select, panel }: { theme: Theme; tab: Tab; select(tab: Tab): void; panel: string }) {
  const { width } = useWindowDimensions();
  const fontScale = useTypeScale(theme);
  const large = fontScale > 1.2 || width < 320 * fontScale;
  const line = useTabLine(tabs.indexOf(tab));
  const sliding = theme.id === 'pace' && !large;
  return (
    <View accessibilityRole="tablist" onLayout={event => line.measure(event.nativeEvent.layout.width, tabs.length)} accessibilityLabel="Group sections"
      {...(Platform.OS === 'web' && { 'aria-orientation': large ? 'vertical' : 'horizontal' })}
      style={[styles.tabs, large && s.stacked, { borderColor: theme.line }, theme.id === 'pace' && styles.tabsOpen]}>
      {tabs.map(label => {
        const selected = tab === label;
        return (
          <PressFeedback key={label} accessibilityLabel={label} nativeID={`${panel}-${label}`}
            {...choiceProps('tab', selected, () => select(label))}
            {...(Platform.OS === 'web' && { 'aria-controls': panel })}
            style={[styles.tab, roomy(theme), !large && s.fill, { borderBottomColor: selected && !sliding ? theme.action : 'transparent' }]}>
            <Type theme={theme} role="strong" color={selected ? theme.action : theme.muted}
              style={theme.id !== 'pace' && styles.tabLabel}>{label}</Type>
          </PressFeedback>
        );
      })}
      {sliding && line.mark}
    </View>
  );
}

function Together({ design, reduced, room, compose }: {
  design: Direction; reduced: boolean; room: Room; compose(): void;
}) {
  const { theme, Scene } = design;
  const checkIns = visibleCheckIns(room);
  const count = checkIns.length;
  const done = count >= goal;
  const firstFive = checkIns.slice(-goal).reverse();
  const helped = firstFive.some(post => post.author === 'me');
  const value = { min: 0, max: goal, now: Math.min(count, goal), text: `${count} ${count === 1 ? 'check-in' : 'check-ins'}, goal ${goal}` };
  return (
    <View style={s.section}>
      {theme.id !== 'pace' && <Scene kind="community" reduced={reduced} height={170} count={Math.min(count, goal)} total={goal} />}
      {theme.id !== 'pace' && <Type theme={theme} role="title">{done ? 'We did it together!' : 'Five hellos together'}</Type>}
      {theme.id === 'pace' ? <GroupGoal room={room} /> : <><View accessible accessibilityRole="progressbar" accessibilityLabel="Group check-ins"
        accessibilityValue={value} aria-valuemin={value.min} aria-valuemax={value.max}
        aria-valuenow={value.now} aria-valuetext={value.text}
        style={styles.track}>
        {Array.from({ length: goal }, (_, i) => {
          const author = firstFive[i]?.author;
          return (
            <View key={i} style={[styles.mark, {
              borderRadius: 24, backgroundColor: author ? theme.action : theme.soft,
            }]}>
              {author && author !== 'me' ? <Face theme={theme} who={author} size={36} /> :
                <Icon name={author ? 'heart' : 'circle-dashed'} color={author ? theme.onAction : theme.muted} size={22} />}
            </View>
          );
        })}
      </View>
      <Type theme={theme} role="strong">{count} {count === 1 ? 'check-in' : 'check-ins'} · Goal of {goal}</Type></>}
      {helped && <Confirmation theme={theme} message={done
        ? 'Your hello helped the group reach five!' : 'Your hello counts. Thanks for checking in!'} />}
      {!(theme.id === 'pace' && helped) && <Type theme={theme} color={theme.muted}>{done
        ? 'Five hellos and counting. There’s always room for another.'
        : 'Each check-in you can see brings the group closer. A simple hello is enough.'}</Type>}
      <Action theme={theme} label="Check in" onPress={compose} />
      <Caption theme={theme} icon="lock">Workouts and shared wins never count toward this goal.</Caption>
    </View>
  );
}

function Members({ theme, room, manage, invite }: { theme: Theme; room: Room; manage(): void; invite(): void }) {
  const shown = listedAliases(room);
  return (
    <View style={s.section}>
      <Type theme={theme} role="title">Members who opted in</Type>
      <Caption theme={theme}>Everyone here is a fictional adult.</Caption>
      {shown.length ? <View style={softList(theme) || s.section}>{shown.map(name => (
        <View key={name} style={[s.row, styles.member, { borderColor: theme.line }, theme.id === 'pace' && styles.listed]}>
          <Face theme={theme} who={name} />
          <Type theme={theme} role="strong" style={s.fill}>{name}{name === room.alias ? ' (you)' : ''}</Type>
        </View>
      ))}</View> : <Type theme={theme}>No one is listed yet.</Type>}
      <View style={s.close}>
        <Caption theme={theme} icon={room.listed ? 'eye' : 'eye-off'}>
          {room.listed ? 'Your alias is listed.' : 'Your alias is off the list. Posts and replies still show it.'}
        </Caption>
        <View style={s.wrap}><Link theme={theme} label="Edit my listing" onPress={manage} /></View>
      </View>
      {!room.roster.includes(sampleGuest.author) && (
        <Action theme={theme} kind="outline" label="Invite a sample member" onPress={invite} />
      )}
    </View>
  );
}

export function GroupRoom({ design, reduced, room, change, back, leave, backLabel = 'Groups', sharedWinId }: {
  design: Direction; reduced: boolean; room: Room; change(room: Room): void; back(): void; leave(): void; backLabel?: string;
  sharedWinId?: number;
}) {
  const { theme } = design;
  const panel = useId();
  const [tab, select] = useState<Tab>('Activity');
  const [page, show] = useState<Destination>('room');
  const close = () => show('room');
  useBackStep(page === 'room' ? 0 : 1, close);
  const manage = () => show('manage');
  const compose = () => show('compose');
  const invite = () => show('invite');

  if (page === 'manage') return <Manage theme={theme} room={room} change={change} back={close} leave={leave} />;
  if (page === 'compose') return (
    <CheckIn theme={theme} room={room} back={close} change={updated => { change(updated); close(); }} />
  );
  if (typeof page === 'object') return (
    <Safety theme={theme} room={room} post={page.post} change={change} back={close} />
  );
  if (page === 'invite') return (
    <Page theme={theme} back={close} testID="groups-invite">
      <Heading theme={theme} title="Try an invite" detail={room.group.title} />
      <Face theme={theme} who={sampleGuest.author} size={84} />
      <Type theme={theme}>{sampleGuest.author} is a sample adult who will join the list and post a hello.</Type>
      <Caption theme={theme} icon="lock">This only changes the demo. No invitation is sent.</Caption>
      <Action theme={theme} label={`Add ${sampleGuest.author}`} onPress={() => {
        change(addPost({ ...room, roster: [...room.roster, sampleGuest.author] }, sampleGuest));
        close();
      }} />
    </Page>
  );

  return (
    <Page theme={theme} back={back} backLabel={backLabel} testID="groups-room"
      trailing={<Link theme={theme} label="Manage" icon="settings-2" onPress={manage} />}>
      <View style={s.close}>
        <Heading theme={theme} title={room.group.title} />
        {theme.id === 'pace' ? <KnownAs room={room} change={manage} /> : <Caption theme={theme} icon={room.muted ? 'bell-off' : 'circle-check'}>
          Joined as {room.alias}{room.muted ? ' · Muted' : ''} · Local demo
        </Caption>}
      </View>
      <Tabs theme={theme} tab={tab} select={select} panel={panel} />
      <View style={styles.panel} nativeID={panel}
        {...(Platform.OS === 'web' && { role: 'tabpanel' as const, 'aria-labelledby': `${panel}-${tab}`, tabIndex: 0 as const })}>
        {tab === 'Activity' ? (
          <>
            <Print theme={theme} art={room.group.art} />
            <Activity theme={theme} room={room} sharedWinId={sharedWinId} change={change}
              compose={compose} invite={invite} safety={post => show({ post })} />
          </>
        ) : tab === 'Together' ? (
          <Together design={design} reduced={reduced} room={room} compose={compose} />
        ) : (
          <Members theme={theme} room={room} manage={manage} invite={invite} />
        )}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', borderBottomWidth: v3.stroke.line },
  tabsOpen: { borderBottomWidth: 0 },
  tab: { minHeight: v3.size.pt46, alignItems: 'center', justifyContent: 'center', paddingVertical: v3.space.s8, borderBottomWidth: v3.stroke.heavy },
  tabLabel: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt22, textAlign: 'center' },
  panel: { gap: v3.space.s20 },
  track: { flexDirection: 'row', gap: v3.space.s6 },
  mark: { flex: 1, height: v3.size.pt46, alignItems: 'center', justifyContent: 'center' },
  member: { borderBottomWidth: v3.stroke.line, paddingBottom: v3.space.s12 },
  listed: { borderBottomWidth: 0, paddingVertical: v3.space.s8, paddingHorizontal: v3.space.s12 },
});
