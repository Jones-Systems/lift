// Looking for a group: search by any word, narrow it down with a few plain questions, and see who each group is for.
import { useRef, useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { Caption, Link, s } from '../../groups/ui';
import { Action } from '../../kit';
import { crew } from './crew.tokens';
import { door } from './directory.tokens';
import { Arch, swell } from './DirectoryDoor';
import { Frame, useRoom } from './DirectoryFrame';
import { walkIn } from './DirectoryOpening';
import { find, findable, fresh, loosen, noFilters, type Facet, type Looking } from './finding';
import { FindFilters } from './FindFilters';
import { voice, Words } from './lettering';
import { glance, pageOf } from './listings';
import type { Listing, Room } from './model';
import { Rise } from './motion';
import type { Common } from './shared';

export type FindStart = 'filtered' | 'open' | 'none';
/** What the review links open with. */
export const lookingFor = (start?: FindStart): Looking => start === 'filtered' ? { words: '', on: { ...noFilters, age: ['older'], start: ['starting'] } }
  : start === 'none' ? { words: '', on: { ...noFilters, age: ['older'], pace: ['serious'], hour: ['evening'] } } : fresh;

const quoted = (label: string) => label.startsWith('“') ? label : `“${label}”`;

function Field({ theme, words, change }: { theme: Theme; words: string; change(words: string): void }) {
  const [focused, setFocused] = useState(false);
  const input = useRef<TextInput>(null);
  const { narrow, large } = useRoom();
  return (
    <View style={[styles.field, { backgroundColor: theme.card, borderColor: focused ? theme.action : theme.line }]}>
      <Icon name="search" size={21} color={theme.action} />
      <TextInput ref={input} value={words} onChangeText={change} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} maxLength={60}
        accessibilityLabel="Search groups by name, words or goals" placeholder={narrow && large ? 'Any word' : 'A name, a word, a goal'} placeholderTextColor={theme.muted}
        returnKeyType="search" autoCorrect={false} testID="groups-search" style={[voice(theme, 'body'), styles.input]} />
      {words.length > 0 && (
        <PressFeedback accessibilityLabel="Clear the search" onPress={() => { change(''); input.current?.focus(); }} style={styles.clear}>
          <Icon name="x" size={19} color={theme.muted} />
        </PressFeedback>
      )}
    </View>
  );
}

/** One group: its own small door, who it is for, and a line of what it is like. */
function Result({ theme, group, asked, open }: { theme: Theme; group: Listing; asked: boolean; open(): void }) {
  const { large, narrow } = useRoom();
  const page = pageOf(group);
  const access = asked ? 'You’ve asked to join' : group.access === 'Open' ? undefined : 'By invitation';
  return (
    <PressFeedback kind="row" scale={swell} onPress={() => { walkIn(); open(); }} style={[styles.result, large && styles.stacked]}
      accessibilityLabel={[`Look inside ${group.title}`, glance(group), page.hook, access].filter(Boolean).join('. ')}>
      <View style={large ? styles.wide : narrow ? styles.artSmall : styles.art}>
        <Arch theme={theme} art={group.art} radius={large ? door.find.archLarge : door.find.arch} height={large ? door.find.sceneLarge : door.find.scene} turned={page.turned} />
      </View>
      <View style={large ? undefined : s.fill}>
        <Words theme={theme} role="strong">{group.title}</Words>
        <Words theme={theme} role="noteStrong" color={theme.action}>{glance(group)}</Words>
        <Words theme={theme} role="note" color={theme.muted}>{page.hook}</Words>
        {access && <View style={styles.access}>
          <Icon name={asked ? 'check' : 'mail'} size={15} color={theme.muted} />
          <Words theme={theme} role="note" color={theme.muted} style={s.shrink}>{access}</Words>
        </View>}
      </View>
    </PressFeedback>
  );
}

