// 7. Refined: is it enough? The feature is one honest answer about the week. Reasons open under it, and choosing a way to finish
// the week changes the answer in front of you. Learned from weather apps that say "rain until four" before any chart.
import { useState } from 'react';
import { GUIDE, mins, TALK, TALKS, totals, useUndo, WEEK, worth, type Outing, type Talk } from './cardio';
import { Bar, Box, Btn, dayName, Elsewhere, I, Rise, Stage, st, StopLine, T, Tabs, Tap, Undone, useEnv, useWalk, type TabId, type VersionProps } from './kit';
import { sp } from './tokens';

type Plan = { id: string; label: string; adds: number; days: string };
type State = { outings: readonly Outing[]; plan: Plan | null; aim: number };
/** The week on Friday evening: both lifting days are done. */
const FRIDAY: readonly Outing[] = [...WEEK, { id: 'river', day: 3, kind: 'walk', title: 'River path with a friend', minutes: 40, talk: 'talk' }];
const LIFTED = [{ day: 1, title: 'Legs, heavy', legs: true, done: true }, { day: 4, title: 'Upper body', legs: false, done: true }];
const FRI = 4;

function plansFor(left: number): readonly Plan[] {
  const five = Math.max(10, Math.ceil(left / 5) * 5), half = Math.max(10, Math.ceil(left / 10) * 5);
  return [{ id: 'one', label: `One walk of ${five} minutes on Saturday`, adds: five, days: 'on Saturday' }, { id: 'two', label: `Two of ${half}, Saturday and Sunday`, adds: 2 * half, days: 'over the weekend' }];
}

