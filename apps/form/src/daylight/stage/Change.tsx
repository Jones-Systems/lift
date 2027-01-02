// What can change while a workout is open, and what a pause asks.
import { useState } from 'react';
import { View } from 'react-native';
import { correctSet, fewerNow, lighterNow, nameOf, pause, plural, resume, sayLoad, saySet, setsDone, skipMove, stopWorkout, swapNow } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Live, Params } from '../../whole/core/types';
import { Button, Buttons, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { Board, Part } from './Board';
import { Choose } from './Library';
import { Line, Lines, SetDials } from './parts';
import { sizes } from './tokens';

export function Change({ p }: { p: Params }) {
  const { s, back, go, change } = useForm(), { finish } = useWorkout(), [swap, setSwap] = useState(p.part === 'swap'), live = s.live, m = live?.moves[live.at];
  if (!live) return <Board title="No workout is open" start="half" />;
  if (!m || p.part === 'sets') return <Board testID="change-sheet" start="half" levels={['half', 'full']} title="Logged so far" line="Tap a set to correct it." foot={m ? undefined : <Button label="Finish" onPress={finish} />}><Logged live={live} /></Board>;
  const name = nameOf(m.id), act = (words: string, make: Parameters<typeof change>[1]) => { back(); change(words, make); };
  if (swap) return <Choose title={`Instead of ${name}`} line="Sets you’ve done stay as they are." from={m.id} taken={live.moves.map((x) => x.id)} say={(x) => `Use ${x}`} onUse={(id) => act(`${nameOf(id)} instead of ${name}.`, (f) => swapNow(f, id))} />;
  return <Board testID="change-sheet" start="half" levels={['half', 'full']} title={name} line={`${plural(m.sets.length - live.set, 'set')} left`} foot={<Button kind="quiet" testID="finish-early" label="Finish early" onPress={finish} />}>
    <Lines>
      {live.draft.load ? <Line testID="lighter" title="Make it lighter" sub={`From ${sayLoad(live.draft, m.id, s.profile.units)}, for the sets you have left`} onPress={() => act(`${name} is 5 lb lighter now.`, (f) => lighterNow(f))} /> : null}
      <Line testID="swap" title="Swap this movement" sub="For one that works the same part" onPress={() => setSwap(true)} />
      <Line testID="fewer" title="One set fewer" onPress={() => act('One set fewer.', fewerNow)} />
      <Line testID="skip" title={`Skip ${name}`} onPress={() => act(`Skipped ${name}.`, skipMove)} />
      <Line testID="hurts" tone="stop" title="Something hurts" sub="Stop first. Then we’ll work around it." onPress={() => go('sore', { from: 'workout', id: m.id })} />
    </Lines>
    {setsDone(live) ? <Part title="Logged so far"><Logged live={live} /></Part> : null}
  </Board>;
}
/** Every set so far. Tap one to put it right. */
function Logged({ live }: { live: Live }) {
  const { s, set } = useForm(), styles = useStyles(), [open, setOpen] = useState<string | null>(null), moves = live.moves.filter((m) => live.done[m.key]?.length); if (!moves.length) return <Txt tone="soft">Nothing yet.</Txt>;
  return <View style={styles.log}>{moves.map((m) => <View key={m.key}><Txt role="bodyStrong">{nameOf(m.id)}</Txt>{live.done[m.key].map((x, i) => { const key = `${m.key}-${i}`, on = open === key; return <View key={key}>
    <Tap testID={`logged-${i}`} label={`Set ${i + 1}, ${saySet(x, m.id, s.profile.units)}. Correct it`} open={on} onPress={() => setOpen(on ? null : key)} style={styles.set}><Txt role="meta" tone="soft" style={sizes.setName}>{`Set ${i + 1}`}</Txt><Txt role="bodyStrong" digits style={styles.grow}>{saySet(x, m.id, s.profile.units)}</Txt><Icon name={on ? 'chevron-up' : 'pencil'} tone="soft" box={size.iconSmall} /></Tap>
    {on ? <View style={styles.dials}><SetDials testID="fix-" id={m.id} set={x} onChange={(next) => set((f) => correctSet(f, m.key, i, next))} /></View> : null}</View>; })}</View>)}</View>;
}
export function Pause() {
  const { s, set, back, home, go, coach, change } = useForm(), { finish } = useWorkout(), live = s.live; if (!live) return <Board title="No workout is open" start="half" />;
  const done = setsDone(live), on = () => { set((f) => resume(f, Date.now())); back(); };
  return <Board testID="pause-sheet" start="half" levels={['half', 'full']} title="Paused" line={done ? `${plural(done, 'set')} logged. Your place is kept.` : 'Your place is kept.'} foot={<Button icon="play" testID="resume" label="Keep going" onPress={on} />}>
    <Lines>
      <Line testID="not-right" title="This workout isn’t right today" sub="Make it lighter, shorter or swap something" onPress={() => go('change')} />
      <Line testID="unwell" title="I’m not feeling well" onPress={() => go('unwell', { from: 'workout' })} />
      <Line testID="ask-coach" title="Ask Coach" onPress={() => coach(true)} />
      <Line testID="leave" title="Look around the app" sub="The way back stays at the top" onPress={() => home('today')} />
    </Lines>
    <Buttons>{done ? <Button fill kind="quiet" testID="end-save" label="Finish and save" onPress={() => { set((f) => resume(f, Date.now())); finish(); }} /> : null}<Button fill kind="stop" testID="end-drop" label="Leave without saving" onPress={() => { home('today'); change('Workout closed. Nothing was saved.', (f) => stopWorkout(pause(f, Date.now()))); }} /></Buttons>
  </Board>;
}
const useStyles = makeStyles(() => ({ grow: { flex: 1 }, log: { gap: space.s20 }, set: { ...sizes.lineTap, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, dials: { paddingBottom: space.s16 } }));
