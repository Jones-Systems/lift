// 1. One page. The app opens on the workout itself: the first exercise and the whole list are already there. Start turns
// into Log in the same spot, and nothing else moves.
import { ScrollView, View } from 'react-native';
import { Contents, halfDone, headline, leftLine, Main, Marks, Others, Person, Quiet, RestLine, Round, Sets, Sheet, Stages, Step, Swap, T, Tap, Undo, useCue, useFlow, useLog } from './kit';
import { against, isDone, moveOf, planText, PLANS, setText, type MoveId } from './model';
import { at, col, flex, least, pad, row, up, Z } from './tokens';

/** Seen more from the side here, where the person has half the width. */
const SIDE: Partial<Record<MoveId, readonly [number, number, number]>> = { 'back-squat': [1.02, 0.1, 1.02], 'bent-over-row': [1.3, 0.12, 1.02], 'reverse-lunge': [1.3, 0.1, 1.06] };

export function OnePage() { return <Stages open={<Page />} work={<Page />} />; }

function Page() {
  const { s, act, skin, top, bottom, short, large } = useFlow(), { move, cue, say, sets, done } = useCue(), work = s.stage === 'work', half = halfDone(s), log = useLog(), others = move.cues.map((c, i) => ({ c, i })).filter(({ i }) => i !== s.cue);
  return (
    <View style={[flex(), { paddingTop: top, paddingBottom: bottom }]} testID="one-page">
      <View style={[row(4), pad(0, Z.edge), least(48)]}>
        <View style={flex()}><Swap id={work ? 'work' : 'open'}><T s={17} w={work ? 'strong' : 'text'} c={work ? 'ink' : 'soft'} lines={1}>{work ? PLANS[s.plan].name : 'Tuesday'}</T></Swap></View>
        {work ? <><Round g="list" label="Everything in this workout" on={() => act({ type: 'panel', panel: 'list' })} fill="none" testID="list" /><Round g="close" label="Stop for now" on={() => act({ type: 'leave' })} fill="none" testID="leave" /></>
          : <Quiet say={half ? 'Other options' : 'Change'} icon="swap" fill={false} tone="steel" on={() => act({ type: 'panel', panel: 'change' })} testID="change" />}
      </View>
      <Marks style={{ marginHorizontal: Z.edge }} />

      <ScrollView style={flex()} contentContainerStyle={[pad(0, Z.edge), { paddingTop: short ? 8 : 18, flexGrow: 1 }]} showsVerticalScrollIndicator={false}>
        {work ? (
          <>
            <View style={row(10, { flexWrap: 'wrap', alignItems: 'baseline' })}><T s={20} w="strong" head>{move.name}</T><T s={16} c="soft">{against(s.draft, move)}</T></View><Undo where="order" />
            <Swap id={`${s.at}${say}`} style={up(short ? 6 : 14)}><T s={17} w="strong" c="liveInk">{cue.when}</T><T s={(short ? 31 : 42) * skin.hero} w="bold">{say}</T><T s={17} c="soft" style={up(6)}>{cue.more}</T></Swap>
          </>
        ) : (
          <><T s={(short ? 34 : 42) * skin.hero} w="bold" head>{half ? 'Pick up where you stopped' : PLANS[s.plan].name}</T><T s={18} w="num" style={up(6)}>{half ? leftLine(s) : headline(s)}</T><Undo where="plan" style={up(4)} /></>
        )}
        <View style={[{ flexDirection: 'row', flexGrow: 1, minHeight: short ? (work ? 150 : 236) : 260 }, up(short ? 4 : 10)]}>
          <View style={[{ width: '50%', justifyContent: work ? 'center' : 'flex-end' }, col(work ? 10 : short ? 2 : 9)]}>
            {work ? others.map(({ c, i }) => (
              <Tap key={c.when} label={`${c.when}: ${c.say}`} on={() => act({ type: 'cue', cue: i })} testID={`cue-${i}`} style={pad(4, 0)}><T s={16} c="soft">{c.when}</T><T s={18} w="strong">{c.say}</T></Tap>
            )) : s.slots.map((x) => { const m = moveOf(x.id), now = x.id === s.at, over = isDone(s, x.id); return (
              <View key={x.id}><T s={17} w={now ? 'strong' : 'text'} c={over ? 'soft' : 'ink'} lines={1}>{m.name}</T><T s={16} c={now ? 'liveInk' : 'soft'} w={now ? 'strong' : 'text'} lines={large ? 2 : 1}>{over ? 'Done' : now && half ? `Next: set ${done + 1} of ${sets}` : planText(m, x.sets)}</T></View>); })}
          </View>
          <View style={flex()}><View style={at({ top: 0, bottom: 0, left: -20, right: -Z.edge })}><Person view={SIDE[move.id]} /></View></View>
        </View>
      </ScrollView>

      <View style={[pad(0, Z.edge), col(10)]}>
        {work ? <><RestLine empty={<T s={16} c="soft">Set {done + 1} of {sets}</T>} /><Sets /><View style={row(10)}><Step of="reps" /><Step of="load" wideStep /></View></> : null}
        <Main say={work ? 'Log set' : half ? 'Continue' : 'Start'} sub={work ? setText(s.draft) : undefined} on={() => (work ? log() : act({ type: 'start' }))} style={work ? null : up(6)} />
      </View>

      <Sheet open={s.panel === 'change'} title={half ? 'Not carrying on?' : 'Something else today?'} onClose={() => act({ type: 'panel', panel: null })}><Others /></Sheet>
      <Sheet open={s.panel === 'list'} title={PLANS[s.plan].name} onClose={() => act({ type: 'panel', panel: null })}><Contents pick /></Sheet>
    </View>
  );
}
