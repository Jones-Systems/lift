// 7. Refined: before, during, last two. A coach talks while you get into place, keeps quiet while you lift, and speaks up at
// the end. Each cue belongs to one of those moments. Getting into place works like a cockpit checklist: one line, then it waits
// for you to be ready.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AddCue, Before, Btn, Changed, Chip, g, IconBtn, itemOf, Line, MusicRow, OutputRow, SetFrame, SetTop, SoundNote, Switch, T, useEnv, useLook, VoiceButton, Words, type VersionProps } from './kit';
import { lasts, moveOf, MOVES, REP, rounds, secondsWord, speedWord, spoken, timesWord, type Cue, type Item, type MoveId, type Note, type Pace, type State } from './model';
import { from, useSession, type Session } from './session';
import { sp, z } from './tokens';

type Moment = 'before' | 'during' | 'last';
const MOMENTS: readonly { id: Moment; name: string; says: string; short: string }[] = [
  { id: 'before', name: 'Getting into place', says: 'One at a time. It waits until you are ready', short: 'Into place' },
  { id: 'during', name: 'While you lift', says: 'With long quiets between', short: 'Lifting' },
  { id: 'last', name: 'Your last two reps', says: 'Closer together', short: 'Last two' },
];
type Plan = Readonly<Record<string, Moment>>;
/** Where each sample cue starts out. A cue someone adds joins the ones for getting into place. */
const PLAN: Plan = { s1: 'before', s2: 'before', s4: 'during', s3: 'last', b1: 'before', b3: 'before', b2: 'during', r2: 'before', r1: 'during', r3: 'last' };
/** A breath after each line for getting into place, in milliseconds, before it waits for an answer. */
const BREATH = 400;
const momentOf = (plan: Plan, c: Cue): Moment => plan[c.id] ?? 'before';
const cuesIn = (s: State, move: MoveId, plan: Plan, moment: Moment): readonly Cue[] => s.cues[move].filter((c) => c.on && momentOf(plan, c) === moment);
/** What is said while lifting: the cues for that, then quiet until about two reps are left, then the last ones. */
function lifting(s: State, move: MoveId, plan: Plan, pace: Pace): Item[] {
  const during = rounds(cuesIn(s, move, plan, 'during'), pace), last = rounds(cuesIn(s, move, plan, 'last'), { ...pace, wait: Math.min(2, pace.wait) }).map((it) => ({ ...it, key: `last-${it.key}` }));
  const until = (MOVES.find((m) => m.id === move)!.reps - 2) * REP * 1000, first: Item[] = [{ key: 'breath', id: 'quiet', text: '', speed: 1, wait: 1500 }, ...during];
  if (!last.length) return during.length ? first : [];
  return [...first.slice(0, -1), { ...first[first.length - 1], wait: Math.max(pace.wait * 1000, until - lasts(first)) }, ...last];
}
const GENTLE: Pace = { speed: 0.95, wait: 8, times: 2 };
const base = from({ all: GENTLE });
const OPEN = {
  find: base, plan: from({ ...base, on: true }), set: from({ ...base, on: true, stage: 'going' }), rest: from({ ...base, on: true, stage: 'rest', set: 2, log: [{ move: 0, set: 1, reps: 10, kg: 40 }] }),
  out: from({ ...base, on: true, stage: 'going', set: 2, sound: 'out' }), silent: from({ ...base, on: true, stage: 'going', sound: 'screen' }), later: from({ ...base, on: true, own: { 'back-squat': { speed: 0.8, wait: 12, times: 1 } } }),
} as const;

