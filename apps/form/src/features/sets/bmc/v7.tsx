// 7. For your trainer. Form gives no opinion. It helps the person choose a clip, pick the reps, hide their face, write one
// question and see exactly what will leave the phone. They send it themselves, and the reply becomes the cue.
// Pattern: a letter with one enclosure. You read it through as the other person will, then post it yourself.
import { useReducer, useState } from 'react';
import { keyMoment, reduce, SAMPLE, start, type Clip } from './data';
import { Btn, Changed, Choices, Icon, Link, Person, Round, Tabs, Top, useFlow, usePlay } from './kit';

const STATES = ['page', 'choose', 'letter', 'share', 'reply', 'later'] as const;
const ASKS = ['Do my elbows finish at the top?', 'Is my back too arched?', 'Should I go lighter?'] as const;
const CLIPS: readonly Clip[] = [SAMPLE.press, SAMPLE.pressOld];

export function V7() {
  const { at, go, back, opened } = useFlow(7, 'page', STATES), [s, act] = useReducer(reduce, start(CLIPS, opened === 'later' ? 'Finish with the bar over your ears.' : null));
  const [clip, setClip] = useState<Clip>(SAMPLE.press), [reps, setReps] = useState<readonly number[]>([0, 2]), [face, setFace] = useState(true), [ask, setAsk] = useState<string>(ASKS[0]), [to, setTo] = useState('Messages'), [reply, setReply] = useState('');
  return (
    <div className="view"><style>{CSS}</style>
      {at === 'page' || at === 'later' ? (
        <>
          <Person className="v7stage" label="The 3D person shows an overhead press" clip={SAMPLE.pressAgain} at={keyMoment(SAMPLE.pressAgain, 0)} room="cream" framing={{ yaw: 0.8, pitch: 0.06 }} />
          <div className="scroll v7page">
            <h1 className="h1">Overhead press</h1>
            {s.cue ? <blockquote className="v7quote"><p className="h2">“{s.cue}”</p><footer className="soft">Your trainer, 29 December</footer></blockquote> : <p className="soft lead">Ribs down, legs still.</p>}
            {s.cueBefore && !s.cue ? <Changed onUndo={() => act({ type: 'undo-cue' })}>Their note is removed</Changed> : null}
            <div className="grow" />
            <Btn onClick={() => go('choose')}>{s.cue ? 'Show them how it’s going' : 'Ask my trainer to look'}</Btn>
            {s.cue ? <Link onClick={() => act({ type: 'drop-cue' })}>Remove their note</Link> : <p className="soft mid">You choose the clip and send it yourself.</p>}
          </div>
          <Tabs on="workout" onHome={() => go('page')} />
        </>
      ) : at === 'choose' ? (
        <>
          <Top onBack={back} />
          <h1 className="h1 pad">Which one should they see?</h1>
          <div className="v7clips" data-side="">
            {s.clips.map((c) => <button type="button" key={c.id} aria-label={`${c.when}, three reps`} onClick={() => { setClip(c); setReps(c.id === SAMPLE.press.id ? [0, 2] : [0, 1, 2]); go('letter'); }}><Person className="clip" label={`Your press, ${c.when}`} clip={c} at={keyMoment(c, 2)} room="home" /><b>{c.when}</b><span className="soft">Three reps, side view</span></button>)}
            {s.clips.length ? null : <p className="v7empty lead">No clips on this phone. Film three reps, or choose one from Photos.</p>}
          </div>
          <div className="foot">{s.removed.length ? <Changed onUndo={() => act({ type: 'undo-delete' })}>{s.removed.length === 1 ? 'Clip deleted' : 'Clips deleted'}</Changed> : null}
            <div className="row"><Btn tone="quiet" icon="camera" className="half" onClick={() => go('letter')}>Film one</Btn><Btn tone="quiet" className="half" onClick={() => go('letter')}>From Photos</Btn></div>
            {s.clips.length ? <Link icon="trash" onClick={() => act({ type: 'delete', ids: [s.clips[s.clips.length - 1].id] })}>Delete the oldest clip</Link> : null}</div>
        </>
      ) : at === 'letter' ? <Letter clip={clip} reps={reps} setReps={setReps} face={face} setFace={setFace} ask={ask} setAsk={setAsk} onBack={back} onSend={() => go('share')} />
        : at === 'share' ? (
          <div className="view v7share">
            <Top onBack={back} back="Close" />
            <Person className="clip v7last" label="The clip they will get" clip={clip} at={keyMoment(clip, reps[0] ?? 0)} room="home" hideFace={face} />
            <div className="scroll v7sheet"><h1 className="h1">Who to is up to you</h1><p className="soft">Your phone’s own share sheet opens here. Form doesn’t send it and can’t see who gets it.</p>
              <Choices label="Send with" value={to} onPick={setTo} options={['Messages', 'Mail', 'Save to Files'].map((id) => ({ id, text: id }))} />
              <div className="grow" /><Btn icon="share" onClick={() => go('reply')}>Open {to}</Btn><Link onClick={() => go('letter')}>Change something first</Link></div>
          </div>
        ) : (
          <>
            <Top onBack={() => go('page')} back="Close" />
            <div className="scroll v7reply"><h1 className="h1">When they answer, keep it here</h1><p className="soft">Their words show up on your press page, next time you need them.</p>
              <textarea rows={4} aria-label="What your trainer said" placeholder="What did they say?" value={reply} onChange={(e) => setReply(e.target.value)} />
              {reply ? null : <Link className="left" onClick={() => setReply('Finish with the bar over your ears.')}>Try “Finish with the bar over your ears.”</Link>}
              <div className="grow" /><Btn disabled={!reply.trim()} onClick={() => { act({ type: 'keep-cue', cue: reply.trim() }); go('later'); }}>Put it on my press page</Btn>
              <Link onClick={() => go('page')}>Nothing yet. Ask me later</Link></div>
          </>
        )}
    </div>
  );
}

