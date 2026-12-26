// A sheet for looking at the exercise drawings. States: art-figure, art-figure-small, art-figure-mid, art-figure-<id>,
// art-figure-<id>-p40 (one moment), art-figure-<id>-phases (eight moments), art-figure-p40 (all at one moment).
// Tap anywhere to stop and start them. Add "-still" for no motion, "-bare" for no floor either, "-gym" or
// "-outdoors" (before any of those) for another place, or "+towel", "+kettlebell" and so on after the id for another tool.
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { MoveArt } from '../model';
import { color, font, space, type } from '../tokens';
import { SCENES, type Place, type Tool } from './clips';
import { MoveFigure } from './MoveFigure';
import { sheet } from './tokens';

const ALL = (Object.keys(SCENES) as (keyof typeof SCENES)[]).filter((id): id is MoveArt => id !== 'towel-pull');
const TOOLS: readonly Tool[] = ['dumbbell', 'kettlebell', 'band', 'towel'];

export function FigureSheet({ state }: { state: string }) {
  const [playing, setPlaying] = useState(true);
  const place: Place = state.includes('outdoors') ? 'out' : state.includes('gym') ? 'gym' : 'home';
  const words = state.replace(/^art-figure-?/, '').replace(/-?(outdoors|gym)-?/, (cut) => (cut.startsWith('-') && cut.endsWith('-') ? '-' : ''));
  const at = /(?:^|-)p(\d+)$/.exec(words);
  const moment = at ? Number(at[1]) / 100 : undefined;
  const still = words.endsWith('still') || words.endsWith('bare');
  const phases = words.endsWith('-phases');
  const tool = TOOLS.find((t) => words.includes(`+${t}`));
  const id = ALL.find((a) => a === words.replace(/\+[a-z]+/, '').replace(/-(p\d+|still|phases)$/, ''));
  const size = id && !phases ? sheet.large : words.startsWith('small') ? sheet.small : words.startsWith('mid') ? sheet.mid : phases ? sheet.phase : sheet.medium;
  const list: readonly { art: MoveArt; moment?: number }[] = !id ? ALL.map((a) => ({ art: a, moment }))
    : phases ? Array.from({ length: 8 }, (_, i) => ({ art: id, moment: i / 8 })) : [{ art: id, moment }];
  return (
    <ScrollView style={{ backgroundColor: color.cream }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s4, padding: space.s6 }}>
      {list.map((item, i) => (
        <Pressable key={`${item.art}-${i}`} testID={`${item.art}-${i}`} accessibilityRole="button" accessibilityLabel={item.art} onPress={() => setPlaying((on) => !on)}>
          <View style={{ backgroundColor: sheet.blobs[i % sheet.blobs.length], borderRadius: size / 4 }}>
            <MoveFigure art={item.art} size={size} playing={playing && !still} still={still} moment={item.moment} tool={tool} place={place} ground={!words.endsWith('bare')} />
          </View>
          {size === sheet.medium ? <Text style={{ fontFamily: font.text, fontSize: type.small.fontSize, color: color.inkSoft, textAlign: 'center' }}>{item.art}</Text> : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}
