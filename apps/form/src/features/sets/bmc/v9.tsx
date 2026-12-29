// 9. Every rep side by side. For clips people already have. Each clip becomes one strip of its reps at the same moment, with
// one line drawn through all of them, so the eye finds the difference before any words do. Reps that aren't reps can be taken
// out, two dates line up under each other, and a clip Form can't read is still theirs to keep and watch.
// Pattern: the photographer's contact sheet and the photo finish: same moment, same line, look along it.
import { useReducer, useState } from 'react';
import { FULL, keyMoment, reduce, repWords, SAMPLE, start, type Clip } from './data';
import { Btn, Changed, Choices, Icon, Link, Pain, Person, Round, Sample, Tabs, Top, useFlow, usePlay, useReads } from './kit';
import { ink } from './tokens';

const STATES = ['clips', 'photos', 'found', 'sheet', 'match', 'front', 'pain', 'empty'] as const;
const LINE = [{ kind: 'level', at: 'knee', color: ink.clinical }] as const, THROUGH = [{ ...LINE[0], through: true }] as const, CLOSE = { zoom: 1.85, up: -0.34, side: 0.02 }, STANDING_ROOM = { ...CLOSE, up: -0.02 };
const day = (c: Clip) => c.when.replace(', set 2', '');

/** One strip: every rep at its lowest point, one line at knee height through all of them. */
function Strip({ clip, on, onPick, out = [], tall }: { clip: Clip; on?: number; onPick?: (i: number) => void; out?: readonly number[]; tall?: boolean }) {
  return <div className={`v9strip${tall ? ' tall' : ''}`}>{clip.reach.map((_, i) => {
    const pic = <Person className="v9frame" label={`Rep ${i + 1} at its lowest point`} clip={clip} at={keyMoment(clip, i)} room="gym" framing={tall ? STANDING_ROOM : CLOSE} marks={THROUGH} dim={out.includes(i) ? 0.5 : 0} />;
    return onPick ? <button type="button" key={i} aria-label={`Rep ${i + 1}`} aria-pressed={on === i} className="v9pick" onClick={() => onPick(i)}>{pic}<span className="num">{out.includes(i) ? 'Out' : i + 1}</span></button> : <span key={i} className="v9pick">{pic}</span>;
  })}</div>;
}

