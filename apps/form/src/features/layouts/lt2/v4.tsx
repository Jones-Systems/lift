// 4. Drawn to length. The workout is one column whose parts are as tall as they take long; pull its foot up to shorten the day.
// New here: fit the workout to the minutes you have.
import { useMemo, useRef, useState } from 'react';
import { PanResponder, View, type LayoutChangeEvent } from 'react-native';
import { Icon } from '../../../variants/a/art';
import { isMissed, isOn, LENGTHS, planFor, say, setsIn, type Minutes } from './model';
import { Changed, Cue, DayBody, DayDetail, Ease, Fig, Log, Page, Quiet, SnackLine, StartButton, T, Tabs, Tap, useCurrent, useLt2, Week, WorkoutBar } from './ui';

/** Snaps the foot of the column to the nearest length that makes sense. */
export function useColumn() {
  const { s, act } = useLt2(), [room, setRoom] = useState(0), [drag, setDrag] = useState<number | null>(null), at = useRef({ minutes: s.minutes, room }); at.current = { minutes: s.minutes, room };
  const near = (m: number): Minutes => LENGTHS.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a));
  const pan = useMemo(() => { const to = (dy: number) => Math.min(35, Math.max(10, at.current.minutes + dy / Math.max(1, at.current.room) * 35)); return PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => setDrag(to(g.dy)), onPanResponderRelease: (_, g) => { setDrag(null); act({ type: 'minutes', minutes: near(to(g.dy)) }); }, onPanResponderTerminate: () => setDrag(null),
  }); }, [act]);
  const shown = drag === null ? s.minutes : near(drag), i = LENGTHS.indexOf(s.minutes);
  return { room, onLayout: (e: LayoutChangeEvent) => setRoom(e.nativeEvent.layout.height), pan, shown, height: (drag ?? s.minutes) / 35 * room, moving: drag !== null, shorter: LENGTHS[i - 1], longer: LENGTHS[i + 1] };
}
const TONES = ['#d3dfd6', '#dee7df', '#e7ede6', '#eef1ea', '#f4f4ee'];
export function Today() {
  const { s, act, look, short, scale, big } = useLt2(), c = useColumn(), plan = planFor(c.shown), on = isOn(s) || isMissed(s), words = say(s);
  return (
    <View style={{ flex: 1, backgroundColor: look.page }}>
      <View style={{ flex: 1 }}><Page scroll={false} foot={s.selected === s.today ? <StartButton /> : <Quiet label="Back to today" onPress={() => act({ type: 'home' })} />}>
        <Week style={{ marginHorizontal: -10 }} />
        {s.selected !== s.today ? <Ease on={s.selected} style={{ paddingTop: 24 }}><DayDetail day={s.selected} /></Ease> : <>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: short ? 4 : 16 }}><View style={{ flex: 1 }}><T r="title" size={short ? 26 : 31}>{words.title}</T>{isOn(s) ? <T soft>{`${c.shown} minutes, ${setsIn(plan)} sets`}</T> : <T soft>{words.line}</T>}<Changed place="day" /></View></View>
          {on ? <View onLayout={c.onLayout} style={{ flex: 1, minHeight: big ? 340 * scale : 220, marginTop: 12 }}>
            <View style={{ height: c.height || undefined, borderRadius: 26, overflow: 'hidden' }}>
              {plan.map((m, i) => <View key={m.id} style={{ flex: m.minutes, backgroundColor: TONES[i], paddingHorizontal: 20, justifyContent: 'center', overflow: 'hidden' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}><T r={m.minutes > 5 ? 'head' : 'strong'} size={m.minutes > 5 ? (short ? 20 : 24) : 17} style={{ flexShrink: 1 }} numberOfLines={1}>{m.name}</T><T r="label" size={16} soft>{`${m.minutes} min`}</T></View>
                {m.minutes > 5 && !short ? <T soft numberOfLines={1}>{`${m.sets} sets of ${m.reps}`}</T> : null}
              </View>)}
            </View>
            {/* Room below the column is time given back. It holds the change and its Undo. */}
            {c.room - c.height > 60 ? <View style={{ paddingTop: 26 }}><Changed place="length" /></View> : null}
            <View {...c.pan.panHandlers} testID="lt2-foot" accessibilityRole="adjustable" accessibilityLabel="Length of the workout" accessibilityValue={{ text: `${s.minutes} minutes` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={(e) => { const to = e.nativeEvent.actionName === 'increment' ? c.longer : c.shorter; if (to) act({ type: 'minutes', minutes: to }); }}
              style={[{ position: 'absolute', alignSelf: 'center', top: c.height - 24, width: 132, height: 48, alignItems: 'center', justifyContent: 'center' }, { cursor: 'ns-resize', touchAction: 'none', userSelect: 'none' } as object]}><View style={{ width: 64, height: 26, borderRadius: 13, backgroundColor: look.ink, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 24, height: 2, backgroundColor: '#fff', marginBottom: 4 }} /><View style={{ width: 24, height: 2, backgroundColor: '#fff' }} /></View></View>
          </View> : <DayBody style={{ marginTop: 16, flex: 1 }} />}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, justifyContent: 'space-between', alignItems: 'center', marginTop: 20 }}>
            {on ? <><Tap testID="lt2-shorter" disabled={!c.shorter} onPress={() => c.shorter && act({ type: 'minutes', minutes: c.shorter })} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, opacity: c.shorter ? 1 : 0.45 }}><Icon name="chevron-up" size={20} color={look.green} /><T r="button" green>Shorter</T></Tap>
              {isMissed(s) ? <Quiet testID="lt2-let-go" label="Leave it out" onPress={() => act({ type: 'let-go' })} /> : <Quiet testID="lt2-snack" label="3-minute snack" onPress={() => act({ type: 'snack' })} />}
              <Tap testID="lt2-longer" disabled={!c.longer} onPress={() => c.longer && act({ type: 'minutes', minutes: c.longer })} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, opacity: c.longer ? 1 : 0.45 }}><Icon name="chevron-down" size={20} color={look.green} /><T r="button" green>Longer</T></Tap></> : <SnackLine />}
          </View>
        </>}
      </Page></View>
      <Tabs />
    </View>
  );
}
/** The movement as its own column: one tall block for every set, filled as it is recorded. */
export function Workout() {
  const { s, act, look, short, big, H } = useLt2(), { plan, m, set, done } = useCurrent();
  return (
    <Page foot={<Log sets={false} />}>
      <WorkoutBar />
      <View style={{ flexDirection: 'row', gap: 3, height: 44, marginTop: -6 }}>{plan.map((p, i) => <Tap key={p.id} testID={`lt2-move-${i}`} label={`${p.name}, ${s.log[i].length} of ${p.sets} sets recorded`} onPress={() => act({ type: 'move', index: i })} style={{ flex: p.minutes, minWidth: 44 }}>
        <View style={{ height: i === s.move ? 14 : 8, borderRadius: 7, overflow: 'hidden', backgroundColor: i === s.move ? '#c3d2c8' : '#e2e8e0', flexDirection: 'row' }}><View style={{ width: `${s.log[i].length / p.sets * 100}%`, backgroundColor: look.green }} /></View></Tap>)}</View>
      <View style={{ flex: 1, flexDirection: 'row', gap: 18, marginTop: 4, marginBottom: 6 }}>
        <View style={{ width: 104, borderRadius: 24, overflow: 'hidden', gap: 3 }}>{Array.from({ length: m.sets }, (_, i) => { const d = done[i], now = i === done.length; return <View key={i} accessible accessibilityLabel={d ? `Set ${i + 1}, recorded, ${d.reps} at ${d.kg} kg` : `Set ${i + 1}${now ? ', now' : ''}`} style={{ flex: 1, minHeight: 60, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: d ? look.green : now ? TONES[0] : TONES[2] }}><T r="label" style={d ? { color: '#fff' } : null}>{`Set ${i + 1}`}</T>{d ? <T r="head" size={21} style={{ color: '#fff', fontVariant: ['lining-nums'] }}>{`${d.reps} × ${d.kg || 'body'}`}</T> : now ? <T r="head" size={21}>Now</T> : null}</View>; })}</View>
        <View style={{ flex: 1 }}><T r="title" size={short ? 26 : 31}>{m.name}</T><T soft>{`Set ${set} of ${m.sets}`}</T><Cue style={{ minHeight: 118, marginTop: 6 }} />{short || big ? null : <Fig style={{ flex: 1, minHeight: H * 0.22, marginRight: -24 }} zoom={0.8} />}</View>
      </View>
    </Page>
  );
}
