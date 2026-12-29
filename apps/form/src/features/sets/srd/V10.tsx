// 10. Clinical. Your own handbook. You keep single lines, not articles, each under the movement it is about, and it comes back
// above that movement when you train. Lines that have done their job are put away. From the notebooks climbers and pilots keep.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { piece, TODAY, type MoveId, type PieceId, type VersionProps } from './model';
import { k, sp } from './tokens';
import { Arrive, Ask, Box, Button, Chip, InWorkout, Offline, Page, Sample, Source, T, Tap, Title, Undo, useLook, useRoom, Words } from './ui';

type Place = MoveId | 'every';
type Line = { id: number; text: string; place: Place; from: PieceId | null; shown: number; on: boolean };
const PLACES: Record<Place, string> = { squat: 'Back squat', hinge: 'Romanian deadlift', row: 'Bent-over row', calf: 'Calf raise', every: 'Every workout' };
const ORDER: readonly Place[] = ['squat', 'hinge', 'row', 'calf', 'every'];
const HAVE: readonly Line[] = [
  { id: 1, text: 'The sign is speed: the last reps slow down, but they still look like the first.', place: 'squat', from: 'two-left', shown: 2, on: true },
  { id: 2, text: 'Send your hips back as if you were closing a car door behind you.', place: 'hinge', from: 'hinge', shown: 6, on: true },
  { id: 3, text: 'Bench two holes up, feet flat.', place: 'every', from: null, shown: 4, on: true },
];
const TO_READ: readonly { id: PieceId; place: Place }[] = [{ id: 'slow', place: 'row' }, { id: 'weight', place: 'squat' }, { id: 'rest', place: 'every' }];
/** After this many workouts a line asks once whether it is still useful. */
const ENOUGH = 6;

type View_ = 'book' | 'read' | 'workout';
type Start = { view?: View_; lines?: readonly Line[]; piece?: PieceId; open?: number; offline?: boolean; place?: MoveId; none?: boolean; picked?: number };
const STARTS: Record<string, Start> = {
  read: { view: 'read', piece: 'slow' }, picked: { view: 'read', piece: 'slow', picked: 1 }, open: { open: 1 }, workout: { view: 'workout', place: 'hinge' }, empty: { lines: [] }, 'nothing-new': { none: true }, offline: { offline: true, view: 'read', piece: 'slow' },
  later: { lines: [...HAVE, { id: 4, text: 'Lower it over three slow counts and your muscles hold it the whole way.', place: 'row', from: 'slow', shown: 1, on: true }] },
};

