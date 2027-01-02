// One person, close up: how they look, their own line, what you share and something kind to do. What to do when
// something isn't right is further down the same page, so it is always in the same place and never in the way.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon, type IconName } from '../../../features/shared/icons';
import { lucideIcons } from '../../../features/shared/lucideIcons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { Face, Print } from '../../groups/art';
import { Caption, s } from '../../groups/ui';
import { Action } from '../../kit';
import { chat } from './chat.tokens';
import { crew } from './crew.tokens';
import { door } from './directory.tokens';
import { Frame, useRoom } from './DirectoryFrame';
import { Header } from './DirectoryHeader';
import { Words } from './lettering';
import { Switch } from './ManageSwitch';
import { spoken } from './MessageCheer';
import { fullSun, patchMessage, visibleCheckIns, visibleMessages, type Identity, type Reason, type Room } from './model';
import { Burst } from './motion';
import { block, hush, ownLine, report } from './neighbors';
import { Reasons } from './Safety';
import type { Common } from './shared';
import { FeelingMark } from './TogetherMarks';

/** `care` opens the page at the part for when something isn't right. */
export type PersonStart = 'block' | 'report' | 'care';
type Props = Common & {
  room: Room; rooms: Room[]; who: Identity; start?: PersonStart; change(room: Room): void;
  /** What someone decides about a person holds in all their groups. */
  changeAll(rooms: Room[]): void; back(): void;
};

/** One tap, and a little light around the heart. A second tap takes it back. */
function CheerThem({ theme, who, on, press }: { theme: Theme; who: Identity; on: boolean; press(): void }) {
  return (
    <PressFeedback haptic="light" accessibilityLabel={`Cheer for ${who}`} accessibilityState={{ selected: on }} onPress={press}
      style={[styles.cheer, { backgroundColor: on ? chat.heart.bed : theme.card }]}>
      <View>
        <Burst beat={Number(on)} />
        <Svg width={door.person.heart} height={door.person.heart} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Path d={lucideIcons.heart[0].d} fill={on ? chat.heart.rest : 'none'} stroke={on ? chat.heart.rest : theme.action} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
      <Words theme={theme} role="strong" color={theme.action} style={s.shrink}>{on ? `You cheered for ${who}` : `Cheer for ${who}`}</Words>
    </PressFeedback>
  );
}

/** Today's check-in, or else the last thing they wrote, with a cheer to give. */
function Kind({ theme, room, who, change }: Pick<Props, 'theme' | 'room' | 'who' | 'change'>) {
  const checkIn = visibleCheckIns(room).find(item => item.author === who);
  const message = visibleMessages(room).findLast(item => item.author === who && item.text);
  const item = checkIn ?? message;
  if (!item) return null;
  const cheer = () => change(checkIn ? { ...room, checkIns: room.checkIns.map(c => c.id === checkIn.id ? { ...c, cheered: !c.cheered } : c) }
    : patchMessage(room, item.id, m => ({ ...m, cheered: !m.cheered })));
  return (
    <View style={styles.kind}>
      <View style={styles.feeling}>
        {checkIn && <FeelingMark feeling={checkIn.feeling} size={28} />}
        <Words theme={theme} role="strong" style={s.shrink}>{checkIn ? checkIn.feeling : 'In the chat'}</Words>
        <Words theme={theme} role="note" color={theme.muted}>{item.when}</Words>
      </View>
      {!!(checkIn ? checkIn.note : message?.text) && <Words theme={theme}>{checkIn ? checkIn.note : message?.text}</Words>}
      <CheerThem theme={theme} who={who} on={!!item.cheered} press={cheer} />
    </View>
  );
}

function Shared({ theme, rooms }: { theme: Theme; rooms: Room[] }) {
  const { large } = useRoom();
  return (
    <View style={[styles.shared, large && styles.column]}>
      <View style={styles.prints}>
        {rooms.map(({ group }, i) => (
          <View key={group.id} style={[styles.print, { borderColor: theme.paper }, i > 0 && styles.next]}><Print theme={theme} art={group.art} size={door.person.print} /></View>
        ))}
      </View>
      <Words theme={theme} style={s.shrink}>You’re both in <Words theme={theme} role="strong">{spoken(rooms.map(room => room.group.title))}</Words></Words>
    </View>
  );
}

