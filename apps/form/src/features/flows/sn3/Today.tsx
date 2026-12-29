// Today: the whole plan, how it is divided, and what is left. It is the same screen all day; parts tick off in place.
import type { Dispatch } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { choices, clock, doneSets, inPart, LATER, loadText, minutes, moveOf, movesIn, openParts, remaining, sets, WORKOUT, type Action, type Later, type MoveKey, type Part, type State } from './plan';
import { c, s, z } from './tokens';
import { Button, DayBar, Press, Settle, Tick, Txt, useLarge } from './ui';

type Props = { st: State; send: Dispatch<Action> };

/** From this height on, every part lists its movements, so the whole plan is in view. */
const ROOMY = 780;

export function Today({ st, send }: Props) {
  const large = useLarge(), roomy = useWindowDimensions().height >= ROOMY && !large;
  const rest = remaining(st), done = doneSets(st).length, out = st.sets.length - done - rest.length, open = openParts(st), over = !rest.length || !!st.closed;
  const title = st.closed ? `${sets(done)} done` : !rest.length ? (out ? `${sets(done)} done` : `All ${done} sets done`) : `${sets(rest.length)} to go`;
  const aside = st.closed ? 'Today is finished.' : !rest.length ? 'Saved as one workout.' : `About ${minutes(rest)} minutes`;
  return (
    <View style={t.fill} testID="sn3-today">
      <ScrollView style={t.fill} contentContainerStyle={t.page}>
        <Txt role="strong" color={c.soft}>{`Tuesday · ${WORKOUT}`}</Txt>
        <Txt role="display" header testID="sn3-left" live>{title}</Txt>
        <View style={t.bar}><DayBar st={st} active={over || open.length < 2 ? null : st.part} /></View>
        <View style={t.between}>
          <Txt role="small" color={c.soft}>{aside}</Txt>
          <Txt role="small" color={c.soft}>{`${done} of ${st.sets.length} done${out ? `, ${out} left out` : ''}`}</Txt>
        </View>
        {over || (st.asking && !roomy) ? null : <Split st={st} send={send} />}
        <View style={t.list}>
          {st.closed ? <Closed st={st} send={send} /> : null}
          {st.parts.map((p) => <PartRow key={p.id} st={st} send={send} part={p} over={over} roomy={roomy} />)}
        </View>
      </ScrollView>
      <Foot st={st} send={send} over={over} />
    </View>
  );
}

/** How to divide what is left. Changing it costs nothing: sets already done stay done. */
function Split({ st, send }: Props) {
  const ways = choices(st), now = openParts(st).length, large = useLarge(); if (ways.length < 2) return <View style={t.noSplit} />;
  return (
    <View style={t.split}>
      <Txt role="strong">{doneSets(st).length ? 'Do the rest in' : 'Do it in'}</Txt>
      <View accessibilityRole="radiogroup" style={[t.ways, large && t.wrap]}>
        {ways.map((k) => (
          <Press key={k} testID={`sn3-split-${k}`} role="radio" selected={k === now} label={k === 1 ? 'One go' : `${k} parts`} onPress={() => send({ type: 'split', into: k })}
            pressed={k === now ? c.ink : c.quietPressed} style={[t.way, large && t.wayLarge, k === now && t.wayOn]}>
            <Txt role="strong" color={k === now ? c.white : c.ink} style={t.center}>{k === 1 ? 'One go' : `${k} parts`}</Txt>
          </Press>
        ))}
      </View>
    </View>
  );
}

