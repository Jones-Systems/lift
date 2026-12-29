// 3. Ask Coach. It starts from the person's own question. Coach names one thing to look for, the camera opens inside the
// conversation, a raised hand starts and stops it, and the answer comes back as one sentence with the moment it is about.
// Pattern: a video message to someone who knows, as in remote repair help. The question, the clip and the answer stay together.
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { keyMoment, LIFT, reduce, SAMPLE, seen, start, WORDS, type Clip } from './data';
import { Btn, Changed, Icon, Link, Person, Round, Sample, Tabs, useFilm, useFlow, usePlay } from './kit';
import type { Framing, Joint, Mark } from './person';
import { ink } from './tokens';

const STATES = ['ask', 'look', 'film', 'answer', 'again', 'compare', 'pain', 'unsure', 'later'] as const;
type At = (typeof STATES)[number];
/** The three things a side view can answer today, each with the question people ask and the one thing Coach will look for. */
type Look = { id: string; name: string; ask: string; look: string; hear: RegExp; first: Clip; second: Clip; old: Clip; extra?: string; frame: Framing; two: Framing; marks: readonly Mark[] };
const LEVEL: Mark = { kind: 'level', at: 'knee', color: ink.line, dash: true }, dot = (at: Joint): Mark => ({ kind: 'dot', at, color: ink.line });
const LOOKS: readonly Look[] = [
  { id: 'press', name: 'Press', ask: 'Am I pressing all the way up?', look: 'do your elbows finish straight?', hear: /press|elbow|overhead|straight/i, first: SAMPLE.press, second: SAMPLE.pressAgain, old: SAMPLE.pressOld, extra: 'The first two finish straight.', frame: { zoom: 1.5, up: 0.52 }, two: { zoom: 1.3, up: 0.42 }, marks: [{ kind: 'limb', joints: ['shoulder', 'elbow', 'wrist'], color: ink.line }, dot('elbow')] },
  { id: 'squat', name: 'Squat', ask: 'Am I squatting low enough?', look: 'do your hips come down to knee height?', hear: /squat|low|depth|deep/i, first: SAMPLE.squatFirst, second: SAMPLE.squatSecond, old: SAMPLE.squatNov, frame: { zoom: 1.3, up: -0.2 }, two: { zoom: 1.2, up: -0.16 }, marks: [LEVEL, dot('hip')] },
  { id: 'hinge', name: 'Hip hinge', ask: 'Do my hips go back far enough?', look: 'does the bar come down to your knees?', hear: /hinge|deadlift|hips go|bar/i, first: SAMPLE.hinge, second: SAMPLE.hingeNext, old: SAMPLE.hingeOld, frame: { zoom: 1.2, up: -0.1 }, two: { zoom: 1.12, up: -0.1 }, marks: [LEVEL, dot('bar')] },
];
const last = (c: Clip) => keyMoment(c, c.reach.length - 1), low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** What stays in the conversation at each point. */
const KEPT: Record<At, readonly At[]> = { ask: [], look: ['look'], film: ['look'], answer: ['look', 'answer'], again: ['look', 'answer'], compare: ['look', 'answer'], pain: [], unsure: [], later: [] };

