// 6. The whole workout in view. All five exercises stay on one screen; the workout rolls past a fixed middle, with what is
// done folded above it and what is coming below. The set you are on is logged by tapping it.
// New here: rack taken? Any exercise below can be done now, and the rest close up behind it.
import { ScrollView, View } from 'react-native';
import { goOn, halfDone, headline, Icon, leftLine, Main, Marks, Nudge, Others, Person, Quiet, RestLine, Round, Stages, Swap, T, Tap, Undo, useCue, useFlow, useLog } from './kit';
import { doneSets, isDone, logsOf, minutesLeft, moveOf, planText, PLANS, setText, totalSets, type Slot } from './model';
import { at, bg, box, col, edge, flex, glide, least, pad, rad, row, up, wide, Z } from './tokens';

export function Roll() { return <Stages open={<Whole />} work={<Whole />} />; }

function Whole() {
  const { s, act, skin, top, bottom, short, big, large } = useFlow(), { move, cue, say, sets, done } = useCue(), log = useLog(), work = s.stage === 'work', half = halfDone(s), change = s.panel === 'change', logs = logsOf(s, s.at);
  const before = s.slots.filter((x) => x.id !== s.at && isDone(s, x.id)), after = s.slots.filter((x) => x.id !== s.at && !isDone(s, x.id));
  const Line = ({ x }: { x: Slot }) => { const m = moveOf(x.id), over = isDone(s, x.id), did = logsOf(s, x.id); return (
    <View style={[row(10), least(short ? 44 : 50), pad(0, 16)]}>
      <View style={[box(16), { alignItems: 'center' }]}>{over ? <Icon g="check" size={18} c="steel" /> : <View style={[box(7), rad(4), bg(skin.steel)]} />}</View>
      <View style={[flex(), large ? col(0) : row(10, { alignItems: 'baseline', justifyContent: 'space-between' })]}><T s={18} c={over ? 'soft' : 'ink'} lines={1} style={{ flexShrink: 0 }}>{m.name}</T><T s={16} w="num" c="soft" lines={1} style={{ flexShrink: 1 }}>{over ? did.map((l) => l.reps).join(' ') + (did[0].load ? ` × ${did[0].load}` : '') : planText(m, x.sets).replace(' hand', '')}</T></View>
      {over ? null : <Round g="up" label={`Do ${m.name.toLowerCase()} now`} size={44} fill="none" c="steel" on={() => act({ type: 'first', move: x.id })} testID={`first-${x.id}`} />}
    </View>); };
  return (
    <View style={[flex(), { paddingTop: top, paddingBottom: bottom }]} testID="roll">
      <View style={[pad(0, Z.edge), least(short ? 112 : 166)]}>
        <View style={[row(4), least(48)]}><View style={flex()}><T s={work ? 20 : (short ? 28 : 32) * skin.hero} w={work ? 'strong' : 'bold'} head lines={2}>{!work && half ? 'Half done' : PLANS[s.plan].name}</T></View>
          {work ? <Round g="close" label="Stop for now" on={() => act({ type: 'leave' })} fill="none" testID="leave" /> : <Quiet say={change ? 'Keep' : half ? 'Other' : 'Change'} icon={change ? 'check' : 'swap'} fill={false} tone="steel" on={() => act({ type: 'panel', panel: change ? null : 'change' })} testID="change" />}</View>
        {work ? <Marks style={{ marginTop: 6, marginBottom: 8 }} /> : <T s={17} w="num" c="soft">{half ? leftLine(s) : headline(s)}</T>}
        {work && !before.length ? <View style={row(8, { alignItems: 'baseline' })}><T s={short ? 34 : 52} w="num" tight>{minutesLeft(s)}</T><T s={18} c="soft">min left, {totalSets(s) - doneSets(s)} sets to go</T></View> : null}
        {before.length ? <View style={{ marginHorizontal: -10 }}>{before.slice(short ? -1 : -2).map((x) => <Line key={x.id} x={x} />)}</View> : null}
        <Undo where="plan" />
      </View>

      {change ? <ScrollView contentContainerStyle={pad(10, 6)}><Others /></ScrollView> : (
        <>
          <View style={[{ marginHorizontal: 10, marginVertical: 8, overflow: 'hidden' }, rad(skin.round.l), bg(skin.panel), pad(short ? 12 : 18, 18)]}>
            <View style={[at({ right: -14, top: short ? 0 : 6 }), box('50%', short ? 150 : 236)]}><Person /></View>
            <Swap id={s.at} far={26}>
              <T s={22} w="strong">{half && !work ? goOn(s) : move.name}</T><T s={16} w="num" c="soft">{planText(move, sets)}</T>
              <Swap id={say} style={[wide('60%'), least(Math.round((short ? 112 : 206) * Math.min(1.3, big))), up(short ? 8 : 16)]}><T s={16} w="strong" c="liveInk">{cue.when}</T><T s={(short ? 24 : 29) * skin.hero} w="bold">{say}</T>{short ? null : <T s={16} c="soft" style={up(6)}>{cue.more}</T>}</Swap>
            </Swap>
            {work ? (
              <>
                <View style={row(6)}>{move.cues.map((c, i) => <Tap key={c.when} label={`${c.when}: ${c.say}`} chosen={i === s.cue} on={() => act({ type: 'cue', cue: i })} style={[pad(6, 12), rad(22), { justifyContent: 'center' }, i === s.cue ? bg(skin.tint) : null]}><T s={16} w={i === s.cue ? 'strong' : 'text'}>{c.when}</T></Tap>)}</View>
                <View style={[row(8), up(short ? 6 : 12)]}>
                  {Array.from({ length: sets }, (_, i) => { const l = logs[i], on = i === done; return (
                    <Tap key={i} testID={on ? 'main' : undefined} label={l ? `Set ${i + 1}, ${setText(l)}, done` : on ? `Log set ${i + 1}, ${setText(s.draft)}` : `Set ${i + 1}`} plain off={!on} on={log} style={[flex(on ? 2 : 1), least(64), rad(26), { alignItems: 'center', justifyContent: 'center' }, on ? bg(skin.deep) : l ? bg(skin.tint) : edge(skin.line, 1.5), glide('flex-grow, background-color', Z.calm)]}>
                      {on ? <View style={row(8)}><Icon g="check" c="onDeep" size={20} /><T s={21} w="num" c="onDeep" tight lines={1}>{s.draft.load === null ? `${s.draft.reps}` : setText(s.draft)}</T></View> : <T s={17} w="num" c={l ? 'ink' : 'soft'} lines={1}>{l ? (l.load === null || large ? `${l.reps}` : setText(l)) : large ? i + 1 : `Set ${i + 1}`}</T>}
                    </Tap>); })}
                </View>
                <View style={[row(8, { justifyContent: 'space-between' }), up(6)]}>
                  <Nudge of="reps" /><Nudge of="load" />
                </View>
              </>
            ) : <Main say={half ? 'Continue' : 'Start here'} on={() => act({ type: 'start' })} />}
          </View>
          {work ? <RestLine style={pad(0, Z.edge + 4)} empty={<T s={16} c="soft">Tap the dark set when it’s done</T>} /> : null}
          <ScrollView style={flex()} contentContainerStyle={[pad(0, 10), col(0)]} showsVerticalScrollIndicator={false}><Undo where="order" style={pad(0, 16)} />{after.map((x) => <Line key={x.id} x={x} />)}</ScrollView>
        </>
      )}
    </View>
  );
}
