// 2. A finished guess you correct. A complete plan stands on the page from the first second. One question at a time sits
// below it, each answer changes the lines above, and tapping a line shows which answer put it there.
import { useState } from 'react';
import { Closed, FREE_KEEPS, HaveAccount, HealthAsk, Home, kept, MemberLine, OfferDock, SeeSomeone, StartButton, TermPick, Ticks, TODAY, TopicChips, TOPIC_ASK } from './common';
import { dose, listed, NOTHING, ORDER, planOf, said, settle, useFlow, WEEK, type Flow, type Minutes, type Slot, type Topic } from './flow';
import { Bar, Box, Button, Changed, Foot, Glyph, Marked, Rise, Say, Screen, Scroll, T, Tap, useTheme } from './kit';
import type { VersionProps } from './SetMob';

type X = { q: number; look: Slot | null };
const X0: X = { q: 0, look: null };
const ASK: readonly Topic[] = ['place', 'level', 'minutes', 'days', 'care'];
const FULL = { place: 'weights' as const, level: 'some' as const, minutes: 30 as const, days: 3 as const, care: ['knees' as const] };
const NAMED = {
  line: { at: 'plan', x: { q: 1, look: 'pull' as const }, a: { ...NOTHING, place: 'weights' as const } }, short: { at: 'plan', x: { q: 2 }, a: { ...NOTHING, place: 'home' as const, level: 'new' as const, minutes: 10 as const } }, last: { at: 'plan', x: { q: 4 }, a: FULL },
  health: { at: 'health', x: { q: 4 }, a: FULL, trail: ['plan'] }, stop: { at: 'stop', x: { q: 4 }, a: FULL, health: 'stop' as const, signs: [0], trail: ['plan', 'health'] }, member: { at: 'member', x: { q: 4 }, a: FULL, health: 'clear' as const, trail: ['plan'] },
  back: { at: 'plan', x: { q: 2 }, resumed: true, a: { ...NOTHING, place: 'weights' as const, level: 'some' as const } }, today: { at: 'home', member: 'trial' as const, health: 'clear' as const, a: FULL, x: { q: 4 } },
};

export function V2({ state }: VersionProps) {
  const f = useFlow<X>(2, 'plan', X0, NAMED, state), { s } = f;
  if (s.closed) return <Closed f={f} />;
  switch (s.at) {
    case 'health': return <HealthAsk f={f} title="The plan is ready. One check." onClear={() => f.go('member')} onStop={() => f.go('stop')} />;
    case 'stop': return <SeeSomeone f={f} onSeen={() => f.go('member')} onLook={() => f.go('home')} />;
    case 'member': return <Keep f={f} />;
    case 'home': return <Home f={f}><Today f={f} /></Home>;
    default: return <Building f={f} />;
  }
}

function Head({ f, small }: { f: Flow<X>; small?: string }) {
  const a = settle(f.s.a), n = kept(f).length;
  return <Box><T kind="title" accessibilityRole="header">{small ?? (Object.values(f.s.a).every((x) => x === null) ? 'A plan for someone like you.' : 'Your plan, so far.')}</T><T ink="soft">{`${n} movements, ${a.minutes} minutes, ${listed(WEEK[a.days].map((d) => d.slice(0, 3)))}`}</T></Box>;
}
function Building({ f }: { f: Flow<X> }) {
  const { round: r } = useTheme(), { q, look } = f.s.x, topic = ASK[Math.min(q, ASK.length - 1)], plan = planOf(f.s.a), a = settle(f.s.a), seen = look && plan.find((m) => m.slot === look), last = q >= ASK.length - 1;
  const out = ORDER[45].filter((slot) => !ORDER[a.minutes].includes(slot)), longer = ([20, 30, 45] as Minutes[]).find((m) => m > a.minutes);
  const next = () => (last ? f.go('health') : f.put({ x: { q: q + 1, look: null }, note: null, before: null }));
  return (
    <Screen>
      <Bar onBack={q || look ? () => f.put({ x: look ? { look: null } : { q: q - 1 }, note: null, before: null }) : undefined} onLater={q || f.s.a.place ? f.later : undefined} />
      <Scroll keyed="doc">
        {f.s.resumed ? <Box row ends><T kind="small" ink="soft">Just as you left it.</T><Say id="restart" label="Start over" onPress={f.restart} /></Box> : null}
        <Head f={f} />
        <Box mt={8}>{plan.map((m) => (
          <Marked key={m.slot} mark={m.name + dose(m)} px={8}>
            <Tap id={`line-${m.slot}`} label={`${m.name}, ${dose(m)}. ${m.guess ? 'Our guess' : `Because: ${said(f.s.a, m.from)}`}`} onPress={() => f.put({ x: { look: look === m.slot ? null : m.slot } })} row g={12} tall={52} on={look === m.slot} ml={undefined}>
              <Box shrink fill={1}><T kind="name" ink={look && look !== m.slot ? 'soft' : 'ink'}>{m.name}</T><T kind="small" ink="soft">{m.guess ? 'our guess' : said(f.s.a, m.from)!.toLowerCase()}</T></Box><T tab ink="soft">{dose(m)}</T>
            </Tap>
          </Marked>
        ))}</Box>
        {out.length && f.s.a.minutes ? <Rise><Say id="fit-more" plain ink="soft" label={`${out.length === 1 ? 'One more part does' : `${out.length} more parts do`} not fit in ${a.minutes} minutes. Make it ${longer}?`} onPress={() => f.answer({ minutes: longer })} /></Rise> : null}
      </Scroll>
      <Box bg="calm" px={20} pt={16} pb={12} g={10} r={r.panel}>
        {seen ? (
          <Rise key={seen.slot}><Box g={6}>
            <T kind="head">{seen.name}</T><T>{seen.why}</T><T ink="soft">{seen.guess ? 'You have not told us, so this is a guess.' : `It comes from your answer: ${said(f.s.a, seen.from)!.toLowerCase()}.`}</T>
            <Box row wrap g={16}><Say id="change-from" label={seen.guess ? 'Answer that now' : 'Change that answer'} onPress={() => f.put({ x: { q: Math.max(0, ASK.indexOf(seen.from)), look: null } })} /><Say id="look-close" label="Leave it" ink="ink" onPress={() => f.put({ x: { look: null } })} /></Box>
          </Box></Rise>
        ) : (
          <>
            <Rise key={topic}><Box g={10}><Box row ends g={12} items="flex-start"><Box shrink fill={1}><T kind="head">{TOPIC_ASK[topic]}</T></Box><T kind="small" ink="soft" tab>{`${q + 1} of ${ASK.length}`}</T></Box><TopicChips f={f} topic={topic} bare /></Box></Rise>
            <Box tall={48}>{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : q === 0 && f.s.a.place === null ? <HaveAccount f={f} ink="ink" /> : null}</Box>
            <Button id="next" quiet={f.s.a[topic] === null} bare={f.s.a[topic] === null} label={f.s.a[topic] === null ? (last ? 'Skip, keep the guess' : 'Skip this one') : last ? 'That’s my plan' : 'Next'} onPress={next} />
          </>
        )}
      </Box>
    </Screen>
  );
}

