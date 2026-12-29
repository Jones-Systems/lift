// 1. A letter you can edit. The day is written out in sentences; tap an underlined phrase to change it where it stands.
import { useState } from 'react';
import { View } from 'react-native';
import { canStart, clock, hasRecords, isOn, isRest, longDate, NAME, setsIn, planFor, weekday, workoutDay, type State } from './model';
import { Changed, Choice, Contents, Cue, DayDetail, Ease, Fig, Lengths, Log, Masthead, Page, Quiet, SnackLine, StartButton, T, useCurrent, useLt2, Week, WorkoutBar } from './ui';

export type Phrase = 'name' | 'length' | 'time' | null;
export function lastLine(s: State): string {
  const next = Object.keys(s.days).map(Number).filter((d) => d > s.today && s.days[d] === 'planned').sort((a, b) => a - b)[0], last = Object.keys(s.days).map(Number).filter((d) => s.days[d] === 'done' && d < s.today).sort((a, b) => b - a)[0];
  return `${last ? `Your last one was on ${weekday(last)}. ` : ''}${next ? `After this, the next is on ${weekday(next)}.` : ''}`;
}
export function Letter({ size, it, open, setOpen }: { size: number; it?: boolean; open: Phrase; setOpen: (p: Phrase) => void }) {
  const { s, look } = useLt2(), pretty = { textWrap: 'pretty' } as object, tap = (p: Phrase, text: string) => <T r="hero" it={it} size={size} testID={`lt2-phrase-${p}`} accessibilityRole="button" onPress={() => setOpen(open === p ? null : p)} style={{ color: look.green, textDecorationLine: 'underline', textDecorationStyle: open === p ? 'solid' : 'dotted', textUnderlineOffset: 6, paddingVertical: 8, textDecorationThickness: 1.5 } as object}>{text}</T>;
  const next = workoutDay(s), { scale } = useLt2(), line = { lineHeight: Math.round(size * 1.42 * Math.min(scale, 1.25)), ...pretty };
  if (isOn(s)) return <T r="hero" it={it} size={size} style={line}>{hasRecords(s) ? 'Good morning, Alex. Today is ' : 'Welcome, Alex. Your first workout is '}{tap('name', `${NAME.toLowerCase()},`)}{' for '}{tap('length', `${s.minutes} minutes,`)}{' at '}{tap('time', clock(s.hour))}.</T>;
  if (s.days[s.today] === 'done') return <T r="hero" it={it} size={size} style={line}>{`Today is done, Alex. ${next ? `The next workout is on ${weekday(next)}.` : ''}`}</T>;
  if (s.days[s.today - 1] === 'missed') return <T r="hero" it={it} size={size} style={line}>{`Good morning, Alex. ${weekday(s.today - 1)}’s workout is still open. You could do it today, for `}{tap('length', `${s.minutes} minutes,`)}{` or leave it. The next is on ${next ? weekday(next) : 'another day'}.`}</T>;
  return <T r="hero" it={it} size={size} style={line}>{`Good morning, Alex. Today is for rest. The next workout is on ${next ? weekday(next) : 'another day'}.`}</T>;
}
export function PhraseChoices({ open }: { open: Phrase }) {
  const { s, act } = useLt2(); if (!open) return null;
  return (
    <Ease on={open} style={{ marginTop: 14 }}>
      {open === 'name' ? <Contents /> : open === 'length' ? <Lengths /> : <View accessibilityRole="radiogroup" accessibilityLabel="Time today" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[8, 10, 14, 17.5].map((h) => <Choice key={h} testID={`lt2-hour-${h}`} label={clock(h)} on={s.hour === h} onPress={() => act({ type: 'hour', hour: h })} />)}</View>}
    </Ease>
  );
}
export function Today() {
  const { s, short } = useLt2(), [open, setOpen] = useState<Phrase>(null), other = s.selected !== s.today;
  return (
    <View style={{ flex: 1 }}>
      <Page pad={0} foot={<View style={{ paddingHorizontal: 24 }}><StartButton /><View style={{ alignItems: 'center' }}><SnackLine /></View></View>}>
        <Masthead />
        <Week style={{ paddingHorizontal: 14 }} />
        <View style={{ paddingHorizontal: 24, paddingTop: short ? 14 : 34 }}>
          {other ? <Ease on={s.selected}><DayDetail day={s.selected} /></Ease> : <Ease>
            <T soft style={{ marginBottom: 8 }}>{longDate(s.today)}</T>
            <Letter size={short ? 27 : 31} open={open} setOpen={setOpen} />
            <PhraseChoices open={open} /><Changed place="length" style={{ marginTop: 8 }} /><Changed place="time" style={{ marginTop: 8 }} /><Changed place="day" style={{ marginTop: 8 }} />
            {!open && !isOn(s) ? <T r="lede" soft style={{ marginTop: 18 }}>{isRest(s) ? 'If you feel like moving, there is a snack of three movements. It takes about three minutes and needs no equipment.' : isOn(s) || !canStart(s) ? 'What you did is kept under Recorded.' : 'It holds the same five movements, and nothing has changed.'}</T> : null}
            {!open && isOn(s) ? <T r="lede" soft style={{ marginTop: 18 }}>{hasRecords(s) ? `It has ${planFor(s.minutes).length} movements and ${setsIn(planFor(s.minutes))} sets. ${lastLine(s)}` : 'Choose weights that feel easy. Today is for getting to know the movements.'}</T> : null}
            {!canStart(s) ? null : open ? <T r="small" soft style={{ marginTop: 14 }}>Tap the phrase again to close it.</T> : null}
          </Ease>}
        </View>
      </Page>
    </View>
  );
}
export function Workout() {
  const { short, H } = useLt2(), { m, set, plan } = useCurrent(), [show, setShow] = useState(false), at = plan.findIndex((p) => p.id === m.id);
  return (
    <Page foot={<Log words sets={false} />}>
      <WorkoutBar />
      <T r="hero" size={short ? 32 : 40}>{m.name}</T><T r="lede" soft>{`Movement ${at + 1} of ${plan.length}, set ${set} of ${m.sets}.`}</T>
      <View style={{ minHeight: short ? 150 : H * 0.27, justifyContent: 'center' }}>{show ? <Fig style={{ height: short ? 150 : H * 0.27, marginHorizontal: -24 }} /> : <Cue large={!short} />}</View>
      <Quiet testID="lt2-show" label={show ? 'Read the cues' : 'See the movement'} onPress={() => setShow(!show)} />
    </Page>
  );
}
