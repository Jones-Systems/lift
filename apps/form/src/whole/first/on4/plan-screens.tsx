// The screens that are not questions: the welcome, signing in, Apple Health, the safety pause, the plan and its end.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { HealthSheet } from './alerts';
import { FACTS } from './facts';
import { dayIds, sayDay, weekday } from '../../core/dates';
import { sayMove } from '../../core/facts';
import { bodyCredit, figureCredit, Pic } from '../../person';
import { insteadWords, nextDate, planned } from './result';
import { areaWords, clock, PLACES, PROVIDERS, STEP_NAMES, type Answers, type Effort, type Place, type Step } from './model';
import { leftOut, reasonsFor, sessionFor, weekFor, weekWhy, type PlanMove } from './plan';
import { Portal, UrgentSheet, type Q } from './questions';
import { SignIn, type SignedIn } from '../../SignIn';
import { makeStyles } from '../../look';
import { paint, round, size, sp, useColor } from './tokens';
import { Ask, Button, Effect, FactLine, Mark, Segments, Stage, Tap, Txt, useUi } from './ui';
import { remindDays, remindTime } from './times';
import { WeekBars } from './week';

export type P = Q & { next: () => void; /** The health sheet was opened from its address. */ sheet?: boolean; finish: () => void };
/** A screen's content and the buttons that stay at the bottom. */
export type Parts = { body: ReactNode; foot: ReactNode };
type Screen = (p: P) => Parts;

/* ---------------- welcome ---------------- */

const EXAMPLES = [
  { said: '“My knee gets sore.”', does: 'You start from a higher seat, which asks less of it.', move: 'sit-to-stand' },
  { said: '“I can’t get down to the floor.”', does: 'Push-ups move to a wall. Nothing in your plan is on the floor.', move: 'wall-push-up' },
  { said: '“All I have is dumbbells.”', does: 'Every exercise uses those, or just you.', move: 'bent-over-row' },
] as const;
export const useHello: Screen = ({ next, go }) => { const s = useS();
  const ui = useUi(), [at, setAt] = useState(0), x = EXAMPLES[at];
  return {
    body: (
      <>
        <View style={s.gap8}><Txt role="hero" accessibilityRole="header">Strength training that fits you</Txt><Txt>Tell us about you, and Form builds a plan around it. It takes about four minutes, and there’s no exercise today.</Txt></View>
        <View style={s.example} accessibilityLiveRegion="polite">
          <Stage id={x.move} height={ui.height < 900 ? size.helloShort : size.hello} />
          <View style={s.gap4}><Txt role="heading">{x.said}</Txt><Txt>{x.does}</Txt></View>
        </View>
        <Segments label="Examples" items={[{ id: 0, title: 'Sore knee' }, { id: 1, title: 'No floor' }, { id: 2, title: 'Dumbbells' }]} value={at} onChange={setAt} testID="on4-example" />
        <FactLine fact={FACTS.fifty} />
      </>
    ),
    foot: <><Button label="Start" onPress={next} testID="on4-start" /><Button kind="quiet" label="Sign in first" onPress={() => go('signin')} testID="on4-signin-first" /></>,
  };
};

/* ---------------- signing in ---------------- */