export function V10({ initial = '', onScreen }: VersionProps) {
  const start: Start = STARTS[initial] ?? {}, [view, setView] = useState<View_>(start.view ?? 'book'), [lines, setLines] = useState<readonly Line[]>(start.lines ?? HAVE), [reading, setReading] = useState<PieceId>(start.piece ?? 'slow'), [open, setOpen] = useState<number | null>(start.open ?? null), [place, setPlace] = useState<MoveId>(start.place ?? 'squat');
  const [gone, setGone] = useState<{ line: Line; at: number; why: string } | null>(null), [away, setAway] = useState<readonly PieceId[]>([]), [writing, setWriting] = useState(false), [editing, setEditing] = useState(false), [look, setLook] = useState(''), { color } = useLook(), room = useRoom();
  useEffect(() => onScreen?.(`${view} ${lines.length}`), [view, lines.length, onScreen]);
  const add = (text: string, at: Place, from: PieceId | null) => { const id = Math.max(0, ...lines.map((l) => l.id)) + 1; setLines((x) => [...x, { id, text, place: at, from, shown: 0, on: true }]); return id; };
  const change = (id: number, x: Partial<Line>) => setLines((all) => all.map((l) => (l.id === id ? { ...l, ...x } : l)));
  const take = (line: Line, why: string) => { setGone({ line, at: lines.indexOf(line), why }); setLines((x) => x.filter((l) => l.id !== line.id)); setOpen(null); };

  if (view === 'workout') { const lineFor = (at: MoveId) => lines.find((l) => l.place === at && l.on) ?? lines.find((l) => l.place === 'every' && l.on); return <InWorkout moves={TODAY.map((move) => { const line = lineFor(move.id); return { move, line: line?.text, from: line ? `From your handbook, ${line.from ? 'kept from a piece you read' : 'in your own words'}` : undefined }; })} at={TODAY.findIndex((m) => m.id === place)} onBack={() => setView('book')} back="Handbook" />; }
  if (view === 'read') return <Read id={reading} first={start.picked ?? null} place={TO_READ.find((r) => r.id === reading)?.place ?? 'every'} offline={!!start.offline} have={lines} onKeep={(text, at) => add(text, at, reading)} onDrop={(id) => setLines((x) => x.filter((l) => l.id !== id))} onBack={() => setView('book')} onHide={() => { setAway((a) => [...a, reading]); setView('book'); }} />;

  const found = look ? lines.filter((l) => `${l.text} ${PLACES[l.place]}`.toLowerCase().includes(look.toLowerCase())) : lines, next = start.none ? undefined : TO_READ.find((r) => !away.includes(r.id) && !lines.some((l) => l.from === r.id));
  return (
    <Page testID="srd-v10" tab="progress" foot={writing ? <Box start="" onSend={(t) => { setOpen(add(t, place, null)); setWriting(false); }} prompt={`Your own line for ${PLACES[place].toLowerCase()}`} send="Keep this line" testID="srd-own" /> : undefined}>
      <Title>Handbook</Title>
      <T as="body" c="soft">{lines.length ? `${lines.length} ${lines.length === 1 ? 'line' : 'lines'}. Each one shows up when you train.` : 'Lines you want to have in front of you when you train.'}</T>
      {lines.length > 3 ? <View style={s.gap}><Box onSend={setLook} prompt="Find a line" send="Find" testID="srd-find" />{look ? <Words onPress={() => setLook('')} icon="x" style={s.flush}>{`Showing “${look}”`}</Words> : null}</View> : null}
      {gone ? <View style={s.gap}><Undo onUndo={() => { setLines((x) => [...x.slice(0, gone.at), gone.line, ...x.slice(gone.at)]); setGone(null); }}>{gone.why}</Undo></View> : null}
      {!lines.length ? <View style={s.empty}><T as="lead">Nothing kept yet.</T><T as="read">Read one piece and keep one line from it. That is enough to start.</T></View> : null}
      {look && !found.length ? <T as="body" style={s.gap}>No line with those words.</T> : null}
      {ORDER.filter((x) => found.some((l) => l.place === x)).map((x) => (
        <View key={x} style={s.section}>
          <View style={s.head}><T as="strong" c="soft">{PLACES[x]}</T>{x !== 'every' ? <Words onPress={() => { setPlace(x); setView('workout'); }} testID={`srd-see-${x}`} after="chevron-right" label={`See ${PLACES[x].toLowerCase()} in the workout`} style={room.large ? s.flush : undefined}>In the workout</Words> : null}</View>
          {found.filter((l) => l.place === x).map((l) => (
            <View key={l.id} style={[s.line, { borderLeftColor: l.on ? color.accent : color.line }]}>
              <Tap onPress={() => { setOpen(open === l.id ? null : l.id); setEditing(false); }} open={open === l.id} down="quiet" style={s.text} testID={`srd-line-${l.id}`}><T as="read" c={l.on ? 'ink' : 'soft'}>{l.text}</T></Tap>
              {l.shown >= ENOUGH && open !== l.id ? <View style={s.still}><T as="body" c="soft">{`Shown in ${l.shown} workouts. Still useful?`}</T><View style={s.ways}><Words onPress={() => change(l.id, { shown: 0 })} testID="srd-still">Yes</Words><Words onPress={() => take(l, 'Put away. You know it by now.')} testID="srd-retire">I know it now</Words></View></View> : null}
              {open === l.id ? (
                <Arrive style={s.more}>
                  <T as="note" c="soft">{l.from ? `Kept from “${piece(l.from).title}”` : 'Your own words'}{l.on ? '' : '. Not shown in workouts.'}</T>
                  {editing ? <><Box start={l.text} onSend={(t) => { change(l.id, { text: t }); setEditing(false); }} prompt="Change the words" send="Save the words" testID="srd-edit" /><View style={s.chips}>{ORDER.map((o) => <Chip key={o} on={l.place === o} onPress={() => change(l.id, { place: o })}>{PLACES[o]}</Chip>)}</View></> : null}
                  <View style={s.ways}><Words onPress={() => change(l.id, { on: !l.on })} testID="srd-show">{l.on ? 'Don’t show when I train' : 'Show when I train'}</Words><Words onPress={() => setEditing((e) => !e)} testID="srd-change">{editing ? 'Done' : 'Change'}</Words>{l.from ? <Words onPress={() => { setReading(l.from!); setView('read'); }} testID="srd-reread">Read it again</Words> : null}<Words onPress={() => take(l, 'Line taken out')} testID="srd-take" c="soft">Take out</Words></View>
                </Arrive>
              ) : null}
            </View>
          ))}
        </View>
      ))}
      <View style={[s.next, { backgroundColor: color.quiet }]}>
        {next ? <><T as="note" c="soft">{`To read, for your ${PLACES[next.place].toLowerCase()}`}</T><T as="head">{piece(next.id).title}</T><T as="body">{piece(next.id).line}</T><Button onPress={() => { setReading(next.id); setView('read'); }} testID="srd-read" style={s.gap}>{`Read and keep a line, ${piece(next.id).minutes} min`}</Button></>
          : <><T as="head">Nothing new to read</T><T as="body">The next piece comes when your plan changes. Your own lines are always welcome.</T></>}
        {away.length ? <Undo onUndo={() => setAway((a) => a.slice(0, -1))}>{`“${piece(away[away.length - 1]).title}” put away`}</Undo> : null}
        <Words onPress={() => { setPlace('squat'); setWriting((w) => !w); }} testID="srd-write" icon={writing ? 'x' : 'pencil'} style={s.flush}>{writing ? 'Not now' : 'Write a line yourself'}</Words>
      </View>
    </Page>
  );
}

