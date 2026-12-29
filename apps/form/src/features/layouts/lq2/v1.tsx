// 1. One page. The first cue already stands on the opening page, and Begin turns into the log button in the same spot,
// so from opening the app to the first repetition there is one tap and no new screen.
import { View } from 'react-native';
import { Arrive, Btn, LogBar, Mover, Sets, st, Txt, Undo, Upper, useAgain, useFlow, useRest } from './kit';
import { cueOf, moveOf } from './model';
import { EndPage, StartBar, Stop, useOpening, Ways } from './parts';

export function V1() {
  const { s, act, room } = useFlow(), rest = useRest(), { again, show } = useAgain(), opening = useOpening();
  if (s.screen === 'done' || s.screen === 'later') return <EndPage />;
  const m = moveOf(s), cue = cueOf(s), work = s.screen === 'work', first = s.at.set === 0;
  return (
    <View style={[st.fill, { paddingTop: room.top + (room.low ? 6 : 18), paddingBottom: room.bottom, paddingHorizontal: room.side }]}>
      <Upper>
      {work ? (
        <View style={head.row}>
          <Txt size="lead" face="serifStrong" header style={st.fill}>{m.name}</Txt>
          <Stop />
        </View>
      ) : (
        <View>
          <Txt size={room.low ? 'title' : 'display'} header>{opening.title}</Txt>
          <Txt size="body" soft style={head.under}>{s.screen === 'resume' ? `${opening.line} ${opening.time}` : `${opening.time}: ${opening.line.toLowerCase()}`}</Txt>
          <Undo small />
        </View>
      )}
      {s.choosing ? <Ways style={{ marginTop: room.low ? 14 : 30, flex: 1 }} /> : (
        <>
          <Arrive id={`${cue.id}${s.at.set}`} style={{ marginTop: room.low ? (work ? 0 : 12) : work ? 6 : 26 }}>
            <View style={work ? head.over : null}>
              <Txt size="small" face="strong" soft style={st.shrink}>{work ? (rest ? `Next, set ${s.at.set + 1}. Rested ${rest}` : `Think of this in set ${s.at.set + 1}`) : `Think of this first`}</Txt>
              {work && !room.big ? <Btn kind="plain" testID="lq2-show" label="Show it again" onPress={show} style={head.show} /> : null}
            </View>
            <Txt testID="lq2-cue" size="cue" face="serifStrong" style={head.cue}>{cue.lead}</Txt>
            {room.low && !work ? null : <Txt size="body" soft style={head.under}>{work && first && s.restFrom !== null ? m.setup : cue.more}</Txt>}
          </Arrive>
          <View style={st.fill}>{room.big ? null : <Mover again={again} camera={BIG} style={st.fill} />}</View>
        </>
      )}
      </Upper>
      {work ? (
        <View>
          <Undo small />
          <Sets style={head.sets} />
          <LogBar />
        </View>
      ) : <StartBar begin={s.screen === 'open' ? 'Begin' : undefined} />}
    </View>
  );
}
const BIG = { zoom: 1.22 };
const head = { row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, under: { marginTop: 6 }, cue: { marginTop: 6 }, sets: { marginBottom: 14, marginTop: 4 }, over: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, show: { minHeight: 44, marginRight: -8 } } as const;
