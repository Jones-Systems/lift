// Minutes told as a still life: a flower in the vase for every workout, a cutting in the glass for every exercise snack.
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useRoom } from '../t3t4-core/app';
import { rng, smooth } from '../t3t4-core/draw';
import { grouped, plural, type Entry, type Range, type Totals } from '../t3t4-core/model';
import { Cutting, Flower, Glass } from './HistoryArt';
import { Lay, Paper, Txt } from './kit';
import { c, sp } from './tokens';

const HEADS = [[100, 46], [58, 66], [142, 62], [82, 96], [122, 98], [34, 102], [166, 98], [100, 128], [58, 134], [146, 134], [24, 70], [176, 66], [84, 22], [126, 20]] as const;
/** Where each cutting's bud stands above the glass, tallest in the middle. */
const BUDS = [[272, 98], [300, 116], [246, 118], [322, 142], [224, 144], [286, 134], [260, 142], [308, 90], [238, 92], [334, 112]] as const;
export function StillLife({ range, totals, snacks, planned, width }: { range: Range; /** Planned workouts still to come, shown as unpainted flowers. */ planned: number; totals: Totals; snacks: readonly Entry[]; width: number }) {
  const { fontScale } = useRoom();
  const count = [s.count, fontScale > 1.4 && s.whole];
  const per = range === 'life' ? 10 : 1;
  const flowers = Math.min(HEADS.length, Math.max(totals.workouts ? 1 : 0, Math.round(totals.workouts / per)));
  const cut = snacks.filter((_, i) => i % per === 0).slice(0, BUDS.length);
  const turns = useMemo(() => { const next = rng(9); return HEADS.map(() => next() * 60); }, []);
  const stems = Math.min(HEADS.length, flowers + planned);
  const spoken = `A vase with ${plural(flowers, 'flower')}${planned ? ` and ${planned} still planned` : ''}, beside a glass with ${plural(cut.length, 'cutting')}.`;
  return (
    <View style={s.block}>
      <Paper color={c.mint} seed={36} r={42} wander={7} style={s.ground}>
        <View style={s.words}>
          <Txt role="title" accessibilityRole="header">{grouped(totals.minutes)} minutes, well spent</Txt>
          <Txt role="body">{per === 1 ? 'A flower for every workout, a cutting for every exercise snack.' : 'A flower for every ten workouts, a cutting for every ten exercise snacks.'}{planned ? ` The pale ${planned === 1 ? 'flower is' : 'flowers are'} planned.` : ''}</Txt>
        </View>
        <Lay style={s.still}>
          <View accessible accessibilityRole="image" accessibilityLabel={spoken}>
            <Svg width={width} height={width * 0.72} viewBox="0 0 352 254">
              <Path d={smooth([[2, 214], [90, 208], [200, 214], [349, 206], [351, 232], [347, 252], [180, 249], [4, 253], [1, 232]], true, 0.6)} fill={c.butter} />
              {HEADS.slice(0, stems).map(([x, y], i) => <Path key={i} d={smooth([[100, 180], [100 + (x - 100) * 0.4, 150], [x, y]], false)} stroke={i % 2 ? c.olive : c.leaf} strokeWidth={4} strokeLinecap="round" fill="none" />)}
              {HEADS.slice(0, stems).map(([x, y], i) => <Flower key={i} index={i} x={x} y={y} size={i < 3 ? 56 : 44} turn={turns[i]} open={i < flowers ? 6 : 0} />)}
              <Path d="M76 160 C90 156 112 156 125 161 C121 172 130 180 137 194 C146 214 134 240 101 240 C67 240 55 214 64 194 C71 180 80 172 76 160 Z" fill={c.blue} />
              <Path d="M72 204 q14 -12 28 0 t28 0" stroke={c.paper} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.85} />
              {cut.length ? <Glass x={238} y={166} w={72} h={74} /> : null}
              {cut.map((entry, i) => ({ entry, at: BUDS[i], i })).reverse().map(({ entry, at: [x, y], i }) => <Cutting key={entry.id} exerciseId={entry.exerciseIds[0]} x={x} y={y} footX={274 + (x - 274) * 0.3} foot={226} flip={i % 2 === 1} />)}
            </Svg>
          </View>
        </Lay>
        <View style={s.counts}>
          <View style={count}><Txt role="strong">{plural(totals.workouts, 'workout')}</Txt><Txt role="note" color={c.ink}>{grouped(totals.minutes - totals.snackMinutes)} minutes</Txt></View>
          <View style={count}><Txt role="strong">{plural(totals.snacks, 'exercise snack')}</Txt><Txt role="note" color={c.ink}>{plural(totals.snackMinutes, 'minute')}</Txt></View>
        </View>
      </Paper>
    </View>
  );
}

const s = StyleSheet.create({
  block: { marginTop: sp[32], marginHorizontal: -sp[14] },
  ground: { paddingTop: sp[24], paddingBottom: sp[20], alignItems: 'center' },
  words: { paddingHorizontal: sp[24], gap: sp[4], alignSelf: 'stretch' },
  still: { marginHorizontal: -sp[8] },
  counts: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'stretch', paddingHorizontal: sp[24], paddingTop: sp[8], gap: sp[12] },
  count: { flexGrow: 1, flexBasis: '45%' },
  whole: { flexBasis: '100%' },
});
