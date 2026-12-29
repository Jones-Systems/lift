// Choosing an exercise to add: search, narrow by kind, look at one where it stands in the list, add it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { count, describe, exercise, find, fresh, KIND_NAME, KINDS, minutes, total, verdict, type Exercise, type Kind, type Workout } from './model';
import { Chip, IconButton, Link, Sheet, Txt, useSetting, WEB } from './parts';
import { Person } from './Person';
import { c, s, size, type } from './tokens';

export type LibraryStart = { kind?: Kind | null; query?: string; look?: string | null };

export function Library({ workout, limit, start, onAdd, onClose }: { workout: Workout; limit: number | null; start: LibraryStart; onAdd: (id: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState(start.query ?? ''), [kind, setKind] = useState<Kind | null>(start.kind ?? null), [look, setLook] = useState<string | null>(start.look ?? null), field = useRef<TextInput | null>(null), { text } = useSetting();
  const has = useMemo(() => new Set(workout.map((i) => i.id)), [workout]), found = useMemo(() => find(query, kind), [query, kind]);
  const elsewhere = kind && query.trim() && !found.length ? find(query, null).length : 0;
  // With nothing asked for, what would even out this workout comes first.
  const wanted = !query.trim() && !kind ? verdict(workout).add : null, first = wanted ? found.filter((e) => e.kind === wanted && !has.has(e.id)).slice(0, 3) : [], rest = found.filter((e) => !first.includes(e));
  const groups: { title: string; list: Exercise[] }[] = [];
  if (first.length) groups.push({ title: 'Would even out this workout', list: first });
  for (const k of KINDS) { const list = rest.filter((e) => e.kind === k); if (list.length) groups.push({ title: kind || query.trim() ? '' : KIND_NAME[k], list }); }
  const sum = total(workout), room = limit === null ? null : limit - sum;
  const row = (e: Exercise) => <Found key={e.id} exercise={e} open={look === e.id} inside={has.has(e.id)} room={room} onLook={() => setLook(look === e.id ? null : e.id)} onAdd={() => onAdd(e.id)} />;
  return (
    <Sheet testID="ed2-library" title="Add an exercise" closeLabel="Close without adding" full onClose={onClose} head={(
      <View>
        <Txt as="small" tone={c.soft} style={s.groupNote}>{room === null ? `${sum} min so far` : room > 0 ? `${sum} min so far, room for ${room} more` : room === 0 ? `${sum} min so far, as long as you planned` : `${sum} min so far, ${-room} over your ${limit}`}</Txt>
        <View style={s.search}>
          <Icon name="search" size={size.iconSmall} color={c.soft} />
          <TextInput ref={field} testID="ed2-search" value={query} onChangeText={(q) => { setQuery(q); setLook(null); }} placeholder="Name, muscle or equipment" placeholderTextColor={c.soft} accessibilityLabel="Search exercises" autoCorrect={false} returnKeyType="search" style={[s.input, { fontSize: type.body[0] * text }]} />
          {query ? <IconButton icon="x" label="Clear search" onPress={() => { setQuery(''); field.current?.focus(); }} /> : null}
        </View>
        <View style={s.chips}>
          <Chip label="All" on={kind === null} onPress={() => setKind(null)} />
          {KINDS.map((k) => <Chip key={k} testID={`ed2-kind-${k}`} label={KIND_NAME[k]} on={kind === k} onPress={() => { setKind(kind === k ? null : k); setLook(null); }} />)}
        </View>
      </View>
    )}>
      {groups.map((g) => <View key={g.title || g.list[0].id}>{g.title ? <Txt as="smallStrong" tone={c.soft} style={s.groupTitle} accessibilityRole="header">{g.title}</Txt> : null}{g.list.map(row)}</View>)}
      {!found.length ? (
        <View style={s.none}>
          <Txt as="name">{`Nothing called “${query.trim()}”${kind ? ` under ${KIND_NAME[kind]}` : ''}`}</Txt>
          {elsewhere ? <Link label={`Show ${count(elsewhere, 'match')}`.replace('matchs', 'matches') + ' of every kind'} onPress={() => setKind(null)} style={s.linkStart} />
            : <><Txt tone={c.soft}>Try a muscle, such as “back”, or what you have, such as “dumbbell”.</Txt><Link label="Show all exercises" onPress={() => { setQuery(''); setKind(null); }} style={s.linkStart} /></>}
        </View>
      ) : null}
    </Sheet>
  );
}

function Found({ exercise: e, open, inside, room, onLook, onAdd }: { exercise: Exercise; open: boolean; inside: boolean; room: number | null; onLook: () => void; onAdd: () => void }) {
  const box = useRef<View | null>(null);
  const { calm } = useSetting(), [turn, setTurn] = useState(0), [live, setLive] = useState(true), item = useMemo(() => fresh(e.id), [e.id]), adds = minutes(item), over = room === null ? 0 : adds - Math.max(0, room);
  // What opens under a name near the bottom comes into view with it.
  useEffect(() => { if (open && WEB) (box.current as unknown as HTMLElement | null)?.scrollIntoView?.({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); }, [open, calm]);
  return (
    <View ref={box} style={open && s.itemOpen}>
      <View style={s.found}>
        <Pressable testID={`ed2-look-${e.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityHint="Shows how it is done" onPress={onLook} style={s.foundMain}>
          <Txt as="name">{e.name}</Txt><Txt as="small" tone={c.soft}>{e.gear}, {adds} min</Txt>
        </Pressable>
        {inside ? <Txt as="small" tone={c.soft}>In this workout</Txt> : (
          <Pressable testID={`ed2-add-${e.id}`} accessibilityRole="button" accessibilityLabel={`Add ${e.name}`} onPress={onAdd} style={({ pressed }) => [s.addButton, pressed && s.buttonPlainDown]}><Txt as="smallStrong" tone={c.green}>Add</Txt></Pressable>
        )}
      </View>
      {open ? (
        <View>
          {e.shows && live ? (
            <View style={s.person}>
              <Person move={e.shows} tone="quiet" calm={calm} turn={turn} onLive={setLive} label={`A person doing a ${e.name.toLowerCase()}`} />
            </View>
          ) : null}
          <View style={s.about}>
            <Txt>{e.cue}</Txt>
            <View style={s.foundCue}><Txt as="small" tone={c.soft}>Works {e.works.toLowerCase()}</Txt>{e.shows && live ? <Link style={s.linkFlush} icon="play" label={calm && !turn ? 'Show it' : 'Show again'} onPress={() => setTurn(turn + 1)} /> : null}</View>
            {!inside ? <Txt as="small" tone={c.soft}>{`Starts as ${describe(item)}.${room !== null && over > 0 ? ` You’d be ${over + Math.max(0, -room)} min over.` : ''}`}</Txt> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}
