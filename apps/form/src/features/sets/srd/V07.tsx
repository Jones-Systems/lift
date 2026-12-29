// 7. Refined. After training, two quiet minutes: the piece is read to you by the phone's own voice, or you read it, or both.
// Switching between them never loses the sentence you were on. From audiobooks that keep one place for the ear and the eye.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { amount, piece, planMove, pounds, type PieceId, type VersionProps } from './model';
import { k, sp } from './tokens';
import { Arrive, Ask, Button, Chip, Offline, Page, Round, Sample, Source, T, Title, Undo, useCalm, useLook, useRoom, Words } from './ui';

const ROW = planMove('row');
/** Pieces in sentences, each with its paragraph. */
const sentences = (id: PieceId) => piece(id).full.flatMap((p, para) => (p.match(/[^.?!]+[.?!]+[”"]?\s*/g) ?? [p]).map((text) => ({ text: text.trim(), para })));
const CHOICES: readonly PieceId[] = ['slow', 'rest', 'two-left'];
/** Without a voice the lines still move on, at an easy reading pace. */
const MS_A_WORD = 330, SLOWER = 0.8;
const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);

function useAloud(lines: readonly { text: string; para: number }[], from: number, pace: number, stopAfterPart: boolean) {
  const [at, setAt] = useState(from), [on, setOn] = useState(false), [voice, setVoice] = useState(() => (synth()?.getVoices().length ?? 0) > 0), stop = useRef(stopAfterPart);
  stop.current = stopAfterPart;
  useEffect(() => {
    const x = synth(); if (!x) return undefined;
    const look = () => setVoice(x.getVoices().length > 0); look(); x.addEventListener?.('voiceschanged', look);
    return () => { x.removeEventListener?.('voiceschanged', look); x.cancel(); };
  }, []);
  useEffect(() => {
    if (!on) return undefined;
    const line = lines[at]; if (!line) { setOn(false); return undefined; }
    let gone = false, id: ReturnType<typeof setTimeout> | undefined;
    const next = () => { if (gone) return; const then = lines[at + 1]; if (!then || (stop.current && then.para !== line.para)) setOn(false); setAt(at + 1); };
    const x = voice ? synth() : null;
    if (x) { x.cancel(); const say = new SpeechSynthesisUtterance(line.text); say.lang = 'en-US'; say.rate = pace; say.onend = next; say.onerror = () => { if (!gone) setVoice(false); }; x.speak(say); }
    else id = setTimeout(next, (line.text.split(' ').length * MS_A_WORD) / pace);
    return () => { gone = true; if (id) clearTimeout(id); x?.cancel(); };
  }, [on, at, lines, pace, voice]);
  return { at, on, voice, play: () => setOn(true), pause: () => setOn(false), go: (i: number) => setAt(Math.max(0, Math.min(lines.length, i))) };
}

type Start = { view: 'after' | 'piece'; at?: number; read?: boolean; put?: boolean; offline?: boolean; none?: boolean; call?: boolean };
const STARTS: Record<string, Start> = {
  listen: { view: 'piece', at: 3 }, read: { view: 'piece', at: 3, read: true }, 'the-end': { view: 'piece', at: 99 }, later: { view: 'after', at: 6 }, call: { view: 'piece', at: 5, call: true },
  'not-today': { view: 'after', put: true }, empty: { view: 'after', none: true }, offline: { view: 'after', offline: true },
};

export function V07({ initial = '', onScreen }: VersionProps) {
  const start: Start = STARTS[initial] ?? { view: 'after' }, [view, setView] = useState(start.view), [id, setId] = useState<PieceId>('slow'), [places, setPlaces] = useState<Partial<Record<PieceId, number>>>({ slow: start.at ?? 0 });
  const [read, setRead] = useState(!!start.read), [put, setPut] = useState(!!start.put), [fewer, setFewer] = useState(false), [slowed, setSlowed] = useState(false);
  useEffect(() => onScreen?.(`${view} ${id}`), [view, id, onScreen]);
  const lines = useMemo(() => sentences(id), [id]), place = places[id] ?? 0, stopped = place > 0 && place < lines.length;
  const open = (listen: boolean) => { setRead(!listen); if (place >= lines.length) setPlaces((p) => ({ ...p, [id]: 0 })); setView('piece'); };
  if (view === 'piece') return <Reader key={id} id={id} from={Math.min(place, lines.length)} read={read} call={!!start.call} slowed={slowed} onSlowed={setSlowed} onRead={setRead} onLeave={(at) => { setPlaces((p) => ({ ...p, [id]: at })); setView('after'); }} />;
  return (
    <Page testID="srd-v7" tab="workout">
      <T as="body" c="soft">Finished, 34 minutes</T>
      <Title>Sit down for a moment</Title>
      <T as="body" c="soft" style={s.gap}>Squat, Romanian deadlift, row and calf raise are saved.</T>
      {slowed ? <View style={s.gap}><Undo onUndo={() => setSlowed(false)}>Friday’s row: down over three counts, 50 lb</Undo></View> : null}
      {start.none ? <View style={s.offer}><T as="lead">Nothing to read or hear today.</T><T as="body" c="soft">You have had all the pieces that fit this workout. A new one comes when your plan changes.</T></View>
        : put ? (
          <View style={s.offer}>
            <Undo onUndo={() => { setPut(false); setFewer(false); }}>{fewer ? 'Only after every third workout from now on' : 'Nothing today'}</Undo>
            {fewer ? null : <Words onPress={() => setFewer(true)} testID="srd-fewer" style={s.flush}>Offer this less often</Words>}
          </View>
        ) : (
          <View style={s.offer}>
            <T as="lead">{piece(id).title}</T>
            <T as="read">{piece(id).line}</T>
            <Sample minutes={piece(id).minutes} />
            {stopped ? <T as="body" c="accent">{`You stopped at part ${lines[place].para + 1} of ${piece(id).full.length}.`}</T> : null}
            {start.offline ? <Offline>Offline. Your phone reads it aloud by itself.</Offline> : null}
            <Button icon="volume-2" onPress={() => open(true)} testID="srd-listen">{stopped ? 'Go on listening' : 'Have it read to you'}</Button>
            <Button tone="quiet" onPress={() => open(false)} testID="srd-read">{stopped ? 'Go on reading' : 'Read it yourself'}</Button>
            <View style={s.ways}>
              <Words onPress={() => setId(CHOICES[(CHOICES.indexOf(id) + 1) % CHOICES.length])} testID="srd-other">Something else</Words>
              <Words onPress={() => setPut(true)} testID="srd-hide" c="soft">Not today</Words>
            </View>
          </View>
        )}
    </Page>
  );
}

type ReaderProps = { id: PieceId; from: number; read: boolean; call: boolean; slowed: boolean; onSlowed: (x: boolean) => void; onRead: (x: boolean) => void; onLeave: (at: number) => void };
function Reader({ id, from, read, call, slowed, onSlowed, onRead, onLeave }: ReaderProps) {
  const lines = useMemo(() => sentences(id), [id]), [pace, setPace] = useState(1), [part, setPart] = useState(false), [asking, setAsking] = useState(false), [cut, setCut] = useState(call), a = useAloud(lines, from, pace, part);
  const p = piece(id), room = useRoom(), calm = useCalm(), { color } = useLook(), page = useRef<ScrollView | null>(null), tops = useRef<Record<number, number>>({}), end = a.at >= lines.length, para = end ? p.full.length : lines[a.at].para;
  const follow = (y: number, animated: boolean) => page.current?.scrollTo({ y: Math.max(0, y - sp[40]), animated });
  // The part being read stays in the upper half. The page moves only when a new part begins.
  useEffect(() => { if (tops.current[para] !== undefined) follow(tops.current[para], !calm); else if (end) page.current?.scrollToEnd({ animated: !calm }); }, [para, end, calm]);
  const listen = () => { onRead(false); setCut(false); if (end) a.go(0); a.play(); };
  const state = cut ? 'Stopped when the phone rang. Your place is kept.' : end ? 'That was all of it.' : a.on ? (a.voice ? 'Reading aloud. Tap a sentence to go there.' : 'No voice on this device, so the text moves on in silence.') : `Part ${para + 1} of ${p.full.length}. Tap a sentence to start there.`;
  return (
    <View style={[s.fill, { backgroundColor: color.paper }]} testID="srd-v7-piece">
      <View style={{ height: room.top }} />
      <View style={s.bar}>
        <Words icon="chevron-left" c="ink" onPress={() => onLeave(a.at)} testID="srd-back">Put away</Words>
        <View style={[s.switch, { backgroundColor: color.quiet }]} accessibilityRole="radiogroup" accessibilityLabel="Listen or read">
          <Chip on={!read} onPress={() => onRead(false)} testID="srd-to-listen">Listen</Chip><Chip on={read} onPress={() => { a.pause(); onRead(true); }} testID="srd-to-read">Read</Chip>
        </View>
      </View>
      <ScrollView ref={page} style={s.fill} contentContainerStyle={s.text} showsVerticalScrollIndicator={false}>
        <Title>{p.title}</Title>
        {p.full.map((_, i) => (
          <View key={i} onLayout={(e) => { tops.current[i] = e.nativeEvent.layout.y; if (i === para && from > 0) follow(e.nativeEvent.layout.y, false); }}>
            <T as={read ? 'read' : 'lead'}>
              {lines.map((l, n) => (l.para !== i ? null : <T inside key={n} onPress={() => { a.go(n); setCut(false); }} accessibilityHint="Goes on from this sentence" testID={`srd-line-${n}`} c={read || end || n === a.at ? 'ink' : 'faint'}>{`${l.text} `}</T>))}
            </T>
          </View>
        ))}
        <Source of={p} />
        {end || read ? (
          <Arrive style={s.after}>
            {id !== 'slow' ? <T as="body" c="soft">Nothing in your plan needs to change for this one.</T> : slowed ? <Undo onUndo={() => onSlowed(false)}>Friday’s row: down over three counts, 50 lb</Undo>
              : <><T as="body">{`Your next row is on Friday, ${amount(ROW)} at ${pounds(ROW)}.`}</T><Button tone="quiet" onPress={() => onSlowed(true)} testID="srd-slow">Try it slowly on Friday, at 50 lb</Button></>}
            {asking ? <Ask first={['Will I be sore tomorrow?', 'How many counts is slow?']} /> : <Words onPress={() => setAsking(true)} testID="srd-ask-open" style={s.flush}>Ask about it</Words>}
          </Arrive>
        ) : null}
      </ScrollView>
      {read ? null : (
        <View style={[s.player, { backgroundColor: color.quiet, paddingBottom: room.bottom }]}>
          <T as="note" c="soft" style={s.say}>{state}</T>
          <View style={s.controls}>
            <Round icon="skip-back" label="Back one sentence" onPress={() => a.go(a.at - 1)} fill="clear" testID="srd-back-one" />
            <Round icon={a.on ? 'pause' : 'play'} label={a.on ? 'Pause' : end ? 'Again from the start' : 'Read to me'} onPress={a.on ? a.pause : listen} fill="accent" c="onAccent" size={k.play} testID="srd-play" />
            <Chip on={pace < 1} role="switch" onPress={() => setPace(pace < 1 ? 1 : SLOWER)} testID="srd-slower" style={s.slower}>Slower</Chip>
          </View>
          <Words role="switch" on={part} icon={part ? 'check' : undefined} onPress={() => setPart(!part)} testID="srd-part-stop" c={part ? 'accent' : 'soft'} style={s.middle}>Stop after this part</Words>
        </View>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, gap: { marginTop: sp[12] }, offer: { marginTop: sp[28], gap: sp[12] }, flush: { marginLeft: -sp[12] }, ways: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -sp[12] },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sp[10] }, switch: { flexDirection: 'row', borderRadius: k.round, marginRight: sp[10] },
  text: { paddingHorizontal: k.gutter, paddingTop: sp[12], paddingBottom: sp[40], gap: sp[16] }, after: { gap: sp[10], marginTop: sp[8] },
  player: { borderTopLeftRadius: k.round, borderTopRightRadius: k.round, paddingHorizontal: k.gutter, paddingTop: sp[14], gap: sp[6] }, say: { textAlign: 'center' }, middle: { alignSelf: 'center' }, slower: { backgroundColor: undefined },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: sp[24] },
});
