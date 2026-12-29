// 2. Two lifts take turns. The screen holds two exercises, one above the other. The one being done is open and the other waits
// as a short row; logging a set hands over to it. Brings: pairing, which shortens the workout by using one lift's rest for the other.
import { ScrollView, StyleSheet, View } from 'react-native';
import { useLarge, CoachButton, Enter, Finish, ListButton, Main, MoreRest, Movement, PauseButton, Quiet, RestClock, s0, Sets, Stepper, SwapButton, T, Tap, Undo, useApi, useFlow } from './kit';
import { itemDone, kgText, minutesLeft, partner, setsDone, TITLE, totalSets, type Item } from './model';
import { useTheme } from './theme';
import { radius, share, size, space } from './tokens';

const plan = (it: Item) => `${it.sets} × ${it.reps} · ${kgText(it.kg, it.each)}`;
export function V2() {
  const { s, act, top, bottom, height } = useApi(), th = useTheme(), { cues, main, resting, it } = useFlow(), small = height < 720, large = useLarge(), page = [st.page, { paddingTop: top, paddingBottom: bottom }];
  if (s.phase === 'done' || s.phase === 'saved') return <View style={page}><Finish /></View>;
  if (s.phase === 'start') {
    const letters = [...new Set(s.items.map((x) => x.pair ?? x.id))], groups = s.paired ? letters.map((l) => s.items.filter((x) => (x.pair ?? x.id) === l)) : s.items.map((x) => [x]);
    return (
      <View style={page}>
        <View style={st.head}><T size={36} kind="title" accessibilityRole="header">{TITLE}</T><T size={17} color={th.soft} style={s0.tab}>{`${totalSets(s)} sets · about ${minutesLeft(s)} min${s.paired ? ', paired' : ''}`}</T></View>
        <ScrollView style={s0.fill} contentContainerStyle={st.groups} showsVerticalScrollIndicator={false}>{groups.map((g) => (
          <View key={g[0].id} style={[st.group, { backgroundColor: g.length > 1 ? th.tint : th.surface, borderRadius: th.radius }]}>{g.map((x) => <View key={x.id} style={s0.fill}><T size={19} kind="strong">{x.name}</T><T size={16} color={th.soft} style={s0.tab}>{plan(x)}</T></View>)}</View>))}</ScrollView>
        <Undo quiet={<T size={16} color={th.soft}>{s.paired ? 'Paired lifts take turns while the other rests.' : 'Every lift on its own, with full rests.'}</T>} />
        <View style={s0.row8}><Quiet label={s.paired ? 'Unpair' : 'Pair lifts'} icon="repeat" testID="lw1-pair" onPress={() => act({ type: 'pair' })} style={st.tallQuiet} /><Main label="Start workout" testID="lw1-start" onPress={() => act({ type: 'start', now: Date.now() })} style={s0.fill} /></View>
      </View>
    );
  }
  const same = s.items.findIndex((x, i) => i !== s.at && !!it.pair && x.pair === it.pair), later = s.items.findIndex((_, i) => i !== s.at && !itemDone(s, i)), mate = partner(s) ?? (s.paired && same >= 0 ? same : later);
  const slots = mate < 0 ? [s.at] : [s.at, mate].sort((a, b) => a - b);
  return (
    <View style={page}>
      <View style={s0.between}><PauseButton /><View style={s0.row8}><ListButton /><SwapButton /><CoachButton /></View></View>
      <View style={st.slots}>{slots.map((i) => {
        const x = s.items[i], over = itemDone(s, i);
        if (i !== s.at) return (
          <Tap key={i} label={`${x.name}. ${over ? 'All sets done' : 'Do this one now'}`} disabled={over} plain testID="lw1-mate" onPress={() => act({ type: 'jump', to: i })} style={[st.wait, { backgroundColor: th.sunken, borderRadius: th.radius }]}>
            <View style={s0.fill}><T size={19} kind="strong">{x.name}</T><T size={16} color={th.soft} style={s0.tab}>{over ? 'All sets done' : `${partner(s) === i ? 'Next' : 'Later'} · set ${setsDone(s, i) + 1} of ${x.sets} · ${kgText(x.kg, x.each)}`}</T></View>{over ? null : <T size={16} kind="strong" color={th.accent}>Do now</T>}
          </Tap>
        );
        return (
          <View key={i} style={[st.open, { backgroundColor: resting ? th.tint : th.surface, borderRadius: th.radius, boxShadow: th.shadow }]}>
            <View style={st.split}>
              {large && small ? null : <Movement style={st.stage} controls="play" />}
              <Enter key={`${x.id}${resting}`} side style={st.words}><T size={small || large ? 21 : 26} kind="title" accessibilityRole="header">{x.name}</T>
                {resting ? <><RestClock size={small ? 40 : 52} label="until this set" />{large && small ? null : <MoreRest fill={th.surface} />}</> : (large ? cues.slice(0, 1) : small ? cues.slice(0, 2) : cues).map((c, k) => <T key={c} size={k ? 16 : 18} kind={k ? 'body' : 'strong'} color={k ? th.soft : th.ink}>{c}</T>)}</Enter>
            </View>
            <Sets compact />
          </View>
        );
      })}</View>
      <View style={st.steps}><Stepper field="reps" size={30} style={s0.fill} /><Stepper field="kg" size={30} style={s0.fill} /></View>
      <Undo quiet={<T size={16} color={th.soft}>{partner(s) === null ? 'Same lift next, after a rest' : `Then ${s.items[partner(s)!].name.toLowerCase()}`}</T>} />
      <Main label={main.label} icon={main.icon} onPress={main.press} />
    </View>
  );
}
const st = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: space.s18, gap: space.s10 }, head: { paddingTop: space.s12, gap: space.s4 }, groups: { gap: space.s12, paddingVertical: space.s10 }, group: { padding: space.s20, flexDirection: 'row', gap: space.s18, minHeight: size.s92, alignItems: 'center' }, tallQuiet: { minHeight: size.s58, borderRadius: radius.s29 },
  slots: { flex: 1, gap: space.s10 }, wait: { minHeight: size.s72, paddingHorizontal: space.s20, paddingVertical: space.s10, flexDirection: 'row', alignItems: 'center', gap: space.s10 }, open: { flex: 1, padding: space.s10, gap: space.s10 }, split: { flex: 1, flexDirection: 'row', gap: space.s14 },
  stage: { width: share.p46, borderRadius: radius.s20 }, words: { flex: 1, gap: space.s8, paddingVertical: space.s6, justifyContent: 'center' }, steps: { flexDirection: 'row', gap: space.s14 },
});
