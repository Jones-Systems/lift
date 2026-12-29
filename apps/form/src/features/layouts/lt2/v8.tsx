// 8. The turning pages of 5 in one quiet colour. The figure stands full size on the same tone from edge to edge, with large
// lettering over it; the workout itself returns to paper.
import { useState } from 'react';
import { View } from 'react-native';
import { cuesOf } from '../../../variants/d/moves';
import { isOn, isRest, planFor, say, weight } from './model';
import { Changed, Cue, DayDetail, Ease, Fig, Fit, Lengths, Log, Masthead, PAPER, Quiet, SnackLine, StartButton, T, useCurrent, useLt2, Week, WorkoutBar, type Look } from './ui';
import { Pager, SetOut, usePages } from './v5';

export const LOOK: Look = { ...PAPER, page: '#fbfaf6', tint: '#d3dfd6', soft: '#46615a', pill: 30 };
export function Today() {
  const { s, act, look, short, H, top, bottom, big } = useLt2(), plan = planFor(s.minutes), on = isOn(s), count = on ? plan.length + 1 : 1, { page, go, pan } = usePages(count), m = plan[page - 1], words = say(s), [out, setOut] = useState(false), here = s.selected === s.today, rest = isRest(s), tall = short ? H * 0.36 : H * 0.47;
  return (
    <Fit tone={look.tint} style={{ paddingTop: top, paddingBottom: Math.max(14, bottom) }}>
      <Masthead /><Week style={{ paddingHorizontal: 14 }} />
      {!here ? <Ease on={s.selected} style={{ flex: 1, padding: 24 }}><DayDetail day={s.selected} /><Quiet label="Back to today" onPress={() => act({ type: 'home' })} /></Ease> : <View {...pan.panHandlers} style={{ flex: big ? undefined : 1 }}>
        <View style={{ flex: big ? undefined : 1 }}>
          {out ? <Ease on="out" style={{ flex: 1, paddingHorizontal: 24, paddingTop: short ? 10 : 30 }}><T r="hero">Set out first</T><T r="lede" soft style={{ marginBottom: 14 }}>Then nothing interrupts you.</T><SetOut plan={plan} /><T r="label" soft style={{ marginTop: 20, marginBottom: 8 }}>Minutes today</T><Lengths tone="#eaf0ea" /><Changed place="length" /></Ease> : <>
            {big ? null : <Fig move={m?.id ?? (rest ? 'calf-raise' : plan[0].id)} body={rest} turn={rest && !m ? -1.9 : 0} mode={m ? 'show' : 'still'} ground={look.tint} again={!!m} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: tall }} />}
            <Ease on={page} sideways from={18} style={{ paddingHorizontal: 24, paddingTop: short ? 6 : 22 }}><View pointerEvents="none">
              <T r="hero" size={short ? 34 : 50}>{m ? m.name : words.title}</T>
              <T r="lede">{m ? `${m.sets === 1 ? '1 set' : `${m.sets} sets`} of ${m.reps}, ${weight(m.kg, m.each)}. ${short ? '' : `${cuesOf(m.id)[0]}.`}` : words.line}</T></View><Changed place="day" /></Ease></>}
        </View>
        <View style={{ paddingHorizontal: 24 }}>
          {on && !out ? <Pager page={page} count={count} go={go}><T r="small" center>{m ? `${page} of ${plan.length}` : `Look through the ${plan.length} movements`}</T></Pager> : null}
          <StartButton />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16 }}>{on ? <Quiet testID="lt2-out" label={out ? 'Back to the movements' : 'What to set out'} onPress={() => setOut(!out)} /> : <SnackLine />}{on ? <Quiet testID="lt2-snack" label="Short snack" onPress={() => act({ type: 'snack' })} /> : null}</View>
        </View>
      </View>}
    </Fit>
  );
}
/** The figure takes the upper part from edge to edge; the log rests on paper below. */
export function Workout() {
  const { s, act, look, short, H, top, bottom, big } = useLt2(), { plan, m, set } = useCurrent();
  return (
    <Fit>
      <View style={{ flex: big ? undefined : 1, backgroundColor: look.tint, paddingTop: top }}>
        {big ? null : <Fig ground={look.tint} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: short ? '62%' : H * 0.35 }} />}
        <View style={{ paddingHorizontal: 24 }} pointerEvents="box-none"><WorkoutBar><T r="small">{`Set ${set} of ${m.sets}`}</T></WorkoutBar><Pager page={s.move} count={plan.length} go={(i) => act({ type: 'move', index: i })}><T r="title" size={short ? 26 : 32} center>{m.name}</T></Pager></View>
      </View>
      <View style={{ paddingHorizontal: 24, paddingBottom: Math.max(8, bottom) }}><Cue style={{ minHeight: 84, paddingTop: 12 }} /><Log /></View>
    </Fit>
  );
}
