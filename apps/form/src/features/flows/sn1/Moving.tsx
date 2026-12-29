// One movement at a time. The person fills the screen, the cue stands right above the controls, and one button moves on.
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { MOVES, swapsFor } from './model';
import { c, LARGE, place, s } from './tokens';
import { Chip, Fade, Link, Main, Note, Recorder, Tap, Txt, useApi } from './ui';

type Props = {
  playing: boolean; onPlay: (on: boolean) => void; /** Whether the 3D person could load. */ live: boolean;
  /** Too little room is left to see the person: a short phone with something open, or large text. */ crowded: boolean; onRoom: (head: number, foot: number) => void;
};
export function Moving({ playing, onPlay, live, crowded, onRoom }: Props) {
  const { state, act, edge, size, scale } = useApi(), snack = state.snack!, item = snack.items[snack.at], move = MOVES[item.move], large = scale > LARGE;
  const [fixed, setFixed] = useState(150), [head, setHead] = useState(110), [foot, setFoot] = useState(330);
  // Puts the words away for a moment, so the person has room.
  const [peek, setPeek] = useState(false);
  useEffect(() => { setPeek(false); }, [item.move, snack.tray, item.easier]);
  useEffect(() => { onRoom(head, foot); }, [head, foot, onRoom]);
  const next = snack.items.find((i, n) => n > snack.at && i.status === 'todo') ?? snack.items.find((i, n) => n !== snack.at && i.status === 'todo');
  const sets = item.sets?.length ?? 0, amount = snack.tray === 'record' ? move.amount : `${move.amount} · ${move.weight ? 'light weights' : 'bodyweight'}`, kept = sets && snack.tray !== 'record' ? `${sets} ${sets === 1 ? 'set' : 'sets'} recorded` : amount;
  const watch = peek ? { text: 'Back to the cue', go: () => setPeek(false) } : crowded ? { text: 'Show me', go: () => { setPeek(true); onPlay(true); } } : playing ? { text: 'Hold still', go: () => onPlay(false) } : { text: 'Watch again', go: () => onPlay(true) };
  return (
    <View testID="sn1-moving" pointerEvents="box-none" style={s.cover}>
      <View onLayout={(e) => setHead(e.nativeEvent.layout.height)} style={[s.top, place.padTop(edge.top)]}>
        <View style={[s.row, s.between]}>
          <Link testID="sn1-pause" text="Pause" tone={c.light} onPress={() => act({ type: 'pause' })} />
          {large ? null : <Txt tone={c.dim}>{snack.round > 1 ? `Round ${snack.round}, ` : ''}{snack.at + 1} of {snack.items.length}</Txt>}
          <Link testID="sn1-finish" text="Finish here" tone={c.light} onPress={() => act({ type: 'finish' })} />
        </View>
        <View style={s.steps}>
          {snack.items.map((i, n) => (
            <Tap key={i.move} testID={`sn1-go-${n + 1}`} label={`${MOVES[i.move].name}, ${n + 1} of ${snack.items.length}, ${n === snack.at ? 'now' : i.status === 'todo' ? 'to do' : i.status}`} state={{ selected: n === snack.at }} onPress={() => act({ type: 'go', to: n })} style={s.step}>
              <View style={[s.stepBar, place.tint(n === snack.at || i.status === 'done' ? c.light : c.track), n !== snack.at && i.status === 'done' && place.fade(0.6)]} />
            </Tap>
          ))}
        </View>
      </View>
      <View onLayout={(e) => setFoot(e.nativeEvent.layout.height)} pointerEvents="box-none" style={[s.foot, place.padEnd(edge.bottom), place.most(size.height - head)]}>
        <View style={s.rail} pointerEvents="box-none">
          <View style={s.shrink}><Note dark /></View>
          {live ? <Link testID="sn1-play" text={watch.text} tone={c.light} pad={false} onPress={watch.go} /> : null}
        </View>
        {peek ? <Txt as="title" tone={c.light} accessibilityRole="header">{move.name}</Txt> : (
          <ScrollView style={[s.shrink, place.most(size.height - head - fixed)]} showsVerticalScrollIndicator={false}>
            <View key={item.move} style={s.words}>
              <Txt as="title" tone={c.light} accessibilityRole="header">{move.name}</Txt>
              <Txt as="cue" tone={c.light} testID="sn1-cue">{item.easier ? move.easier : move.cue}</Txt>
              <Txt tone={c.dim}>{kept}</Txt>
            </View>
            {snack.tray === 'record' ? <Fade key="record" style={large ? s.trayFree : s.tray}><Recorder snack={snack} item={item} dark /></Fade> : null}
            {snack.tray === 'swap' ? (
              <Fade key="swap" style={large ? s.trayFree : s.tray}>
                {swapsFor(snack).slice(0, 2).map((id) => <Tap key={id} testID={`sn1-swap-${id}`} onPress={() => act({ type: 'swap', to: id })} style={s.swapRow}><Txt as="item" tone={c.light}>{MOVES[id].name}</Txt><Txt tone={c.dim}>{MOVES[id].needs}</Txt></Tap>)}
                <Tap testID="sn1-skip" onPress={() => act({ type: 'skip' })} style={s.swapRow}><Txt as="item" tone={c.light}>Skip this one</Txt></Tap>
              </Fade>
            ) : null}
          </ScrollView>
        )}
        <View onLayout={(e) => setFixed(e.nativeEvent.layout.height + 52 + edge.bottom)}>
          <View style={[s.chips, large && s.wrap]}>
            <Chip testID="sn1-easier" dark grow on={item.easier} text="Easier" state={{ selected: item.easier }} onPress={() => act({ type: 'easier' })} />
            <Chip testID="sn1-swap" dark grow on={snack.tray === 'swap'} text="Swap" state={{ expanded: snack.tray === 'swap' }} onPress={() => act({ type: 'tray', tray: 'swap' })} />
            <Chip testID="sn1-record" dark grow on={snack.tray === 'record'} text="Add reps" state={{ expanded: snack.tray === 'record' }} onPress={() => act({ type: 'tray', tray: 'record' })} />
          </View>
          <Main testID="sn1-done" dark text="Done" under={next ? `Next: ${MOVES[next.move].name.toLowerCase()}` : 'Last one'} onPress={() => act({ type: 'done' })} />
        </View>
      </View>
    </View>
  );
}
