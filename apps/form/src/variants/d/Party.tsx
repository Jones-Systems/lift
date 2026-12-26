// The finish: the body lifts the bar overhead, paper flies, and what you did counts up. It waits for you, and every button works at once.
import { ScrollView, StyleSheet, View } from 'react-native';
import { Txt } from '../a/primitives';
import { t } from '../a/theme';
import { StageBox, useApi, usePlayback, useStageHeight } from './app';
import { PLAN, planMoves, planTotals, type Party } from './model';
import { k, skin } from './tokens';
import { Confetti, CountUp, Credit, Figurine, Push, Rise, useCalm } from './ui';

export function PartyView({ party }: { party: Party }) {
  const { act, top, bottom } = useApi(), calm = useCalm(), playback = usePlayback('overhead-press'), height = useStageHeight(k.stage.done), n = party.logged.length, whole = n >= planTotals(party.plan).sets;
  const moves = planMoves(party.plan), lifted = party.logged.reduce((sum, c) => sum + c.reps * c.kg * (moves[c.move].each ? 2 : 1), 0), did = moves.filter((_, i) => party.logged.some((c) => c.move === i));
  return (
    <View style={s.root} accessibilityViewIsModal testID="d-party">
      <StageBox testID="d-party-stage" height={height} move="overhead-press" playback={playback} marks={false} scene top={top} label="The 3D figure lifts the bar overhead to celebrate">{calm ? null : <Confetti />}</StageBox>
      <ScrollView style={s.panel} contentContainerStyle={[s.in, { paddingBottom: bottom + t.space.s8 }]} showsVerticalScrollIndicator={false}>
        <Rise hop><Txt role="pageTitle" accessibilityRole="header" style={s.centre} testID="d-party-heading">{whole ? 'You did it, Alex!' : 'Nice work, Alex!'}</Txt></Rise>
        <View style={s.did}>{did.map((m, i) => <Rise key={m.id} order={i + 2} hop><Figurine move={m.id} seed={PLAN.indexOf(m)} size={k.partySpot} art={k.partyArt} /></Rise>)}</View>
        <View style={s.stats}>
          <Stat n={n} word={n === 1 ? 'set' : 'sets'} /><Stat n={lifted} word="kg lifted" /><Stat n={party.minutes} word={party.minutes === 1 ? 'minute' : 'minutes'} />
        </View>
        <Push label="See it in your history" onPress={() => act({ type: 'party-over', see: true })} testID="d-party-see" />
        <Push tone="quiet" label="Done" onPress={() => act({ type: 'party-over' })} style={s.second} testID="d-party-done" />
        <Credit style={s.credit} />
      </ScrollView>
    </View>
  );
}
const Stat = ({ n, word }: { n: number; word: string }) => <View style={s.stat}><CountUp role="stat" to={n} format={(x) => x.toLocaleString('en')} maxFontSizeMultiplier={1.2} /><Txt role="caption" style={s.soft}>{word}</Txt></View>;

const s = StyleSheet.create({
  root: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: skin.panel }, panel: { flex: 1 }, in: { paddingHorizontal: k.gutter }, centre: { textAlign: 'center' }, soft: { color: skin.soft },
  did: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: t.space.s4 }, stats: { flexDirection: 'row', justifyContent: 'space-around', marginTop: t.space.s8, marginBottom: t.space.s12 }, stat: { alignItems: 'center' }, second: { marginTop: t.space.s8 }, credit: { paddingHorizontal: 0 },
});
