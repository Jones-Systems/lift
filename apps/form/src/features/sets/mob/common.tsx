// What every version needs and none should invent again: the health question and where it leads, the facts of membership,
// closing half way, and the app a person lands in. Each version decides when these come and what stands round them.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { IconName } from '../../shared/icons';
import {
  lower,
  AREAS, DAYS, dose, FREE_KEEPS, LEVELS, listed, MINUTES, movesOf, movesToDo, others, PLACES, PRICE, priceOf, renews, said, settle, SIGN_WORDS, SIGNS, SLOT_WORDS, TODAY, TRIAL, warns, WEEK, weighed,
  type Answers, type Area, type Flow, type Member, type Move, type Tab, type Term, type Topic,
} from './flow';
import { Bar, Box, Button, Changed, Chip, Chips, Field, Figure, Foot, Glyph, Marked, Rise, Say, Screen, Scroll, Sheet, T, Tap, Tick, useRoomy, useTheme } from './kit';

type Any = Flow<any>;

/* ---------------- sheets above everything ---------------- */
type Open = { title: string; body: (close: () => void) => ReactNode } | null;
const SheetContext = createContext<(sheet: Open) => void>(() => {});
export const useSheet = () => useContext(SheetContext);
export function SheetHost({ children }: { children: ReactNode }) {
  const [sheet, open] = useState<Open>(null), close = () => open(null);
  return <SheetContext.Provider value={open}>{children}{sheet ? <Sheet title={sheet.title} onClose={close}>{sheet.body(close)}</Sheet> : null}</SheetContext.Provider>;
}

/* ---------------- answering ---------------- */
/** The short answers to one question. Choosing one changes the plan at once. */
export function TopicChips({ f, topic, bare, onPick }: { f: Any; topic: Topic; bare?: boolean; onPick?: () => void }) {
  const a: Answers = f.s.a, pick = (patch: Partial<Answers>) => { f.answer(patch); onPick?.(); };
  if (topic === 'care') {
    const care = a.care ?? [], toggle = (id: Area) => pick({ care: care.includes(id) ? care.filter((x) => x !== id) : [...care, id] });
    return <Chips label="What needs care"><Chip id="care-none" bare={bare} many label="Nothing sore" on={a.care !== null && !care.length} onPress={() => pick({ care: [] })} />{AREAS.map((x) => <Chip key={x.id} id={`care-${x.id}`} bare={bare} many label={x.label} on={care.includes(x.id)} onPress={() => toggle(x.id)} />)}</Chips>;
  }
  const options: readonly { id: string | number; label: string }[] = topic === 'place' ? PLACES : topic === 'level' ? LEVELS : topic === 'minutes' ? MINUTES.map((n) => ({ id: n, label: `${n} min` })) : DAYS.map((n) => ({ id: n, label: n === 1 ? '1 day' : `${n} days` }));
  return <Chips label={TOPIC_ASK[topic]}>{options.map((o) => <Chip key={o.id} id={`${topic}-${o.id}`} bare={bare} label={o.label} on={a[topic] === o.id} onPress={() => pick({ [topic]: o.id } as Partial<Answers>)} />)}</Chips>;
}
export const TOPIC_ASK: Record<Topic, string> = { place: 'Where will you do this?', minutes: 'How long have you got?', days: 'How many days a week?', level: 'How used to strength training are you?', care: 'Does anything need care?' };
const TOPIC_NAME: Record<Topic, string> = { place: 'Where', minutes: 'How long', days: 'How often', level: 'Used to it', care: 'Go easy on' };

