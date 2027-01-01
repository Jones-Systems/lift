// Your group at a glance: who has started, and one tap to cheer them on.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { TODAY, weekOf } from '../../core/dates';
import { useForm } from '../../core/store';
import type { Facts } from '../../core/types';
import { Button, Icon, IconButton, Section, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook, wordsWide } from '../../look';
import { Face } from './Face';
import { crewLine, friendsOf, fully, inLines, movedToday, myGroups, peopleStart, sayNames, shortly, YOU, type Friend, type Group } from './groups';
import { sizes } from './tokens';

const MOST = 4;
/** This person, the way the app knows them: this week's workouts, and today. */
export function you(s: Pick<Facts, 'workouts' | 'live' | 'sessions' | 'profile'>): Friend {
  const week = weekOf(TODAY), planned = s.workouts.filter((w) => week.includes(w.date)), done = s.workouts.some((w) => w.date === TODAY && w.done);
  return { id: 'you', name: s.profile.name || YOU, week: planned.length ? { done: planned.filter((w) => w.done).length, of: planned.length } : null, today: s.live ? 'doing' : done ? 'done' : undefined };
}
export function useCheer() {
  const { mine } = useForm(), [kept, keep] = mine('people', peopleStart);
  return { sent: (f: Friend) => kept.cheers.includes(f.id), cheer: (f: Friend) => keep({ cheers: [...kept.cheers, f.id] }, `Cheer sent to ${f.name}.`) };
}

