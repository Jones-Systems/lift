import React from 'react';
import { Image, TextInput, View } from 'react-native';
import type { Journey } from '../model';
import type { Guide } from '../port';
import { count } from '../progress/records';
import { Credit } from './Credit';
import { Icon } from './Icon';
import { lib } from './library.tokens';
import { Arrive, Squeeze } from './motion';
import { pictures } from './pictures';
import { Switch } from './ProgressParts';
import { color, s } from './tokens';
import { Action, CircleButton, Page, T, useLayout } from './ui';

const filters = ['All', 'Dumbbells', 'Bodyweight'] as const;
export type Find = { query: string; filter: typeof filters[number] };

const matches = (guide: Guide, { query, filter }: Find) => {
  const dumbbell = guide.equipment.toLowerCase().includes('dumbbell');
  if (filter === 'Dumbbells' && !dumbbell || filter === 'Bodyweight' && dumbbell) return false;
  return `${guide.name} ${guide.focus} ${guide.equipment}`.toLowerCase().includes(query.toLowerCase().trim());
};

/** Every exercise as a picture large enough to recognise, two to a line. */
export function Library({ j, find, set }: { j: Journey; find: Find; set(next: Find): void }) {
  const { large } = useLayout();
  const { catalog } = j.data, found = catalog.filter(guide => matches(guide, find));
  return <Page id="tempo-library">
    <View style={s.header}><CircleButton icon="back" label="Back" onPress={j.back} />
      <T testID="heading" accessibilityRole="header" kind="title" style={s.fill}>Exercises</T></View>
    <View style={lib.field}>
      <Icon name="search" size={20} tint={color.muted} />
      <TextInput style={lib.input} value={find.query} onChangeText={query => set({ ...find, query })} returnKeyType="search" autoCorrect={false}
        accessibilityLabel="Find an exercise" placeholder="Name, muscle or equipment" placeholderTextColor={color.muted} />
      {!!find.query && <CircleButton icon="close" label="Clear search" onPress={() => set({ ...find, query: '' })} />}
    </View>
    <View style={lib.filters}><Switch options={filters} value={find.filter} onChange={filter => set({ ...find, filter })} /></View>
    {found.length ? <>
      <T kind="small" style={s.muted} accessibilityLiveRegion="polite">{count(found.length, 'exercise')}</T>
      <View style={lib.grid}>{found.map((guide, i) => <Arrive key={guide.id} index={i % 4} style={large ? lib.whole : lib.half}>
        <Squeeze accessibilityRole="button" accessibilityLabel={`${guide.name}. ${guide.focus}. ${guide.equipment}`} onPress={() => j.go('guide', { guide })} style={lib.card}>
          <View style={lib.tile}>{guide.movement && <Image accessible={false} source={pictures[guide.movement]} resizeMode="contain" style={lib.picture} />}</View>
          <T kind="action">{guide.name}</T>
          <T kind="small" style={s.muted}>{guide.focus}</T>
        </Squeeze>
      </Arrive>)}</View>
      <Credit />
    </> : <View style={lib.none}>
      <T kind="sub">{catalog.length ? 'Nothing matches that yet' : 'The exercise list isn’t here right now'}</T>
      <Action kind="chip" label={catalog.length ? 'Show all exercises' : 'Try again'} onPress={catalog.length ? () => set({ query: '', filter: 'All' }) : j.data.refresh ?? j.back} />
    </View>}
  </Page>;
}