export function V3() {
  const { at, go, opened } = useFlow(3, 'ask', STATES), [s, act] = useReducer(reduce, start([SAMPLE.pressOld], opened === 'later' ? LIFT['overhead-press'].short : null)), [L, setL] = useState<Look>(LOOKS[0]), W = LIFT[L.first.lift as 'squat'], [question, setQuestion] = useState(opened === 'pain' ? 'My shoulder hurts when I press' : LOOKS[0].ask), [text, setText] = useState(''), [more, setMore] = useState(false);
  const end = useRef<HTMLDivElement | null>(null), has = (x: At) => KEPT[at].includes(x), gone = s.removed.some((r) => r.clip.id === L.first.id);
  useEffect(() => { end.current?.scrollTo({ top: at === 'ask' ? 0 : end.current.scrollHeight }); }, [at, more, gone]);
  const send = (said: string) => {
    const words = said.trim(); if (!words) return; setQuestion(words); setText(''); setMore(false);
    const found = LOOKS.find((l) => l.hear.test(words)); if (found) setL(found);
    go(/hurt|pain|ache|sore|sting/i.test(words) ? 'pain' : found ? 'look' : 'unsure');
  };
  const again = () => { setMore(false); go('ask'); };
  const chips: readonly (readonly [string, () => void])[] = {
    ask: [['My shoulder hurts when I press', () => send('My shoulder hurts when I press')]],
    look: [['Film it now', () => go('film')], ['Use my last clip', () => go('later')]],
    answer: [['Try it and film again', () => go('again')], ['It hurts when I do that', () => go('pain')]],
    compare: [['Yes, remind me', () => { act({ type: 'keep-cue', cue: W.short }); go('later'); }], ['It feels wrong', () => go('pain')]],
    pain: [['What should I tell them?', () => setMore(true)], ['Ask something else', again]],
    unsure: [...LOOKS.map((l) => [l.name, () => send(l.ask)] as const), ['Something else', again]],
    later: s.cue ? [['Film it again', () => go('film')], ['Stop reminding me', () => act({ type: 'drop-cue' })]] : [['Film it now', () => go('film')], ['Ask something else', again]],
    film: [['Where do I put the phone?', () => setMore(true)], ['Not now', () => go('look')]],
    again: [['Where do I put the phone?', () => setMore(true)], ['Not now', () => go('answer')]],
  }[at] as readonly (readonly [string, () => void])[];
  const filmed = (clip: Clip, to: At) => { setMore(false); act({ type: 'film', clip }); go(to); };
  return (
    <div className="view"><style>{CSS}</style>
      <div className="scroll v3" ref={end}>
        {at === 'ask' ? <><h1 className="h1 v3title">What would you like me to look at?</h1><Say>I can look at one movement at a time, from the side. {WORDS.private}</Say>
          <div className="v3row" data-side="">{LOOKS.map((l) => <button type="button" key={l.id} onClick={() => send(l.ask)}><Person className="v3pick" label={l.name} clip={l.second} at={keyMoment(l.second, 0)} room="quiet" framing={{ yaw: 0.95, pitch: 0.08, zoom: l.id === 'press' ? 1.12 : 1.2, up: l.id === 'press' ? 0 : -0.18 }} /><b>{l.ask}</b></button>)}</div></> : null}
        {has('look') || at === 'pain' || at === 'unsure' ? <Say me>{question}</Say> : null}
        {has('look') ? <Say>I’ll look for one thing: <b>{L.look}</b> A few reps, filmed from the side.</Say> : null}
        {at === 'look' ? <Person className="v3still v3show in" label={`What Coach will look for: ${L.look}`} clip={L.second} at={last(L.second)} room="quiet" framing={L.two} marks={L.marks} /> : null}
        {at === 'film' ? <Camera key="a" clip={L.first} onDone={() => filmed(L.first, 'answer')} onOff={() => go('look')} /> : null}
        {has('answer') ? (
          <>
            {gone ? <Changed onUndo={() => act({ type: 'undo-delete' })}>Your clip is deleted</Changed> : (
              <div className="v3mine"><Person className="v3still" label={`Rep ${L.first.reach.length} of your clip, at its far end`} clip={L.first} at={last(L.first)} room="home" framing={L.frame} marks={L.marks}><span className="v3rep">Rep {L.first.reach.length}</span></Person>
                {at === 'answer' ? <Link icon="trash" onClick={() => { act({ type: 'film', clip: L.first }); act({ type: 'delete', ids: [L.first.id] }); }}>Delete clip</Link> : null}</div>
            )}
            <Say><b>{seen(L.first)}</b> {L.extra} Try this: {low(W.cue)}<Sample /></Say>
          </>
        ) : null}
        {at === 'again' ? <Camera key="b" clip={L.second} onDone={() => filmed(L.second, 'compare')} onOff={() => go('answer')} /> : null}
        {(at === 'film' || at === 'again') && more ? <Say>Three big steps to your side, on its side edge, about hip height. Your feet and your head should both be in the picture.</Say> : null}
        {at === 'compare' ? <><Two look={L} left={L.first} right={L.second} names={['Before', 'After']} /><Say><b>{seen(L.second)}</b> Shall I remind you before your next set?<Sample /></Say></> : null}
        {at === 'pain' ? <><Say note><b>{WORDS.pain}</b> {WORDS.painMore}<br /><br /><b>{WORDS.urgent}</b></Say>{more ? <Say>Tell them where it hurts, when it started, which movement brings it on, and what makes it better or worse. Write it here and I’ll keep it for you.</Say> : null}</> : null}
        {at === 'unsure' ? <Say>I can’t check that from a side view yet. I can look at squats, presses and hip hinges. Which one is it?</Say> : null}
        {at === 'later' ? (
          <>
            <p className="soft mid v3day">{s.cue ? 'Friday, before your first set' : `From ${L.old.when}`}</p>
            <Say>{s.cue ? <><b>{W.short}.</b> Here’s how it changed.</> : <><b>{seen(L.old)}</b> You haven’t filmed it since.</>}</Say>
            {s.cue ? <Two look={L} left={L.old} right={L.second} names={[L.old.when, 'Monday']} /> : <Person className="v3still v3alone" label={`Your clip from ${L.old.when}`} clip={L.old} at={keyMoment(L.old, 1)} room="home" framing={L.frame} marks={L.marks} />}
            {s.cueBefore && !s.cue ? <Changed onUndo={() => act({ type: 'undo-cue' })}>No more reminders</Changed> : null}<Sample />
          </>
        ) : null}
      </div>
      {chips.length ? (
        <div className="v3foot">
          <div className="v3chips">{chips.map(([name, on]) => <button type="button" key={name} className="choice" onClick={on}>{name}</button>)}</div>
          <form className="v3box" onSubmit={(e) => { e.preventDefault(); send(text); }}><input type="text" aria-label="Ask Coach" placeholder="Ask Coach" value={text} onChange={(e) => setText(e.target.value)} /><button type="submit" aria-label="Send" className="round"><Icon name="send" /></button></form>
        </div>
      ) : null}
      <Tabs on="coach" onHome={again} />
    </div>
  );
}
const Say = ({ me, note, children }: { me?: boolean; note?: boolean; children: ReactNode }) => <div className={`v3say in${me ? ' me' : ''}${note ? ' warn' : ''}`}>{children}</div>;