/* ---------------- health ---------------- */
/** Asked once, before the first movement. Nothing chosen is one tap. */
export function HealthAsk({ f, onClear, onStop, title = 'Before you move', lead = 'Do any of these apply to you?', why = 'If one does, the right first step is a person, not an app.', bg, onBack, later = true }: { f: Any; onClear: () => void; onStop: () => void; title?: string; lead?: string; why?: string; bg?: 'paper' | 'calm'; onBack?: () => void; later?: boolean }) {
  const signs: readonly number[] = f.s.signs, some = signs.length > 0;
  return (
    <Screen bg={bg}>
      <Bar onBack={onBack ?? (f.canBack ? f.back : undefined)} onLater={later ? f.later : undefined} />
      <Scroll keyed="health">
        <T kind="title" accessibilityRole="header">{title}</T>
        <Box mt={8} mb={12}><T ink="soft">{`${lead} ${why}`}</T></Box>
        {SIGNS.map((sign, i) => <SignRow key={sign} text={sign} on={signs.includes(i)} id={`sign-${i}`} onPress={() => f.put({ signs: signs.includes(i) ? signs.filter((n) => n !== i) : [...signs, i] })} />)}
      </Scroll>
      <Foot>
        {some ? <Button id="health-stop" label="Continue" onPress={() => { f.put({ health: 'stop' }); onStop(); }} /> : <Button id="health-clear" label="None of these" onPress={() => { f.put({ health: 'clear' }); onClear(); }} />}
        <T kind="small" ink="soft" mid>Stays on this phone.</T>
      </Foot>
    </Screen>
  );
}
export function SignRow({ text, on, onPress, id }: { text: string; on: boolean; onPress: () => void; id: string }) {
  return <Tap id={id} role="checkbox" on={on} label={text} onPress={onPress} row g={12} tall={52} py={6} r={12}><Tick on={on} /><Box shrink fill={1}><T strong={on}>{text}</T></Box></Tap>;
}
/** A warning sign ends the setup here for now. Everything answered is kept, and nothing is suggested to treat it. */
export function SeeSomeone({ f, onSeen, onLook }: { f: Any; onSeen: () => void; onLook: () => void }) {
  const [note, setNote] = useState(false), signs: readonly number[] = f.s.signs, plan = movesOf(f.s);
  return (
    <Screen bg="care">
      <Bar onBack={f.canBack ? f.back : undefined} onLater={f.later} />
      <Scroll keyed="see">
        <T kind="title" ink="careInk" accessibilityRole="header">Talk to someone first.</T>
        <Box mt={12} g={12}>
          <T>{signs.length ? `You told us about ${listed(signs.map((i) => SIGN_WORDS[i]))}. A doctor or nurse can tell you what is safe to start with. Form can’t.` : 'A doctor or nurse can tell you what is safe to start with. Form can’t.'}</T>
          <T strong>If you have chest pain, are faint or can’t catch your breath right now, call 911 or your local emergency number.</T>
          <T>Your answers are kept, and nothing starts until you say so.</T>
        </Box>
        <Box mt={16}>
          <Say id="doctor-note" label="What to show them" after={note ? 'chevron-up' : 'chevron-down'} onPress={() => setNote(!note)} />
          {note ? <Rise><Box bg="card" r={18} p={16} g={6}><T kind="small">I would like to start short strength workouts {settle(f.s.a).place === 'gym' ? 'at a gym' : 'at home'}, {['once', 'twice', 'three times', 'four times'][settle(f.s.a).days - 1]} a week, about {settle(f.s.a).minutes} minutes:</T><T kind="small" strong>{listed(plan.map((m, i) => (i ? lower(m.name) : m.name)))}.</T><T kind="small">Is there anything I should leave out, or watch for?</T></Box></Rise> : null}
        </Box>
      </Scroll>
      <Foot>
        <Button id="seen" label="I’ve been seen and can start" bare onPress={() => { f.put({ health: 'seen' }); onSeen(); }} />
        <Say id="look" label="Look around without working out" mid ink="careInk" onPress={onLook} />
      </Foot>
    </Screen>
  );
}

/* ---------------- membership ---------------- */
export function openTerms(open: (s: Open) => void, term: Term, price?: string) {
  open({
    title: 'Terms, in plain words', body: () => (
      <Box g={12} pb={12}>
        <T>{`Free for ${TRIAL.days} days. ${renews(term, price)}`}</T>
        <T>Cancel at any time in your Apple account, at least a day before it renews. You keep membership until the time you paid for ends.</T>
        <T>If you leave, your plan, your notes and everything you logged stay yours. You can export or delete them.</T>
        <T>What you tell Form about your body stays private. It is never sold and never shown to other people.</T>
        <T kind="small" ink="soft">Sample wording and sample prices. The full Terms of Use and Privacy Policy open here.</T>
      </Box>
    ),
  });
}
/**
 * The foot of every membership moment: what happens to the money, one clear yes, an equal way past, restore and terms.
 * Both ways lead to `onDone`, in the same app.
 */
