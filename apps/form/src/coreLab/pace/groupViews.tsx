import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { goal, visibleCheckIns, visiblePosts, type Identity, type Room } from '../groups/model';
import { Icon } from '../../features/shared/icons';
import { groupWords } from './groupWords';
import { Button, p, Txt, useLarge } from './kit';
import { Counter, run, Tap, useStill } from './motion';

const g = { face: 46, small: 40, bar: 6, number: 64, tick: 18 } as const;

/** Someone in a group: the first letter of their name in a quiet circle. */
export function Initial({ who, size = g.face, on, me }: { who: string; size?: number; /** They have checked in. */ on?: boolean; /** The person using the app, who has a plain mark in place of a letter. */ me?: boolean }) {
  const name = groupWords(who);
  return (
    <View style={[s.face, { width: size, height: size, borderRadius: size }, on === false && s.waiting]} accessible={false}>
      {me ? <Icon name="user-round" size={p.size.icon} color={on === false ? p.theme.muted : p.theme.ink} />
        : <Txt role={size < g.small ? 'small' : 'strong'} color={on === false ? p.theme.muted : p.theme.ink} style={s.letter}>{name.charAt(0)}</Txt>}
      {on && <View style={s.tick}><Icon name="check" size={p.space.m} color={p.theme.onAction} /></View>}
    </View>
  );
}

/** The name a group sees, said together with what it does not see. */
export const knownAs = (alias: string) => `The group knows you as ${groupWords(alias)}. Your own name stays private.`;

/** Under a group's title: the name used there, and the way to change it. */
export function KnownAs({ room, change }: { room: Room; change(): void }) {
  const large = useLarge();
  return (
    <View style={s.known}>
      <Txt role="detail" color={p.theme.muted} style={!large && s.knownWords}>{knownAs(room.alias)}{room.muted ? ' Updates are muted.' : ''}</Txt>
      <Button kind="plain" compact label="Change name" text="Change" onPress={change} style={s.rename} />
    </View>
  );
}

/** The first people to check in, in the order the crew is listed everywhere, with the person using the app last. */
const firstCheckIns = (room: Room) => {
  const place = (who: Identity | 'me') => who === 'me' ? room.roster.length : room.roster.indexOf(who);
  return visibleCheckIns(room).slice(-goal).sort((a, b) => place(a.author) - place(b.author));
};

/** Who has checked in, by name, and the places still open. */
export function CheckedIn({ room }: { room: Room }) {
  const large = useLarge();
  const here = firstCheckIns(room);
  const mine = here.some(post => post.author === 'me');
  const open = Math.max(0, goal - here.length);
  return (
    <View style={s.people} accessible accessibilityLabel={`${here.length} of ${goal} checked in. ${here.map(post => post.author === 'me' ? 'You' : groupWords(post.author)).join(', ')}`}>
      {here.map(post => (
        <View key={post.id} style={s.person}>
          <Initial who={post.author} me={post.author === 'me'} on />
          {!large && <Txt role="small" center>{post.author === 'me' ? 'You' : groupWords(post.author)}</Txt>}
        </View>
      ))}
      {Array.from({ length: open }, (_, i) => (
        <View key={`open-${i}`} style={s.person}>
          {!mine && !i ? <Initial who={room.alias} me on={false} /> : <View style={[s.face, s.waiting, s.open]} />}
          {!large && <Txt role="small" center color={p.theme.muted}>{!mine && !i ? 'You' : ' '}</Txt>}
        </View>
      ))}
    </View>
  );
}

/** A joined group on the list of groups: who has checked in and the last thing someone wrote. */
export function JoinedGroup({ room, label, open }: { room: Room; label: string; open(): void }) {
  const large = useLarge();
  const latest = visiblePosts(room)[0];
  const count = visibleCheckIns(room).length;
  return (
    <Tap label={label} onPress={open} testID="groups-featured" give={0.985} style={s.joined}>
      <View style={s.head}>
        <View style={s.fill}>
          <Txt role="title">{groupWords(room.group.title)}</Txt>
          <Txt role="detail" color={p.theme.muted}>{room.muted ? 'Muted' : count ? `${count} of ${goal} checked in` : 'Be the first to say hello'}</Txt>
        </View>
        <Icon name="chevron-right" size={p.size.icon} color={p.theme.accent} />
      </View>
      <CheckedIn room={room} />
      {latest && (
        <View style={s.quote}>
          <Txt role="strong">{latest.author === 'me' ? 'You' : groupWords(latest.author)}</Txt>
          <Txt lines={large ? undefined : 3}>{groupWords(latest.text)}</Txt>
        </View>
      )}
    </Tap>
  );
}