function PartRow({ st, send, part, over, roomy }: Props & { part: Part; over: boolean; roomy: boolean }) {
  const rows = inPart(st, part.id), rest = rows.filter((r) => !r.log && !r.out), moves = movesIn(rows), logged = rows.filter((r) => r.log), finished = !rest.length;
  const mine = st.part === part.id, isOpen = !st.closed && (mine || (roomy && !finished)), m = moveOf(moves[0]), single = moves.length === 1 && part.name === m.name;
  const last = logged[logged.length - 1]?.log?.at;
  const right = finished ? (logged.length ? last : 'Left out') : st.closed ? LATER[st.closed].short : `${minutes(rest)} min`;
  const under = finished ? `${sets(logged.length)} done` : logged.length ? `${logged.length} done, ${rest.length} left` : single ? `${plan(m.id, rest.length)}` : moves.map((id, i) => (i ? moveOf(id).name.toLowerCase() : moveOf(id).name)).join(', ');
  const note = st.note?.part === part.id ? st.note : null;
  /** The untouched workout needs no heading of its own: the screen already has it. */
  const plain = st.parts.length === 1 && !logged.length && !note;
  return (
    <View testID={`sn3-part-${part.name}`} style={[t.part, mine && !finished && !over && t.partOn, plain && t.partPlain]}>
      {plain ? null : <Press role="button" expanded={isOpen} pressed={c.clear} onPress={() => send({ type: 'open', part: part.id })} label={`${part.name}, ${under}, ${right}`} testID={`sn3-open-${part.name}`} style={t.partHead}>
        <View style={t.between}>
          <View style={t.nameRow}>{finished && logged.length ? <Tick /> : null}<Txt role="head" color={finished ? c.soft : c.ink} style={t.shrink}>{part.name}</Txt></View>
          <Txt role="strong" color={c.soft}>{right}</Txt>
        </View>
        {!isOpen || single || logged.length ? <Txt role="small" color={c.soft}>{under}</Txt> : null}
      </Press>}
      {note ? <NoteStrip st={st} send={send} /> : null}
      {isOpen ? <Settle style={t.moves}>{single && !finished && !logged.length ? mine ? <Detail st={st} send={send} move={m.id} always /> : null : moves.map((id) => <MoveRow key={id} st={st} send={send} part={part} move={id} locked={over || finished} />)}</Settle> : null}
    </View>
  );
}
const plan = (id: MoveKey, n: number): string => { const m = moveOf(id); return `${sets(n)} of ${m.reps}${m.side ? ` ${m.side}` : ''}`; };

function MoveRow({ st, send, part, move, locked }: Props & { part: Part; move: MoveKey; locked: boolean }) {
  const rows = inPart(st, part.id).filter((r) => r.move === move), logged = rows.filter((r) => r.log), rest = rows.filter((r) => !r.log && !r.out), m = moveOf(move), open = st.row === move && st.part === part.id && !locked;
  const right = !rest.length ? (logged.length ? logged.map((r) => r.log!.reps).join(', ') : 'Left out') : logged.length ? `${logged.length} of ${rows.length} done` : plan(move, rest.length);
  const inside = (
    <View style={t.between}>
      <Txt color={rest.length ? c.ink : c.soft} style={t.shrink}>{m.name}</Txt>
      <View style={t.nameRow}>{!rest.length && logged.length ? <Tick size={s.x16} /> : null}<Txt role="small" color={c.soft} style={t.right}>{!rest.length && logged.length ? `${right} reps` : right}</Txt></View>
    </View>
  );
  if (locked || !rest.length) return <View style={t.moveStill}>{inside}</View>;
  return (
    <View>
      <Press expanded={open} onPress={() => send({ type: 'row', move, part: part.id })} label={`${m.name}, ${right}`} hint="Shows how, and moves it to another part" testID={`sn3-move-${move}`} style={t.move}>{inside}</Press>
      {open ? <Detail st={st} send={send} move={move} /> : null}
    </View>
  );
}

/** What a movement asks for, and where else it can go. Opens under its row. */
function Detail({ st, send, move, always }: Props & { move: MoveKey; always?: boolean }) {
  const m = moveOf(move), others = openParts(st).filter((p) => p.id !== st.part);
  return (
    <Settle style={t.detail}>
      <Txt role="small">{`${m.load === null ? 'Bodyweight' : loadText(m, m.load)}. ${m.cue}`}</Txt>
      <View style={t.chips}>
        <Chip label="Mark done" onPress={() => send({ type: 'did', move, at: clock(new Date()) })} />
        {always ? null : others.slice(0, 3).map((p) => <Chip key={p.id} label={`Move to ${p.name}`} onPress={() => send({ type: 'carry', to: p.id, move })} />)}
        <Chip label="Leave out" onPress={() => send({ type: 'leave-out', move })} />
      </View>
    </Settle>
  );
}
function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return <Press onPress={onPress} testID={`sn3-${label}`} style={t.chip}><Txt role="strong" color={c.green}>{label}</Txt></Press>;
}

/** What just changed, where it changed. After stopping it also offers what to do with the rest; doing nothing keeps it here. */
function NoteStrip({ st, send }: Props) {
  const note = st.note!, others = openParts(st).filter((p) => p.id !== st.part), n = remaining(st, st.part).length;
  return (
    <Settle style={t.note}>
      <View style={t.between}>
        <Txt role="strong" color={c.green} style={t.shrink} live testID="sn3-note">{note.text}</Txt>
        {st.before ? <Press onPress={() => send({ type: 'undo' })} testID="sn3-undo" style={t.undo}><Txt role="strong" color={c.green} style={t.link}>Undo</Txt></Press> : null}
      </View>
      {note.stopped && n ? (
        <View style={t.chips}>
          {others[0] ? <Chip label={`Move ${n} to ${others[0].name}`} onPress={() => send({ type: 'carry', to: others[0].id })} /> : null}
          <Chip label={`Leave ${n} out`} onPress={() => send({ type: 'leave-out' })} />
        </View>
      ) : null}
    </Settle>
  );
}

