// 10. The column of 4 in porcelain and glass: one tall translucent measure in soft light, a very large number, and the figure
// standing beside it, showing whichever part you touch.
import { useState } from 'react';
import { View } from 'react-native';
import { isOn, planFor, say, setsIn } from './model';
import { Changed, Cue, DayBody, DayDetail, Ease, Fig, Fit, Log, Masthead, PAPER, Quiet, SnackLine, StartButton, T, Tap, useCurrent, useLt2, Week, WorkoutBar, type Look } from './ui';
import { useColumn } from './v4';

export const LOOK: Look = { ...PAPER, page: '#f5f7f5', raised: '#ffffff', sunk: '#e9eeeb', tint: '#e4ebe7', soft: '#4f6762', title: 'Newsreader400', pill: 30 };
const GLASS = { backgroundImage: 'linear-gradient(180deg, #d3dfd9, #e6ede9 45%, #fafcfb)', boxShadow: 'inset 0 1px 0 #ffffff, inset 1px 0 0 rgba(255,255,255,0.9), 0 10px 18px -6px rgba(25,61,56,0.18), 0 1px 3px rgba(25,61,56,0.08)' } as object;
export function Today() {
  const { s, act, look, short, top, bottom, big } = useLt2(), c = useColumn(), plan = planFor(c.shown), on = isOn(s), [touched, setTouched] = useState(0), at = Math.min(touched, plan.length - 1), words = say(s), here = s.selected === s.today;
  return (
    <Fit style={{ paddingTop: top, paddingBottom: Math.max(12, bottom) }}>
      <Masthead /><Week style={{ paddingHorizontal: 14 }} />
      {!here || !on ? <View style={{ flex: big ? undefined : 1, paddingHorizontal: 24, justifyContent: here ? 'center' : 'flex-start', paddingTop: 20 }}>{here ? <Ease style={{ flex: 1 }}><T r="hero" size={short ? 34 : 46}>{words.title}</T><T r="lede" soft style={{ marginTop: 8 }}>{words.line}</T><Changed place="day" /><DayBody style={{ marginTop: 22, flex: 1 }} /></Ease> : <Ease on={s.selected}><DayDetail day={s.selected} /><Quiet label="Back to today" onPress={() => act({ type: 'home' })} /></Ease>}</View>
        : <View style={{ flex: big ? undefined : 1, flexDirection: big ? 'column' : 'row', paddingHorizontal: 24, paddingTop: short ? 6 : 18, gap: 14 }}>
          {big ? <T r="head">{`${c.shown} minutes, ${setsIn(plan)} sets`}</T> : null}{big ? <Changed place="length" /> : null}
          <View onLayout={c.onLayout} style={big ? { height: 640 } : { width: '47%' }}>
            <View style={[{ height: c.height || undefined, borderRadius: 30, overflow: 'visible' }, GLASS]}>{plan.map((m, i) => (
              <Tap key={m.id} role="radio" on={i === at} testID={`lt2-part-${i}`} label={`${m.name}, ${m.minutes} minutes`} onPress={() => setTouched(i)} style={{ flex: m.minutes, minHeight: 44, paddingHorizontal: 18, overflow: 'hidden' }}><T r={i === at ? 'head' : 'body'} size={i === at ? (short ? 19 : 22) : 17} soft={i !== at} numberOfLines={m.minutes > 5 || (m.minutes > 3 && !short) ? 2 : 1}>{m.name}</T>{m.minutes > 5 ? <T r="small" soft>{`${m.minutes} minutes`}</T> : null}</Tap>))}</View>
            <View {...c.pan.panHandlers} testID="lt2-foot" accessibilityRole="adjustable" accessibilityLabel="Length of the workout" accessibilityValue={{ text: `${s.minutes} minutes` }} style={[{ position: 'absolute', alignSelf: 'center', top: c.height - 24, width: 110, height: 48, alignItems: 'center', justifyContent: 'center' }, { cursor: 'ns-resize', touchAction: 'none' } as object]}><View style={{ width: 56, height: 8, borderRadius: 4, backgroundColor: look.green }} /></View>
          </View>
          {big ? null : <View style={{ flex: 1 }}><T r="number" size={short ? 62 : 84} accessibilityLabel={`${c.shown} minutes`}>{c.shown}</T><T soft>{`minutes, ${setsIn(plan)} sets`}</T><Changed place="length" style={{ flexWrap: 'wrap', gap: 0, alignItems: 'flex-start', flexDirection: 'column' }} />
            <Fig move={plan[at].id} style={{ flex: 1, minHeight: 120, marginRight: -24, marginLeft: 4 }} zoom={0.72} /></View>}
        </View>}
      <View style={{ paddingHorizontal: 24, paddingTop: 14 }}>
        {here && on ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, justifyContent: 'space-between' }}><Quiet testID="lt2-shorter" label="Shorter" style={{ opacity: c.shorter ? 1 : 0.4 }} onPress={() => c.shorter && act({ type: 'minutes', minutes: c.shorter })} /><Quiet testID="lt2-longer" label="Longer" style={{ opacity: c.longer ? 1 : 0.4 }} onPress={() => c.longer && act({ type: 'minutes', minutes: c.longer })} /><Quiet testID="lt2-snack" label="3-minute snack" onPress={() => act({ type: 'snack' })} /></View> : <SnackLine />}
        <StartButton />
      </View>
    </Fit>
  );
}
/** The measure stands at the left edge and fills from the top; the movement has the room beside it. */
export function Workout() {
  const { s, act, look, short, top, bottom, big } = useLt2(), { plan, m, set } = useCurrent();
  return (
    <Fit style={{ paddingTop: top, paddingBottom: Math.max(6, bottom) }}>
      <View style={{ paddingHorizontal: 24 }}><WorkoutBar /></View>
      <View style={{ flex: big ? undefined : 1, minHeight: big ? 420 : undefined, flexDirection: 'row', paddingHorizontal: 24 }}>
        <View style={[{ width: 44, borderRadius: 22, overflow: 'hidden' }, GLASS]}>{plan.map((p, i) => <Tap key={p.id} testID={`lt2-move-${i}`} label={`${p.name}, ${s.log[i].length} of ${p.sets} sets recorded`} onPress={() => act({ type: 'move', index: i })} style={{ flex: 1, minHeight: 44, justifyContent: 'flex-start' }}><View style={{ height: `${s.log[i].length / p.sets * 100}%`, backgroundColor: look.green }} /><View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: i === s.move ? 30 : 0, height: 30, borderRadius: 15, backgroundColor: '#ffffff', position: 'absolute' }} /><T r="head" size={i === s.move ? 22 : 18} style={{ lineHeight: 26, color: s.log[i].length === p.sets && i !== s.move ? '#fff' : look.ink }}>{i + 1}</T></View></Tap>)}</View>
        <View style={{ flex: 1, paddingLeft: 18 }}><T r="hero" size={short ? 28 : 36}>{m.name}</T><T soft>{`Set ${set} of ${m.sets}`}</T>{big ? <View style={{ flex: 1 }} /> : <Fig style={{ flex: 1, marginRight: -24 }} zoom={0.92} />}<Cue style={{ minHeight: 90 }} /></View>
      </View>
      <View style={{ paddingHorizontal: 24, paddingTop: 4 }}><Log /></View>
    </Fit>
  );
}
