// The pieces of Open Mat 3D on one page, and the open question about it: how a muscle that works hard should stand out.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Txt } from '../a/primitives';
import { t } from '../a/theme';
import { StageBox, useApi, usePlayback, useStageHeight } from './app';
import { MUSCLE_SHOW, SHOWS } from './body/looks';
import { MOVE_LIST } from './moves';
import { PLAN } from './model';
import { k, skin, worldPalette, type WorldId } from './tokens';
import { Credit, Figurine, Pebble, Pill, Push, RepChips, SetsLine, Trail } from './ui';

const WORLDS: Record<WorldId, string> = { aqua: 'Legs', leaf: 'Hips', coral: 'Push', sun: 'Shoulders', sky: 'Pull' };

export function Showcase() {
  const { top, bottom } = useApi(), [show, setShow] = useState<string>(MUSCLE_SHOW), playback = usePlayback('back-squat'), height = useStageHeight(k.stage.workout);
  return (
    <ScrollView testID="d-showcase" contentContainerStyle={{ paddingBottom: bottom }} showsVerticalScrollIndicator={false}>
      <StageBox height={height} move="back-squat" playback={playback} show={show} top={top} />
      <View style={s.body}>
        <Txt role="pageTitle" accessibilityRole="header">Open Mat 3D</Txt>
        <Head text="A muscle at work" /><View style={s.row} accessibilityRole="radiogroup" accessibilityLabel="How a working muscle stands out">{SHOWS.map((x) => <Pill key={x.id} label={x.name} selected={x.id === show} onPress={() => setShow(x.id)} testID={`d-show-${x.id}`} />)}</View>
        <Head text="Colour worlds" /><View style={s.row}>{(Object.keys(WORLDS) as WorldId[]).map((w, i) => <View key={w} style={s.cell}><Pebble size={k.thumb} seed={i} color={worldPalette[w].sky[1]}><Pebble size={k.week} seed={i + 1} color={worldPalette[w].mat} /></Pebble><Txt role="caption">{WORLDS[w]}</Txt></View>)}</View>
        <Head text="Buttons" /><View style={s.stack}><Push label="Let’s move" /><Push tone="sun" label="Skip rest" /><Push tone="quiet" label="Done" /></View>
        <Head text="Way through a workout" /><View style={s.trail}><Trail moves={PLAN.map((m) => ({ id: m.id, name: m.name, sets: m.full }))} at={1} set={2} done={(m, n) => m === 0 || (m === 1 && n === 1)} complete={false} /></View>
        <Head text="A movement in a saved workout" /><SetsLine move="bench-press" name="Bench press" kg="30 kg" reps={[10, 10, 9]} seed={1} /><RepChips reps={[12, 12, 11]} world="sky" />
        <Head text="The twelve movements" /><View style={s.row}>{MOVE_LIST.map((m, i) => <View key={m.id} style={s.cell}><Figurine move={m.id} seed={i} /><Txt role="caption" style={s.centre}>{m.name}</Txt></View>)}</View>
      </View>
      <Credit />
    </ScrollView>
  );
}
const Head = ({ text }: { text: string }) => <Txt role="sectionTitle" accessibilityRole="header" style={s.head}>{text}</Txt>;
const s = StyleSheet.create({ body: { paddingHorizontal: k.gutter }, head: { marginTop: t.space.s24, marginBottom: t.space.s12 }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8 }, cell: { alignItems: 'center', width: k.pick }, centre: { textAlign: 'center' }, stack: { gap: t.space.s12 }, trail: { backgroundColor: worldPalette.coral.sky[1], borderRadius: k.radius, padding: t.space.s12 }, soft: { color: skin.soft } });