export function V9() {
  const { at, go, back, opened } = useFlow(9, 'clips', STATES), [s, act] = useReducer(reduce, start(opened === 'empty' ? [] : opened === 'clips' || opened === 'photos' ? [SAMPLE.backSet, SAMPLE.backOld] : [SAMPLE.backPhotos, SAMPLE.backSet, SAMPLE.backOld]));
  const [clip, setClip] = useState<Clip>(SAMPLE.backPhotos), [out, setOut] = useState<readonly number[]>([]), [marked, setMarked] = useState<readonly string[] | null>(null);
  const open = (c: Clip) => { setClip(c); setOut([]); go('sheet'); };
  return (
    <div className="view"><style>{CSS}</style>
      {at === 'clips' || at === 'empty' ? (
        <>
          <div className="scroll v9list">
            <div className="row"><h1 className="h1 grow">Back squat clips</h1>{s.clips.length ? <Link onClick={() => setMarked(marked ? null : [])}>{marked ? 'Cancel' : 'Select'}</Link> : null}</div>
            {s.clips.map((c) => (
              <button type="button" key={c.id} className="v9clip" aria-pressed={marked ? marked.includes(c.id) : undefined} onClick={() => (marked ? setMarked(marked.includes(c.id) ? marked.filter((m) => m !== c.id) : [...marked, c.id]) : open(c))}>
                <span className="v9cap"><b>{day(c)}</b><span className="soft num">{c.reach.length} reps, 60 kg</span>{marked ? <i className={marked.includes(c.id) ? 'on' : ''}>{marked.includes(c.id) ? <Icon name="check" size={18} /> : null}</i> : <Icon name="chevron-right" size={20} />}</span><Strip clip={c} /></button>
            ))}
            {s.clips.length ? null : <p className="lead v9none">No clips here. Any video of a set filmed like this will do, even an old one.</p>}
            {s.clips.length ? null : <Person className="clip v9like" label="Filmed from the side, with the feet in view" clip={SAMPLE.backNext} at={keyMoment(SAMPLE.backNext, 0)} room="gym" marks={LINE} />}
            {s.removed.length ? <Changed onUndo={() => act({ type: 'undo-delete' })}>{s.removed.length === 1 ? '1 clip deleted' : `${s.removed.length} clips deleted`}</Changed> : null}
            <div className="grow" />
            {marked ? <Btn icon="trash" disabled={!marked.length} onClick={() => { act({ type: 'delete', ids: marked }); setMarked(null); }}>{marked.length ? `Delete ${marked.length === 1 ? '1 clip' : `${marked.length} clips`}` : 'Choose clips to delete'}</Btn> : <Btn icon="plus" onClick={() => go('photos')}>Add a clip from Photos</Btn>}
          </div>
          <Tabs on="progress" onHome={() => go('clips')} />
        </>
      ) : at === 'photos' ? (
        <>
          <Top onBack={() => go('clips')} back="Close">Your videos</Top>
          <div className="scroll"><p className="soft v9hint">Form reads a clip filmed from the side, with your feet in view.</p>
            <div className="v9photos"><button type="button" onClick={() => { setClip(SAMPLE.backPhotos); setOut([]); go('found'); }}><Person className="clip" label="A squat filmed from the side" clip={SAMPLE.backPhotos} at={0.1} room="gym" /><span className="num">15 Dec, 0:31</span></button>
              <button type="button" onClick={() => go('front')}><Person className="clip" label="A squat filmed from the front" clip={SAMPLE.backPhotos} at={0.3} room="gym" framing={{ yaw: 0.05 }} /><span className="num">12 Dec, 0:24</span></button></div></div>
        </>
      ) : at === 'front' ? (
        <>
          <Top onBack={back} />
          <div className="scroll v9front"><Person className="clip v9big" label="A squat filmed from the front" clip={SAMPLE.backPhotos} at={keyMoment(SAMPLE.backPhotos, 0)} room="gym" framing={{ yaw: 0.05 }} /><h1 className="h1">Couldn’t see that clearly</h1><p>This one is filmed from the front. Hips and knees line up behind each other, so Form can’t tell how low you go.</p><p className="soft">You can still keep it and watch it yourself.</p><div className="grow" /><Btn onClick={() => go('photos')}>Choose another</Btn><Link onClick={() => go('clips')}>Leave it in Photos</Link></div>
        </>
      ) : at === 'found' ? (
        <>
          <Top onBack={back} />
          <div className="scroll v9found"><h1 className="h1">{5 - out.length === 5 ? 'Five reps found' : `${5 - out.length} reps kept`}</h1><p className="soft">Tap any that aren’t yours or aren’t a rep.</p>
            <div className="v9pickrow"><Strip tall clip={clip} out={out} onPick={(i) => setOut(out.includes(i) ? out.filter((o) => o !== i) : [...out, i])} /></div><p>Same moment in each: the lowest point. The line is at knee height.</p><div className="grow" />
            <Btn disabled={out.length > 4} onClick={() => { act({ type: 'film', clip: SAMPLE.backPhotos }); go('sheet'); }}>Look along the line</Btn></div>
        </>
      ) : at === 'pain' ? <><Top onBack={back} /><div className="scroll"><Pain onDone={() => go('clips')} done="Leave squats out this week" /></div></>
        : at === 'match' ? <Match top={clip} clips={s.clips.filter((c) => c.id !== clip.id)} onBack={back} onAdd={() => go('photos')} />
        : <Sheet clip={clip} out={out} others={s.clips.some((c) => c.id !== clip.id)} onBack={() => go('clips')} onMatch={() => go('match')} onPain={() => go('pain')} />}
    </div>
  );
}

function Sheet({ clip, out, others, onBack, onMatch, onPain }: { clip: Clip; out: readonly number[]; others: boolean; onBack: () => void; onMatch: () => void; onPain: () => void }) {
  const kept = clip.reach.map((_, i) => i).filter((i) => !out.includes(i)), short = kept.filter((i) => clip.reach[i] < FULL), reads = useReads(clip), [rep, setRep] = useState(short[0] ?? kept[0] ?? 0), play = usePlay(clip, { at: keyMoment(clip, rep), from: rep, to: rep + 1, speed: 0.7 }), r = reads[rep];
  return (
    <>
      <Person className="v9main" label={`Rep ${rep + 1}, from the side`} clip={clip} clock={play.clock} room="gym" marks={[...LINE, { kind: 'dot', at: 'hip', color: ink.clinical }]}><Round className="on v9back" icon="chevron-left" label="All clips" onClick={onBack} /><Round className="on v9play" icon={play.playing ? 'pause' : 'play'} label={play.playing ? 'Pause' : 'Play this rep'} onClick={() => play.setPlaying(!play.playing)} /></Person>
      <Strip clip={clip} on={rep} out={out} onPick={(i) => { play.setPlaying(false); setRep(i); }} />
      <div className="scroll v9words"><p className="soft num" role="status">{r ? `Rep ${rep + 1}: hips ${r.above > 1 ? `${r.above} cm above your knees` : 'level with your knees'}` : `Rep ${rep + 1}`}</p><h1 className="h1">{short.length ? `Higher on ${repWords(short, clip.reach.length)}` : 'Level on every rep'}</h1>
        <p>{short.length ? 'Your hips stop above your knees there. For the next set: rest a little longer first, then keep the same depth to the last rep.' : 'Your hips come down to knee height each time.'}</p><div className="grow" />
        <Btn onClick={onMatch}>{others ? 'Compare with an earlier set' : 'Add one to compare'}</Btn><div className="v9links"><Sample /><Link onClick={onPain}>Something hurts</Link></div></div>
    </>
  );
}

