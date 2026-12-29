// 5. Refined. One sentence on Today says where, with what and until when. Touch a word to change it and the workout under it
// rewrites itself. Learned from travel sites that ask in a sentence instead of a form.
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { date, dayLong, dayShort, dose, fit, GYM, HOME, LEGS, load, MOVES, names, pairsText, PRESS, RACK, tally, weekTruth, WHOLE, type Kit, type Workout } from '../data';
import { Btn, Choice, Gap, Page, Reveal, Stepper, T, Tabs, Tap, Undo, useLook, useScreen, useUndo, Wrap, type TabId, type VersionProps } from '../look';
import { OtherTab, PairPicker, Run } from '../shell';

type Where = 'home' | 'gym' | 'hotel';
type Word = 'where' | 'with' | 'until' | null;
type S = { where: Where; until: number; home: Kit; there: Kit; day: number };
const START: S = { where: 'home', until: 3, home: HOME.kit, there: { has: {}, pairs: [] }, day: 3 };
const OPEN: Record<string, Partial<S>> = { away: { where: 'hotel', until: 11, day: 8 }, band: { where: 'hotel', until: 11, day: 8, there: { has: { band: true }, pairs: [] } }, back: { where: 'home', until: 12, day: 12 } };
const PLACE: Record<Where, string> = { home: 'at home', gym: 'at the gym', hotel: 'in a hotel room' };