function Row({ theme, icon, label, detail, press }: { theme: Theme; icon: IconName; label: string; detail: string; press(): void }) {
  return (
    <PressFeedback kind="row" accessibilityLabel={label} accessibilityHint={detail} onPress={press} style={styles.row}>
      <View style={styles.icon}><Icon name={icon} size={22} color={theme.action} /></View>
      <View style={s.fill}>
        <Words theme={theme} role="strong">{label}</Words>
        <Words theme={theme} role="note" color={theme.muted}>{detail}</Words>
      </View>
      <Icon name="chevron-right" size={21} color={theme.action} />
    </PressFeedback>
  );
}

/** One question at a time: the person, what would happen, and two clear answers. */
function Asking({ theme, room, who, title, back, dock, children, testID }: {
  theme: Theme; room: Room; who: Identity; title: string; back(): void; dock: ReactNode; children: ReactNode; testID: string;
}) {
  return (
    <Frame theme={theme} back={back} testID={testID} header={portrait(theme, room, who, door.person.small, true)} dock={dock}>
      <Words theme={theme} role="headline" style={styles.title}>{title}</Words>
      {children}
    </Frame>
  );
}

function portrait(theme: Theme, room: Room, who: Identity, size: number, small = false) {
  const height = small ? door.person.low : door.person.high;
  return { height, art: (
    <Header theme={theme} art={room.group.art} height={height} light={visibleCheckIns(room).length / fullSun} aside>
      <View style={[styles.frame, { borderColor: theme.paper, borderRadius: size }]}><Face who={who} size={size} /></View>
    </Header>
  ) };
}