export function Crew({ group }: { group: Group }) {
  const { s, go, mine } = useForm(), styles = useStyles(), { roomy: big, narrow, scale, width } = useLook(), roomy = big || wordsWide('Private', scale, 6.6) > (width - size.gutter * 2) / (MOST + 1), box = narrow ? 'snug' : 'large', [kept] = mine('people', peopleStart), { sent, cheer } = useCheer(), me = you(s), friends = friendsOf(kept, group);
  const room = friends.length > MOST ? MOST - 1 : MOST, shown = friends.slice(0, room), more = friends.length - shown.length, all = () => go('group', { id: group.id });
  return <View testID="crew" style={styles.crew}>
    <CrewWords group={group} friends={friends} me={me} />
    {roomy ? <View style={styles.list}>{shown.filter((f, i) => movedToday(f) || i < 2).map((f) => <PersonLine key={f.id} f={f} />)}<Button small kind="quiet" label="See everyone" onPress={all} style={styles.start} /></View>
      : <View style={styles.row}>
        <View accessible accessibilityLabel={`You. ${me.week || me.today ? fully(me) : 'Nothing planned this week'}`} style={styles.person}><Face box={box} name={me.name} week={me.week} on={movedToday(me)} live={me.today === 'doing'} /><View style={styles.words}><Txt role="bodyStrong" numberOfLines={1}>You</Txt><Txt role="caption" tone={movedToday(me) ? 'action' : 'soft'} numberOfLines={1}>{me.week || me.today ? shortly(me) : ''}</Txt></View></View>
        {shown.map((f) => { const has = sent(f); return <Tap key={f.id} testID={`cheer-${f.id}`} disabled={has} label={`${f.name}. ${fully(f)}. ${has ? 'Cheer sent' : 'Send a cheer'}`} onPress={() => cheer(f)} style={styles.person}>
          <View><Face box={box} name={f.name} week={f.week} on={movedToday(f)} live={f.today === 'doing'} /><Heart sent={has} /></View>
          <View style={styles.words}><Txt role="bodyStrong" numberOfLines={1}>{f.name}</Txt><Txt role="caption" tone={has || movedToday(f) ? 'action' : 'soft'} numberOfLines={1}>{has ? 'Cheered' : shortly(f)}</Txt></View>
        </Tap>; })}
        {more ? <Tap testID="crew-more" label={`${more} more people. See everyone`} onPress={all} style={styles.person}><View style={styles.spare}><View style={styles.more}><Txt role="bodyStrong" maxFontSizeMultiplier={1.2}>{`+${more}`}</Txt></View></View><Txt role="bodyStrong" numberOfLines={1}>See all</Txt></Tap> : null}
        {friends.length < 2 ? <Tap testID="crew-invite" label="Invite someone" onPress={() => go('group-manage', { id: group.id })} style={styles.person}><View style={styles.spare}><View style={styles.more}><Icon name="plus" tone="action" /></View></View><Txt role="bodyStrong" numberOfLines={1}>Invite</Txt></Tap> : null}
      </View>}
  </View>;
}
/** The one sentence someone reads first. */
export function CrewWords({ group, friends, me }: { group: Group; friends: Friend[]; me: Friend }) {
  const cheered = movedToday(me) ? group.cheered : undefined;
  return <View accessibilityLiveRegion="polite">{cheered?.length ? <Txt role="bodyStrong" tone="action">{`${sayNames(cheered)} cheered you on.`}</Txt> : null}<Txt tone="soft">{crewLine(friends)}</Txt></View>;
}
/** A heart that fills when the cheer goes, with one small heart rising from it. */
function Heart({ sent }: { sent: boolean }) {
  const styles = useStyles(), { calm } = useLook(), [at] = useState(() => new Animated.Value(sent ? 1 : 0)), was = useRef(sent);
  useEffect(() => { if (was.current === sent) return undefined; was.current = sent; if (!sent || calm) { at.setValue(sent ? 1 : 0); return undefined; } const run = Animated.timing(at, { toValue: 1, duration: 720, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, sent]);
  const between = (from: number, mid: number, to: number) => at.interpolate({ inputRange: [0, 0.35, 1], outputRange: [from, mid, to] });
  return <View pointerEvents="none" style={styles.heartSpot}>
    {sent && !calm ? <Animated.View style={[styles.rise, { opacity: between(0, 0.9, 0), transform: [{ translateY: between(0, -16, -40) }, { scale: between(0.8, 1.1, 1.3) }] }]}><Icon name="heart" tone="action" box={size.iconSmall} /></Animated.View> : null}
    <Animated.View style={[styles.heart, sent && styles.heartOn, { transform: [{ scale: sent ? between(1, 1.25, 1) : 1 }] }]}><Icon name={sent ? 'check' : 'heart'} tone={sent ? 'onAction' : 'action'} box={15} /></Animated.View>
  </View>;
}

/** One person in a full list: who, how their day is going, and the cheer. */
export function PersonLine({ f, onPress }: { f: Friend; /** Opens what can be done about them. */ onPress?: () => void }) {
  const styles = useStyles(), { roomy, narrow } = useLook(), { sent, cheer } = useCheer(), has = sent(f), me = f.id === 'you';
  const who = <><Face box="small" name={f.name} week={f.week} on={movedToday(f)} live={f.today === 'doing'} /><View style={styles.grow}><Txt role="bodyStrong">{me ? YOU : f.name}</Txt>{(me && !f.week && !f.today ? ['Nothing planned this week'] : inLines(f)).map((x, i) => <Txt key={x} role="meta" tone={!i && movedToday(f) ? 'action' : 'soft'}>{x}</Txt>)}</View></>;
  return <View style={[styles.line, roomy && styles.lineTall]}>
    {onPress ? <Tap testID={`person-${f.id}`} label={`${f.name}. ${fully(f)}`} hint="Block or report" onPress={onPress} style={styles.who}>{who}</Tap> : <View accessible accessibilityLabel={`${me ? YOU : f.name}. ${fully(f)}`} style={styles.who}>{who}</View>}
    {me ? null : narrow && !roomy ? <IconButton icon={has ? 'check' : 'heart'} testID={`cheer-${f.id}`} on={has} tone={has ? 'action' : 'ink'} label={has ? `Cheer sent to ${f.name}` : `Cheer ${f.name}`} onPress={has ? undefined : () => cheer(f)} /> : <Button small kind="quiet" icon={has ? 'check' : 'heart'} testID={`cheer-${f.id}`} disabled={has} label={has ? 'Cheered' : 'Cheer'} spoken={has ? `Cheer sent to ${f.name}` : `Cheer ${f.name}`} onPress={() => cheer(f)} style={has ? styles.has : undefined} />}
  </View>;
}
/** The whole part for another screen: the group's name, the way in and the faces, or a first step when there is no group. */
export function CrewGlance() {
  const { go, mine } = useForm(), [kept] = mine('people', peopleStart), group = myGroups(kept)[0];
  return group ? <Section title={group.name} action="Open" onAction={() => go('group', { id: group.id })}><Crew group={group} /></Section>
    : <Section title="Work out with people you know"><NoCrew /></Section>;
}
export function NoCrew() {
  const { go } = useForm(), styles = useStyles();
  return <View style={styles.list}><Txt tone="soft">See when a friend starts, and cheer them on. You choose what they see of you.</Txt><Button small kind="quiet" icon="users-round" testID="crew-start" label="Start or join a group" onPress={() => go('find-group')} style={styles.start} /></View>;
}
const useStyles = makeStyles(({ c, narrow }) => ({
  crew: { gap: space.s16 }, row: { flexDirection: 'row' }, person: { ...sizes.person, alignItems: 'center', gap: space.s4 }, words: { alignItems: 'center', alignSelf: 'stretch' }, grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' },
  list: { gap: space.s12 }, spare: { ...(narrow ? sizes.spareSnug : sizes.spare), alignItems: 'center', justifyContent: 'center' }, more: { ...sizes.more, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' },
  heartSpot: { position: 'absolute', ...sizes.heartSpot, alignItems: 'center', justifyContent: 'center' }, heart: { ...sizes.heart, backgroundColor: c.panel, borderWidth: size.line, borderColor: c.stageDeep, alignItems: 'center', justifyContent: 'center' }, heartOn: { backgroundColor: c.action, borderColor: c.panel }, rise: { position: 'absolute' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s16, paddingVertical: space.s12 }, lineTall: { flexDirection: 'column', alignItems: 'flex-start' }, who: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target }, has: { backgroundColor: c.chosen, ...sizes.full },
}));
