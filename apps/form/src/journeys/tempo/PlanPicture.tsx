import React from 'react';
import { Image, ScrollView, View } from 'react-native';
import { portraits } from '../portraits';
import type { Guide } from '../port';
import { Squeeze } from './motion';
import { planStyle as p, tiles } from './plan.tokens';
import { Toss } from './PlanMotion';
import { s } from './tokens';
import { T, useLayout } from './ui';

/** An exercise's picture leaning out of one of Tempo's slanted marks. */
export function Tile({ guide, tint, small }: { guide: Guide; tint: string; small?: boolean }) {
  return <View style={[p.tile, small && p.tileSmall]}>
    <View style={[p.tileBack, { backgroundColor: tint }]} />
    {guide.movement && <Portrait guide={guide} small={small} />}
  </View>;
}
export function Portrait({ guide, small }: { guide: Guide; small?: boolean }) {
  return guide.movement ? <Image accessible={false} source={portraits[guide.movement]} resizeMode="contain"
    style={[p.portrait, small && p.portraitSmall]} /> : null;
}

/** Exercises to pick from, sideways with their pictures. */
export function Picker({ guides, note, pick, verb }: { guides: Guide[]; note?: (guide: Guide) => string; pick(guide: Guide): void; verb: string }) {
  const { large } = useLayout();
  return <ScrollView horizontal style={[p.bleed, s.fit]} contentContainerStyle={[p.sideways, p.picker]} showsHorizontalScrollIndicator={false} testID="picker">
    {guides.map((guide, i) => <Toss key={guide.id} index={i}>
      <Squeeze accessibilityRole="button" accessibilityLabel={`${verb} ${guide.name}. ${guide.focus}`} onPress={() => pick(guide)} style={[p.card, large && p.cardLarge]}>
        <View style={p.cardTile}>
          <View style={[p.cardBack, { backgroundColor: tiles[i % tiles.length] }]} />
          {guide.movement && <Image accessible={false} source={portraits[guide.movement]} resizeMode="contain" style={p.cardPortrait} />}
        </View>
        <T kind="label" style={s.centered}>{guide.name}</T>
        <T kind="small" style={[s.muted, s.centered]}>{note?.(guide) ?? guide.focus}</T>
      </Squeeze>
    </Toss>)}
  </ScrollView>;
}