export default function V7({ start }: VersionProps) {
  const own = useSession(OPEN[start as keyof typeof OPEN] ?? OPEN.find, { items: null }), { s, act, r, id, pace } = own, [page, setPage] = useState<'before' | 'set'>(['set', 'rest', 'out', 'silent'].includes(start) ? 'set' : 'before'), [plan, setPlan] = useState<Plan>(PLAN), [back, setBack] = useState<{ plan: Plan; note: Note } | null>(null);
  /** How many lines for getting into place are done. Null: nothing has been read in this set. */
  const [step, setStep] = useState<number | null>(null), latest = useRef({ s, plan, pace }); latest.current = { s, plan, pace };
  const lines = (move: MoveId) => cuesIn(latest.current.s, move, latest.current.plan, 'before'), lift = (move: MoveId) => lifting(latest.current.s, move, latest.current.plan, latest.current.pace);
  /** Reads one line for getting into place, or, when those are done, goes on with the lifting. */
  const say = (n: number) => {
    const move = moveOf(latest.current.s).id; setStep(n);
    if (n < lines(move).length) r.start(() => { const c = lines(move)[n]; return c ? [itemOf(c, latest.current.pace.speed, BREATH)] : []; }); else r.start(() => lift(move));
  };
  const lastNow = () => { const at = lift(id).findIndex((it) => it.key.startsWith('last-')); if (at >= 0) r.start(() => lift(id), { at }); };
  const x: Session = {
    ...own, speaks: s.on && spoken(s) && s.stage !== 'over',
    turn: (on) => { own.turn(on); if (on && s.stage === 'going' && s.sound !== 'out') say(0); },
    begin: () => { own.begin(); setStep(null); if (s.on && s.stage !== 'over' && s.sound !== 'out') say(0); },
    choose: (sound) => { own.choose(sound); if (s.on && s.stage === 'going') say(step ?? 0); },
    log: () => { own.log(); setStep(null); },
  };
  const put = (cue: Cue, moment: Moment) => { setBack({ plan, note: { at: 'plan', text: `“${cue.text}” moved.` } }); setPlan({ ...plan, [cue.id]: moment }); r.sample([itemOf(cue, pace.speed)]); }, undo = () => { if (back) { setPlan(back.plan); setBack(null); } };
  const editor = <Moments x={x} plan={plan} onPut={put} note={back?.note ?? null} onUndo={undo} onHush={() => setBack(null)} />;
  if (page === 'before') {
    return (
      <Before session={x} onStart={() => { r.stop(); setPage('set'); x.begin(); }}>
        <Switch label="Talk me through my sets" note="As you get into place, a little while you lift, and on your last two reps." on={s.on} onPress={() => x.turn(!s.on)} testID="msc-on" style={g.t4} />
        <View style={[g.wrap, g.t3]} accessibilityRole="radiogroup" accessibilityLabel="Which exercise">{MOVES.map((m) => <Chip key={m.id} choice label={m.name} selected={m.id === id} onPress={() => { r.stop(); setBack(null); act({ type: 'visit', move: m.id }); }} testID={`msc-for-${m.id}`} />)}</View>
        {editor}
      </Before>
    );
  }
  return (
    <SetFrame session={x} top={<SetTop session={x} onLeave={() => setPage('before')}><VoiceButton session={x} /></SetTop>}>
      {s.stage !== 'going' ? <View style={g.t2}><T r="title" header>{s.stage === 'over' ? 'That was the last set' : `Next: ${moveOf(s).name.toLowerCase()}`}</T>{editor}</View> : <Going x={x} step={step} place={cuesIn(s, id, plan, 'before')} plan={plan} onSay={say} onLast={lastNow} />}
    </SetFrame>
  );
}

