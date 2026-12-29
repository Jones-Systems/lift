// 1. Standard: one sentence. The goal is a sentence at the top of Today. Form underlines the words it can train, and whether
// it is getting closer is read from the person's own later sentences. One goal, no date, no score.
import { useState } from 'react';
import { CoachTab, DateLine, PlanTab, ProgressTab, TodaysWorkout, WorkoutTab } from './app';
import { change, GOAL_LIST, GOALS, MOVES, movesIn, understand, useKept, worrying, type MoveId, type VersionProps } from './data';
import { k } from './tokens';
import { Appear, Btn, Changed, Chip, Chips, Col, Field, Hair, Page, Pic, Private, Row, SeeSomeone, Sideways, T, Tap, useLook, type TabId } from './ui';

type Told = { when: string; words: string };
type Kept = { goal: string; extra: MoveId[]; told: Told[]; status: 'none' | 'on' | 'away' | 'ordinary' };
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const TOLD: Told[] = [
  { when: '11 January', words: 'I stop on both landings and my fingers give out before my legs do.' },
  { when: '31 January', words: 'Still two stops. The second one is shorter.' },
  { when: '14 February', words: 'One stop, on the second landing, to swap hands.' },
];
const seed = (start: VersionProps['start']): Kept => {
  const base: Kept = { goal: low(GOALS.stairs.words), extra: [], told: TOLD, status: 'on' };
  if (start === 'none') return { goal: '', extra: [], told: [], status: 'none' };
  if (start === 'new') return { ...base, told: [TOLD[0]] };
  if (start === 'hard') return { ...base, told: [...TOLD, { when: 'Sunday', words: 'Two stops again. It felt harder than last time.' }] };
  return { ...base, status: start === 'paused' ? 'away' : start === 'done' ? 'ordinary' : 'on' };
};
const CLOSEST: [string, MoveId][] = [['Getting down and up', 'squat'], ['Carrying', 'carry'], ['Picking things up', 'deadlift'], ['Reaching up', 'press'], ['Being on my feet', 'calf']];

/** The sentence, word by word, so an underlined word is big enough to tap and still wraps like a sentence. */
function Sentence({ words, open, onOpen, voice = 'title' }: { words: string; open?: string | null; onOpen?: (hears: string) => void; voice?: 'title' | 'head' }) {
  const look = useLook();
  return (
    <Row wrap g={0} style={{ columnGap: voice === 'title' ? k.track + k.stroke : k.track }}>
      {understand(words).flatMap((h, i) => h.text.trim().split(/\s+/).filter(Boolean).map((w, j) => (h.hears && onOpen ? (
        <Tap key={`${i}-${j}`} onPress={() => onOpen(h.text)} open={open === h.text} label={j === 0 ? `${h.text}, what Form trains for this` : w} testID={j === 0 ? `sgl-word-${h.move ?? 'yours'}` : undefined}>
          <T v={voice} c="accent" style={{ borderBottomWidth: k.stroke, borderBottomColor: open === h.text ? look.accent : look.line }}>{w}</T>
        </Tap>
      ) : <Col key={`${i}-${j}`} minH={onOpen ? k.tap : undefined} style={{ justifyContent: 'center' }}><T v={voice} c={h.hears ? 'accent' : 'ink'} style={h.hears ? { borderBottomWidth: k.stroke, borderBottomColor: look.line } : null}>{w}</T></Col>)))}
    </Row>
  );
}
function Word({ text, goal }: { text: string; goal: string }) {
  const look = useLook(), h = understand(goal).find((x) => x.text === text); if (!h?.hears) return null;
  const m = h.move ? MOVES[h.move] : null;
  return (
    <Appear key={text}><Col g={6} p={16} r={look.radius} bg={look.panel} border={look.line}>
      <T v="strong">{h.hears}</T>
      {m && h.move ? <><T>{`${m.name}, ${m.days}. ${change(h.move)}.`}</T><T v="small" c="mute">{`What it leaves out: ${low(m.not)}`}</T></> : <T v="small" c="mute">No exercise stands for this, so Form asks you instead.</T>}
    </Col></Appear>
  );
}