/** The name an account gives is only a start: the next question asks whether it is right. Someone who already gave a name, or chose not to, keeps that. */
const signed = (a: Answers, who: SignedIn, ask: boolean): Partial<Answers> => ({ signedIn: who.by, ...(ask && !a.name && who.name ? { name: who.name, nameFrom: who.by } : {}) });
/** With the email form open, its own title is the only one. */
export const useSignin: Screen = ({ a, set, next, go }) => { const s = useS(), [email, setEmail] = useState(false); return ({
  body: (
    <>
      {email ? null : <View style={s.gap8}><Txt role="title" accessibilityRole="header">Sign in</Txt><Txt>Your answers and your plan are kept with your account, so they’re there if you change phones. If your account shares your name, we’ll fill it in for you to check.</Txt></View>}
      <SignIn onEmail={setEmail} onDone={(who) => { set(signed(a, who, true)); next(); }} />
    </>
  ),
  foot: <Button kind="quiet" label="Go on without signing in" onPress={() => go('name')} testID="on4-signin-later" />,
}); };
const STAYS = 'Your plan stays on this phone. You can sign in later in Settings.';
export const useSave: Screen = ({ a, set, next }) => { const s = useS(), { large } = useUi(), [email, setEmail] = useState(false); return ({
  body: a.signedIn ? <View style={s.gap12}><Txt role="title" accessibilityRole="header">Your plan is saved</Txt><Effect title={`Signed in with ${PROVIDERS[a.signedIn]}`}>Your answers and your plan are there if you change phones.</Effect></View> : (
    <>
      {email ? null : <View style={s.gap8}><Txt role="title" accessibilityRole="header">{a.name ? `Keep your plan, ${a.name}?` : 'Keep your plan?'}</Txt><Txt>Sign in so your plan and your workouts are there if you change phones.</Txt></View>}
      <SignIn fresh onEmail={setEmail} onDone={(who) => set(signed(a, who, false))} />
      {large ? <Txt role="small" tone="soft" align="center">{`Not now? ${STAYS}`}</Txt> : null}
    </>
  ),
  foot: a.signedIn ? <Button label="Next" onPress={next} testID="on4-next" /> : <><Button kind="quiet" label="Not now" onPress={next} testID="on4-save-later" />{large ? null : <Txt role="small" tone="soft" align="center">{STAYS}</Txt>}</>,
}); };

/* ---------------- Apple Health ---------------- */

/** The sample person's numbers, as Health would hand them over. */
const SAMPLE = { age: 58, heightIn: 67, weightLb: 172 } as const;
export const useHealth: Screen = ({ a, set, next, sheet }) => { const s = useS();
  const [open, setOpen] = useState(!!sheet);
  const done = (kinds: readonly ('age' | 'height' | 'weight')[] | null) => {
    setOpen(false); const got = kinds ?? [], all = got.length === 3;
    set({ health: all ? 'all' : got.length ? 'some' : 'none', fromHealth: got, ...(got.includes('age') ? { age: SAMPLE.age } : {}), ...(got.includes('height') ? { heightIn: SAMPLE.heightIn } : {}), ...(got.includes('weight') ? { weightLb: SAMPLE.weightLb } : {}) }); next();
  };
  const rows = [['Age', 'How long you rest between sets, and how much balance work you get.'], ['Height', 'The seat height for standing up from a chair.'], ['Weight', 'Whether push-ups start on the floor or at a wall.']] as const;
  return {
    body: (
      <>
        <View style={s.gap8}><Txt role="title" accessibilityRole="header">Your age, height and weight shape your plan</Txt><Txt>If they’re in Apple Health, we can fill them in for you. Here’s what each one changes:</Txt></View>
        <View style={s.card}>{rows.map(([t, d], i) => <View key={t} style={[s.reason, i > 0 && s.rule]}><Txt role="strong">{t}</Txt><Txt role="small" tone="soft">{d}</Txt></View>)}</View>
        <Txt role="small">Apple’s own screen comes next. You choose what to share there, and Form only reads it. Anything you leave out, you can add yourself.</Txt>
        {open ? <Portal><HealthSheet onDone={done} /></Portal> : null}
      </>
    ),
    foot: <><Button label="Fill in from Apple Health" onPress={() => setOpen(true)} testID="on4-health-open" /><Button kind="quiet" label="I’ll enter them myself" onPress={() => { set({ health: a.health ?? 'skipped' }); next(); }} testID="on4-health-skip" /></>,
  };
};

/* ---------------- the safety pause ---------------- */

