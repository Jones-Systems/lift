// 6. Refined. One sentence a day that opens as far as you like. Tap underlined words and they say more, right there in the
// sentence; it grows into a paragraph and then a page, and folds back. It asks for nothing at the end.
// From StretchText, the old idea of writing that gets longer or shorter in place instead of linking away.
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { TODAY, TODAY_MINUTES, TODAY_NAME, type VersionProps } from './model';
import { k, sp } from './tokens';
import { Arrive, Ask, Chip, Offline, Page, T, Title, Undo, useCalm, useLook, useRoom, Words } from './ui';

/** Words that stay, or words that open: `short` until tapped, then `long`. */
type Bit = string | { id: string; short: string; long: readonly Bit[]; /** Only offered once this one is open. */ after?: string; /** Starts a new paragraph. */ para?: boolean };
type Text_ = { id: string; day: string; bits: readonly Bit[]; paragraph: readonly string[] };
const SENTENCES: readonly Text_[] = [
  {
    id: 'two', day: 'Today', paragraph: ['good', 'how', 'slows'],
    bits: [
      'Stop each set while ',
      { id: 'good', short: 'two good reps', long: ['two more reps, ', { id: 'look', short: 'just like the first', long: ['just like the first, on the same path and without swinging'] }, ','] },
      ' are still in you.',
      { id: 'how', after: 'good', short: 'How do I know?', long: ['You can feel it coming: the weight ', { id: 'slows', short: 'slows down', long: ['slows down, a little at first and then clearly,'] }, ' although you push as hard as before.'] },
      { id: 'why', after: 'how', para: true, short: 'Why not go on?', long: ['Going on would cost you ', { id: 'cost', short: 'the next set', long: ['the next set: your form gets loose and there is less left to do it well'] }, '. Stopping a little early is not holding back.'] },
      { id: 'today', after: 'how', para: true, short: 'And in my workout?', long: ['Your squat today is 3 × 8 at 85 lb. After the eighth rep, a ninth and a tenth should still be in you. ', { id: 'not', short: 'If they aren’t', long: ['If they aren’t, take 80 lb for the next set, and if there are many more, take 90'] }, '.'] },
      { id: 'guess', after: 'why', para: true, short: 'What if I guess wrong?', long: ['You will, at first. Say a number after each set anyway. The guess gets better with practice.'] },
    ],
  },
  {
    id: 'rest', day: 'Yesterday', paragraph: ['well', 'long'],
    bits: ['Rest until you could do the next set ', { id: 'well', short: 'as well as the last one', long: ['as well as the last one, with the same reps and the same tidy form'] }, '.',
      { id: 'long', after: 'well', short: 'How long is that?', long: ['Longer after a squat than after a curl, because big movements ', { id: 'take', short: 'take more out of you', long: ['use more of you at once and take more out of you'] }, '. The clock is a suggestion.'] },
      { id: 'early', after: 'long', para: true, short: 'How do I notice?', long: ['If the next set falls apart early, the rest was too short. If your breathing is calm and you feel ready, go.'] }],
  },
];
const ids = (bits: readonly Bit[]): string[] => bits.flatMap((b) => (typeof b === 'string' ? [] : [b.id, ...ids(b.long)]));
type Start = { open?: readonly string[]; page?: number; away?: boolean; offline?: boolean; none?: boolean; asking?: boolean };
const STARTS: Record<string, Start> = { paragraph: { open: ['good', 'how', 'slows'] }, page: { open: ids(SENTENCES[0].bits) }, later: { open: ['good', 'how'] }, 'not-for-me': { away: true }, empty: { none: true }, offline: { offline: true }, ask: { open: ['good', 'how', 'slows'], asking: true } };