type ReadProps = { id: PieceId; place: Place; first: number | null; offline: boolean; have: readonly Line[]; onKeep: (text: string, place: Place) => number; onDrop: (id: number) => void; onBack: () => void; onHide: () => void };
function Read({ id, place, first, offline, have, onKeep, onDrop, onBack, onHide }: ReadProps) {
  const p = piece(id), all = [p.line, ...p.short], [on, setOn] = useState<number | null>(first), [at, setAt] = useState<Place>(place), [whole, setWhole] = useState(false), [asking, setAsking] = useState(false), kept = (t: string) => have.find((l) => l.text === t), { color } = useLook();
  const parts = whole ? p.full.map((x) => x.match(/[^.?!]+[.?!]+[”"]?\s*/g)?.map((t) => t.trim()) ?? [x]) : all.map((x) => [x]); let n = -1;
  return (
    <Page onBack={onBack} back="Handbook" testID="srd-v10-read" right={<Words onPress={onHide} c="soft" testID="srd-hide">Not for me</Words>}
      foot={on !== null ? <Arrive key={on} style={s.keep}>
        <T as="note" c="soft">Where should this line show up?</T>
        <View style={s.chips} accessibilityRole="radiogroup">{([place, 'every', ...ORDER] as Place[]).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3).map((x) => <Chip key={x} on={at === x} onPress={() => setAt(x)} testID={`srd-at-${x}`}>{PLACES[x]}</Chip>)}</View>
        <Button onPress={() => { const t = parts.flat()[on]; if (!kept(t)) onKeep(t, at); setOn(null); }} testID="srd-keep">Keep this line</Button>
      </Arrive> : undefined}>
      <Title>{p.title}</Title><Sample topic={p.topic} minutes={p.minutes} />
      {offline ? <View style={s.small}><Offline>Offline. This piece is on your phone.</Offline></View> : null}
      <T as="body" c="accent" style={s.gap}>Tap the line you want to remember.</T>
      <View style={s.reading}>
        {parts.map((group, i) => (
          <View key={`${whole}${i}`}>
            <T as="read">{group.map((t) => { n += 1; const me = n, line = kept(t); return <T inside key={t} onPress={() => setOn(on === me ? null : me)} accessibilityRole="link" accessibilityState={{ selected: on === me || !!line }} testID={`srd-pick-${me}`} style={{ backgroundColor: on === me || line ? color.tint : color.clear }}>{`${t} `}</T>; })}</T>
            {group.map((t) => { const line = kept(t); return line ? <Undo key={line.id} onUndo={() => onDrop(line.id)}>{`Kept for ${PLACES[line.place].toLowerCase()}`}</Undo> : null; })}
          </View>
        ))}
      </View>
      {whole ? <Source of={p} /> : null}
      <View style={s.ways}><Words onPress={() => { setWhole((w) => !w); setOn(null); }} testID="srd-whole">{whole ? 'Only the main lines' : 'Read all of it'}</Words><Words onPress={() => setAsking((a) => !a)} testID="srd-ask-open">{asking ? 'Close question' : 'Ask about it'}</Words></View>
      {asking ? <Ask first={['How do I know when to stop?', 'Will I be sore tomorrow?']} offline={offline} /> : null}
    </Page>
  );
}
const s = StyleSheet.create({
  gap: { marginTop: sp[12] }, small: { marginTop: sp[6] }, flush: { marginLeft: -sp[12] }, empty: { marginTop: sp[28], gap: sp[8] }, section: { marginTop: sp[18], gap: sp[4] }, head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginRight: -sp[12] },
  line: { borderLeftWidth: k.stroke, paddingLeft: sp[14] }, text: { paddingVertical: sp[6] }, still: { gap: sp[0] }, more: { gap: sp[8] }, ways: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -sp[12] }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8] },
  next: { marginTop: sp[28], marginHorizontal: -k.gutter, paddingHorizontal: k.gutter, paddingVertical: sp[18], gap: sp[6] }, reading: { gap: sp[14], marginVertical: sp[12] }, keep: { gap: sp[10] },
});