export function OfferDock({ f, onDone, price, yes = `Start ${TRIAL.days} days free`, no = 'Not now', fine, bare }: { f: Any; onDone: (member: Member) => void; price?: string; yes?: string; no?: string; fine?: string; bare?: boolean }) {
  const open = useSheet(), [said1, say] = useState<string | null>(null), term: Term = f.s.term, cost = price ?? priceOf(term);
  const buy = () => open({
    title: 'Confirm with Apple', body: (close) => (
      <Box g={12} pb={4}>
        <T>Apple’s own sheet opens here. This is a preview, so nothing is charged.</T>
        <Box bg="tint" r={18} p={16} g={2}><T strong>{`${TRIAL.days} days free, then ${cost}`}</T><T kind="small" ink="soft">{`First charge ${TRIAL.ends}, unless you cancel before.`}</T></Box>
        <Button id="apple-yes" label="Confirm" onPress={() => { close(); f.put({ member: 'trial' }); onDone('trial'); }} />
        <Say id="apple-no" label="Cancel" mid onPress={() => { close(); say('Nothing was bought or charged. Your plan is still here.'); }} />
      </Box>
    ),
  });
  return (
    <Foot>
      <Box mb={4} live><T kind="small" ink={said1 ? 'ink' : 'soft'}>{said1 ?? fine ?? renews(term, price)}</T></Box>
      <Button id="buy" label={yes} onPress={buy} />
      <Say id="not-now" label={no} mid ink={bare ? 'ink' : 'accent'} onPress={() => { f.put({ member: 'free' }); onDone('free'); }} />
      <Box row mid g={8} wrap>
        <Tap id="restore" onPress={() => say('No earlier membership on this Apple account. If you used another one, change it in Settings and try again.')} mid tall={44} px={6}><T kind="small" ink="soft" under>Restore</T></Tap>
        <Tap id="terms" onPress={() => openTerms(open, term, price)} mid tall={44} px={6}><T kind="small" ink="soft" under>Terms and privacy</T></Tap>
        <T kind="small" ink="soft">Sample prices</T>
      </Box>
    </Foot>
  );
}
/** Year or month, side by side as two prices rather than two boxes of words. */
export function TermPick({ f, year = PRICE.year, bare }: { f: Any; year?: string; bare?: boolean }) {
  const { round: r } = useTheme(), roomy = useRoomy(), term: Term = f.s.term;
  const one = (id: Term, price: string, per: string, small: string) => (
    <Tap id={`term-${id}`} role="radio" on={term === id} label={`${price} ${per}. ${small}`} onPress={() => f.put({ term: id })} fill={roomy ? undefined : 1} px={16} py={12} r={r.panel} bg={term === id ? (bare ? 'card' : 'tint') : undefined} ring={term === id ? 'accent' : 'line'} g={2}>
      <Box row ends><Box row wrap g={6} base><T kind="head" tab>{price}</T><T kind="small">{per}</T></Box>{term === id ? <Glyph name="check" ink="accent" small /> : null}</Box><T kind="small" ink="soft">{small}</T>
    </Tap>
  );
  return <Box row={!roomy} g={10} items="stretch">{one('year', year, 'a year', `${PRICE.yearByMonth} a month`)}{one('month', PRICE.month, 'a month', 'Stop any month')}</Box>;
}
export const Ticks = ({ lines, icon = 'check' }: { lines: readonly string[]; icon?: IconName }) => <Box g={8}>{lines.map((line) => <Box key={line} row g={10} items="flex-start"><Box pt={2}><Glyph name={icon} ink="accent" small /></Box><Box shrink fill={1}><T>{line}</T></Box></Box>)}</Box>;

/* ---------------- closing half way ---------------- */
export function Closed({ f }: { f: Any }) {
  return (
    <Screen bg="calm">
      <Box fill={1} />
      <Box px={20} g={8}><T kind="title" accessibilityRole="header">Saved for later.</T><T>Your answers are on this phone. Nothing was sent anywhere, and nobody will chase you.</T></Box>
      <Box fill={1} />
      <Foot><Button id="reopen" label="Open Form again" bare onPress={f.reopen} /><Say id="closed-restart" label="Start over instead" mid ink="ink" onPress={f.restart} /></Foot>
    </Screen>
  );
}
/** One line at the top after coming back: this is where you were. */
export function Resumed({ f, text = 'Carrying on where you stopped.', bg = 'calm' }: { f: Any; text?: string; bg?: 'calm' | 'card' }) {
  if (!f.s.resumed) return null;
  return <Rise><Box row ends g={12} bg={bg} r={14} px={14} py={6} mb={10}><Box shrink fill={1}><T kind="small">{text}</T></Box><Say id="restart" label="Start over" onPress={f.restart} /></Box></Rise>;
}