/** The letter is the preview: what is on this page is what leaves the phone. */
function Letter({ clip, reps, setReps, face, setFace, ask, setAsk, onBack, onSend }: { clip: Clip; reps: readonly number[]; setReps: (r: readonly number[]) => void; face: boolean; setFace: (on: boolean) => void; ask: string; setAsk: (s: string) => void; onBack: () => void; onSend: () => void }) {
  const first = reps[0] ?? 0, play = usePlay(clip, { at: keyMoment(clip, first), from: first, to: first + 1, speed: 0.7 }), lost = face && clip.id === SAMPLE.press.id && !reps.includes(1);
  const hard = (i: number) => i === 1 && clip.id === SAMPLE.press.id;
  /** A face that can't be hidden is never sent as if it were: adding that rep shows the face, and hiding the face drops that rep. */
  const hide = (on: boolean) => { setFace(on); if (on && reps.some(hard)) setReps(reps.filter((r) => !hard(r))); };
  const turn = (i: number) => { if (hard(i) && !reps.includes(i)) setFace(false); const next = reps.includes(i) ? reps.filter((r) => r !== i) : [...reps, i].sort(); if (next.length) setReps(next); };
  const open = !face && reps.some(hard);
  return (
    <>
      <Top onBack={onBack}>What they’ll get</Top>
      <div className="scroll v7letter">
        <div className="v7paper">
          <textarea rows={2} aria-label="Your question" value={ask} onChange={(e) => setAsk(e.target.value)} />
          <Person className="clip v7clip" label={`Your press, rep ${first + 1}${face ? ', face hidden' : ''}`} clip={clip} clock={play.clock} room="home" hideFace={face}>
            <Round className="on v7play" icon={play.playing ? 'pause' : 'play'} label={play.playing ? 'Pause' : 'Play'} onClick={() => play.setPlaying(!play.playing)} /></Person>
          <p className="soft">Overhead press, {reps.length === 1 ? 'one rep' : `${reps.length} reps`}, 20 kg. {clip.when}, from the side. No sound.</p>
        </div>
        <div className="v7tools">
          <div className="v7reps" role="group" aria-label="Reps to include"><span>Reps</span>{clip.reach.map((_, i) => <button type="button" key={i} aria-pressed={reps.includes(i)} aria-label={`Rep ${i + 1}`} onClick={() => turn(i)}>{i + 1}</button>)}</div>
          <button type="button" role="switch" aria-checked={face} className="v7switch" onClick={() => hide(!face)}><span>Hide my face</span><i /></button>
        </div>
        {lost ? <p className="v7lost"><Icon name="info" size={20} /><span>Your face couldn’t be hidden in rep 2, so it’s left out.</span></p> : open ? <p className="v7lost"><Icon name="info" size={20} /><span>Your face will show. It can’t be hidden in rep 2.</span></p> : null}
        {ask === ASKS[0] ? <div className="v7asks">{ASKS.slice(1).map((a) => <button type="button" key={a} className="choice" onClick={() => setAsk(a)}>{a}</button>)}</div> : null}
      </div>
      <div className="foot"><Btn icon="share" disabled={!ask.trim()} onClick={onSend}>Send it myself</Btn></div>
    </>
  );
}

