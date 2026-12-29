// 6. Three finished plans, watch and swap. No questions first: three complete plans go sideways, each with its price. Inside
// one, any movement can be watched and swapped before there is an account, a question or a payment.
import { useRef, useState } from 'react';
import { ScrollView, useWindowDimensions } from 'react-native';
import { Closed, First, HaveAccount, HealthAsk, Home, kept, MemberLine, OfferDock, Resumed, SeeSomeone, StartButton, TermPick, TODAY } from './common';
import { lower, dose, listed, others, planOf, PRICE, settle, useFlow, WEEK, type Answers, type Flow, type Move, type Slot } from './flow';
import { Bar, Box, Button, Changed, Chip, Chips, Figure, Foot, Glyph, Marked, Rise, Say, Screen, Scroll, T, Tap, useRoomy, useShort } from './kit';
import type { VersionProps } from './SetMob';
import { layout, pages } from './tokens';

const PLANS: readonly { name: string; tab: string; who: string; needs: string; a: Answers }[] = [
  { name: 'Two calm days', tab: 'Two days', who: 'For starting out, or starting again.', needs: 'A chair and a wall', a: { place: 'home', minutes: 20, days: 2, level: 'new', care: [] } },
  { name: 'Three steady days', tab: 'Three days', who: 'For getting stronger without a gym.', needs: 'Two dumbbells and a chair', a: { place: 'weights', minutes: 30, days: 3, level: 'some', care: [] } },
  { name: 'Four days of lifting', tab: 'Four days', who: 'For someone who knows a rack.', needs: 'A gym', a: { place: 'gym', minutes: 45, days: 4, level: 'regular', care: [] } },
];
type X = { plan: number; look: Slot | null; said: string | null; was: Answers | null; swapping: boolean };
const X0: X = { plan: 0, look: null, said: null, was: null, swapping: false };
const IN = { a: PLANS[0].a, x: { plan: 0 } };
const NAMED = {
  inside: { at: 'inside', ...IN, trail: ['pick'] }, watch: { at: 'inside', a: PLANS[0].a, x: { plan: 0, look: 'sit' as const }, trail: ['pick'] }, swap: { at: 'inside', a: PLANS[0].a, x: { plan: 0, look: 'push' as const, swapping: true }, trail: ['pick'] }, none: { at: 'none', ...IN, trail: ['pick'] }, lifter: { at: 'inside', a: PLANS[2].a, x: { plan: 2 }, trail: ['pick'] },
  health: { at: 'health', ...IN, trail: ['pick', 'inside'] }, stop: { at: 'stop', health: 'stop' as const, signs: [3], ...IN, trail: ['pick', 'inside'] }, member: { at: 'member', health: 'clear' as const, ...IN, trail: ['inside'] },
  back: { at: 'inside', resumed: true, swap: { push: 'Counter push-up' }, ...IN }, today: { at: 'home', member: 'trial' as const, health: 'clear' as const, ...IN },
};

export function V6({ state }: VersionProps) {
  const f = useFlow<X>(6, 'pick', X0, NAMED, state), { s } = f;
  if (s.closed) return <Closed f={f} />;
  switch (s.at) {
    case 'inside': return <Inside f={f} />;
    case 'none': return <None f={f} />;
    case 'health': return <HealthAsk f={f} title="Before your first day" onClear={() => f.go('member')} onStop={() => f.go('stop')} />;
    case 'stop': return <SeeSomeone f={f} onSeen={() => f.go('member')} onLook={() => f.go('home')} />;
    case 'member': return (
      <Screen>
        <Bar onBack={f.canBack ? f.back : undefined} />
        <Scroll>
          <T kind="title" accessibilityRole="header">{PLANS[s.x.plan].name}</T>
          <Box mt={8} mb={18} g={10}><T>The first week, as you set it up, is yours without paying.</T><T>From week two, membership moves each movement up or down by how the last one went, and lets you change to another plan at any time.</T></Box>
          <TermPick f={f} /><Box mt={14}><T ink="soft">{`The same price for all three plans. ${Object.keys(s.swap).length ? 'Your swaps are kept either way.' : 'You can swap movements either way.'}`}</T></Box>
        </Scroll>
        <OfferDock f={f} yes="Begin, 14 days free" no="Begin with the free week" onDone={() => f.go('home', { tab: 'today' })} />
      </Screen>
    );
    case 'home': return <Home f={f} planTop={<Box mt={8}><Say id="other-plan" icon="repeat" label="Change to another plan" onPress={() => f.go('pick')} /></Box>}><Today f={f} /></Home>;
    default: return <Choose f={f} />;
  }
}