export function PersonPage({ theme, room, rooms, who, start, change, changeAll, back }: Props) {
  const { short } = useRoom();
  const [step, go] = useState<'page' | 'block' | 'report'>(start === 'block' || start === 'report' ? start : 'page');
  const [reason, choose] = useState<Reason>();
  // After a question, the page opens where it was asked.
  const [low, setLow] = useState(start !== undefined);
  const close = () => { setLow(true); go('page'); };
  const you = who === room.alias;
  const blocked = room.blocked.includes(who);
  const hushed = !!room.hushed?.includes(who);
  const noted = room.reported?.[who];
  const both = rooms.filter(item => item.roster.includes(who));
  const joined = room.news.find(item => item.text === `${who} joined the crew.`)?.when;

  if (step === 'block') return (
    <Asking theme={theme} room={room} who={who} title={`Block ${who}?`} back={close} testID="groups-block" dock={<>
      <Action theme={theme} kind="tonal" label="Not now" onPress={close} />
      <Action theme={theme} kind="outline" icon="ban" label={`Block ${who}`} onPress={() => { changeAll(block(rooms, who, true)); setLow(false); go('page'); }} />
    </>}>
      <Words theme={theme}>You won’t see {who} or anything they write, in any of your groups.</Words>
      <Words theme={theme}>They aren’t told.</Words>
      <Caption theme={theme} icon="undo-2">You can undo it on this page, or in Manage.</Caption>
    </Asking>
  );
  if (step === 'report') return (
    <Asking theme={theme} room={room} who={who} title={`Report ${who}`} back={close} testID="groups-report" dock={<>
      <Words theme={theme} role="note" color={theme.muted} style={styles.center}>This demo sends no report. It’s only noted on this device.</Words>
      <Action theme={theme} icon="flag" label="Note it here" disabled={!reason} onPress={() => { changeAll(report(rooms, who, reason)); close(); }} />
    </>}>
      <Words theme={theme} role="strong">What’s wrong?</Words>
      <Reasons theme={theme} selected={reason} choose={choose} label="What’s wrong?" />
    </Asking>
  );
  return (
    <Frame theme={theme} back={back} testID="groups-person" start={low && !blocked ? 'foot' : undefined}
      header={portrait(theme, room, who, short ? door.face.youShort : door.face.you, short)}>
      <View style={styles.title} accessibilityLiveRegion={blocked ? 'polite' : undefined} aria-live={blocked ? 'polite' : undefined}>
        <Words theme={theme} role="headline">{blocked ? `${who} is blocked` : `${who}${you ? ' (you)' : ''}`}</Words>
        <Words theme={theme} style={styles.line}>
          {you ? 'This is how the crew sees you: your name here and your picture, nothing more.'
            : blocked ? 'You don’t see them or anything they write, in any of your groups. They haven’t been told.'
              : ownLine[who] ?? `Part of ${room.group.title}.`}
        </Words>
        {joined && !blocked && !you && <Words theme={theme} role="note" color={theme.muted}>{joined === 'Just now' ? 'Just joined' : `Joined on ${joined}`}</Words>}
      </View>
      {you ? <Caption theme={theme} icon="settings-2">Change your name, or whether you’re listed, in Manage.</Caption> : blocked ? (
        <Action theme={theme} kind="outline" icon="undo-2" label={`Unblock ${who}`} onPress={() => changeAll(block(rooms, who, false))} />
      ) : <>
        <Kind theme={theme} room={room} who={who} change={change} />
        <Shared theme={theme} rooms={both} />
      </>}
      {!you && <View style={styles.care}>
        <Words theme={theme} role="strong">If something isn’t right</Words>
        {!blocked && <Switch theme={theme} icon="eye-off" label="Hide their messages" on={hushed} change={on => changeAll(hush(rooms, who, on))}
          detail="In every group. They still show in People." />}
        {noted ? (
          <View style={styles.row} accessibilityLiveRegion="polite" aria-live="polite">
            <View style={styles.icon}><Icon name="flag" size={22} color={theme.action} /></View>
            <View style={s.fill}>
              <Words theme={theme} role="strong">Noted: {noted.toLowerCase()}</Words>
              <Words theme={theme} role="note" color={theme.muted}>On this device only. No report was sent.</Words>
            </View>
            <PressFeedback accessibilityLabel="Take back the note" onPress={() => changeAll(report(rooms, who))} style={styles.undo}>
              <Words theme={theme} role="noteStrong" color={theme.action}>Undo</Words>
            </PressFeedback>
          </View>
        ) : <Row theme={theme} icon="flag" label={`Report ${who}`} detail="This demo sends no report." press={() => go('report')} />}
        {!blocked && <Row theme={theme} icon="ban" label={`Block ${who}`} detail="You won’t see them at all. You can undo it." press={() => go('block')} />}
      </View>}
    </Frame>
  );
}

const styles = StyleSheet.create({
  title: { gap: v3.space.s4 },
  line: { fontSize: v3.typeSize.pt18, lineHeight: v3.leading.pt26 },
  frame: { position: 'absolute', left: door.you, bottom: 0, borderWidth: door.face.youRing },
  kind: { backgroundColor: crew.color.sand, borderRadius: crew.radius.card, borderTopLeftRadius: crew.radius.tail, paddingHorizontal: v3.space.s16, paddingTop: v3.space.s14, paddingBottom: v3.space.s16, gap: v3.space.s4 },
  feeling: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: v3.space.s10 },
  cheer: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: v3.space.s10, minHeight: door.person.cheer, maxWidth: '100%', borderRadius: crew.radius.pill, paddingHorizontal: v3.space.s18, marginTop: v3.space.s8 },
  shared: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12 },
  column: { flexDirection: 'column', alignItems: 'flex-start' },
  prints: { flexDirection: 'row' },
  print: { borderWidth: door.face.ring, borderRadius: crew.radius.pill, overflow: 'hidden' },
  next: { marginLeft: -door.person.overlap },
  care: { gap: v3.space.s2, paddingTop: v3.space.s8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, minHeight: v3.size.pt56, paddingVertical: v3.space.s6 },
  icon: { width: v3.size.pt24, alignItems: 'center' },
  undo: { minHeight: v3.size.touchMinimum, minWidth: v3.size.touchMinimum, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