const CSS = `
.bmc .v7stage{flex:0 0 46%}.bmc .v7page{padding-top:16px;gap:8px}.bmc .v7quote{padding-left:18px;border-left:3px solid var(--accent)}.bmc .v7quote footer{margin-top:4px}
.bmc .v7clips{flex:1;min-height:0;display:flex;gap:14px;overflow-x:auto;padding:16px var(--g) 4px;scroll-snap-type:x mandatory;scrollbar-width:none}.bmc .v7clips button{flex:0 0 72%;display:flex;flex-direction:column;scroll-snap-align:center}.bmc .v7clips .person{flex:1;min-height:0;margin-bottom:10px}.bmc .v7empty{align-self:center}
.bmc .v7letter{gap:12px}.bmc .v7paper{flex:1;display:flex;flex-direction:column;gap:12px;padding:18px;border-radius:26px;background:var(--panel);box-shadow:0 1px 0 var(--line),0 10px 30px -18px #2b332f40}.bmc .v7paper textarea{border:0;padding:0;border-radius:4px;background:none;font:500 calc(25px*var(--fs))/1.18 Newsreader,serif;min-height:60px}.bmc.big .v7paper textarea{font-size:calc(20px*var(--fs));min-height:90px}.bmc .v7clip{flex:1;min-height:230px}.bmc .v7play{position:absolute;right:12px;bottom:12px}
.bmc .v7tools{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 14px}.bmc .v7reps{display:flex;align-items:center;gap:6px}.bmc .v7reps button{width:44px;height:44px;border-radius:22px;text-align:center;background:var(--quiet)}.bmc .v7reps [aria-pressed=true]{background:var(--accent);color:#fff}
.bmc .v7switch{display:flex;align-items:center;gap:10px;min-height:48px}.bmc .v7switch i{width:50px;height:30px;border-radius:15px;background:var(--quietLip);position:relative;transition:background .15s}.bmc .v7switch i:after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:12px;background:#fff;transition:transform .15s}.bmc .v7switch[aria-checked=true] i{background:var(--accent)}.bmc .v7switch[aria-checked=true] i:after{transform:translateX(20px)}
.bmc .v7lost{display:flex;gap:10px;align-items:flex-start;color:var(--note)}.bmc .v7lost svg{flex:none;margin-top:3px}.bmc .v7asks{display:flex;gap:8px;flex-wrap:wrap}
.bmc .v7last{flex:0 0 34%;margin:4px 30px 0}.bmc .v7sheet,.bmc .v7reply{gap:12px;padding-top:18px}
`;