function Choose({ f }: { f: Flow<X> }) {
  const { plan } = f.s.x, ref = useRef<ScrollView | null>(null), window = useWindowDimensions(), short = useShort(), roomy = useRoomy(), rows = (all: number) => ((roomy || short) && all > 4 ? 3 : all), gap = pages.gap, page = Math.min(window.width, layout.widest) - pages.peek;
  const to = (i: number) => { f.put({ x: { plan: i } }); ref.current?.scrollTo({ x: i * (page + gap), animated: true }); };
  const p = PLANS[plan];
  return (
    <Screen>
      <Scroll px={0}>
        <Box px={20} pt={16} g={4}><T kind="title" accessibilityRole="header">Three plans, ready to start.</T><T ink="soft">Everything in them can be changed.</T></Box>
        <Box px={16} mt={10} row g={6}>{PLANS.map((x, i) => <Tap key={x.tab} id={`plan-${i}`} role="tab" on={i === plan} onPress={() => to(i)} mid fill={1} px={4} r={14} bg={i === plan ? 'tint' : undefined}><T strong={i === plan} ink={i === plan ? 'ink' : 'soft'} mid maxFontSizeMultiplier={layout.planTabScale}>{x.tab}</T></Tap>)}</Box>
        <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} snapToInterval={page + gap} decelerationRate="fast" scrollEventThrottle={60} onScroll={(e) => { const i = Math.max(0, Math.min(2, Math.round(e.nativeEvent.contentOffset.x / (page + gap)))); if (i !== plan) f.put({ x: { plan: i } }); }} style={pages.box} contentContainerStyle={pages.row}>
          {PLANS.map((x) => (
            <Box key={x.name} wide={page} bg="card" r={18} p={20} clip>
              <T kind="head">{x.name}</T><T>{x.who}</T>
              <Box mt={12} g={2}><T kind="small" strong>{`${listed(WEEK[x.a.days!].map((d) => d.slice(0, 3)))}, about ${x.a.minutes} minutes`}</T><T kind="small" ink="soft">{`You need: ${x.needs.toLowerCase()}`}</T></Box>
              <Box mt={12} grow>{planOf(x.a).slice(0, rows(planOf(x.a).length)).map((m) => <Box key={m.slot} row={!roomy} ends g={roomy ? 0 : 10} tall={short ? 28 : 34}><Box shrink><T>{m.name}</T></Box><T kind="small" ink="soft" tab>{dose(m)}</T></Box>)}{rows(planOf(x.a).length) < planOf(x.a).length ? <T kind="small" ink="soft">{`and ${planOf(x.a).length - rows(planOf(x.a).length)} more`}</T> : null}</Box>
              <Box pt={8}><T kind="small" ink="soft">{`First week free. Then ${PRICE.yearByMonth} a month, paid yearly, or ${PRICE.month} monthly.`}</T></Box>
            </Box>
          ))}
        </ScrollView>
      </Scroll>
      <Foot><Button id="open-plan" label={`Look inside ${p.name.toLowerCase()}`} onPress={() => f.go('inside', { a: p.a, swap: f.s.x.plan === plan && f.s.at === 'inside' ? f.s.swap : {}, x: { look: null, said: null, plan } })} />
        <Box row mid wrap g={16}><Say id="none-fit" label="None of these fits" onPress={() => f.go('none', { a: p.a })} /><HaveAccount f={f} /></Box></Foot>
    </Screen>
  );
}
/** The plan opened up. A movement shows itself in place and can be swapped, all before anything is asked. */
function Inside({ f }: { f: Flow<X> }) {
  const { look, plan: n, swapping } = f.s.x, plan = kept(f), a = settle(f.s.a), swap = (m: Move, name: string) => f.put({ swap: { ...f.s.swap, [m.slot]: name }, x: { said: `${m.name} is now ${lower(name)}.`, swapping: false } });
  return (
    <Screen>
      <Bar onBack={f.canBack ? f.back : undefined} onLater={f.later} />
      <Scroll keyed={String(n)}>
        <Resumed f={f} text="Your plan, with the swap you made." />
        <T kind="title" accessibilityRole="header">{PLANS[n].name}</T><T ink="soft">{`${listed(WEEK[a.days])}. Tap a movement to watch it or swap it.`}</T>
        {f.s.x.said ? <Box mt={6}><Changed text={f.s.x.said} onUndo={() => { const all = { ...f.s.swap }; if (look) delete all[look]; f.put(f.s.x.was ? { a: f.s.x.was, x: { was: null, said: null } } : { swap: look ? all : {}, x: { said: null } }); }} /></Box> : null}
        <Box mt={10}>{plan.map((m) => (
          <Marked key={m.slot} mark={m.name}>
            <Tap id={`open-${m.slot}`} open={look === m.slot} onPress={() => f.put({ x: { look: look === m.slot ? null : m.slot, swapping: false } })} row ends g={12} tall={52}><Box shrink fill={1}><T kind="name">{m.name}</T></Box><T ink="soft" tab>{dose(m)}</T><Glyph name={look === m.slot ? 'chevron-up' : 'chevron-down'} ink="soft" small /></Tap>
            {look === m.slot ? <Rise><Box bg="tint" r={18} p={14} mb={8} g={6} clip>
              {m.file ? <Figure key={m.name} move={m.file} name={m.name} on="tint" tall={230} once /> : null}
              <T strong>{m.cue}.</T><T kind="small" ink="soft">{m.file ? m.why : `${m.why} No moving picture for this one yet.`}</T>
              {swapping ? <Rise><Box g={8} pt={4}><T kind="small" strong>Instead</T><Chips label="Instead">{others(m.slot, m.name).slice(0, 4).map((o) => <Chip key={o.name} id={`swap-to-${o.name}`} bare label={o.name} on={false} onPress={() => swap(m, o.name)} />)}</Chips></Box></Rise> : <Say id="swap" icon="repeat" label="Swap this one" onPress={() => f.put({ x: { swapping: true } })} />}
            </Box></Rise> : null}
          </Marked>
        ))}</Box>
      </Scroll>
      <Foot><Button id="inside-next" label="Begin with this one" onPress={() => f.go(f.s.health === 'clear' || f.s.health === 'seen' ? 'member' : 'health')} /></Foot>
    </Screen>
  );
}
const WRONG: readonly { id: string; label: string; fix: (a: Answers) => Answers; note: string }[] = [
  { id: 'long', label: 'Too long', fix: (a) => ({ ...a, minutes: a.minutes === 45 ? 30 : a.minutes === 30 ? 20 : 10 }), note: 'Shorter now. The least useful movements went first.' }, { id: 'often', label: 'Too many days', fix: (a) => ({ ...a, days: Math.max(1, (a.days ?? 2) - 1) as Answers['days'] }), note: 'One day less.' },
  { id: 'hard', label: 'Too hard', fix: (a) => ({ ...a, level: a.level === 'regular' ? 'some' : 'new' }), note: 'Gentler versions, and fewer sets.' }, { id: 'easy', label: 'Too easy', fix: (a) => ({ ...a, level: a.level === 'new' ? 'some' : 'regular' }), note: 'Harder versions of the same movements.' },
  { id: 'gear', label: 'I don’t have the equipment', fix: (a) => ({ ...a, place: 'home' }), note: 'Nothing to buy now.' }, { id: 'knees', label: 'My knees won’t like it', fix: (a) => ({ ...a, care: ['knees'] }), note: 'The deep knee bends are gone.' }, { id: 'back', label: 'My back won’t like it', fix: (a) => ({ ...a, care: ['back'] }), note: 'The bending is done lying down instead.' },
];
function None({ f }: { f: Flow<X> }) {
  const [on, setOn] = useState<readonly string[]>([]), fixes = WRONG.filter((w) => on.includes(w.id));
  return (
    <Screen>
      <Bar onBack={f.back} onLater={f.later} />
      <Scroll><T kind="title" accessibilityRole="header">What’s wrong with it?</T><Box mt={6} mb={16}><T ink="soft">{`We’ll change ${PLANS[f.s.x.plan].name.toLowerCase()} until it fits.`}</T></Box>
        <Chips label="What does not fit" g={10}>{WRONG.map((w) => <Chip key={w.id} id={`wrong-${w.id}`} many label={w.label} on={on.includes(w.id)} onPress={() => setOn(on.includes(w.id) ? on.filter((x) => x !== w.id) : [...on.filter((x) => !((w.id === 'hard' && x === 'easy') || (w.id === 'easy' && x === 'hard'))), w.id])} />)}</Chips>
        {fixes.length ? <Box mt={24} g={8}>{fixes.map((w) => <Rise key={w.id}><Box row g={10}><Glyph name="check" ink="accent" small /><Box shrink><T>{w.note}</T></Box></Box></Rise>)}</Box> : null}</Scroll>
      <Foot><Button id="fix" label="Show me the changed plan" off={!fixes.length} onPress={() => { const before = f.s.a; f.go('inside', { a: fixes.reduce((a, w) => w.fix(a), before), swap: {}, x: { look: null, was: before, said: fixes.map((w) => w.note).join(' ') } }); }} /></Foot>
    </Screen>
  );
}
function Today({ f }: { f: Flow<X> }) {
  const plan = kept(f), first = plan[0], a = settle(f.s.a);
  return (
    <Box fill={1}>
      <Box px={20} pt={10} g={2}><T ink="soft">{TODAY}</T><T kind="title" accessibilityRole="header">{f.s.done ? 'Day one, done.' : 'Day one.'}</T><T>{`${PLANS[f.s.x.plan].name}. ${plan.length} movements, about ${a.minutes} minutes.`}</T></Box>
      <First f={f} m={first} />
      <Box px={20} g={6} pb={6}>{first.file ? <T mid ink="soft">{`First, ${lower(first.name)}`}</T> : null}<StartButton f={f} label="Start day one" /><MemberLine f={f} /></Box>
    </Box>
  );
}