export function V5({ state, onScreen }: VersionProps) {
  const look = useLook(), { s, set, undo, last } = useUndo<S>({ ...START, ...(OPEN[state ?? ''] ?? {}) }), [tab, setTab] = useState<TabId>('today'), [word, setWord] = useState<Word>(null), [run, setRun] = useState(false), [more, setMore] = useState<string | null>(null);
  useScreen(`${tab}-${word}-${run}-${s.where}`, onScreen);
  const kit = s.where === 'home' ? s.home : s.where === 'gym' ? GYM.kit : s.there, workout: Workout = s.day % 7 === 1 ? LEGS : s.day % 7 === 5 ? WHOLE : PRESS, fits = fit(workout, kit), back = s.day === 12 && s.where === 'home';
  const stay = s.where === 'hotel' ? { from: s.day, to: s.until, place: 'there' } : null;
  if (run) return <Run name={workout.name} fits={fits} kit={kit} where={PLACE[s.where]} away={s.where === 'hotel'} onClose={() => setRun(false)} onScreen={onScreen} />;
  if (tab !== 'today') return <OtherTab tab={tab} go={setTab} day={s.day} stay={stay} places={[{ ...HOME, kit: s.home }, GYM, { id: 'there', name: 'Hotel room', at: PLACE.hotel, note: '', kit: s.there }]} work={{ name: workout.name, minutes: workout.minutes, fits, kit, at: PLACE[s.where], away: s.where === 'hotel' }} link="Change where you train" onLink={() => { setTab('today'); setWord('where'); }} say="Touch the place in the sentence on Today, and choose until when. The sentence is all there is to set." />;

  const things = [kit.has.band ? 'a band' : '', kit.has.bench ? 'a bench' : '', kit.has.dumbbells ? (kit.pairs.length > 3 ? `dumbbells ${pairsText(kit.pairs)}` : `${names(kit.pairs.map(String))} lb dumbbells`) : ''].filter(Boolean);
  const withText = s.where === 'gym' ? 'everything there' : things.length ? names(things) : 'a floor and a wall', untilText = s.until === s.day ? 'just today' : `until ${dayLong(s.until)}`;
  // A link flows inside the sentence. A button would sit in it as one block and push its comma to the next line.
  const link = (id: Exclude<Word, null>, text: string) => (
    <Text accessibilityRole="link" accessibilityLabel={`${text}. Change`} onPress={() => setWord(word === id ? null : id)} testID={`v5-${id}`} style={{ color: look.accent, textDecorationLine: 'underline', textDecorationStyle: word === id ? 'solid' : 'dotted', textDecorationColor: look.accent }}>{text}</Text>
  );
  const flip = (thing: 'band' | 'bench' | 'dumbbells') => { const on = s.there.has[thing] !== true; set({ there: { has: { ...s.there.has, [thing]: on }, pairs: thing === 'dumbbells' ? (on ? RACK.filter((lb) => lb <= 20) : []) : s.there.pairs } }, `Now ${on ? 'with' : 'without'} ${thing === 'dumbbells' ? 'dumbbells' : `a ${thing}`}`); };
  const top = s.there.pairs[s.there.pairs.length - 1] ?? 20;
  const place = (id: Where) => { set({ where: id, until: id !== 'hotel' ? s.day : s.until === s.day ? s.day + 3 : s.until }, `Now ${PLACE[id]}`); setWord(id === 'hotel' ? 'until' : null); };
  return (
    <Page id={`today-${s.day}`} pad={26} tabs={<Tabs at="today" onGo={setTab} />} dock={<Btn label="Begin" onPress={() => { setWord(null); setRun(true); }} testID="v5-begin" />}>
      <Gap h={14} /><T c={look.soft}>{`${dayLong(s.day)} ${date(s.day)} January`}</T><Gap h={8} />
      <T v="display" header style={css.sentence}>{back ? 'You’re ' : 'You’re training '}{link('where', back ? 'home again' : PLACE[s.where])}, with {link('with', withText)}{back ? '' : ', '}{back ? '' : link('until', untilText)}.</T>
      {word === 'where' ? <Reveal key="where"><Gap h={6} />{(['home', 'gym', 'hotel'] as const).map((id) => (
        <Tap key={id} role="radio" on={s.where === id} label={PLACE[id]} onPress={() => place(id)} testID={`v5-${id}`}><T v="title" c={s.where === id ? look.accent : look.ink}>{PLACE[id]}</T></Tap>
      ))}<T v="small" c={look.soft}>Tuesdays at the gym come back by themselves.</T></Reveal> : null}
      {word === 'until' ? <Reveal key="until"><Gap h={12} /><Stepper label="Until" value={s.until} text={s.until === s.day ? 'Just today' : `${dayShort(s.until)} ${date(s.until)}`} min={s.until <= s.day} max={s.until >= 20} onMinus={() => set({ until: s.until - 1 })} onPlus={() => set({ until: s.until + 1 })} /><Gap h={8} /><T v="small" c={look.soft}>After that the sentence says “at home” again, with the weights you left.</T><Btn kind="plain" wide={false} label="That’s right" onPress={() => setWord(null)} /></Reveal> : null}
      {word === 'with' ? <Reveal key="with"><Gap h={12} />{s.where === 'gym' ? <T c={look.soft}>At the gym everything in your plan is there. If something is taken, you can change it while you train.</T> : s.where === 'home' ? <><T c={look.soft}>Pairs you own. Add one here on the day it comes home with you.</T><Gap h={10} /><PairPicker kit={s.home} onChange={(next, text) => set({ home: next }, text)} /></> : (
        <><T c={look.soft}>Only what you’ve seen yourself.</T><Gap h={10} /><Wrap>{(['dumbbells', 'band', 'bench'] as const).map((id) => <Choice key={id} role="checkbox" label={id === 'dumbbells' ? 'Dumbbells' : id === 'band' ? 'A band' : 'A bench'} on={s.there.has[id] === true} onPress={() => flip(id)} />)}</Wrap>{s.there.has.dumbbells ? <><Gap h={10} /><Stepper label="Heaviest pair" value={top} text={`up to ${top} lb`} min={top <= 5} max={top >= 50} onMinus={() => set({ there: { ...s.there, pairs: RACK.filter((lb) => lb < top) } })} onPlus={() => set({ there: { ...s.there, pairs: RACK.filter((lb) => lb <= top + 5) } })} /></> : null}</>
      )}<Btn kind="plain" wide={false} label="That’s right" onPress={() => setWord(null)} /></Reveal> : null}
      <Undo text={last} onUndo={() => undo()} /><Gap h={14} />
      <T v="title" header>{workout.name}</T><Gap h={6} />
      {fits.map((one) => {
        const was = MOVES[one.slot.move], open = more === one.slot.id;
        return (
          <Reveal key={`${one.slot.id}-${one.move?.id}-${one.lb}`} style={css.line}>
            <Tap label={`${one.move?.name ?? was.name}. ${one.kind === 'same' ? 'As planned' : one.note}`} on={open} onPress={() => setMore(open ? null : one.slot.id)}>
              <T v="lead" c={one.kind === 'wait' ? look.soft : look.ink}>{one.move ? `${one.move.name}, ${dose(one)}${one.lb ? ` with ${load(one.lb, one.move)}` : ''}` : `${was.name} waits until you’re home`}{one.kind !== 'same' && one.move ? <Text style={{ fontFamily: look.displayItalic, color: look.accent }}>{one.move.id === was.id ? ` instead of ${load(one.slot.lb, was)}` : ` instead of the ${was.name.toLowerCase()}`}</Text> : null}</T>
              {open ? <Reveal><T c={look.soft} style={css.note}>{one.kind === 'same' ? `${one.move!.cues.join('. ')}.` : one.note}</T></Reveal> : null}
            </Tap>
          </Reveal>
        );
      })}
      <Gap h={10} />
      {back ? <T c={look.soft}>These are the weights you left on the 9th. What you did away is kept, but doesn’t change them. If the first set feels heavy, go down a pair.</T> : fits.every((one) => one.kind === 'same') ? null : <T c={look.soft}>{weekTruth(tally(fits), 'day')}</T>}
      {s.where === 'hotel' && !things.length ? <><Gap h={8} /><T c={look.soft}>Found something there? Touch “a floor and a wall”.</T></> : null}
    </Page>
  );
}
const css = StyleSheet.create({ sentence: { lineHeight: 50 }, line: { marginBottom: 4 }, note: { marginTop: 4 } });
