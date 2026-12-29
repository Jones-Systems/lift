// 9. The letter of 1 as fine print: italic lettering, light falling across warm paper, and one raised sheet that holds what you can do.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { hasRecords, isOn, planFor, setsIn, weekday, weekOf, longDate } from './model';
import { Changed, Cue, DayDetail, Ease, Fig, Log, Masthead, PAPER, Quiet, SnackLine, StartButton, T, Tap, Mark, useCurrent, useLt2, WorkoutBar, type Look } from './ui';
import { lastLine, Letter, PhraseChoices, type Phrase } from './v1';

export const LOOK: Look = { ...PAPER, page: '#faf6ee', raised: '#fffdf9', sunk: '#f3eee3', tint: '#f0ece0', line: '#e4ddce', soft: '#5a675f', title: 'Newsreader400', pill: 16 };
const LIFT = { boxShadow: '0 -1px 0 rgba(255,255,255,0.9), 0 -14px 44px rgba(74,62,38,0.13)' } as object;
/** Daylight from the upper left, nothing drawn. */
function Daylight() { return <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100"><Defs><LinearGradient id="lt2-day" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#fffdf8" /><Stop offset="0.45" stopColor="#faf6ee" /><Stop offset="1" stopColor="#ece4d3" /></LinearGradient></Defs><Rect width="100" height="100" fill="url(#lt2-day)" /></Svg></View>; }
/** The week in words rather than in circles. */
function Days() {
  const { s, act, look } = useLt2();
  return <View accessibilityRole="tablist" accessibilityLabel="This week" style={{ flexDirection: 'row', paddingHorizontal: 16 }}>{weekOf(s.today).map((d) => { const on = d === s.selected; return <Tap key={d} role="tab" on={on} testID={`lt2-day-${d}`} label={`${longDate(d)}${d === s.today ? ', today' : ''}`} onPress={() => act({ type: 'select', day: d })} style={{ flex: 1, alignItems: 'center' }}><T r="head" it={on} size={on ? 23 : 19} soft={!on}>{weekday(d).slice(0, 3)}</T><Mark day={d} />{on ? <View style={{ height: 1.5, width: 26, backgroundColor: look.ink }} /> : <View style={{ height: 1.5 }} />}</Tap>; })}</View>;
}
export function Today() {
  const { s, act, look, short, top, bottom } = useLt2(), [open, setOpen] = useState<Phrase>(null), here = s.selected === s.today;
  return (
    <View style={{ flex: 1, backgroundColor: look.page }}><Daylight />
      <View style={{ flex: 1, paddingTop: top }}><Masthead /><Days />
        <View style={{ flex: 1, paddingHorizontal: 28, justifyContent: 'center' }}>{here ? <Ease from={0}><Letter it size={short ? 30 : 37} open={open} setOpen={setOpen} /></Ease> : <Ease on={s.selected}><DayDetail day={s.selected} /><Quiet label="Back to today" onPress={() => act({ type: 'home' })} /></Ease>}</View>
      </View>
      <View style={[{ backgroundColor: look.raised, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 28, paddingTop: 20, paddingBottom: Math.max(12, bottom) }, LIFT]}>
        <View style={{ minHeight: short ? 60 : 96 }}>{open && here ? <PhraseChoices open={open} /> : <T r="lede" soft>{isOn(s) ? (hasRecords(s) ? `${planFor(s.minutes).length} movements and ${setsIn(planFor(s.minutes))} sets. ${short ? '' : lastLine(s)}` : 'Choose weights that feel easy. Today is for getting to know the movements.') : 'Your plan waits for you. Nothing needs to be made up.'}</T>}<Changed place="length" /><Changed place="time" /><Changed place="day" /></View>
        <StartButton style={{ marginTop: 14 }} /><View style={{ alignItems: 'center' }}><SnackLine /></View>
      </View>
    </View>
  );
}
export function Workout() {
  const { look, short, H, top, bottom, big } = useLt2(), { m, set } = useCurrent();
  return (
    <View style={{ flex: 1, backgroundColor: look.page }}>
      <View style={{ flex: 1, paddingTop: top, paddingHorizontal: 28 }}><WorkoutBar><T r="small" soft>{`Set ${set} of ${m.sets}`}</T></WorkoutBar>
        <T r="hero" it size={short ? 31 : 41}>{m.name}</T>
        {short || big ? null : <Fig style={{ flex: 1, minHeight: Math.min(180, H * 0.2), marginHorizontal: -28 }} />}<Cue style={{ minHeight: 92, marginBottom: 8 }} /></View>
      <View style={[{ backgroundColor: look.raised, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 28, paddingTop: 8, paddingBottom: Math.max(6, bottom) }, LIFT]}><Log /></View>
    </View>
  );
}
