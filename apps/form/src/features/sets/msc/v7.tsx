// 7. Refined: talk yourself through one set. You say your cues once, the way you want to hear them, and Form keeps your voice,
// your speed and your pauses. Nothing to set. Learned from lines run in rehearsal, and from a prompter's script.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { AddCue, Arrive, Before, Btn, Changed, Chip, doing, g, Head, Line, Link, MoveLine, MusicRow, OutputRow, Page, SetFrame, SetTop, SoundNote, Switch, T, useEnv, useLook, VoiceButton, Words, type VersionProps } from './kit';
import { CUES, LIMIT, moveOf, MOVES, sayMs, secondsWord, type Item, type MoveId } from './model';
import { from, useSession, type Session } from './session';
import { sp, z } from './tokens';

type Said = Readonly<{ id: string; text: string; speed: number; /** Quiet after it, in seconds. */ wait: number; /** Your recording, or the app's voice. */ mine: boolean }>;
type Script = Readonly<{ lines: readonly Said[]; times: number }>;
type Scripts = Readonly<Partial<Record<MoveId, Script>>>;
const spokenBy = (id: MoveId): Script => ({ times: 2, lines: CUES[id].map((c, i) => ({ id: c.id, text: c.text, speed: [0.9, 1, 0.85, 0.95][i], wait: [6, 4, 7, 5][i], mine: true })) });
const hold = (n: number, [a, b]: readonly [number, number]) => Math.min(b, Math.max(a, n));
const itemsOf = (script: Script | undefined): Item[] => (script ? Array.from({ length: script.times }, (_, n) => script.lines.map((l) => ({ key: `${l.id}:${n}`, id: l.id, text: l.text, speed: l.speed, wait: l.wait * 1000 }))).flat() : []);
type PageId = 'before' | 'talk' | 'script' | 'set';
const IN_SET = ['set', 'out', 'silent', 'rest'], TIMES = ['', 'Once', 'Twice', 'Three times'];