/** What is being said, and which moment of the set this is. */
function Going({ x, step, place, plan, onSay, onLast }: { x: Session; step: number | null; place: readonly Cue[]; plan: Plan; onSay: (n: number) => void; onLast: () => void }) {
  const { large } = useEnv(), { s, r, id } = x, begun = step !== null && s.on && s.sound !== 'out', at = step ?? 0, settling = at < place.length, now = r.now && !r.now.preview ? r.now : null, ending = !!now?.item.key.startsWith('last-'), heard = useRef('');
  useEffect(() => { heard.current = ''; }, [id, s.set, settling]);
  if (now?.item.text && !settling) heard.current = now.item.text;
  const during = cuesIn(s, id, plan, 'during'), last = cuesIn(s, id, plan, 'last'), text = settling ? place[at].text : heard.current || during[0]?.text || last[0]?.text || 'Quiet for this part', saying = now?.phase === 'say' && !!now.item.text;
  const over = begun && !settling && !r.running, moment: Moment = settling ? 'before' : ending ? 'last' : 'during';
  const doing = !s.on ? 'Not read aloud' : s.sound === 'out' ? 'Waiting. Nothing is being read' : !begun ? 'Ready when you are' : over ? 'Finished for this set' : settling ? `${at + 1} of ${place.length} · ${saying ? 'reading now' : 'waiting for you'}` : saying ? 'Reading now' : ending ? 'About two reps left' : 'Quiet while you lift';
  return (
    <>
      {large && s.sound === 'out' ? null : <Steps now={begun && !over ? moment : null} />}
      <View style={g.middle}>
        <T r="small" soft testID="msc-doing">{doing}</T>
        <Words now={now?.item.text === text ? now : null} text={text} style={g.t2} testID="msc-cue" />
        {settling && s.sound !== 'out' && place[at + 1] ? <T r="head" soft style={g.t4}>{`Then: ${place[at + 1].text}`}</T> : null}
        <SoundNote session={x} style={g.t4} />
      </View>
      {!s.on || s.sound === 'out' ? null : !begun || over ? <Chip icon="play" label={over ? 'Read them again' : 'Read them now'} onPress={() => onSay(0)} style={[g.self, g.t3]} testID="msc-reread" />
        : settling ? <View style={[g.row, g.t3]}><IconBtn icon="rotate-ccw" label="Say that again" onPress={() => onSay(at)} testID="msc-again" /><Btn quiet icon="check" label={at + 1 < place.length ? 'Ready, next' : 'Ready to lift'} onPress={() => onSay(at + 1)} style={g.fill} testID="msc-ready" /></View>
        : <View style={[g.row, g.t3]}><IconBtn icon="rotate-ccw" label="Say that again" onPress={r.again} testID="msc-again" />{last.length && !ending ? <Btn quiet label="I’m on my last two" onPress={onLast} style={g.fill} testID="msc-last" /> : null}</View>}
    </>
  );
}
/** The three moments of a set, with the one it is in. */
function Steps({ now }: { now: Moment | null }) {
  const look = useLook(), at = MOMENTS.findIndex((m) => m.id === now);
  return <View style={[st.steps, g.t2]} accessible accessibilityLabel={now ? `Now: ${MOMENTS[at].name}` : 'Three moments: getting into place, while you lift, your last two reps'}>{MOMENTS.map((m, i) => <View key={m.id} style={g.fill}><View style={[st.bar, { backgroundColor: i <= at ? look.accent : look.line }]} /><T r="small" soft={i !== at} bold={i === at} style={g.t1}>{m.short}</T></View>)}</View>;
}