/** Who is here today, with a way to join in, at the top of what people wrote. */
export function CheckInBar({ room, compose }: { room: Room; compose(): void }) {
  const here = firstCheckIns(room);
  const mine = here.some(post => post.author === 'me');
  const others = here.filter(post => post.author !== 'me').map(post => groupWords(post.author));
  return (
    <View style={s.joinIn}>
      <View style={s.words}>
        <Txt role="strong">{here.length ? `${here.length} of ${goal} checked in` : 'No one has checked in yet'}</Txt>
        {(mine || others.length > 0) && <Txt role="detail" color={p.theme.muted}>{[...others, ...mine ? ['You'] : []].join(', ')}</Txt>}
      </View>
      <Button compact kind={mine ? 'soft' : 'primary'} label="Check in" onPress={compose} testID="groups-compose" />
    </View>
  );
}

/** How far the group has come toward its goal: a number that rolls and a line that draws from its start. */
export function GroupGoal({ room }: { room: Room }) {
  const still = useStill();
  const count = visibleCheckIns(room).length;
  const share = Math.min(1, count / goal);
  const along = useSharedValue(still ? share : 0);
  useEffect(() => { along.value = still ? share : withTiming(share, run(900)); }, [along, share, still]);
  const line = useAnimatedStyle(() => ({ width: `${along.value * 100}%` as const }));
  const value = { min: 0, max: goal, now: Math.min(count, goal), text: `${count} ${count === 1 ? 'check-in' : 'check-ins'}, goal ${goal}` };
  return (
    <View style={s.goal}>
      <View style={s.count}>
        <Counter value={`${count}`} label={`${count} checked in`} size={g.number} fresh maxScale={1.2} />
        <Txt role="lead" style={s.shrink}>{`of ${goal} checked in`}</Txt>
      </View>
      <View accessible accessibilityRole="progressbar" accessibilityLabel="Group check-ins" accessibilityValue={value}
        aria-valuemin={value.min} aria-valuemax={value.max} aria-valuenow={value.now} aria-valuetext={value.text} style={s.bed}>
        <Animated.View style={[s.bar, line]} />
      </View>
      <CheckedIn room={room} />
    </View>
  );
}

/** Three short sections of a group, side by side, with a line that slides under the open one. */
export function useTabLine(at: number) {
  const still = useStill();
  const [wide, setWide] = useState(0);
  const x = useSharedValue(at);
  useEffect(() => { x.value = still ? at : withTiming(at, run(260)); }, [at, still, x]);
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * wide }] }));
  return { measure: (width: number, count: number) => setWide(width / count), mark: wide > 0 && <Animated.View pointerEvents="none" style={[s.under, { width: wide }, line]}><View style={s.stroke} /></Animated.View> };
}

/** The initials of someone in a list of messages. */
export const Speaker = ({ who, size }: { who: Identity; size?: number }) => <Initial who={who} size={size && Math.min(size, g.face)} />;

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  face: { backgroundColor: p.theme.card, borderWidth: p.size.hair, borderColor: p.theme.line, alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: p.theme.bold },
  waiting: { backgroundColor: p.color.clear, borderWidth: p.size.hair * 1.5, borderColor: p.theme.muted },
  open: { width: g.face, height: g.face, borderRadius: g.face, borderColor: p.theme.line },
  tick: { position: 'absolute', right: -p.space.xxs, bottom: -p.space.xxs, width: g.tick, height: g.tick, borderRadius: g.tick, backgroundColor: p.theme.action, alignItems: 'center', justifyContent: 'center' },
  known: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: p.space.s },
  knownWords: { flexGrow: 1, flexShrink: 1, flexBasis: '56%' },
  rename: { paddingHorizontal: 0 },
  people: { flexDirection: 'row', justifyContent: 'space-between', gap: p.space.xs },
  person: { flex: 1, alignItems: 'center', gap: p.space.xs },
  joined: { backgroundColor: p.theme.soft, borderRadius: p.radius.l, padding: p.space.ml, gap: p.space.ml },
  head: { flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  quote: { gap: p.space.xxs },
  joinIn: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: p.space.m },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: '50%' },
  goal: { gap: p.space.ml },
  count: { flexDirection: 'row', alignItems: 'baseline', gap: p.space.s },
  bed: { height: g.bar, borderRadius: g.bar, backgroundColor: p.theme.line, overflow: 'hidden' },
  bar: { height: g.bar, borderRadius: g.bar, backgroundColor: p.theme.action },
  under: { position: 'absolute', left: 0, bottom: 0, alignItems: 'center' },
  stroke: { height: p.space.xxs * 1.5, width: '56%', borderRadius: p.space.xxs, backgroundColor: p.theme.action },
});