export default function V7({ start }: VersionProps) {
  const known = IN_SET.includes(start) || start === 'script' || start === 'later', [scripts, setScripts] = useState<Scripts>(known ? { 'back-squat': spokenBy('back-squat') } : {}), [back, setBack] = useState<{ scripts: Scripts; text: string } | null>(null);
  const x = useSession(from({ on: known && start !== 'script', stage: start === 'rest' ? 'rest' : IN_SET.includes(start) ? 'going' : 'ready', set: start === 'out' || start === 'rest' ? 2 : 1, sound: start === 'out' ? 'out' : start === 'silent' ? 'screen' : 'headphones', ...(start === 'rest' ? { log: [{ move: 0, set: 1, reps: 10, kg: 40 }], note: { at: 'log', text: 'Logged 10 × 40 kg' } } : null) }), { items: (s) => itemsOf(scripts[moveOf(s).id]) });
  const [page, setPage] = useState<PageId>(IN_SET.includes(start) ? 'set' : start === 'talk' || start === 'nomic' ? 'talk' : start === 'script' ? 'script' : 'before'), id = x.id, script = scripts[id], any = Object.keys(scripts).length > 0;
  const change = (next: Script | null, text: string) => { setBack({ scripts, text }); const all: Partial<Record<MoveId, Script>> = { ...scripts }; if (next && next.lines.length) all[id] = next; else delete all[id]; setScripts(all); }, undo = () => { if (back) { setScripts(back.scripts); setBack(null); } };
  const everywhere = () => {
    if (!script) return; const n = script.lines.length, speed = Math.round((script.lines.reduce((a, l) => a + l.speed, 0) / n) * 100) / 100, wait = Math.round(script.lines.reduce((a, l) => a + l.wait, 0) / n);
    setBack({ scripts, text: 'The other exercises use your rhythm, in the app’s voice.' }); setScripts({ ...Object.fromEntries(MOVES.map((m) => [m.id, { times: script.times, lines: CUES[m.id].map((c) => ({ id: c.id, text: c.text, speed, wait, mine: false })) }])), [id]: script });
  };
  const leave = () => { x.r.stop(); setPage(x.s.log.length ? 'set' : 'before'); }, note = back ? { at: 'script', text: back.text } : null;
  if (page === 'talk') return <Talk x={x} blocked={start === 'nomic'} onBack={() => setPage(script ? 'script' : 'before')} onDone={(lines) => { change({ lines, times: script?.times ?? 2 }, ''); setBack(null); setPage('script'); }} />;
  if (page === 'script' && script) return <ScriptPage x={x} script={script} note={note} onUndo={undo} onChange={change} onEverywhere={everywhere} onTalk={() => { x.r.stop(); setPage('talk'); }} onBack={leave} onUse={() => { if (!x.s.on) x.act({ type: 'on', on: true }); leave(); }} />;
  if (page === 'set') return <InSet x={x} script={script} onLeave={() => setPage('before')} onScript={() => setPage(script ? 'script' : 'talk')} />;
  return (
    <Before session={x} onStart={() => { setPage('set'); x.begin(); }}>
      <Switch label="Play my cues during a set" note={any ? 'In your voice, with your pauses.' : 'Say them once for an exercise. That is all the setting there is.'} on={x.s.on} onPress={() => { if (x.s.on) x.turn(false); else if (any) x.turn(true); else setPage('talk'); }} testID="msc-on" style={g.t4} />
      <View style={g.t2}>{MOVES.map((m, i) => { const has = scripts[m.id]; return <MoveLine key={m.id} index={i} note={has ? `${has.lines.length} lines, ${has.lines.some((l) => l.mine) ? 'in your voice' : 'in the app’s voice'}` : 'Not said yet'} onPress={() => { x.act({ type: 'visit', move: m.id }); setPage(has ? 'script' : 'talk'); }} testID={`msc-talk-${m.id}`} right={<T r="strong" accent>{has ? 'Open' : 'Say it'}</T>} />; })}</View>
      <View style={g.t2}><MusicRow session={x} /><OutputRow session={x} /></View>
    </Before>
  );
}

/** One round button: tap to begin a line, tap when it is said. The time you take, and the time you leave, are kept. */
function Talk({ x, blocked, onBack, onDone }: { x: Session; blocked: boolean; onBack: () => void; onDone: (lines: readonly Said[]) => void }) {
  const look = useLook(), { short } = useEnv(), m = moveOf(x.s), sample = x.s.cues[x.id], [lines, setLines] = useState<readonly Said[]>([]), [talking, setTalking] = useState(false), since = useRef(0), [seconds, setSeconds] = useState(0), text = sample[lines.length % sample.length].text;
  useEffect(() => {
    if (!talking && !lines.length) return undefined; since.current = Date.now(); setSeconds(0);
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - since.current) / 1000)), 250); return () => clearInterval(id);
  }, [talking, lines.length]);
  const tap = () => {
    const took = Math.max(300, Date.now() - since.current);
    if (talking) { setLines([...lines, { id: `t${lines.length}`, text, speed: Math.round(hold(sayMs(text, 1) / took, [0.7, 1.25]) * 100) / 100, wait: 5, mine: true }]); setTalking(false); return; }
    if (lines.length) setLines(lines.map((l, i) => (i === lines.length - 1 ? { ...l, wait: Math.round(hold(took / 1000, LIMIT.wait)) } : l))); setTalking(true);
  };
  const typed = (words: string) => setLines([...lines, { id: `t${lines.length}`, text: words, speed: 1, wait: 5, mine: false }]);
  return (
    <Page head={<Head title={m.name} onBack={onBack} />} testID="msc-talk" foot={lines.length && !talking ? <Btn label="That is my set" onPress={() => onDone(lines)} testID="msc-finish" /> : undefined}>
      <T r="title" header style={g.t3}>{blocked ? 'The microphone is off for Form' : 'Talk yourself through one set'}</T>
      <T soft style={g.t2}>{blocked ? 'Type your lines instead, and the app’s voice reads them. You can turn the microphone on in your phone’s settings.' : 'Say each cue the way you want to hear it, and leave the quiet you want between them.'}</T>
      {lines.map((l, i) => <View key={l.id}><T r="head" style={g.t3}>{l.text}</T>{i < lines.length - 1 ? <T r="small" soft>{`${secondsWord(l.wait)} of quiet`}</T> : null}</View>)}
      {blocked ? <View style={g.t4}><AddCue label={lines.length ? 'Add the next line' : 'Type the first line'} onAdd={typed} /></View> : (
        <View style={[st.talk, short && st.talkShort]}>
          <T r={talking ? 'head' : 'body'} soft={!talking} centre live>{talking ? text : lines.length ? `${secondsWord(seconds)} of quiet` : 'Tap, say your first cue, tap again'}</T>
          <Pressable testID="msc-mic" accessibilityRole="button" accessibilityLabel={talking ? 'That is the line' : lines.length ? 'Say the next line' : 'Say the first line'} onPress={tap} style={({ pressed }) => [st.mic, { backgroundColor: talking ? look.accent : look.quiet }, pressed && g.pressed]}><Icon name={talking ? 'check' : 'mic'} size={z.iconBig * 1.4} color={talking ? look.onAccent : look.ink} /></Pressable>
          <T r="strong" centre>{talking ? 'Tap when you have said it' : lines.length ? 'Tap for the next line' : 'Say a line'}</T>
        </View>
      )}
      {lines.length && !talking ? <Link label="Take the last line back" icon="undo-2" onPress={() => setLines(lines.slice(0, -1))} testID="msc-take-back" /> : null}
      <T r="small" soft style={g.t4}>Recordings stay on your phone.</T>
    </Page>
  );
}