/* ---------------- the app ---------------- */
export const kept = (f: Any): Move[] => movesToDo(f.s);
/** Starts the workout, or says why it waits. A workout only ever starts from this tap. */
export function StartButton({ f, label = 'Start this workout', id = 'start-workout' }: { f: Any; label?: string; id?: string }) {
  if (f.s.health === 'stop') return <Box g={4}><T kind="small" ink="careInk">Workouts wait until you have been seen.</T><Button id="held" quiet label="I’ve been seen and can start" onPress={() => f.put({ health: 'seen' })} /></Box>;
  return <Button id={id} label={label} onPress={() => f.put({ working: true })} />;
}
export function MemberLine({ f, price }: { f: Any; price?: string }) {
  const open = useSheet(), member: Member = f.s.member;
  if (member === 'trial') return <Say id="member-line" plain ink="soft" label={`Free until ${TRIAL.ends}`} after="chevron-right" onPress={() => openTerms(open, f.s.term, price)} />;
  return <Say id="member-line" plain ink="soft" label={member === 'free' ? 'Free part. See what membership adds' : 'See membership'} after="chevron-right" onPress={() => f.go('member')} />;
}
const TABS: readonly { id: Tab; label: string; icon: IconName }[] = [{ id: 'today', label: 'Today', icon: 'dumbbell' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' }];
export function Tabs({ f }: { f: Any }) {
  const tab: Tab = f.s.tab;
  return <Box row ends px={12} pt={6} bg="paper">{TABS.map((x) => <Tap key={x.id} id={`tab-${x.id}`} role="tab" on={tab === x.id} label={x.label} onPress={() => f.put({ tab: x.id, note: null, before: null })} mid fill={1} g={2} tall={54} r={16}><Glyph name={x.icon} ink={tab === x.id ? 'accent' : 'soft'} /><T kind="small" strong={tab === x.id} ink={tab === x.id ? 'accent' : 'soft'} maxFontSizeMultiplier={1.2} numberOfLines={1}>{x.label}</T></Tap>)}</Box>;
}
/** The app after the start. `children` is this version's own Today; the other three tabs are the same everywhere. */
export function Home({ f, children, coach, planTop, price, when, pair, gate, planFor = f }: { f: Any; children: ReactNode; coach?: readonly [string, string]; planTop?: ReactNode; price?: string; /** Said instead of the plan's own days. */ when?: string; /** Two people who take turns. */ pair?: readonly Turn[]; /** Stands in for the plan until someone says whose it is. */ gate?: ReactNode; planFor?: Any }) {
  if (f.s.working) return <Workout f={f} turns={pair} />;
  const tab: Tab = f.s.tab;
  return (
    <Screen>
      <Box fill={1}>{tab === 'today' ? children : tab === 'plan' ? gate ?? <PlanTab f={planFor} top={planTop} price={price} when={when} /> : tab === 'coach' ? <CoachTab f={f} starters={coach} /> : <ProgressTab f={f} />}</Box>
      <Tabs f={f} />
    </Screen>
  );
}

function PlanTab({ f, top, price, when }: { f: Any; top?: ReactNode; price?: string; when?: string }) {
  const [openMove, setMove] = useState<string | null>(null), [topic, setTopic] = useState<Topic | null>(null), a: Answers = f.s.a, plan = movesOf(f.s), days = WEEK[settle(a).days];
  return (
    <Scroll>
      <Box pt={8}><T kind="title" accessibilityRole="header">Your plan</T><T ink="soft">{`${when ?? listed(days)}, about ${settle(a).minutes} minutes`}</T></Box>
      {top}
      {f.s.note ? <Box mt={6}><Changed text={f.s.note} onUndo={f.undo} /></Box> : null}
      <Box mt={10}>{plan.map((m) => <PlanLine key={m.slot} f={f} m={m} open={openMove === m.slot} onOpen={() => setMove(openMove === m.slot ? null : m.slot)} />)}</Box>
      <Box mt={20} mb={4}><T kind="head">What it is based on</T></Box>
      {(['place', 'minutes', 'days', 'level', 'care'] as const).filter((t) => t !== 'days' || !when).map((t) => (
        <Box key={t}>
          <Tap id={`based-${t}`} open={topic === t} onPress={() => setTopic(topic === t ? null : t)} row ends g={12}><T ink="soft">{TOPIC_NAME[t]}</T><Box row g={6} shrink><Box shrink><T strong end>{said(a, t) ?? 'Our guess'}</T></Box><Glyph name={topic === t ? 'chevron-up' : 'chevron-down'} small ink="soft" /></Box></Tap>
          {topic === t ? <Rise><Box pb={10}><TopicChips f={f} topic={t} /></Box></Rise> : null}
        </Box>
      ))}
      <Box mt={12}><MemberLine f={f} price={price} /><Say id="plan-restart" plain ink="soft" label="Go through the start again" icon="rotate-ccw" onPress={f.restart} /></Box>
    </Scroll>
  );
}
/** One movement of the plan. Opens in place: what to think about, why it is here, and a way to leave it out. */
export function PlanLine({ f, m, open, onOpen, bare }: { f: Any; m: Move; open: boolean; onOpen: () => void; bare?: boolean }) {
  const out = f.s.left.includes(m.slot), [swapping, setSwapping] = useState(false);
  return (
    <Marked mark={m.name + dose(m) + out}>
      <Tap id={`move-${m.slot}`} open={open} onPress={onOpen} row ends g={12} tall={54}><Box shrink fill={1}><T kind="name" strike={out} ink={out ? 'soft' : 'ink'}>{m.name}</T></Box><T ink="soft" tab>{out ? 'Left out' : dose(m)}</T></Tap>
      {open ? (
        <Rise><Box bg={bare ? 'card' : 'tint'} r={18} p={14} mb={8} g={4}>
          {m.file ? <Figure move={m.file} name={m.name} on={bare ? 'card' : 'tint'} tall={190} once /> : null}
          <T strong>{m.cue}.</T><T kind="small" ink="soft">{m.why}{m.guess ? ' A guess until you tell us more.' : ''}</T>
          {swapping ? <Rise><Box pt={6} g={8}><T kind="small" ink="soft">Do this instead</T><Chips label="Other versions" g={6}>{others(m.slot, m.name).slice(0, 4).map((o) => <Chip key={o.name} id={`to-${o.name}`} bare={!bare} label={o.name} on={false} onPress={() => { setSwapping(false); f.put({ swap: { ...f.s.swap, [m.slot]: o.name } }); }} />)}</Chips></Box></Rise> : null}
          <Box row wrap g={16}>
            {f.s.swap[m.slot] ? <Say id={`unswap-${m.slot}`} label="Undo the swap" icon="undo-2" onPress={() => { const swap = { ...f.s.swap }; delete swap[m.slot]; f.put({ swap }); }} /> : <Say id={`swap-${m.slot}`} label="Swap" icon="repeat" onPress={() => setSwapping(!swapping)} />}
            {!out && kept(f).length < 2 ? null : <Say id={`leave-${m.slot}`} label={out ? 'Put it back' : 'Leave it out'} onPress={() => f.put({ left: out ? f.s.left.filter((x: string) => x !== m.slot) : [...f.s.left, m.slot] })} />}
          </Box>
        </Box></Rise>
      ) : null}
    </Marked>
  );
}

function reply(q: string, f: Any): string {
  const t = q.toLowerCase(), s = settle(f.s.a);
  if (warns(q) !== null || /hurt|pain|\bache|\bsore\b/.test(t)) return 'If it is new, severe or getting worse, or you feel faint or have chest pain, stop and see someone before you train again. For an old ache, open the movement in Plan and leave it out.';
  if (/time|minute|short|busy/.test(t)) return `Do the first two: ${listed(kept(f).slice(0, 2).map((m, i) => (i ? lower(m.name) : m.name)))}. That is about ten minutes, and the rest keeps until next time.`;
  if (/why/.test(t)) return `${kept(f)[0].name} comes first because it helps with getting up, stairs and lifting. The rest follows from ${s.minutes} minutes and where you train.`;
  if (/heavy|weight|start/.test(t)) return 'Start with something you could lift about twelve times and do eight. If the last two feel easy, go up a little next time.';
  if (/cost|price|member|free|cancel/.test(t)) return `The first week and single workouts are free. Membership is ${priceOf('year')} or ${priceOf('month')} after ${TRIAL.days} free days. Sample prices.`;
  return 'I can change the plan, shorten today or explain a movement. Which one would help?';
}
function CoachTab({ f, starters = ['I only have ten minutes', 'Why these movements?'] }: { f: Any; starters?: readonly [string, string] }) {
  const [talk, setTalk] = useState<readonly { me: boolean; text: string }[]>([]), [text, setText] = useState('');
  const ask = (q: string) => { if (!q.trim()) return; setTalk([...talk, { me: true, text: q }, { me: false, text: reply(q, f) }]); setText(''); };
  return (
    <Box fill={1}>
      <Scroll>
        <Box pt={8} mb={12}><T kind="title" accessibilityRole="header">Coach</T><T ink="soft">Ask about your plan, or change it here. Sample replies.</T></Box>
        <Box g={10}>{talk.map((m, i) => <Rise key={i}><Box self={m.me ? 'flex-end' : 'flex-start'} bg={m.me ? 'tint' : undefined} r={18} px={m.me ? 14 : 0} py={m.me ? 10 : 4} ml={m.me ? 40 : 0} live={!m.me}><T>{m.text}</T></Box></Rise>)}</Box>
      </Scroll>
      <Box px={20} g={10} pb={6}><Chips label="Quick questions">{starters.map((q, i) => <Chip key={q} id={`starter-${i}`} label={q} on={false} onPress={() => ask(q)} />)}</Chips>
        <Box row g={8}><Field grow id="coach-text" label="Your question" hint="Type a question" value={text} onChange={setText} onDone={() => ask(text)} /><Tap id="coach-send" label="Send" onPress={() => ask(text)} mid wide={52} tall={52} r={26} bg="accent" down="accentDown"><Glyph name="send" ink="onAccent" /></Tap></Box></Box>
    </Box>
  );
}
function ProgressTab({ f }: { f: Any }) {
  const n: number = f.s.done, plan = kept(f);
  return (
    <Scroll>
      <Box pt={8} g={8}><T kind="title" accessibilityRole="header">Progress</T>
        {n ? <><T kind="figure" tab>{n}</T><T>{n === 1 ? 'workout done, today.' : 'workouts done.'} Lines and comparisons start once there are three to compare.</T></> : <><T>Nothing here yet, and that is fine. After your first workout you will see what you did, movement by movement.</T><T ink="soft">{`The first one has ${plan.length} movements.`}</T><Box mt={8}><Button quiet id="to-today" label="Go to today" onPress={() => f.put({ tab: 'today' })} /></Box></>}
      </Box>
    </Scroll>
  );
}

/** One person's part of a shared workout. */
export type Turn = { name: string; moves: readonly Move[] };
/** One set at a time. The set, the weight, the reps and the button to log never move. The weight is the person's own to fill in. Two people take turns, so one rests while the other works. */
function Workout({ f, turns }: { f: Any; turns?: readonly Turn[] }) {
  const people = useMemo<readonly Turn[]>(() => turns ?? [{ name: '', moves: kept(f) }], [f, turns]);
  const steps = useMemo(() => people[0].moves.flatMap((_, i) => Array.from({ length: Math.max(...people.map((p) => p.moves[i].sets)) }, (__, n) => people.filter((p) => n < p.moves[i].sets).map((p) => ({ who: p.name, m: p.moves[i], i, set: n + 1 }))).flat()), [people]);
  const [at, setAt] = useState(0), [reps, setReps] = useState<Record<string, number>>({}), [over, setOver] = useState(false), { who, m, i, set } = steps[Math.min(at, steps.length - 1)], own = `${who}${m.name}`, now = reps[own] ?? m.reps, last = at >= steps.length - 1, next = steps[at + 1];
  const [lbs, setLbs] = useState<Record<string, string>>({}), lb = lbs[own] ?? (m.lb ? String(m.lb) : ''), load = (text: string) => setLbs({ ...lbs, [own]: text }), pale: 'card' | 'tint' = m.file ? 'card' : 'tint';
  const count = (n: number) => setReps({ ...reps, [own]: n }), leave = (done: boolean) => f.put({ working: false, done: f.s.done + (done ? 1 : 0), tab: 'today' });
  if (over) return <Screen bg="calm"><Box fill={1} /><Box px={20} g={8}><T kind="hero" accessibilityRole="header">{f.s.done ? 'Done for today.' : 'First one done.'}</T><T>{`${people[0].moves.length} ${people[0].moves.length === 1 ? 'movement' : 'movements'}, ${steps.length} ${steps.length === 1 ? 'set' : 'sets'}${turns ? ' between you' : ''}. Feeling it tomorrow is common. If something really hurts, see someone before the next one.`}</T></Box><Box fill={1} /><Foot><Button id="workout-done" bare label="Back to today" onPress={() => leave(true)} /></Foot></Screen>;
  return (
    <Screen bg={m.file ? 'calm' : 'paper'}>
      <Bar onBack={() => leave(at > 0)} middle={`${i + 1} of ${people[0].moves.length}`} />
      <Box px={20} g={2}>{who ? <T strong ink="accent">{`${who}’s turn`}</T> : null}<T kind="title" accessibilityRole="header">{m.name}</T><T kind="head">{m.cue}.</T></Box>
      {m.file ? <Figure key={m.file} move={m.file} name={m.name} on="calm" fill={1} /> : <Box fill={1} px={20} pt={12}>{turns ? null : <T ink="soft">{m.why}</T>}</Box>}
      <Foot>
        {weighed(m) ? <Box row ends g={8} mb={8}><Box shrink><T strong>Weight, lb</T>{m.lb ? null : <T kind="small" ink="soft">Start light</T>}</Box>
          <Box row g={6}><Tap id="lighter" label="5 pounds lighter" off={!Number(lb)} dim={Number(lb) ? undefined : 0.45} onPress={() => load(String(Math.max(0, Number(lb) - 5) || ''))} mid wide={48} r={24} bg={pale}><Glyph name="minus" /></Tap><Box wide={76}><Field digits id="weight" label="Weight in pounds" hint="lb" value={lb} onChange={(text) => load(text.replace(/[^\d.]/g, ''))} /></Box><Tap id="heavier" label="5 pounds heavier" onPress={() => load(String((Number(lb) || 0) + 5))} mid wide={48} r={24} bg={pale}><Glyph name="plus" /></Tap></Box></Box> : null}
        <Box row ends g={8} mb={10}><Box shrink g={8}><T kind="head" tab>{`Set ${set} of ${m.sets}`}</T><Box row g={4} wide={96}>{Array.from({ length: m.sets }, (_, n) => <Box key={n} fill={1} tall={6} r={3} bg={n < set ? 'accent' : 'line'} dim={n + 1 === set ? 0.5 : undefined} />)}</Box></Box>
          <Box row g={6}><Tap id="less" label="Fewer" onPress={() => count(Math.max(1, now - 1))} mid wide={48} r={24} bg={m.file ? 'card' : 'tint'}><Glyph name="minus" /></Tap><Box wide={76} items="center" label={`${now} ${m.unit ?? 'reps'}`}><T kind="head" tab>{now}</T><T kind="small" ink="soft">{m.unit ?? 'reps'}</T></Box><Tap id="more" label="More" onPress={() => count(now + 1)} mid wide={48} r={24} bg={m.file ? 'card' : 'tint'}><Glyph name="plus" /></Tap></Box></Box>
        <Button id="log" label={last ? 'Log the last set' : next.who !== who ? `Log set ${set}, then ${next.who}` : `Log set ${set}`} onPress={() => (last ? setOver(true) : setAt(at + 1))} />
      </Foot>
    </Screen>
  );
}
/** Today's first movement: the person who shows it, or the whole list when there is no picture of it. */
export function First({ f, m }: { f: Any; m: Move }) {
  const [open, setOpen] = useState<string | null>(null);
  if (m.file) return <Figure key={m.file} move={m.file} name={m.name} fill={1} once />;
  return <Scroll><Box mt={14}>{kept(f).map((x) => <PlanLine key={x.slot} f={f} m={x} open={open === x.slot} onOpen={() => setOpen(open === x.slot ? null : x.slot)} />)}</Box></Scroll>;
}
export { FREE_KEEPS, SLOT_WORDS, TODAY };

/** For someone who has been here before. Sign in is a sample: it brings back a plan and a membership. */
export function HaveAccount({ f, home = 'home', ink = 'accent' }: { f: Any; home?: string; ink?: 'accent' | 'ink' }) {
  const open = useSheet();
  return <Say id="have-account" label="I have an account" mid ink={ink} onPress={() => open({ title: 'Welcome back', body: (close) => <Box g={12} pb={8}><T>Your plan, your notes and your membership come back with you.</T><Button id="sign-in" label="Continue with Apple" onPress={() => { close(); f.go(home, { member: 'trial', health: 'clear' }); }} /><T kind="small" ink="soft" mid>A sample sign in. No account is opened.</T></Box> })} />;
}