export function V06({ initial = '', onScreen }: VersionProps) {
  const start: Start = STARTS[initial] ?? {}, [which, setWhich] = useState(start.page ?? 0), [opened, setOpened] = useState<Record<string, readonly string[]>>({ two: start.open ?? [] }), [away, setAway] = useState(!!start.away), [week, setWeek] = useState(false), [kept, setKept] = useState<readonly string[]>([]), [asking, setAsking] = useState(!!start.asking), [fresh, setFresh] = useState<string | null>(null), [looking, setLooking] = useState(false);
  const text = SENTENCES[which], open = opened[text.id] ?? [], all = ids(text.bits), length = open.length === 0 ? 0 : open.length >= all.length ? 2 : 1, room = useRoom();
  useEffect(() => onScreen?.(away ? 'away' : looking ? 'workout' : `${text.id} ${open.length}`), [away, looking, text.id, open.length, onScreen]);
  const set = (next: readonly string[]) => setOpened((o) => ({ ...o, [text.id]: next })), more = (id: string) => { setFresh(id); set([...open, id]); };
  const role = length === 0 ? 'title' : length === 1 ? 'lead' : 'read';
  const today = <Words onPress={() => setLooking(true)} testID="srd-workout" c="soft" after="chevron-right" style={s.flush}>{`${TODAY_NAME}, ${TODAY_MINUTES} minutes`}</Words>;
  if (looking) return <Page onBack={() => setLooking(false)} testID="srd-v6-workout"><T as="body" c="soft">Wednesday</T><Title>{TODAY_NAME}</Title><View style={s.moves}>{TODAY.map((m) => <View key={m.id}><T as="lead">{m.name}</T><T as="body" c="soft">{`${m.sets} × ${m.reps} at ${m.weight} lb${m.each ? ' each' : ''}`}</T></View>)}</View></Page>;
  if (away || start.none) return (
    <Page testID="srd-v6-away" tab="today" full foot={today}>
      <T as="body" c="soft">Wednesday</T>
      {start.none && !away ? <><Title>Nothing to read today</Title><T as="read" style={s.gap}>Some days there is no sentence. Your workout is below.</T></> : <>
        <Title>No sentence today</Title>
        <View style={s.gap}><Undo onUndo={() => { setAway(false); setWeek(false); }}>{week ? 'None for a week' : 'Put away for today'}</Undo></View>
        {week ? null : <Words onPress={() => setWeek(true)} testID="srd-week" style={s.flush}>None for a week</Words>}
      </>}
    </Page>
  );
  const shown = text.bits.filter((b) => typeof b === 'string' || !b.after || open.includes(b.after)), first = shown.filter((b) => typeof b === 'string' || !b.para), paras = shown.filter((b): b is Exclude<Bit, string> => typeof b !== 'string' && !!b.para);
  return (
    <Page testID="srd-v6" tab="today" full foot={<>
      <View style={[s.lengths, room.large && s.wrap]} accessibilityRole="radiogroup" accessibilityLabel="How much to read">
        {['A sentence', 'A paragraph', 'A page'].map((x, i) => <Chip key={x} on={length === i} onPress={() => { setFresh(null); set(i === 0 ? [] : i === 1 ? text.paragraph : all); }} testID={`srd-length-${i}`} style={room.large ? s.lengthLarge : s.length}>{x}</Chip>)}
      </View>{today}</>}>
      <View style={s.top}><T as="body" c="soft">{text.day}</T><Words onPress={() => { setWhich(which ? 0 : 1); setFresh(null); setAsking(false); }} testID="srd-other" c="soft">{which ? 'Today’s sentence' : 'Yesterday’s'}</Words></View>
      {start.offline ? <Offline>Offline. The sentence came this morning.</Offline> : null}
      <View style={[s.words, length < 2 && !room.large && s.centre]}>
        <T as={role} accessibilityRole="text" testID="srd-sentence">{first.map((b, i) => <Piece key={i} bit={b} open={open} fresh={fresh} onOpen={more} lead={typeof b !== 'string' && !!b.after} />)}</T>
        {paras.map((b) => <Arrive key={b.id}><T as={role}><Piece bit={b} open={open} fresh={fresh} onOpen={more} /></T></Arrive>)}
        {length === 2 ? <Arrive style={s.end}><T as="body" c="soft">That’s all of it. Nothing to do.</T></Arrive> : null}
        {asking ? <Ask first={['What if I had four left?', 'Is it the same for every movement?']} offline={start.offline} /> : null}
        {length > 0 ? <View style={s.ways}><Words onPress={() => setKept((x) => (x.includes(text.id) ? x.filter((y) => y !== text.id) : [...x, text.id]))} on={kept.includes(text.id)} testID="srd-keep">{kept.includes(text.id) ? 'Kept' : 'Keep it'}</Words><Words onPress={() => setAsking((a) => !a)} testID="srd-ask-open">{asking ? 'Close question' : 'Ask'}</Words>{open.length ? <Words onPress={() => { setFresh(null); set(open.slice(0, -1)); }} testID="srd-fold">Fold back</Words> : null}<Words onPress={() => setAway(true)} testID="srd-hide" c="soft">Not for me</Words></View>
          : <Words onPress={() => setAway(true)} testID="srd-hide" c="soft" style={s.flush}>Not today</Words>}
      </View>
    </Page>
  );
}
/** What has just opened is in the accent color until the next tap, so the eye finds it. */
function Piece({ bit, open, fresh, onOpen, lead }: { bit: Bit; open: readonly string[]; fresh: string | null; onOpen: (id: string) => void; lead?: boolean }): ReactNode {
  const { color } = useLook(), calm = useCalm(), [seen, setSeen] = useState(calm), mine = typeof bit !== 'string' && fresh === bit.id;
  useEffect(() => { if (!mine) return undefined; setSeen(false); const id = setTimeout(() => setSeen(true), 1600); return () => clearTimeout(id); }, [mine]);
  if (typeof bit === 'string') return bit;
  if (!open.includes(bit.id)) return <>{lead ? ' ' : ''}<T inside c="accent" style={[s.open, { textDecorationColor: color.faint }]} onPress={() => onOpen(bit.id)} accessibilityRole="link" accessibilityHint="Says more, here in the sentence" testID={`srd-open-${bit.id}`}>{bit.short}</T></>;
  return <>{lead ? ' ' : ''}<T inside c={mine && !seen ? 'accent' : 'ink'}>{bit.long.map((b, i) => <Piece key={i} bit={b} open={open} fresh={fresh} onOpen={onOpen} />)}</T></>;
}
const s = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginRight: -sp[12] }, words: { flexGrow: 1, gap: sp[16], paddingVertical: sp[12] }, centre: { justifyContent: 'center' },
  open: { textDecorationLine: 'underline', textDecorationStyle: 'solid' }, lengths: { flexDirection: 'row', gap: sp[6] }, length: { flex: 1, paddingHorizontal: sp[4] }, lengthLarge: { flexGrow: 1 }, wrap: { flexWrap: 'wrap' }, flush: { marginLeft: -sp[12] }, ways: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -sp[12] }, end: { marginTop: sp[4] }, gap: { marginTop: sp[14] }, moves: { marginTop: sp[20], gap: sp[14] },
});