type Change = (next: Script | null, text: string) => void;
type ScriptProps = { x: Session; script: Script; note: { at: string; text: string } | null; onUndo: () => void; onChange: Change; onEverywhere: () => void; onTalk: () => void; onBack: () => void; onUse: () => void };
/** The set down the page. A longer quiet is a longer space, so the rhythm can be seen. */
function ScriptPage({ x, script, note, onUndo, onChange, onEverywhere, onTalk, onBack, onUse }: ScriptProps) {
  const { r } = x, look = useLook(), m = moveOf(x.s), [open, setOpen] = useState<string | null>(null), [more, setMore] = useState(false), lines = script.lines;
  const all = (how: (l: Said) => Said, text: string) => { const next = { ...script, lines: lines.map(how) }; onChange(next, text); r.sample(itemsOf({ ...next, times: 1 }).slice(0, 2)); };
  const one = (l: Said, how: (l: Said) => Said, text: string) => { const now = how(l); onChange({ ...script, lines: lines.map((y) => (y.id === l.id ? now : y)) }, text); r.sample([{ key: l.id, id: l.id, text: now.text, speed: now.speed, wait: now.wait * 1000 }]); };
  const lift = (i: number) => { const next = [...lines]; [next[i - 1], next[i]] = [next[i], next[i - 1]]; onChange({ ...script, lines: next }, `“${lines[i].text}” comes earlier.`); };
  const longer = (l: Said) => (l.wait >= 12 ? 2 : l.wait + 2);
  return (
    <Page head={<Head title={m.name} onBack={onBack} />} testID="msc-script" foot={<Btn label={x.s.on ? 'Done' : 'Play this during my sets'} onPress={onUse} testID="msc-use" />}>
      <T r="title" header style={g.t2}>Your set, as you said it</T>
      <View style={[g.wrap, g.t3]}><Chip icon={r.now ? 'pause' : 'play'} label={r.now ? 'Stop' : 'Play it'} onPress={() => (r.now ? r.stop() : r.sample(itemsOf({ ...script, times: 1 })))} testID="msc-hear" /><Chip label="Say it all again" icon="mic" onPress={onTalk} testID="msc-talk-again" /></View>
      <Changed note={note} onUndo={onUndo} style={g.t3} />
      <View style={g.t4}>{lines.map((l, i) => {
        const live = r.now?.item.id === l.id, chosen = open === l.id;
        return (
          <View key={l.id}>
            <Pressable testID={`msc-line-${i}`} accessibilityRole="button" accessibilityState={{ expanded: chosen }} onPress={() => setOpen(chosen ? null : l.id)} style={({ pressed }) => [st.line, { borderLeftColor: live ? look.accent : look.line }, pressed && g.pressed]}><Words r="head" now={live ? r.now : null} text={l.text} />{l.mine ? null : <T r="small" soft>In the app’s voice</T>}</Pressable>
            {chosen ? (
              <Arrive id={l.id} style={[st.indent, g.t2]}><View style={g.wrap}>
                <Chip label="Slower" onPress={() => one(l, (y) => ({ ...y, speed: hold(y.speed - 0.15, LIMIT.speed) }), 'That line is slower.')} testID="msc-line-slower" /><Chip label="Faster" onPress={() => one(l, (y) => ({ ...y, speed: hold(y.speed + 0.15, LIMIT.speed) }), 'That line is faster.')} testID="msc-line-faster" />
                {i ? <Chip label="Earlier" onPress={() => lift(i)} testID="msc-line-up" /> : null}<Chip label={l.mine ? 'Use the app’s voice' : 'Use my voice'} onPress={() => one(l, (y) => ({ ...y, mine: !y.mine }), l.mine ? 'The app’s voice reads that line.' : 'That line is in your voice again.')} testID="msc-line-voice" />
                <Chip label="Remove" disabled={lines.length < 2} onPress={() => { onChange({ ...script, lines: lines.filter((y) => y.id !== l.id) }, `“${l.text}” is gone.`); setOpen(null); }} testID="msc-line-remove" />
              </View></Arrive>
            ) : null}
            {i < lines.length - 1 ? <Pressable accessibilityRole="button" accessibilityLabel={`${secondsWord(l.wait)} of quiet. Change it to ${longer(l)}`} testID={`msc-quiet-${i}`} onPress={() => one(l, (y) => ({ ...y, wait: longer(y) }), `${secondsWord(longer(l))} of quiet there.`)} style={({ pressed }) => [st.space, { borderLeftColor: look.line, minHeight: Math.max(z.target, l.wait * z.perSecond + sp(5)) }, pressed && g.pressed]}><T r="small" soft>{`${secondsWord(l.wait)} of quiet`}</T></Pressable> : null}
          </View>
        );
      })}</View>
      <AddCue label="Type a line" onAdd={(text) => onChange({ ...script, lines: [...lines, { id: `n${lines.length}-${text.length}`, text, speed: 1, wait: 5, mine: false }] }, `Added “${text}”.`)} />
      <T r="strong" style={g.t4}>All of it</T>
      <View style={[g.wrap, g.t2]}><Chip label="Slower" onPress={() => all((l) => ({ ...l, speed: hold(l.speed - 0.1, LIMIT.speed) }), 'Every line is a little slower.')} testID="msc-slower" /><Chip label="Faster" onPress={() => all((l) => ({ ...l, speed: hold(l.speed + 0.1, LIMIT.speed) }), 'Every line is a little faster.')} testID="msc-faster" /><Chip label="More quiet" onPress={() => all((l) => ({ ...l, wait: hold(l.wait + 2, LIMIT.wait) }), 'Two more seconds of quiet each time.')} testID="msc-more-quiet" /><Chip label="Less quiet" onPress={() => all((l) => ({ ...l, wait: hold(l.wait - 2, LIMIT.wait) }), 'Two seconds less quiet each time.')} testID="msc-less-quiet" /></View>
      <T r="strong" style={g.t4}>In a set, go through it</T>
      <View style={[g.wrap, g.t2]} accessibilityRole="radiogroup" accessibilityLabel="In a set, go through it">{[1, 2, 3].map((n) => <Chip key={n} choice label={TIMES[n]} selected={script.times === n} onPress={() => onChange({ ...script, times: n }, `Played ${TIMES[n].toLowerCase()} in a set.`)} testID={`msc-times-${n}`} />)}</View>
      <View style={g.t3}><Line label="Your other exercises" value="Say each one, or lend them this rhythm" open={more} onPress={() => setMore(!more)} testID="msc-more" />{more ? <Chip label="Use this rhythm for the others" onPress={onEverywhere} style={g.self} testID="msc-everywhere" /> : null}</View>
    </Page>
  );
}