/** Two dates, rep under rep. */
function Match({ top, clips, onBack, onAdd }: { top: Clip; clips: readonly Clip[]; onBack: () => void; onAdd: () => void }) {
  const [id, setId] = useState(clips[clips.length - 1]?.id ?? ''), low = clips.find((c) => c.id === id), a = useReads(top), b = useReads(low ?? top), mean = (r: typeof a) => Math.round(r.reduce((n, x) => n + x.above, 0) / Math.max(1, r.length));
  const diff = low && a.length && b.length ? mean(b) - mean(a) : 0;
  return (
    <>
      <Top onBack={onBack} />
      <div className="scroll v9match"><h1 className="h1">{!low ? 'Nothing to compare yet' : Math.abs(diff) < 2 ? 'Much the same' : `${diff > 0 ? 'Lower' : 'Higher'} than ${day(low) === 'Today' ? 'today' : `on ${day(low)}`}`}</h1>
        {low ? <p className="soft num">{Math.abs(diff) < 2 ? 'Within 2 cm of each other on average, at the same weight.' : `About ${Math.abs(diff)} cm ${diff > 0 ? 'lower' : 'higher'} on average, at the same weight.`}</p> : <p className="soft">Add another side-on clip and they line up here, rep under rep.</p>}
        <div className="v9pair"><b>{day(top)}</b><Strip clip={top} tall />{low ? <><Strip clip={low} tall /><b>{day(low)}</b></> : null}</div>
        {clips.length > 1 ? <Choices label="Compare with" value={id} onPick={setId} options={clips.map((c) => ({ id: c.id, text: day(c) }))} /> : null}
        <div className="grow" />{low ? <Btn onClick={onBack}>Done</Btn> : <Btn icon="plus" onClick={onAdd}>Add a clip</Btn>}<Sample className="mid" /></div>
    </>
  );
}

const CSS = `
.bmc .v9list{padding-top:max(38px,env(safe-area-inset-top));gap:16px}.bmc .v9clip{display:block;width:100%}.bmc .v9cap{display:flex;align-items:center;gap:10px;min-height:44px}.bmc .v9cap .soft{flex:1}.bmc .v9cap i{width:30px;height:30px;border-radius:15px;display:grid;place-items:center;border:2px solid var(--soft)}.bmc .v9cap i.on{background:var(--accent);border-color:var(--accent);color:#fff}.bmc .v9none{padding:4px 0}.bmc .v9like{flex:1 1 220px;min-height:180px}
.bmc .v9strip{display:flex;height:132px;border-radius:18px;overflow:hidden;gap:2px}.bmc .v9strip.tall{height:190px}.bmc .v9pick{flex:1;position:relative;display:block}.bmc .v9frame{position:absolute;inset:0}.bmc button.v9pick>.v9frame{bottom:40px}.bmc button.v9pick>span{position:absolute;left:50%;bottom:3px;transform:translateX(-50%);min-width:32px;height:32px;line-height:32px;border-radius:16px;padding:0 8px;text-align:center;font-family:AtkinsonNext700}.bmc button.v9pick[aria-pressed=true]>span{background:var(--accent);color:#fff}
.bmc .v9hint{padding:6px 0 14px}.bmc .v9photos{display:flex;gap:10px}.bmc .v9photos button{flex:1}.bmc .v9photos .person{height:min(340px,46vh);margin-bottom:8px}
.bmc .v9front,.bmc .v9found{gap:10px}.bmc .v9pickrow .v9strip{height:min(300px,40vh)}.bmc .v9big{flex:1 1 220px;min-height:200px}
.bmc .v9main{flex:0 0 38%}.bmc .v9main+.v9strip{border-radius:0;height:152px;margin-top:2px;flex:none}.bmc .v9back{position:absolute;left:14px;top:max(26px,env(safe-area-inset-top))}.bmc .v9play{position:absolute;right:14px;top:max(26px,env(safe-area-inset-top))}
@media (max-height:720px){.bmc .v9main{flex-basis:31%}.bmc .v9main+.v9strip{height:138px}.bmc .v9strip.tall{height:138px}}
.bmc .v9words{padding-top:14px;gap:8px}.bmc .v9links{display:flex;justify-content:space-between;align-items:flex-start}.bmc .v9match{gap:12px}.bmc .v9pair{display:flex;flex-direction:column;gap:3px}.bmc .v9pair .v9strip:nth-of-type(1){border-radius:18px 18px 4px 4px;margin-top:5px}.bmc .v9pair .v9strip+.v9strip{border-radius:4px 4px 18px 18px;margin-bottom:5px}
`;