export default function V1({ start }: VersionProps) {
  const look = useLook(), { s, change: set, undo, said, quiet } = useKept<Kept>(seed(start));
  const [tab, setTab] = useState<TabId>('today'), [view, setView] = useState<'home' | 'write' | 'tell' | 'read' | 'after'>('home'), [open, setOpen] = useState<string | null>(null), [menu, setMenu] = useState(false);
  const [draft, setDraft] = useState(''), [extra, setExtra] = useState<MoveId[]>([]), [step, setStep] = useState<'goal' | 'today'>('goal'), [now, setNow] = useState(''), [worry, setWorry] = useState(false);
  const last = s.told.at(-1), go = (v: typeof view) => { setMenu(false); setOpen(null); setView(v); }, leave = () => { go('home'); setTab('today'); setWorry(false); };
  const write = (words: string) => { setDraft(words); setExtra([]); setNow(''); setStep('goal'); setWorry(false); quiet(); go('write'); };

  if (view === 'write') {
    const moves = [...new Set([...movesIn(draft), ...extra])], enough = draft.trim().length > 7;
    const next = () => { if (worrying(draft) || worrying(now)) { setWorry(true); return; } if (step === 'goal') { setStep('today'); return; } set({ goal: low(draft.trim()), extra, told: [{ when: 'Today', words: now.trim() }], status: 'on' }, 'Your sentence is at the top of Today.'); leave(); };
    return (
      <Page back={() => (step === 'today' && !worry ? setStep('goal') : leave())} scrollKey={step} testID="sgl-write"
        foot={worry ? null : <Btn label={step === 'goal' ? 'Next' : 'Put it on Today'} disabled={step === 'goal' ? !enough || !moves.length : now.trim().length < 4} onPress={next} testID="sgl-next" />}>
        {worry ? <SeeSomeone onBack={() => { setWorry(false); if (worrying(now)) setNow(''); else setDraft(''); }} /> : step === 'goal' ? <>
          <T v="title" header>I’d like to…</T>
          <Field value={draft} onChange={setDraft} label="What you would like to do" placeholder="carry the shopping up two flights without stopping" big testID="sgl-goal-words" />
          {enough && movesIn(draft).length ? <Appear><Col g={8}><T v="small" c="mute">Form can train the underlined words</T><Sentence words={draft} voice="head" /><T v="small" c="mute">{`With ${moves.map((m) => MOVES[m].plain).join(', ')}, which are already in your plan.`}</T></Col></Appear>
            : enough ? <Appear><Col g={10}><T v="strong">Form doesn’t recognise this one. What is it closest to?</T><Chips>{CLOSEST.map(([label, m]) => <Chip key={m} many label={label} on={extra.includes(m)} onPress={() => setExtra(extra.includes(m) ? extra.filter((x) => x !== m) : [...extra, m])} />)}</Chips></Col></Appear>
              : <Col g={10}><T v="small" c="mute">Things people often write</T>{GOAL_LIST.slice(0, 4).map((g) => <Tap key={g.id} onPress={() => setDraft(low(g.words))} testID={`sgl-example-${g.id}`}><T c="accent">{low(g.words)}</T></Tap>)}</Col>}
        </> : <>
          <Sentence words={`I’d like to ${low(draft)}`} voice="head" />
          <T v="title" header>How does it go now?</T>
          <Field value={now} onChange={setNow} label="How it goes now" placeholder="I stop on both landings" big testID="sgl-now-words" />
          <T v="small" c="mute">Write it as you’d tell a friend. In two weeks Form shows you these words and asks if they’re still true.</T>
        </>}
      </Page>
    );
  }
  if (view === 'tell' && last) {
    const save = (words: string) => { if (worrying(words)) { setWorry(true); return; } set({ told: [...s.told.filter((x) => x.when !== 'Today'), { when: 'Today', words }] }, 'Your new words are in. The old ones are kept.'); setNow(''); leave(); };
    return (
      <Page back={leave} foot={worry ? null : <Btn label="Keep these words" disabled={now.trim().length < 4} onPress={() => save(now.trim())} testID="sgl-keep" />}>
        {worry ? <SeeSomeone onHold={() => { set({ status: 'away' }, 'Your sentence is put away. Nothing builds up.'); leave(); }} onBack={() => setWorry(false)} /> : <>
          <T v="small" c="mute">{`${last.when}, you wrote`}</T><T faded>{`“${last.words}”`}</T>
          <T v="title" header>And now?</T>
          <Field value={now} onChange={setNow} label="How it goes now" placeholder="Write over it, or start from these" big testID="sgl-now-words" />
          <Chips>{['It felt harder this time', 'I haven’t tried lately', last.words].map((x, i) => <Chip key={x} label={i === 2 ? 'Same as before' : x} onPress={() => setNow(x)} testID={`sgl-tell-${i}`} />)}</Chips>
          {/harder/i.test(now) ? <Appear><T v="small" c="mute">Harder is worth writing down too. If it stays that way, tell a doctor or physio.</T></Appear> : null}
        </>}
      </Page>
    );
  }
  if (view === 'read') return (
    <Page back={leave} right={<Tap onPress={() => go('tell')} px={8}><T v="small" c="accent">Write again</T></Tap>} testID="sgl-read">
      <T v="title" header>In your words</T>
      {s.told.map((x, i) => { const latest = i === s.told.length - 1; return <Appear key={x.when}><Col g={3} style={{ opacity: latest ? 1 : k.pressed + i * 0.08 }}><T v="small" c={latest ? 'accent' : 'mute'}>{x.when}</T><T v={latest ? 'head' : 'body'}>{x.words}</T></Col></Appear>; })}
      {s.told.length < 2 ? <T c="mute">One entry so far, so there is nothing to compare yet.</T> : null}
      <Hair my={4} />
      <T v="strong">Over the same weeks, in training</T>
      {[...new Set([...movesIn(s.goal), ...s.extra])].map((m) => <T key={m}>{`${MOVES[m].name}: ${change(m)}.`}</T>)}
      <T v="small" c="mute">That is what you lift. Only you can say whether real life got easier.</T>
    </Page>
  );
  if (view === 'after') return (
    <Page back={leave} foot={<><Btn label="Write the next one" onPress={() => write('')} testID="sgl-next-one" /><Btn kind="quiet" label="Leave it empty for now" onPress={() => { set({ goal: '', extra: [], told: [], status: 'none' }, 'Nothing on Today but today.'); leave(); }} /></>}>
      <T v="title" header>Just something you do now</T>
      <Sentence words={s.goal} voice="head" />
      {s.told[0] ? <Col g={3}><T v="small" c="mute">{s.told[0].when}</T><T>{s.told[0].words}</T></Col> : null}
      {last && s.told.length > 1 ? <Col g={3}><T v="small" c="accent">{last.when}</T><T v="head">{last.words}</T></Col> : null}
      <T c="mute">Your plan stays as it is. The exercises simply stop carrying this sentence.</T>
    </Page>
  );

  if (tab === 'plan') return <PlanTab onTab={setTab} extra={s.status === 'on' ? <T c="mute">{`The ${movesIn(s.goal).map((m) => MOVES[m].plain).join(' and the ')} are the ones your sentence leans on.`}</T> : null} />;
  if (tab === 'workout') return <WorkoutTab onTab={setTab} />;
  if (tab === 'coach') return <CoachTab onTab={setTab} />;
  if (tab === 'progress') return <ProgressTab onTab={setTab} under={s.status === 'on' ? <Btn kind="text" label="Read your own words from the start" onPress={() => go('read')} /> : null} />;
  return (
    <Page tab="today" onTab={setTab} testID="sgl-v1-today">
      <DateLine>{s.status === 'on' ? <Tap onPress={() => setMenu(!menu)} label="Change your sentence" open={menu} center w={k.tap} testID="sgl-menu"><Pic name="ellipsis" c={look.accent} /></Tap> : null}</DateLine>
      <Changed text={said} onUndo={undo} />
      {menu ? <Appear><Col g={0} px={16} py={6} r={look.radius} bg={look.soft}>
        <Btn kind="text" label="Change the wording" onPress={() => write(s.goal)} testID="sgl-reword" />
        <Btn kind="text" label="Put it away for a while" onPress={() => { setMenu(false); set({ status: 'away' }, 'Put away. Nothing builds up meanwhile.'); }} testID="sgl-away" />
        <Btn kind="text" label="It’s just something I do now" onPress={() => go('after')} testID="sgl-finish" />
      </Col></Appear> : null}
      {s.status === 'none' ? <>
        <Tap onPress={() => write('')} testID="sgl-start" label="Write what you would like to do"><T v="title">I’d like to<T v="title" c="mute"> …</T></T></Tap>
        <T c="mute">Finish the sentence with something from your own life. It stays here, and your training explains itself by it.</T>
        <Sideways g={8}>{GOAL_LIST.map((g) => <Chip key={g.id} label={low(g.short)} onPress={() => write(low(g.words))} testID={`sgl-start-${g.id}`} />)}</Sideways>
      </> : s.status === 'away' ? <Col g={8}>
        <T v="head" c="mute">{s.goal}</T><T c="mute">Put away. When you pick it up again, it starts from that day.</T>
        <Btn kind="quiet" label="Pick it up again" onPress={() => { set({ status: 'on', told: [...s.told] }, 'Back on Today, starting from now.'); }} testID="sgl-pick-up" />
      </Col> : <>
        <Col g={12}>
          <Sentence words={s.goal} open={open} onOpen={(h) => setOpen(open === h ? null : h)} />
          {open ? <Word text={open} goal={s.goal} /> : null}
        </Col>
        {last ? <Col g={6}>
          <T v="small" c="mute">{last.when === 'Today' ? 'Now, in your words' : `${last.when}, in your words`}</T>
          <T v="head">{last.words}</T>
          <Row g={8} wrap mt={6}>
            {last.when === 'Today' ? null : <><Chip label="Still true" onPress={() => set({ told: [...s.told, { when: 'Today', words: last.words }] }, 'Noted: still true today.')} testID="sgl-still" /><Chip label="It’s changed" onPress={() => { setNow(''); go('tell'); }} testID="sgl-changed" /></>}
            <Tap onPress={() => go('read')} px={8} testID="sgl-read-all"><T v="small" c="accent">Read from the start</T></Tap>
          </Row>
        </Col> : null}
      </>}
      <TodaysWorkout onOpen={() => setTab('workout')} />
      {s.status === 'none' ? null : <Private />}
    </Page>
  );
}