/** Membership is the last part of the same page: the four weeks, and where the free part ends. */
function Keep({ f }: { f: Flow<X> }) {
  const days = WEEK[settle(f.s.a).days], plan = kept(f), [open, setOpen] = useState(false);
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} />
      <Scroll keyed="keep">
        <T kind="title" accessibilityRole="header">Week one is yours. The rest is up to you.</T>
        <Box mt={16} g={4}>
          <Box bg="calm" r={20} p={14} g={2}><Box row ends><T kind="name">Week 1</T><T strong ink="accent">Free, to keep</T></Box><T kind="small">{`${listed(days)}: ${listed(plan.slice(0, 3).map((m, i) => (i ? m.name.toLowerCase() : m.name)))}${plan.length > 3 ? ` and ${plan.length - 3} more` : ''}.`}</T></Box>
          {['Easy sets get a little heavier or slower.', 'One movement changes if you ask for it.', 'You look back, and choose what comes next.'].map((t, i) => <Box key={t} px={14} py={6}><T kind="name">{`Week ${i + 2}`}</T><T kind="small" ink="soft">{t}</T></Box>)}
        </Box>
        <Box mt={12}><TermPick f={f} /></Box>
        <Box mt={8}><Say id="free-what" label="What stays free" after={open ? 'chevron-up' : 'chevron-down'} onPress={() => setOpen(!open)} />{open ? <Rise><Ticks lines={FREE_KEEPS} /></Rise> : null}</Box>
      </Scroll>
      <OfferDock f={f} yes="Keep all four weeks, 14 days free" no="Just week one for now" onDone={() => f.go('home', { tab: 'today' })} />
    </Screen>
  );
}
function Today({ f }: { f: Flow<X> }) {
  const plan = kept(f), guesses = ASK.filter((t) => f.s.a[t] === null), [topic, setTopic] = useState<Topic | null>(null), t = topic ?? guesses[0];
  return (
    <Box fill={1}>
      <Scroll>
        <Box pt={8} mb={8}><T ink="soft">{TODAY}</T><T kind="title" accessibilityRole="header">{f.s.done ? 'Week 1, first day done' : 'Week 1, first day'}</T></Box>
        {plan.map((m, i) => <Box key={m.slot} row g={12} tall={50}><Box wide={24}>{f.s.done ? <Glyph name="check" ink="accent" small /> : <T ink="soft" tab>{i + 1}</T>}</Box><Box shrink fill={1}><T kind="name">{m.name}</T></Box><T ink="soft" tab>{dose(m)}</T></Box>)}
        {t ? <Rise><Box bg="tint" r={20} p={16} mt={16} g={10}><T strong>{`Still a guess: ${TOPIC_ASK[t].charAt(0).toLowerCase()}${TOPIC_ASK[t].slice(1)}`}</T><TopicChips f={f} topic={t} bare onPick={() => setTopic(t)} />{f.s.note ? <Changed text={f.s.note} onUndo={f.undo} /> : null}</Box></Rise> : null}
      </Scroll>
      <Box px={20} g={2} pb={6}><StartButton f={f} /><MemberLine f={f} /></Box>
    </Box>
  );
}