/** The cues of one exercise under the moment they are said in. A tap says one and opens where else it could go. */
function Moments({ x, plan, onPut, note, onUndo, onHush }: { x: Session; plan: Plan; onPut: (cue: Cue, moment: Moment) => void; note: Note | null; onUndo: () => void; onHush: () => void }) {
  const { s, act, id, pace, r } = x, look = useLook(), [open, setOpen] = useState<string | null>(null), list = s.cues[id], out = list.filter((c) => !c.on);
  const line = (c: Cue) => (
    <View key={c.id}>
      <Pressable testID={`msc-cue-${c.id}`} accessibilityRole="button" accessibilityState={{ expanded: open === c.id }} onPress={() => { setOpen(open === c.id ? null : c.id); if (open !== c.id) r.sample([itemOf(c, pace.speed)]); }} style={({ pressed }) => [st.cue, pressed && g.pressed]}>
        <View style={g.fill}><Words r="head" now={r.now?.item.id === c.id ? r.now : null} text={c.text} /></View>{c.mine ? <T r="small" soft>Yours</T> : null}
      </Pressable>
      {open === c.id ? (
        <View style={st.where} accessibilityRole="radiogroup" accessibilityLabel={`When to say: ${c.text}`}>
          {MOMENTS.map((m) => <Chip key={m.id} choice label={m.short} selected={c.on && momentOf(plan, c) === m.id} onPress={() => { if (!c.on) act({ type: 'cue', move: id, id: c.id, patch: { on: true } }); onPut(c, m.id); setOpen(null); }} testID={`msc-to-${m.id}`} />)}
          {c.on ? <Chip label="Leave it out" onPress={() => { onHush(); act({ type: 'cue', move: id, id: c.id, patch: { on: false }, note: { at: 'plan', text: `“${c.text}” is left out.` } }); setOpen(null); }} testID="msc-leave-out" /> : null}
          {list.findIndex((y) => y.id === c.id) > 0 ? <Chip label="Say it earlier" onPress={() => { onHush(); act({ type: 'shift', move: id, id: c.id, by: -1, note: { at: 'plan', text: `“${c.text}” is said earlier.` } }); }} testID="msc-earlier" /> : null}
        </View>
      ) : null}
    </View>
  );
  return (
    <View style={g.t3}>
      <Changed note={s.note?.at === 'plan' ? s.note : note} onUndo={() => { if (s.note?.at === 'plan') act({ type: 'undo' }); else onUndo(); }} style={st.above} />
      {MOMENTS.map((m) => { const mine = list.filter((c) => c.on && momentOf(plan, c) === m.id); return <View key={m.id} style={[st.moment, { borderLeftColor: mine.length ? look.accent : look.line }]}><T r="strong">{m.name}</T><T r="small" soft>{mine.length ? m.says : 'Quiet'}</T>{mine.map(line)}</View>; })}
      {out.length ? <View style={[st.moment, { borderLeftColor: look.line }]}><T r="strong" soft>Left out</T>{out.map(line)}</View> : null}
      <AddCue label="Add a cue of your own" onAdd={(text) => { onHush(); act({ type: 'add', move: id, text, note: { at: 'plan', text: `Added “${text}”.` } }); }} />
      <Voice x={x} /><MusicRow session={x} /><OutputRow session={x} />
    </View>
  );
}
const Group = ({ label, children }: { label: string; children: ReactNode }) => <View><T r="small" soft>{label}</T><View style={[g.wrap, g.t1]} accessibilityRole="radiogroup" accessibilityLabel={label}>{children}</View></View>;
function Voice({ x }: { x: Session }) {
  const { s, act, id, pace } = x, [open, setOpen] = useState(false), own = !!s.own[id], to = own ? id : null, name = moveOf(s).name, word = speedWord(pace.speed);
  const set = (patch: Partial<Pace>, text: string, many: number) => { act({ type: 'pace', move: to, patch, note: { at: 'voice', text } }); x.hear({ ...pace, ...patch }, many); };
  return (
    <View>
      <Line label="How they are said" value={`${word[0].toUpperCase()}${word.slice(1)}, ${secondsWord(pace.wait)} of quiet, ${timesWord(pace.times)}${own ? `. Only ${name.toLowerCase()}` : ''}`} open={open} onPress={() => setOpen(!open)} testID="msc-how" />
      {open ? (
        <View style={g.g3}>
          <Group label="Speed">{([[0.8, 'Slow'], [0.95, 'Calm'], [1.15, 'Quick']] as const).map(([n, label]) => <Chip key={n} choice label={label} selected={pace.speed === n} onPress={() => set({ speed: n }, `Said ${speedWord(n)}.`, 1)} testID={`msc-speed-${n}`} />)}</Group>
          <Group label="Quiet while you lift">{[5, 8, 12].map((n) => <Chip key={n} choice label={secondsWord(n)} selected={pace.wait === n} onPress={() => set({ wait: n }, `${secondsWord(n)} of quiet between cues.`, 2)} testID={`msc-wait-${n}`} />)}</Group>
          <Group label="While you lift, say each one">{[1, 2, 3].map((n) => <Chip key={n} choice label={timesWord(n)} selected={pace.times === n} onPress={() => set({ times: n }, `Each cue is said ${timesWord(n)}.`, 1)} testID={`msc-times-${n}`} />)}</Group>
          <Chip label={own ? 'Same as every exercise' : `Only for ${name.toLowerCase()}`} onPress={() => act(own ? { type: 'same', move: id, note: { at: 'voice', text: `${name} is said like the others.` } } : { type: 'pace', move: id, patch: {}, note: { at: 'voice', text: `Changes here are for ${name.toLowerCase()} only.` } })} style={g.self} testID="msc-scope" />
        </View>
      ) : null}
      <Changed note={s.note} at="voice" onUndo={() => act({ type: 'undo' })} style={g.t2} />
    </View>
  );
}
const st = StyleSheet.create({
  steps: { flexDirection: 'row', gap: sp(2) }, bar: { height: z.quietLine, borderRadius: z.round }, moment: { borderLeftWidth: z.ring, paddingLeft: sp(4), marginBottom: sp(4) }, above: { marginBottom: sp(4) },
  cue: { minHeight: z.target, paddingVertical: sp(1.5), flexDirection: 'row', alignItems: 'center', gap: sp(3) }, where: { flexDirection: 'row', flexWrap: 'wrap', gap: sp(2), paddingBottom: sp(3) },
});