export default function V7({ start }: VersionProps) {
  const { look, short } = useEnv(), [tab, setTab] = useState<TabId>('progress'), [screen, setScreen] = useState(start === 'moving' ? 'moving' : 'answer'), [open, setOpen] = useState(start === 'reasons'), [edit, setEdit] = useState<string | null>(null), [aims, setAims] = useState(false), [next, setNext] = useState(false), early = start === 'early';
  const week = useUndo<State>(() => ({ outings: early ? [] : start === 'yes' ? [...FRIDAY, { id: 'sat', day: 5, kind: 'walk', title: 'Saturday walk', minutes: 50, talk: 'talk' }] : FRIDAY, plan: start === 'planned' || start === 'moving' ? plansFor(48)[0] : null, aim: GUIDE.minutes }));
  const { outings, plan, aim } = week.value, t = totals(outings, early ? [] : LIFTED), left = Math.max(0, aim - t.counted), done = left === 0, [run, setRun] = useState(true), [at] = useWalk(16 * 60, screen === 'moving' && run, 40), walked = Math.floor(at / 60);
  const answer = early ? 'Too early to say.' : done ? 'Yes.' : plan ? 'Yes, if you go out.' : left <= 60 ? 'Nearly.' : 'Not yet.';
  if (tab !== 'progress') return <Elsewhere tab={tab} onGo={setTab} lead={{ title: `Enough this week? ${answer}`, line: 'Walks, rides and lifting together', to: 'progress' }} />;

  if (screen === 'moving') {
    const now = t.counted + walked, enough = now >= aim;
    return (
      <Stage bg={look.quiet} time="10:22" foot={(
        <Box g={10}>
          <Box row g={10}><Btn grow kind="quiet" bg={look.paper} label={run ? 'Pause' : 'Carry on'} onPress={() => setRun(!run)} /><Btn grow label="Finish" onPress={() => { week.change((s) => ({ ...s, plan: null, outings: [...s.outings, { id: 'sat', day: 5, kind: 'walk', title: 'Saturday walk', minutes: walked, talk: 'talk' }] }), 'Saturday’s walk is in, at talking pace. Tap it below if it felt different.', 'top'); setOpen(false); setScreen('answer'); }} /></Box>
          <StopLine />
        </Box>
      )}>
        <Box flex={1} ju="center" g={short ? 16 : 24}>
          <T s={short ? 80 : 96} f="display" num lh={1}>{walked}</T>
          <T s={24} f="display" live>{enough ? 'minutes. That’s enough for this week. Go on if you’re enjoying it.' : `minutes. ${mins(aim - now)} more makes the week.`}</T>
          <Bar share={now / aim} h={12} bg={look.paper} />
          <T s={20}>Keep a pace where you could chat with someone beside you.</T>
          <T s={16} c={look.soft}>Sample walk, sped up</T>
        </Box>
      </Stage>
    );
  }
  const why = early ? 'It’s Monday morning. Last week was a yes, and this one hasn’t begun.'
    : done ? `${t.counted} minutes at talking pace or harder, and both lifting days. The rest of the week is yours.`
      : plan ? `Both lifting days are done. ${plan.adds} more minutes ${plan.days} finishes the week.` : `Both lifting days are done. ${t.counted} of about ${aim} minutes are in, so you’re ${left} short.`;
  const setTalk = (o: Outing, talk: Talk) => { week.change((s) => ({ ...s, outings: s.outings.map((x) => (x.id === o.id ? { ...x, talk } : x)) }), `${o.title} now counts as ${worth(o.minutes, talk)}.`, o.id); setEdit(null); };
  return (
    <Stage time={early ? '7:30' : '6:15'} id={`${early}`} tabs={<Tabs at="progress" onGo={setTab} />} foot={early ? undefined : plan && !done ? <Btn label="Start Saturday’s walk" onPress={() => setScreen('moving')} /> : undefined}>
      <Box flex={1} g={short ? 14 : 20} pt={short ? 10 : open ? 20 : 56}>
        <T s={21} c={look.soft}>Is it enough this week?</T>
        <Rise id={answer} style={{ gap: sp.s12 }}><T s={short ? 60 : 76} f="display" head lh={1}>{answer}</T><T s={22} lh={1.45}>{why}</T></Rise>
        {week.at === 'top' ? <Undone said={week.said} onUndo={week.undo} /> : null}
        {early || done || plan ? null : (
          <Box g={short ? 4 : 10}>
            <T f="strong" c={look.soft}>Either of these would do it</T>
            {plansFor(left).map((p) => <Tap key={p.id} label={p.label} onPress={() => week.change((s) => ({ ...s, plan: p }), `Planned: ${p.label.charAt(0).toLowerCase()}${p.label.slice(1)}.`, 'top')} style={{ minHeight: sp.s56, paddingVertical: sp.s4 }}><Box row al="center" g={10}><Box flex={1}><T s={23} lh={1.2} f="display" c={look.accent}>{p.label}</T></Box><I name="plus" c={look.accent} /></Box></Tap>)}
            <Tap label="This is enough for me this week" onPress={() => week.change((s) => ({ ...s, aim: Math.max(30, Math.floor(t.counted / 10) * 10) }), 'Your own mark for this week.', 'top')} style={{ minHeight: sp.s56 }}><T s={23} f="display" c={look.accent}>This is enough for me this week</T></Tap>
          </Box>
        )}
        {done ? <Box g={10}><T s={19} c={look.soft}>Legs are next, on Tuesday. A quiet Sunday is fine.</T><Btn kind="quiet" label={next ? 'Next week starts from this one' : 'Start next week from this one'} disabled={next} onPress={() => setNext(true)} />{next ? <Btn kind="text" icon="undo-2" label="Undo" onPress={() => setNext(false)} /> : null}</Box> : null}
        {early ? <Box g={2}><T f="strong" c={look.soft}>Last week, for comparison</T><T s={22} lh={1.45}>Yes: 156 minutes and two days of lifting. The river path with a friend was the biggest part.</T><Box mt={12}><Btn kind="quiet" label="Plan a first walk with Coach" onPress={() => setTab('coach')} /></Box></Box> : (
          <Box>
            <Tap label={open ? 'Hide what’s in that' : 'What’s in that'} onPress={() => setOpen(!open)}><Box row g={8} al="center"><T f="strong" c={look.accent}>{open ? 'Hide what’s in that' : 'What’s in that?'}</T><I name={open ? 'chevron-up' : 'chevron-down'} size={20} c={look.accent} /></Box></Tap>
            {open ? (
              <Rise style={{ gap: sp.s14, paddingTop: sp.s8 }}>
                {outings.map((o) => (
                  <Box key={o.id}>
                    <Tap label={`${o.title}, ${mins(o.minutes)}. Change how it felt`} onPress={() => setEdit(edit === o.id ? null : o.id)}>
                      <T s={19} lh={1.45}><T s={19} f="strong">{dayName(o.day, FRI)}.</T> {o.title}, {o.minutes} minutes. {o.talk === 'sing' ? 'Easy enough to sing, so it stays outside the count.' : o.talk === 'talk' ? 'You could talk, so all of it counts.' : `Only a few words came, so it counts twice: ${worth(o.minutes, o.talk)}.`} <T s={19} c={look.accent} style={st.under}>Change</T></T>
                    </Tap>
                    {edit === o.id ? <Rise style={{ gap: sp.s8, paddingVertical: sp.s10 }}>{TALKS.map((x) => <Btn key={x} small kind={o.talk === x ? 'main' : 'quiet'} label={TALK[x].say} onPress={() => setTalk(o, x)} />)}</Rise> : null}
                    {week.at === o.id ? <Undone said={week.said} onUndo={week.undo} /> : null}
                  </Box>
                ))}
                <T s={19} lh={1.45}><T s={19} f="strong">Lifting.</T> Legs on Tuesday, upper body on Friday.</T>
                <Tap label={`What “enough” means here. Now ${aim} minutes`} onPress={() => setAims(!aims)}><T c={look.soft} lh={1.45}>Enough here means about {aim} minutes.{aim === GUIDE.minutes ? ' That’s general public guidance for adults, not advice written for you.' : ' You chose that yourself.'} <T c={look.accent} style={st.under}>Set your own</T></T></Tap>
                {aims ? <Rise><Box row g={8} wrap>{[60, 90, 120, 150].map((n) => <Btn key={n} small kind={aim === n ? 'main' : 'quiet'} label={`${n} min`} onPress={() => { week.change((s) => ({ ...s, aim: n, plan: null }), `Enough is now ${n} minutes.`, 'top'); setAims(false); }} />)}</Box></Rise> : null}
              </Rise>
            ) : null}
          </Box>
        )}
      </Box>
    </Stage>
  );
}
