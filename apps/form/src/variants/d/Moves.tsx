// All twelve movements the body can show: tap one and it does it. Opens over any screen.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { EXERCISE_FILES } from '../../features/shared/figure3d/exercises';
import type { Exercise } from '../../features/shared/figure3d/exercise';
import { Txt } from '../a/primitives';
import { t } from '../a/theme';
import { StageBox, useApi, usePlayback, useStageHeight } from './app';
import { momentOf, TIMINGS } from './body/timing';
import { cuesOf, MOVE_LIST, moveInfo, musclesOf, type MoveId } from './moves';
import { k, skin } from './tokens';
import { Credit, Figurine, Pill, Rise, RoundButton, useCalm } from './ui';

const PHASE: Record<string, string> = { start: 'Ready', lift: 'Lift', lower: 'Lower', end: 'Hold' };

export function MovesView({ move }: { move: MoveId }) {
  const { act, top, bottom } = useApi(), calm = useCalm(), info = moveInfo(move), playback = usePlayback(move), { main, help } = musclesOf(move), height = useStageHeight(k.stage.moves);
  const [phase, setPhase] = useState(''), [moment, setMoment] = useState<{ move: MoveId; at: number } | null>(null), still = !playback.playing;
  const moments = still ? TIMINGS[move].moments.map(([name, half, h]) => ({ name, at: momentOf(EXERCISE_FILES[move] as Exercise, half, h) })) : [], held = still && moment?.move === move ? moment.at : null;
  return (
    <View style={s.root} accessibilityViewIsModal testID="d-moves">
      <StageBox testID="d-moves-stage" height={height} move={move} playback={{ ...playback, toggle: () => { setMoment(null); playback.toggle(); } }} at={held ?? playback.at} top={top + k.play} hint onPhase={setPhase}>
        <View style={[s.bar, { paddingTop: top }]} pointerEvents="box-none">
          <RoundButton icon="x" label="Close movements" onPress={() => act({ type: 'close-moves' })} testID="d-moves-close" />
          {playback.playing && PHASE[phase] ? <View style={s.phase} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Txt role="bodyStrong">{PHASE[phase]}</Txt></View> : null}
        </View>
      </StageBox>
      <ScrollView style={s.panel} contentContainerStyle={{ paddingBottom: bottom }} showsVerticalScrollIndicator={false}>
        <View style={s.gutter}>
          <Txt role="exerciseTitle" accessibilityRole="header" testID="d-moves-heading">{info.name}</Txt>
          <Txt role="body" style={s.soft}>{info.cue}</Txt>
          {still && (calm || moment) ? <View style={s.pills} accessibilityRole="radiogroup" accessibilityLabel="Moments of the movement">{moments.map((x) => <Pill key={x.name} label={x.name} selected={held === x.at} onPress={() => setMoment({ move, at: x.at })} />)}</View> : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip} accessibilityRole="radiogroup" accessibilityLabel="Movements" testID="d-moves-strip">
          {MOVE_LIST.map((m, i) => (
            <Rise key={m.id} order={Math.min(i, 5)} hop>
              <Pressable accessibilityRole="radio" accessibilityState={{ checked: m.id === move }} accessibilityLabel={m.name} onPress={() => act({ type: 'open-moves', id: m.id })} testID={`d-pick-${m.id}`} style={({ pressed }) => [s.pick, pressed && s.pressed]}>
                <Figurine move={m.id} seed={i} selected={m.id === move} size={k.pickSpot} art={k.pickArt} />
                <Txt role="caption" maxFontSizeMultiplier={1.3} style={[s.pickName, m.id !== move && s.soft]}>{m.name}</Txt>
              </Pressable>
            </Rise>
          ))}
        </ScrollView>
        <View style={s.gutter} key={move}>
          <Rise><Txt role="sectionTitle" accessibilityRole="header" style={s.head}>How to move</Txt></Rise>
          {cuesOf(move).map((cue, i) => <Rise key={cue} order={i}><View style={s.cue}><View style={s.dot} /><Txt role="body" style={s.fill}>{cue}</Txt></View></Rise>)}
          <Rise><Txt role="sectionTitle" accessibilityRole="header" style={s.head}>What it works</Txt></Rise>
          <Rise><Works colour={skin.main} title="Main" names={main} /></Rise>
          {help.length ? <Rise order={1}><Works colour={skin.help} title="Helping" names={help} /></Rise> : null}
          <Txt role="meta" style={[s.soft, s.note]}>A muscle glows at its own hardest moment. Some of these are estimates, and colours don’t compare one muscle with another.</Txt>
        </View>
        <Credit />
      </ScrollView>
    </View>
  );
}
const Works = ({ colour, title, names }: { colour: string; title: string; names: readonly string[] }) => (
  <View style={s.works} accessible accessibilityLabel={`${title}: ${names.join(', ')}`}><View style={[s.blob, { backgroundColor: colour }]} /><Txt role="body" style={s.fill}><Txt role="bodyStrong">{title}  </Txt>{names.join(', ')}</Txt></View>
);

const s = StyleSheet.create({
  root: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: skin.panel }, fill: { flex: 1 }, soft: { color: skin.soft }, pressed: { transform: [{ scale: k.pressed }] },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: t.space.s16 }, phase: { backgroundColor: skin.glass, borderRadius: k.radius, paddingHorizontal: t.space.s16, minHeight: k.timer, justifyContent: 'center' },
  panel: { flex: 1, backgroundColor: skin.panel }, gutter: { paddingHorizontal: k.gutter }, pills: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8, marginTop: t.space.s12 },
  strip: { paddingHorizontal: t.space.s16, paddingVertical: t.space.s12, gap: t.space.s4 }, pick: { width: k.pick, alignItems: 'center', gap: t.space.s4 }, pickName: { textAlign: 'center' },
  head: { marginTop: t.space.s16, marginBottom: t.space.s8 }, cue: { flexDirection: 'row', gap: t.space.s12, paddingVertical: t.space.s4 }, dot: { width: k.dot, height: k.dot, borderRadius: k.radius, backgroundColor: skin.sun, marginTop: t.space.s8 },
  works: { flexDirection: 'row', gap: t.space.s12, paddingVertical: t.space.s4 }, blob: { width: k.dot, height: k.dot, borderRadius: k.radius, marginTop: t.space.s8 }, note: { marginTop: t.space.s12 },
});