/** The line being said, with the one before and the one after it, as on a prompter. */
function InSet({ x, script, onLeave, onScript }: { x: Session; script: Script | undefined; onLeave: () => void; onScript: () => void }) {
  const { s, r } = x, m = moveOf(s), resting = s.stage !== 'going', items = itemsOf(script), at = r.running ? r.now?.index ?? 0 : 0, before = r.running ? items[at - 1] : undefined, after = items[at + 1], whose = script?.lines.find((l) => l.id === items[at]?.id)?.mine ? 'your voice' : 'the app’s voice';
  return (
    <SetFrame session={x} top={<SetTop session={x} onLeave={onLeave}>{script ? <VoiceButton session={x} /> : null}</SetTop>}>
      {!script ? <View style={g.middle}><T r="title" header>{`Nothing said for ${m.name.toLowerCase()} yet`}</T><T soft style={g.t2}>{`${x.s.cues[x.id].map((c) => c.text).join('. ')}.`}</T><Btn quiet icon="mic" label="Talk through one set" onPress={onScript} style={g.t4} testID="msc-say-it" /></View>
        : resting ? <View style={g.t3}><T r="title" header>{`Next: ${m.name.toLowerCase()}`}</T><View style={g.t3}>{script.lines.map((l) => <T key={l.id} r="head" soft style={g.t1}>{l.text}</T>)}</View><View style={[g.wrap, g.t4]}><Chip label="Change what I said" onPress={onScript} testID="msc-open-script" /></View><View style={g.t3}><MusicRow session={x} /><OutputRow session={x} /></View></View>
        : (
          <View style={g.middle}>
            <T r="head" soft style={st.around}>{before?.text ?? ' '}</T>
            <Words now={r.now} text={items[at]?.text ?? ''} style={g.t4} testID="msc-cue" />
            <T r="small" soft style={g.t3} testID="msc-doing">{s.on && r.running ? `${doing(x)} · ${whose}` : doing(x)}</T>
            {s.sound === 'out' ? <SoundNote session={x} style={g.t4} /> : <T r="head" soft style={[st.around, g.t5]}>{after?.text ?? ' '}</T>}
            {s.on && s.sound !== 'out' ? <View style={[g.wrap, g.t4]}>{r.running ? <><Chip label="Say that again" onPress={r.again} testID="msc-again" /><Chip label="Skip it" onPress={r.skip} testID="msc-skip" /></> : <Chip icon="play" label={x.begun ? 'Play it again' : 'Play it now'} onPress={() => x.read()} testID="msc-reread" />}</View> : null}
          </View>
        )}
    </SetFrame>
  );
}
const st = StyleSheet.create({
  talk: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: sp(4), paddingVertical: sp(6) }, talkShort: { paddingVertical: sp(3), gap: sp(2) }, mic: { width: z.player * 1.6, height: z.player * 1.6, borderRadius: z.round, alignItems: 'center', justifyContent: 'center' },
  line: { borderLeftWidth: z.ring, paddingLeft: sp(4), minHeight: z.target, justifyContent: 'center' }, space: { borderLeftWidth: z.ring, paddingLeft: sp(4), justifyContent: 'center' }, indent: { paddingLeft: sp(4), paddingBottom: sp(2) }, around: { opacity: z.pressed },
});