export const usePause: Screen = ({ a, next }) => { const s = useS();
  const [help, setHelp] = useState(false), areas = areaWords(a.care);
  return {
    body: (
      <>
        <Txt role="title" accessibilityRole="header">Let’s get that checked first.</Txt>
        <Txt>{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${areas}.`}</Txt>
        <Effect testID="on4-pause-effect">We’ve left those out of your plan. You can change this any time.</Effect>
        <Button kind="soft" label="When to get urgent care" onPress={() => setHelp(true)} testID="on4-urgent-open" />
        <View style={s.card}><Txt role="smallStrong">Left out until then</Txt>{leftOut(a).slice(0, 4).map((x, i) => <View key={x} style={[s.reason, i > 0 && s.rule]}><Txt role="small">{x}</Txt></View>)}</View>
        {help ? <UrgentSheet onClose={() => setHelp(false)} /> : null}
      </>
    ),
    foot: <Button label="Carry on without it" onPress={next} testID="on4-next" />,
  };
};

/* ---------------- the plan ---------------- */

function Move({ m, first }: { m: PlanMove; first: boolean }) {
  const s = useS(), ui = useUi();
  return (
    <View style={[s.move, !first && s.rule, ui.large && s.stack]}>
      <Pic id={m.id} box={size.thumb} />
      <View style={[s.gap2, !ui.large && s.fill]}>
        <Txt role="strong">{m.name}</Txt><Txt role="small">{sayMove(planned(m))}</Txt>{m.how ? <Txt role="smallStrong">{m.how}</Txt> : null}<Txt role="small" tone="soft">{m.why}</Txt>
        {m.instead ? <Txt role="smallStrong" tone="accent">{insteadWords(m)}</Txt> : null}{m.or ? <Txt role="small">{`Or use ${m.or}.`}</Txt> : null}
      </View>
    </View>
  );
}
export const usePlan: Screen = ({ a, next, go }) => { const s = useS();
  const week = weekFor(a), [effort, setEffort] = useState<Effort>(week.some((d) => d.effort === 'harder') ? 'harder' : 'lighter'), places: readonly Place[] = a.places.length ? a.places : ['home'], [place, setPlace] = useState<Place>(places[0]), now = places.includes(place) ? place : places[0], x = sessionFor(a, effort, now), out = leftOut(a), kinds = (['harder', 'lighter'] as const).filter((e) => week.some((d) => d.effort === e));
  const missing = (['body', 'moves', 'care', 'doctor'] as const).filter((k) => a.passed.includes(k));
  return {
    body: (
      <>
        <View style={s.gap6}><Txt role="title" accessibilityRole="header">{a.name ? `${a.name}, here’s your first plan` : 'Here’s your first plan'}</Txt><Txt tone="soft">Every part comes from something you told us. Change any answer and the plan changes too.</Txt></View>
        <WeekBars a={a} testID="on4-plan-week" />
        <Txt role="small">{weekWhy(a)}</Txt>
        <View style={s.card}>
          <View style={s.gap8}>
            {kinds.length > 1 ? <Segments label="Which day" items={[{ id: 'harder', title: 'Harder day' }, { id: 'lighter', title: 'Lighter day' }]} value={effort} onChange={setEffort} testID="on4-plan-effort" /> : <Txt role="heading">{`${effort === 'harder' ? 'Harder' : 'Lighter'} day`}</Txt>}
            {places.length > 1 ? <Segments label="Where" items={places.map((p) => ({ id: p, title: PLACES.find((q) => q.id === p)!.title }))} value={now} onChange={setPlace} testID="on4-plan-place" /> : null}
            <Txt role="smallStrong" testID="on4-plan-totals">{`About ${x.minutes} minutes. Rest ${x.rest} seconds between sets.`}</Txt><Txt role="small" tone="soft">{x.feel}</Txt>
          </View>
          {x.moves.map((m, i) => <Move key={m.name} m={m} first={i === 0} />)}
          {x.moves.length ? null : <Txt>Everything that loads the places you marked is left out for now. Your plan starts once they’ve been checked.</Txt>}
          <View style={[s.reason, s.rule]}><Txt role="strong">To finish</Txt><Txt role="small" tone="soft">{x.cool}</Txt></View>
        </View>
        {x.moves.some((m) => m.loaded) ? <Effect title="Starting weights">We find them with you in your first workouts. You start light, and we adjust from how each set feels.</Effect> : null}
        {out.length ? <View style={s.gap6} testID="on4-left-out"><Txt role="heading" accessibilityRole="header">Left out for now</Txt>{out.map((t) => <Txt key={t} role="small">{t}</Txt>)}</View> : null}
        <View style={s.gap4}><Txt role="heading" accessibilityRole="header">Why it looks like this</Txt>{reasonsFor(a).map((r, i) => <Tap key={r.because} label={`${r.because}. ${r.so}. Change`} onPress={() => go(r.step)} testID={`on4-reason-${r.step}-${i}`} style={[s.why, i > 0 && s.rule]}><View style={s.fill}><Txt role="small" tone="soft">{r.because}</Txt><Txt role="strong">{r.so}</Txt></View><Txt role="smallStrong" tone="accent">Change</Txt></Tap>)}</View>
        {missing.length ? <View style={s.gap4}><Txt role="heading" accessibilityRole="header">You left these out</Txt>{missing.map((k) => <Ask key={k} label={STEP_NAMES[k]} onPress={() => go(k)} testID={`on4-missing-${k}`} />)}</View> : null}
        <Txt role="tiny" tone="soft">{`General fitness advice, not medical advice. ${figureCredit}`}</Txt>
      </>
    ),
    foot: <Button label="Looks good" onPress={next} testID="on4-next" />,
  };
};

/* ---------------- ready ---------------- */

export const useReady: Screen = ({ a, finish }) => { const s = useS();
  const week = weekFor(a), ui = useUi(), firstDate = nextDate(a.days), first = week.find((d) => firstDate && dayIds[weekday(firstDate)] === d.day), remindDate = nextDate(remindDays(a)), remindDay = remindDate ? dayIds[weekday(remindDate)] : null, x = first ? sessionFor(a, first.effort, a.places[0] ?? 'home') : null;
  const lines = [first ? `First workout: ${sayDay(firstDate!)} at ${clock(first.time)}, about ${first.minutes} minutes.` : null, a.remind === 'on' && remindDay ? `Reminder: ${sayDay(remindDate!)} at ${clock(remindTime(a, remindDay))}.` : 'Reminders are off. You can turn them on in Settings.', a.signedIn ? `Saved to your ${PROVIDERS[a.signedIn]} account.` : 'Your plan stays on this phone.'].filter((t): t is string => !!t);
  return {
    body: (
      <>
        <View style={s.gap8}><Txt role="title" accessibilityRole="header">{a.name ? `You’re all set, ${a.name}` : 'You’re all set'}</Txt><Txt>Nothing starts by itself. Today is your home page, and your first workout waits there until you start it.</Txt></View>
        {x?.moves[0] ? <Stage id={x.moves[0].id} height={ui.height < 800 || ui.large ? size.helloShort : size.hello} /> : null}
        <View style={s.card}>{lines.map((t, i) => <View key={t} style={[s.lineRow, i > 0 && s.rule]}><Mark on round /><Txt style={s.fill}>{t}</Txt></View>)}</View>
        <Effect title="Your first workout">We show you each movement before you try it, and find your starting weights together.</Effect>
      </>
    ),
    foot: <Button label="Go to Today" onPress={finish} testID="on4-finish" />,
  };
};
export const SCREENS: Partial<Record<Step, Screen>> = { hello: useHello, signin: useSignin, health: useHealth, 'care-pause': usePause, plan: usePlan, save: useSave, ready: useReady };

const useS = makeStyles(({ c }) => { const color = paint(c); return {
  fill: { flex: 1 }, gap2: { gap: sp.s2 }, gap4: { gap: sp.s4 }, gap6: { gap: sp.s6 }, gap8: { gap: sp.s8 }, gap12: { gap: sp.s12 }, stack: { flexDirection: 'column', alignItems: 'flex-start' },
  example: { gap: sp.s12 }, card: { borderRadius: round.l, borderWidth: size.line, borderColor: color.line, backgroundColor: color.card, padding: sp.s16, gap: sp.s4 }, reason: { paddingVertical: sp.s10, gap: sp.s2 }, rule: { borderTopWidth: size.line, borderTopColor: color.line },
  move: { flexDirection: 'row', gap: sp.s12, paddingVertical: sp.s12, alignItems: 'center' }, why: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingVertical: sp.s10, minHeight: size.option }, lineRow: { flexDirection: 'row', gap: sp.s12, alignItems: 'center', paddingVertical: sp.s10 },
}; });
