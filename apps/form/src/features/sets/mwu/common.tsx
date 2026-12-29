// What every version needs and none should invent again: the tabs, the set screen whose controls never move, stopping for pain,
// finishing, and what is kept. Each version puts its own warm-up in front of these and its own ending inside them.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import figureHeader from '../../../../assets/figure/figure.json';
import type { IconName } from '../../shared/icons';
import { DAY, kgText, LIFTS, list, mmss, partsFor, PARTS, platesBetween, REAL_SETS, VISITS, WORDS, type PartId } from './data';
import { progressOf, realSets, useCountdown, type Flow, type Stage as StageName, type Tab } from './flow';
import type { MoveFile } from './person/props';
import { Bar, Box, Button, Changed, Chip, Chips, Field, Figure, Foot, Glyph, Rise, RoundTap, Say, Screen, Scroll, Sheet, Side, Switch, T, Tap, Tick, Title, useRoomy, useSafeBottom, useShort, useTheme } from './kit';
import { boxStyle, layout } from './tokens';

export type Any = Flow<any>;

/* ---------------- the app round it ---------------- */
const TABS: readonly { id: Tab; label: string; icon: IconName }[] = [{ id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' }];
export function Tabs({ f }: { f: Any }) {
  const bottom = useSafeBottom();
  return (
    <View accessibilityRole="tablist" style={{ paddingBottom: Math.max(0, bottom - 6) }}>
      <Box row pt={4}>{TABS.map((t) => { const on = f.s.tab === t.id; return <Tap key={t.id} id={`tab-${t.id}`} role="tab" on={on} label={t.label} onPress={() => f.put({ tab: t.id })} fill={1} mid tall={52} g={2}><Box mid wide={56} high={30} r={15} bg={on ? 'calm' : undefined}><Glyph name={t.icon} ink={on ? 'accent' : 'soft'} /></Box><T kind="tab" ink={on ? 'accent' : 'soft'} numberOfLines={1}>{t.label}</T></Tap>; })}</Box>
    </View>
  );
}
/** The app with its tabs. The version's own page stands on its `home` tab; the others are the app as it is. */
export function Shell({ f, home, bg, children }: { f: Any; home: Tab; bg?: 'paper' | 'calm'; children: ReactNode }) {
  const { tab, log } = f.s, mine = tab === home && !log.length;
  return (
    <Screen bg={mine ? bg : 'paper'}>
      <Box fill={1}>{mine ? children : log.length && (tab === home || tab === 'today') ? <DoneToday f={f} /> : tab === 'today' || tab === 'workout' ? <PlainToday f={f} home={home} /> : tab === 'plan' ? <PlainPlan f={f} /> : tab === 'coach' ? <Coach f={f} /> : <Progress f={f} />}</Box>
      <Tabs f={f} />
    </Screen>
  );
}
export const Credit = () => <Box pt={24}><T kind="tab" ink="soft">{`3D body: ${figureHeader.body}. Muscle map: ${figureHeader.attribution}, adapted.`}</T></Box>;
function PlainToday({ f, home }: { f: Any; home: Tab }) {
  return (
    <Scroll>
      <Box pt={8} g={2}><T ink="soft">{f.s.day}</T><Title>{DAY}</Title></Box>
      <Figure move="back-squat" name="Back squat" high={260} />
      <Box mt={8} mb={16}><T>{`${list(LIFTS.map((l, i) => (i ? l.name.toLowerCase() : l.name)))}. ${REAL_SETS} sets.`}</T></Box>
      <Button id="open-home" label="Open the workout" onPress={() => f.put({ tab: home })} />
      <Credit />
    </Scroll>
  );
}
function PlainPlan({ f }: { f: Any }) {
  const all = partsFor('usual'), left: PartId[] = f.s.left, turn = (id: PartId) => { const next = left.includes(id) ? left.filter((x) => x !== id) : [...left, id]; f.put({ left: next, items: partsFor(f.s.feel, next) }); };
  return (
    <Scroll>
      <Box pt={8} mb={12} g={2}><T ink="soft">Tuesday and Friday</T><Title>{DAY}</Title></Box>
      {LIFTS.map((l, i) => <Box key={l.id} row ends base tall={44}><T kind="name">{l.name}</T><T tab ink="soft">{`${l.sets} × ${l.low} · ${kgText(f.s.kg[i], l.each)}`}</T></Box>)}
      <Box mt={20} g={8}><T kind="head">Before the first set</T><T ink="soft">{WORDS.why}</T>
        <Chips label="Parts of your warm-up">{all.map((p) => <Chip key={p.key} id={`plan-${p.key}`} many label={PARTS[p.key].name} on={!left.includes(p.key)} onPress={() => turn(p.key)} />)}</Chips>
      </Box>
    </Scroll>
  );
}
const ASKS = [
  { ask: 'Do I have to warm up?', say: `No. ${WORDS.why} Any part can go with one tap.` },
  { ask: 'I only have a few minutes', say: 'Then keep the easy squats and the lighter sets. I’ve taken the rest out for today.', short: true },
  { ask: 'Does it stop me getting sore?', say: WORDS.mixed },
] as const;
function Coach({ f }: { f: Any }) {
  const [talk, setTalk] = useState<{ me: string; say: string; short?: boolean }[]>([]), [text, setText] = useState('');
  const ask = (me: string, say: string, short?: boolean) => { if (short) f.shorten(); setTalk((t) => [...t, { me, say, short }]); setText(''); };
  const send = () => { const me = text.trim(); if (!me) return; ask(me, /pain|hurt|sharp|dizz|chest/i.test(me) ? 'If it is new or sharp, stop here and see someone about it. I can keep what you did so far.' : 'This sample can only answer the questions above. In the app, Coach answers this one too.'); };
  return (
    <Box fill={1}>
      <Scroll keyed={String(talk.length)}>
        <Box pt={8} mb={14}><Title>Make it fit your day.</Title></Box>
        <Box g={12}>{talk.map((t, i) => <Box key={i} g={8}><Box self="flex-end" bg="tint" r={20} px={16} py={10}><T>{t.me}</T></Box><Rise><T>{t.say}</T>{t.short && f.undo && i === talk.length - 1 ? <Say id="undo" label="Undo" icon="undo-2" onPress={f.undo} /> : null}</Rise></Box>)}</Box>
      </Scroll>
      <Foot flush><Box g={8}><Chips>{ASKS.map((a, i) => <Chip key={a.ask} id={`ask-${i}`} act label={a.ask} onPress={() => ask(a.ask, a.say, 'short' in a)} />)}</Chips><Box row g={8}><Field id="coach-text" value={text} onChange={setText} hint="Ask Coach" label="Ask Coach" onDone={send} /><RoundTap id="coach-send" icon="send" label="Send" onPress={send} /></Box></Box></Foot>
    </Box>
  );
}
function Progress({ f }: { f: Any }) {
  return (
    <Scroll>
      <Box pt={8} mb={8}><Title>Your last visits</Title></Box>
      {[...VISITS].reverse().map((v, i) => <Box key={v.day} py={8}><T kind="name">{v.day}</T><T ink="soft" tab>{`${REAL_SETS} sets${f.s.keepMinutes || i ? `. ${v.min} min before the first one` : ''}`}</T></Box>)}
      <Box mt={12}><T kind="small" ink="soft">{WORDS.lights}</T></Box>
      <Credit />
    </Scroll>
  );
}
function DoneToday({ f }: { f: Any }) {
  return (
    <Scroll>
      <Box pt={8} g={2}><T ink="soft">{f.s.day}</T><Title>Done for today.</Title></Box>
      <Box mt={8}><T>{`${DAY}, ${progressOf(f.s.log)}. Tomorrow is for resting.`}</T></Box>
      <Figure move="chair-stand" name="Standing" high={280} button={false} />
      <Box bg="calm" r={24} p={18} g={6} mt={8}><T kind="head">{`${f.s.day === 'Tuesday' ? 'Friday' : 'Tuesday'} is the same day again`}</T><T>{f.s.left.length ? `It starts the way you like it, without the ${list(f.s.left.map((id: PartId) => PARTS[id].name.toLowerCase()))}.` : 'It starts with every part in.'}</T><Say id="later" label={`Go to ${f.s.day === 'Tuesday' ? 'Friday' : 'Tuesday'}`} after="arrow-right" onPress={f.later} /></Box>
      <Credit />
    </Scroll>
  );
}

/* ---------------- the sets ---------------- */
const REST = 90;
function Stepper({ value, unit, name, onLess, onMore, id }: { value: number; unit: string; name: string; onLess: () => void; onMore: () => void; id: string }) {
  return <Box row ends fill={1}><RoundTap id={`${id}-less`} icon="minus" label={`Less: ${name}`} onPress={onLess} /><Box items="center" shrink label={`${value} ${unit}`} live><T kind="title" tab numberOfLines={1}>{String(value)}</T><T kind="tab" ink="soft" numberOfLines={1}>{unit}</T></Box><RoundTap id={`${id}-more`} icon="plus" label={`More: ${name}`} onPress={onMore} /></Box>;
}
/** The person on the calm stage and, under it, the panel with the words and controls. */
export function Stage({ children, over, figure, above, lower }: { children: ReactNode; /** Leaves room above the person, for a line of words or for as much as it says. */ lower?: boolean | number; /** On top of the stage. */ over?: ReactNode; figure: ReactNode; /** Over everything. */ above?: ReactNode }) {
  return <Screen bg="calm"><Box fill={1}><Box high={lower === true ? 84 : lower || 40} /><Box fill={1}>{figure}</Box>{over ? <Box cover>{over}</Box> : null}</Box><Panel>{children}</Panel>{above}</Screen>;
}
export function Panel({ children }: { children: ReactNode }) {
  const { c } = useTheme(), bottom = useSafeBottom();
  return <View style={[boxStyle({ bg: 'paper', px: 20, pt: 16 }, c), { borderTopLeftRadius: layout.panel, borderTopRightRadius: layout.panel, paddingBottom: bottom }]}>{children}</View>;
}
/** Name, one line of help, the steps, reps, weight, button: always in these places, for a set without a bar, a lighter one or a real one. */
export function SetPanel({ title, state, counts, sub, strip, reps, repsUnit = 'reps', onReps, kg, unit = 'kg', onKg, button, onPress, tick }: { title: string; state: string; counts?: boolean; sub: ReactNode; strip?: ReactNode; reps: number; repsUnit?: string; onReps: (by: number) => void; kg: number; unit?: string; onKg?: (by: number) => void; button: string; onPress: () => void; tick?: boolean }) {
  const roomy = useRoomy();
  return (
    <>
      <Box row ends base g={8} wrap={roomy}><Box shrink><Title>{title}</Title></Box><T ink={counts ? 'accent' : 'soft'} strong tab>{state}</T></Box>
      <Box tall={48} row mt={2}>{typeof sub === 'string' ? <Box shrink><T ink="soft">{sub}</T></Box> : sub}</Box>
      {strip}
      <Box row={!roomy} g={roomy ? 12 : 24} mt={14} mb={14}>
        <Stepper id="reps" value={reps} unit={repsUnit} name={repsUnit} onLess={() => onReps(-1)} onMore={() => onReps(1)} />
        {onKg ? <Stepper id="kg" value={kg} unit={unit} name="working weight" onLess={() => onKg(-1)} onMore={() => onKg(1)} /> : <Box fill={1} mid label="No weight"><T kind="title" ink="soft">0</T><T kind="tab" ink="soft">no weight</T></Box>}
      </Box>
      <Button id="log" label={button} icon={tick ? 'check' : undefined} onPress={onPress} />
    </>
  );
}
export function StageTop({ f, tag, onPause }: { f: Any; tag: string; onPause: () => void }) {
  return <Box row ends px={12}><RoundTap id="pause" icon="pause" label="Pause" bg="card" onPress={onPause} /><T kind="small" ink="soft" tab>{tag}</T><Tap id="hurts" onPress={f.hurts} mid px={8}><T kind="small" strong>It hurts</T></Tap></Box>;
}
/** One set at a time, the lighter ones first. A version may add its own thing on the stage, its own strip, or a movement for the rest. */
export function LiftScreen({ f, aside, asks, strip, resting }: { f: Any; aside?: ReactNode; /** The version's own thing is a question, so the person steps back for it. */ asks?: boolean; strip?: ReactNode; resting?: { file: MoveFile; name: string } | null }) {
  const { s, steps, now } = f, l = LIFTS[s.lift], [menu, setMenu] = useState(false), [again, setAgain] = useState(false), roomy = useRoomy(), short = useShort();
  const rest = useCountdown(REST, s.resting, `${s.lift}-${s.step}-${s.log.length}`); if (!now) return null;
  const lights = steps.filter((x) => x.light), last = lights[lights.length - 1], sets = steps.length - lights.length, over = s.away !== null, kg = again && last ? last.kg : now.kg, light = again || now.light;
  const from = s.step ? steps[s.step - 1].kg : 20, plates = !l.each && kg > from ? platesBetween(from, kg) : [], opens = s.resting && s.step === 0, show = s.resting && resting ? resting : { file: l.file, name: l.name };
  const sub = s.resting ? (opens ? 'Up next. Take your time getting there.' : 'Breathe. Start when you like.') : plates.length ? `Add ${plates.join(' + ')} kg each side.` : light && kg === 20 ? 'Just the bar. Easy and slow.' : l.cue;
  const press = () => { if (again) { f.put({ log: [...s.log, { lift: s.lift, kg, reps: s.reps, light: true }], reps: now.reps, away: null }); setAgain(false); } else if (s.resting) f.ready(); else f.logSet(); };
  const chips = <Side label="Sets" g={8} at={s.step} each={64}>{steps.map((x, i) => <Tap key={i} id={`step-${i}`} role="tab" on={i === s.step} label={`${x.light ? 'Lighter set' : `Set ${x.n}`}, ${x.kg} kilos${i < s.step ? ', done or passed' : ''}`} onPress={() => (i > s.step ? f.jump(i) : undefined)} mid wide={64} tall={54} r={18} bg={i === s.step ? 'ink' : x.light ? 'paper' : 'tint'} ring={i === s.step ? 'ink' : x.light ? 'line' : 'tint'}>{i < s.step ? <Glyph name="check" ink="accent" small /> : <T strong tab ink={i === s.step ? 'paper' : 'ink'}>{x.kg}</T>}<T kind="tab" ink={i === s.step ? 'paper' : 'soft'}>{x.light ? 'light' : `set ${x.n}`}</T></Tap>)}</Side>;
  return (
    <Stage lower={roomy ? undefined : (s.resting && resting) || (over && !again) ? 238 : asks ? 150 : true} above={menu ? <Menu f={f} onClose={() => setMenu(false)} /> : null} figure={<Figure key={show.file} empty={kg === 20 && !l.each} move={show.file} name={show.name} on="calm" fill={1} loop={s.resting && !!resting} />} over={(
      <>
        <StageTop f={f} tag={`Exercise ${s.order.indexOf(s.lift) + 1} of ${LIFTS.length}`} onPause={() => setMenu(true)} />
        <Box px={20} pt={8} fill={1} g={8}>
          {s.resting ? <Rise><Box row base g={8} label={`Rest, ${mmss(rest)} left`}><T kind="title" tab>{mmss(rest)}</T><T ink="soft">rest</T></Box></Rise> : null}
          {over && !again ? <Rise><Box bg="card" r={22} p={16} g={8}><T strong>{`${s.away} minutes since your last set.`}</T><T>One lighter set before you go on?</T><Box row wrap g={8}>{last ? <Chip act id="again" label={`Yes, ${last.kg} kg`} onPress={() => { setAgain(true); f.put({ away: null, reps: last.reps, resting: false }); }} /> : null}<Chip act id="go-on" label="No, go on" onPress={f.ready} /></Box></Box></Rise> : aside}
        </Box>
      </>
    )}>
      <SetPanel title={l.name} state={again ? 'Lighter again' : light ? 'Lighter set' : `Set ${now.n} of ${sets}`} counts={!light} sub={s.note ? <Changed text={s.note} onUndo={f.undo} /> : (short || roomy) && now.light && !s.resting ? <Box row ends fill={1} g={8}><Box shrink><T ink="soft">{sub}</T></Box><Say id="skip-light" label="Skip" spoken="Skip this lighter set" onPress={() => f.jump(s.step + 1)} /></Box> : sub} strip={short || roomy ? null : strip ?? chips}
        reps={s.reps} onReps={f.count} kg={kg} unit={l.each ? 'kg each' : 'kg'} onKg={f.weigh} tick={!s.resting} button={again ? 'Done' : s.resting ? (opens ? `Go to the ${l.short.toLowerCase()}` : 'I’m ready') : light ? 'Done' : 'Log set'} onPress={press} />
    </Stage>
  );
}
export function Menu({ f, onClose }: { f: Any; onClose: () => void }) {
  return (
    <Box cover><Sheet title={`Paused. ${progressOf(f.s.log)} logged`} onClose={onClose}>
      <Button id="keep-going" label="Keep going" onPress={onClose} />
      <Button id="end-now" quiet label="Finish here" onPress={() => { onClose(); f.finish(); }} />
      <Say id="menu-hurts" mid ink="ink" label="Something hurts" onPress={() => { onClose(); f.hurts(); }} />
    </Sheet></Box>
  );
}

/* ---------------- stopping ---------------- */
export function Pain({ f }: { f: Any }) {
  const did = f.s.log.length > 0;
  return (
    <Screen bg="care">
      <Bar onBack={() => f.go(f.s.pain)} />
      <Scroll mid>
        <T kind="title" ink="careInk" accessibilityRole="header">Stop here for today.</T>
        <Box mt={12} g={12}>
          <T>New or sharp pain isn’t something to warm up through. Please see a doctor or a physiotherapist about it before you train that part again.</T>
          <T strong>If you have chest pain, feel faint or can’t catch your breath, call your local emergency number now.</T>
          <T>{did ? 'Your sets so far are kept.' : 'Nothing is logged, and your plan waits.'}</T>
        </Box>
      </Scroll>
      <Foot><Button id="pain-end" bare label={did ? 'Save and stop' : 'Stop for today'} onPress={() => (did ? f.save() : f.put({ stage: 'home', note: null }))} /><Say id="pain-back" mid ink="careInk" label="It was only stiffness, go back" onPress={() => f.go(f.s.pain)} /></Foot>
    </Screen>
  );
}

/* ---------------- finishing ---------------- */
/** Save is always there. The wind-down stands above it and can be ignored. */
export function End({ f, children, title }: { f: Any; children?: ReactNode; title?: string }) {
  const n = realSets(f.s.log), all = n >= REAL_SETS;
  return (
    <Screen>
      <Bar />
      <Scroll>
        <Title>{all ? title ?? 'That’s every set.' : n ? `${n} ${n === 1 ? 'set' : 'sets'} done.` : 'Finished early.'}</Title>
        <Box mt={6} mb={20}><T ink="soft">{all ? DAY : 'It counts just as much. The rest can wait.'}</T></Box>
        {children}
      </Scroll>
      <Foot><Button id="save" icon="check" label="Save workout" onPress={f.save} /></Foot>
    </Screen>
  );
}
/** What this person keeps or leaves, said out loud and easy to change. */
export function Memory({ f }: { f: Any }) {
  const [said, say] = useState<string | null>(null), items = f.s.items as Any['s']['items'], left: PartId[] = f.s.left, name = (id: PartId) => PARTS[id].name.toLowerCase();
  const gone = items.filter((i) => i.state === 'off' && !left.includes(i.key)).map((i) => i.key), changed = items.filter((i) => i.key !== i.id);
  if (said) return <Changed text={said} onUndo={f.undo ? () => { f.undo?.(); say(null); } : null} />;
  if (gone.length) return <Box g={8}><T>{`You left out the ${list(gone.map(name))} today.`}</T><Chips><Chip act id="mem-out" label="Same next time" onPress={() => { f.put({ left: [...left, ...gone] }, 'Remembered.'); say('Next time starts without it.'); }} /><Chip act id="mem-in" label="Just today" onPress={() => say('Only today, then.')} /></Chips></Box>;
  if (changed.length) return <T>{`Next time offers the ${name(changed[0].id)} first, since you chose it over the ${name(changed[0].key)}.`}</T>;
  if (left.length) return <Box><T>{`The ${list(left.map(name))} stays left out. You skipped it three visits in a row.`}</T><Say id="mem-back" label="Put it back in" onPress={() => { f.put({ left: [] }, 'Back in.'); say('It’s back from next time.'); }} /></Box>;
  return <T>Next time starts the same way.</T>;
}
export function Saved({ f, children }: { f: Any; children?: ReactNode }) {
  const { log, warmed, keepMinutes } = f.s, n = realSets(log), light = log.length - n, min = Math.max(1, Math.round(warmed / 60));
  return (
    <Screen>
      <Bar />
      <Scroll>
        <Box row g={12} mb={4}><Tick on /><Title>Saved</Title></Box>
        <Box row base g={8} mt={8}><T kind="figure" tab>{String(n)}</T><T kind="head">{n === 1 ? 'set that counts' : 'sets that count'}</T></Box>
        <Box g={14} mt={12}>
          {light ? <Box><T strong>{`${light} lighter ${light === 1 ? 'set' : 'sets'}`}</T><T ink="soft">{WORDS.lights}</T></Box> : null}
          {warmed ? <Switch id="keep-minutes" label={`${min} min of getting ready`} line={keepMinutes ? WORDS.minutes : 'Not kept.'} on={keepMinutes} onPress={() => f.put({ keepMinutes: !keepMinutes })} /> : <T ink="soft">No warm-up, so none is noted.</T>}
          <Box bg="calm" r={24} p={18} g={6}><T kind="head">Next time</T>{children ?? <Memory f={f} />}</Box>
        </Box>
      </Scroll>
      <Foot><Button id="done" label="Done" onPress={() => f.go('home', { tab: 'today', note: null })} /></Foot>
    </Screen>
  );
}

/** One version: its own page and warm-up, and its own ending, between the screens everyone shares. */
export function Stages({ f, home, prep, lift, end, saved }: { f: Any; home: ReactNode; prep?: ReactNode; lift?: ReactNode; end?: ReactNode; saved?: ReactNode }) {
  const at: Record<StageName, ReactNode> = { home, prep: prep ?? home, lift: lift ?? <LiftScreen f={f} />, end: end ?? <End f={f} />, saved: saved ?? <Saved f={f} />, pain: <Pain f={f} /> };
  return <>{at[f.s.stage as StageName]}</>;
}