/** The camera, opened inside the conversation. A hand in the air starts and stops it. Listening for two words is off until asked for. */
function Camera({ clip, onDone, onOff }: { clip: Clip; onDone: () => void; onOff: () => void }) {
  const [on, setOn] = useState(false), [listen, setListen] = useState(false), { play, rep } = useFilm(clip, on, onDone, 1.3);
  return (
    <div className="v3cam in">
      <Person className="v3live" label="The camera sees you from the side" clip={clip} clock={play.clock} room="home"><Round className="on v3x" icon="camera-off" label="Turn the camera off" onClick={onOff} />
        <div className="oncam v3hear" role="status">{on ? <>Rep {rep || 1}. {listen ? <>Say <b>“done”</b></> : 'Raise a hand'} to stop</> : <>{listen ? <>Say <b>“go”</b></> : 'Raise a hand'} when you’re ready</>}</div></Person>
      <Btn tone={on ? 'quiet' : 'main'} onClick={() => (on ? onDone() : setOn(true))}>{on ? 'Stop' : 'Start now'}</Btn>
      {on ? null : <button type="button" className="lnk" aria-pressed={listen} onClick={() => setListen(!listen)}><Icon name="sound" size={18} />{listen ? 'Listening for “go” and “done”. Turn off' : 'Listen for my voice instead'}</button>}
    </div>
  );
}
function Two({ look, left, right, names }: { look: Look; left: Clip; right: Clip; names: [string, string] }) {
  const play = usePlay(left, { at: last(left) });
  return (
    <div className="v3two in">{([[left, names[0]], [right, names[1]]] as const).map(([c, n]) => <Person key={n} className="v3still" label={`${n}, at the far end of the rep`} clip={c} clock={play.clock} room="home" framing={look.two} marks={look.marks}><span className="v3rep">{n}</span></Person>)}
      <Round className="on v3play" icon={play.playing ? 'pause' : 'play'} label={play.playing ? 'Pause' : 'Play both'} onClick={() => play.setPlaying(!play.playing)} /></div>
  );
}

const CSS = `
.bmc .v3{gap:12px;padding-top:max(34px,env(safe-area-inset-top));padding-bottom:14px}.bmc .v3>*{flex:none}.bmc .v3title{margin:6px 0 4px}
.bmc .v3say{max-width:88%;align-self:flex-start;padding:13px 18px;border-radius:26px 26px 26px 6px;background:var(--tint)}.bmc .v3say.me{align-self:flex-end;border-radius:26px 26px 6px 26px;background:var(--quiet)}.bmc .v3say.warn{background:var(--noteBg);max-width:94%}.bmc .v3say .sample{margin-bottom:-10px}
.bmc .v3mine{align-self:flex-end;width:62%;display:flex;flex-direction:column;align-items:flex-end}.bmc .v3still{border-radius:22px;height:220px;width:100%}.bmc .v3alone{width:70%}.bmc .v3show{width:80%;height:clamp(190px,36vh,310px);background:var(--quiet)}.bmc .v3rep{position:absolute;left:12px;bottom:10px;padding:4px 12px;border-radius:14px;background:#fffffff0;font-family:AtkinsonNext600}
.bmc .v3cam{display:flex;flex-direction:column;gap:10px}.bmc .v3live{height:min(400px,44vh);border-radius:26px}.bmc .v3x{position:absolute;right:12px;top:12px}.bmc .v3hear{bottom:12px;display:flex;align-items:center;justify-content:center;gap:10px}
.bmc .v3two{position:relative;display:flex;gap:4px}.bmc .v3two .v3still{flex:1;height:230px;border-radius:22px 6px 6px 22px}.bmc .v3two .v3still+.v3still{border-radius:6px 22px 22px 6px}.bmc .v3play{position:absolute;left:50%;top:50%;margin:-23px}
.bmc .v3row{display:flex;gap:12px;overflow-x:auto;margin:4px calc(var(--g)*-1) 0;padding:0 var(--g);scroll-snap-type:x proximity;scroll-padding:0 var(--g);scrollbar-width:none}.bmc .v3row::-webkit-scrollbar{display:none}.bmc .v3row button{flex:0 0 58%;scroll-snap-align:start;line-height:1.25}.bmc .v3pick{height:clamp(150px,34vh,300px);border-radius:26px;margin-bottom:10px;background:var(--quiet)}
.bmc .v3foot{padding:4px var(--g) 4px}.bmc .v3chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}.bmc .v3chips .choice{background:var(--tint)}.bmc .v3box{position:relative}.bmc .v3box input{padding-right:62px}.bmc .v3box .round{position:absolute;right:3px;top:3px}.bmc .v3day{padding-top:4px}
`;