function Closed({ st, send }: Props) {
  return (
    <Settle style={t.closed}>
      <Txt style={t.shrink} testID="sn3-closed">{LATER[st.closed!].after(remaining(st).length)}</Txt>
      {st.before ? <Press onPress={() => send({ type: 'undo' })} testID="sn3-undo" style={t.undo}><Txt role="strong" color={c.green} style={t.link}>Undo</Txt></Press> : null}
    </Settle>
  );
}

/** One main button, always in the same place. It starts the part that is open. */
function Foot({ st, send, over }: Props & { over: boolean }) {
  const rest = remaining(st), part = st.parts.find((p) => p.id === st.part), here = remaining(st, st.part), done = doneSets(st).length, begun = inPart(st, st.part).some((r) => r.log);
  if (over) return null;
  if (st.asking) {
    return (
      <Settle style={t.foot}>
        <Txt role="head" header>{rest.length === 1 ? 'What about the other set?' : `What about the other ${rest.length} sets?`}</Txt>
        {(['tomorrow', 'thursday', 'out'] as Later[]).map((k) => (
          <Press key={k} testID={`sn3-later-${k}`} onPress={() => send({ type: 'close', later: k })} style={t.later}><Txt role="strong">{LATER[k].label}</Txt></Press>
        ))}
        <Button kind="plain" label="Keep today open" testID="sn3-keep-open" onPress={() => send({ type: 'keep-open' })} />
      </Settle>
    );
  }
  const target = here.length ? part! : openParts(st)[0], time = minutes(remaining(st, target.id));
  return (
    <View style={t.foot}>
      <Button testID="sn3-start" label={`${begun && here.length ? 'Carry on with' : 'Start'} ${target.name} · ${time} min`} onPress={() => send({ type: 'start', part: target.id })} />
      {done ? <Button kind="plain" testID="sn3-enough" label="That’s enough for today" onPress={() => send({ type: 'ask' })} /> : <View style={t.hint}><Txt role="small" color={c.soft} style={t.center}>Stop any time. Every finished set counts.</Txt></View>}
    </View>
  );
}

const t = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' }, right: { textAlign: 'right' }, wrap: { flexWrap: 'wrap' },
  page: { paddingHorizontal: z.gutter, paddingTop: s.x8, paddingBottom: s.x16 },
  bar: { marginTop: s.x16, marginBottom: s.x8 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', columnGap: s.x12, flexWrap: 'wrap' },
  split: { marginTop: s.x20, gap: s.x8 }, noSplit: { height: s.x8 },
  ways: { flexDirection: 'row', backgroundColor: c.quiet, borderRadius: z.pill, padding: s.x4 },
  way: { flex: 1, borderRadius: z.pill, alignItems: 'center' }, wayLarge: { flexBasis: '45%' }, wayOn: { backgroundColor: c.green },
  list: { marginTop: s.x16, marginHorizontal: -s.x8, gap: s.x4 },
  part: { borderRadius: z.radius, paddingHorizontal: s.x8 }, partOn: { backgroundColor: c.quiet, paddingBottom: s.x8 },
  partPlain: { paddingTop: s.x8 },
  partHead: { paddingVertical: s.x8, gap: s.x2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: s.x6, flexShrink: 1 },
  moves: { marginHorizontal: -s.x8 },
  move: { minHeight: z.row, borderRadius: z.radius, paddingHorizontal: s.x8, paddingVertical: s.x4 }, moveStill: { paddingHorizontal: s.x8, paddingVertical: s.x8 },
  detail: { paddingHorizontal: s.x8, paddingBottom: s.x8, gap: s.x8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: s.x8 },
  chip: { backgroundColor: c.paper, borderRadius: z.pill, paddingHorizontal: s.x16, paddingVertical: s.x6 },
  note: { gap: s.x8, paddingBottom: s.x8 },
  undo: { paddingHorizontal: s.x8 }, link: { textDecorationLine: 'underline' },
  closed: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', columnGap: s.x12, paddingHorizontal: s.x8, paddingBottom: s.x8 },
  foot: { paddingHorizontal: z.gutter, paddingTop: s.x12, paddingBottom: s.x12, gap: s.x4, backgroundColor: c.paper },
  hint: { minHeight: z.target, justifyContent: 'center' },
  later: { backgroundColor: c.quiet, borderRadius: z.radius, paddingHorizontal: s.x16, paddingVertical: s.x8, marginTop: s.x4 },
});
