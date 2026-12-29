// 9. One page, three positions. The arrangement of version 1 on cool white, centered like the page of a good book, with the
// movement as three still positions side by side, so all of it can be read at once and nothing moves.
import { StyleSheet, View } from 'react-native';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import type { Camera } from './figure/figureProps';
import { Arrive, LogBar, Mover, Sets, st, Txt, Undo, Upper, useFlow, useLook, useRest } from './kit';
import { cueOf, inWords, moveOf, movesOf, type MoveId } from './model';
import { EndPage, StartBar, Stop, useOpening, Ways } from './parts';

type Tempo = { start: number; out: number; end: number; back: number };
/** Start, half way and far end of a movement, as shares of a whole rep. */
function positions(id: MoveId): [number, number, number] { const { start, out, end, back } = (EXERCISE_FILES[id] as { tempo: Tempo }).tempo, whole = start + out + end + back; return [0, (start + out * 0.5) / whole, (start + out + end / 2) / whole]; }

/** Seen from the side three people fit next to each other; a wide movement stands a little further away. */
const SIDE: Partial<Record<MoveId, Camera>> = { 'back-squat': { yaw: 1.46, zoom: 0.92, pitch: 0.05 }, 'bent-over-row': { yaw: 1.4, zoom: 0.76, pitch: 0.05 }, 'calf-raise': { yaw: 1.3, zoom: 0.94, pitch: 0.05 }, 'reverse-lunge': { yaw: 1.4, zoom: 0.78, pitch: 0.05 }, 'lateral-raise': { yaw: 0.9, zoom: 0.86, pitch: 0.05 }, 'push-up': { zoom: 1.06, pitch: 0.08 } };
export function V9() {
  const { s, room } = useFlow(), look = useLook(), rest = useRest(), opening = useOpening();
  if (s.screen === 'done' || s.screen === 'later') return <EndPage />;
  const m = moveOf(s), cue = cueOf(s), work = s.screen === 'work', [a, b, c] = positions(m.id), lying = m.id === 'push-up';
  const plate = lying ? [{ at: a, x: 0.5, strength: 0.32 }, { at: c, x: 0.5, strength: 1 }] : [{ at: a, x: 0.19, strength: 1 }, { at: b, x: 0.5, strength: 1 }, { at: c, x: 0.81, strength: 1 }];
  return (
    <View style={[st.fill, { paddingTop: room.top + (room.low ? 4 : 16), paddingBottom: room.bottom, paddingHorizontal: room.side }]}>
      <Upper>
      <View style={v.head}>
        {work ? <Stop style={room.big ? v.stopBig : v.stop} /> : null}
        {work && room.big ? null : <Txt size="small" soft>{work ? `${inWords(s.at.move + 1)[0].toUpperCase()}${inWords(s.at.move + 1).slice(1)} of ${inWords(movesOf(s).length)}` : opening.time}</Txt>}
        <Txt size={work ? 'title' : room.low ? 'title' : 'display'} header color={look.deep} style={st.centre}>{work ? m.name : opening.title}</Txt>
        {work ? null : <Txt size="body" soft style={st.centre}>{opening.line}</Txt>}
        {work ? null : <Undo small />}
      </View>
      {s.choosing ? <Ways style={v.ways} /> : (
        <>
          <View style={[st.fill, { marginHorizontal: -room.side }]}>
            {room.big ? null : <Mover plate={plate} camera={SIDE[m.id]} style={StyleSheet.absoluteFill} />}
          </View>
          {room.big ? null : <View style={v.captions}>{lying ? <Txt size="small" face="italic" soft>Up, then down</Txt> : ['Start', 'Half way', 'The turn'].map((name) => <Txt key={name} size="small" face="italic" soft style={v.caption}>{name}</Txt>)}</View>}
          <Arrive id={`${cue.id}${s.at.set}`} style={v.words}>
            <Txt testID="lq2-cue" size={room.low ? 'heading' : 'title'} color={look.ink} style={st.centre}>{cue.lead}</Txt>
            {room.low && !work ? null : <Txt size="body" soft style={st.centre}>{rest ? `Set ${s.at.set + 1} is next. You have rested ${rest}.` : cue.more}</Txt>}
          </Arrive>
        </>
      )}
      </Upper>
      {work ? <><Undo small style={v.undo} /><Sets style={v.sets} /><LogBar /></> : <StartBar begin={s.screen === 'open' ? 'Begin' : undefined} />}
    </View>
  );
}
const v = StyleSheet.create({ head: { alignItems: 'center', gap: 4 }, stop: { position: 'absolute', right: 0, top: -10, zIndex: 1 }, stopBig: { alignSelf: 'flex-end' }, ways: { flex: 1, marginTop: 24, alignItems: 'center' }, captions: { flexDirection: 'row', justifyContent: 'center', marginBottom: 14 }, caption: { flex: 1, textAlign: 'center' }, words: { gap: 6 }, undo: { justifyContent: 'center' }, sets: { marginBottom: 14, marginTop: 10 } });