export function Find({ theme, rooms, asked, start, looking, look, open, create, back }: Common & {
  rooms: Room[]; start?: FindStart; asked: readonly string[]; looking: Looking; look(looking: Looking): void; open(group: Listing): void; create(): void; back(): void;
}) {
  const { large, short } = useRoom();
  const [facet, setFacet] = useState<Facet | undefined>(start === 'open' ? 'age' : undefined);
  const y = useRef(0);
  const all = findable(rooms);
  const found = find(all, looking);
  const busy = looking.words.trim().length > 0 || Object.values(looking.on).some(values => values.length > 0);
  const way = found.length ? undefined : loosen(all, looking);
  const count = !busy ? `${all.length} groups to look through` : found.length === 1 ? 'One group fits' : found.length ? `${found.length} groups fit` : 'No group fits all of that';
  return (
    <Frame theme={theme} back={back} backLabel="Groups" testID="groups-find" start={looking.y} scrolled={at => { y.current = at; }}>
      <Words theme={theme} role="headline">Find a group</Words>
      <Field theme={theme} words={looking.words} change={words => look({ words, on: looking.on })} />
      <FindFilters theme={theme} on={looking.on} change={on => look({ words: looking.words, on })} open={facet} setOpen={setFacet} />
      <View style={styles.count}>
        <View accessibilityLiveRegion="polite" aria-live="polite" style={s.shrink}><Words theme={theme} role="strong">{count}</Words></View>
        {busy && <Link theme={theme} label="Clear all" onPress={() => { setFacet(undefined); look(fresh); }} />}
      </View>
      {found.length > 0 ? (
        <View style={styles.list}>
          {found.map(group => (
            <Result key={group.id} theme={theme} group={group} asked={asked.includes(group.id)} open={() => { look({ ...looking, y: y.current }); open(group); }} />
          ))}
        </View>
      ) : (
        <Rise distance={18}>
          <View style={styles.none}>
            {/* On a small phone the way out matters more than the picture. */}
            {!short && <View style={styles.moon}><Arch theme={theme} art="moon" radius={door.find.none / 2} height={door.find.none} /></View>}
            <Words theme={theme} style={styles.middle}>
              {way ? `You’re close. Without ${quoted(way.label)}, ${way.count === 1 ? 'one group fits' : `${way.count} groups fit`}.` : 'Those are good things to want together. Nobody here has started that group yet.'}
            </Words>
            <View style={[styles.ways, large && styles.column]}>
              {way ? <Action theme={theme} label={`Drop ${quoted(way.label)}`} onPress={() => look(way.next)} />
                : <Action theme={theme} label="Show every group" onPress={() => look(fresh)} />}
              <Action theme={theme} kind="quiet" icon="plus" label="Start one like that" onPress={create} />
            </View>
          </View>
        </Rise>
      )}
      <Caption theme={theme} icon="info">Ages are who’s mostly there, never a rule. These are sample groups, and searching stays on this device.</Caption>
    </Frame>
  );
}

const noOutline = Platform.OS === 'web' ? { outlineStyle: 'none' as never } : {};
const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s10, minHeight: door.find.field, borderWidth: v3.stroke.outline, borderRadius: crew.radius.card, paddingLeft: v3.space.s16, paddingRight: v3.space.s4 },
  input: { flex: 1, minWidth: 0, paddingVertical: v3.space.s10, ...noOutline },
  clear: { width: v3.size.touchMinimum, height: v3.size.touchMinimum, alignItems: 'center', justifyContent: 'center' },
  count: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: v3.space.s12, minHeight: v3.size.pt46 },
  list: { gap: v3.space.s18 },
  result: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s14 },
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: v3.space.s8 },
  art: { width: door.find.art },
  artSmall: { width: door.find.artSmall },
  wide: { width: '100%' },
  access: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s5 },
  none: { alignItems: 'center', gap: v3.space.s16, paddingVertical: v3.space.s12 },
  moon: { width: door.find.none * 2 },
  middle: { textAlign: 'center' },
  ways: { alignSelf: 'stretch', gap: v3.space.s4 },
  column: { flexDirection: 'column' },
});
