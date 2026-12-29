// 5. Refined: the fitting. Borrowed from being fitted for shoes: the app brings a weight, you try it, and the only question
// is how it sits. Too loose and it brings the next one; too snug and it goes back one. The 3D person shows each movement.
// Afterwards the person decides when something has come loose, one movement at a time.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Body } from './Body';
import { loadedBy, MOVES, move, startLight, step, type MoveId, type Weights } from './data';
import { Arrive, Bar, Btn, Changed, ks, Nudge, Screen, Sheet, T, Tabs, useKit, useScreen, useWeights, useWide, Wrong, type VersionProps } from './kit';

type S = 'home' | 'try' | 'sit' | 'sides' | 'kept' | 'home2';
type Sits = 'loose' | 'well' | 'snug';
const SITS: Record<Sits, string> = { loose: 'Loose. I hardly noticed it', well: 'Just right. I noticed it by the end', snug: 'Snug. I had to work for the last ones' };
const ORDER: readonly MoveId[] = ['squat', 'row', 'hinge', 'overhead', 'raise'];
const fitted = (): Weights => ({ ...startLight(), squat: { lb: 15, known: 'tried', why: 'Sat well' }, row: { lb: 10, known: 'tried', why: 'Sat well, left side goes first' }, hinge: { lb: 15, known: 'tried', why: 'Sat well' }, overhead: { lb: 3, known: 'tried', why: '5 was snug, so one lighter' }, raise: { lb: 3, known: 'tried', why: 'Sat well' }, press: { lb: 5, known: 'guess', why: 'Follows your overhead press, not tried yet' } });

export function V5({ at, seen }: VersionProps) {
  const { skin } = useKit(), { short, h } = useWide(), done = at === 'result' || at === 'later' || at === 'loose', w = useWeights(done ? fitted : undefined);
  const [screen, go] = useScreen<S>(at === 'try' || at === 'unwell' ? 'try' : at === 'sit' || at === 'down' ? 'sit' : at === 'result' ? 'kept' : at === 'later' || at === 'loose' ? 'home2' : 'home', seen);
  const [i, setI] = useState(at === 'down' ? 3 : 0), [tries, setTries] = useState(0), [told, setTold] = useState<string | null>(null), [settled, setSettled] = useState(false), [wrong, setWrong] = useState(at === 'unwell'), [out, setOut] = useState<readonly MoveId[]>([]), [open, setOpen] = useState<MoveId | null>(at === 'loose' ? 'squat' : null), [refit, setRefit] = useState<MoveId | null>(null);
  const id = refit ?? ORDER[i], m = move(id), v = w.now[id], started = i > 0 || tries > 0;

  const next = () => {
    setTold(null); setTries(0); setSettled(false);
    if (refit) { setRefit(null); w.quiet(); go('home2'); return; }
    let n = i + 1; while (n < ORDER.length && out.includes(ORDER[n])) n += 1;
    if (n >= ORDER.length) { w.quiet(); go('kept'); } else { setI(n); go('try'); }
  };
  const sits = (x: Sits) => {
    const from = v.lb;
    if (x === 'loose' && tries < 2) { w.feel(id, 'light', `${from} was loose, so one heavier`); setTries(tries + 1); setTold(`${from} was loose, so try the next one up.`); go('try'); return; }
    if (x === 'snug') { w.feel(id, 'heavy', `${from} was snug, so one lighter`); setTold(`Back one, from ${from} to ${step(from, -1)}. The last ones were work, and a first weight shouldn’t be.`); setSettled(true); return; }
    w.set(id, from, x === 'loose' ? 'Still loose. The next workout can go up again' : 'Sat well', 'tried');
    if (m.sided && !refit) go('sides'); else next();
  };

  if (screen === 'home') return (
    <Screen tabs={<Tabs on="today" />} foot={<><Btn id="tsw-go" label={started ? `Carry on with the ${m.name.toLowerCase()}` : 'Begin the fitting'} onPress={() => go('try')} /><Btn kind="plain" id="tsw-skip" label="Skip it, start me light" onPress={() => go('kept')} /></>}>
      <Body motion="stand" back={skin.paper} style={{ height: Math.round(h * (short ? 0.32 : 0.42)), marginHorizontal: -24 }} />
      <T kind="title" size={short ? 31 : 36} header>{started ? 'Your fitting is part done' : 'A fitting, before your first workout'}</T>
      <T style={ks.gap}>{started ? `${i} of 5 fitted. Everything you did is kept.` : 'We bring a light weight, you try it, and you say how it sits. Five movements, about a quarter of an hour.'}</T>
    </Screen>
  );

  if (screen === 'try' || screen === 'sit' || screen === 'sides') return (
    <Screen on={`${screen}${id}${settled}`} top={<Bar icon="x" label="Leave, everything is kept" onBack={() => { const back = !!refit; setRefit(null); setSettled(false); go(back ? 'home2' : 'home'); }} onWrong={() => setWrong(true)} middle={refit ? null : <T size={16} tone="soft" cap={1.3} center>{i + 1} of 5</T>} />}
      over={<Wrong open={wrong} onClose={() => setWrong(false)} onStop={(_, place) => { setWrong(false); if (place) setOut(loadedBy(place)); setRefit(null); w.quiet(); go('kept'); }} />}
      foot={screen === 'try' ? <Btn id="tsw-did" label="I’ve tried it" onPress={() => { setTold(null); setSettled(false); go('sit'); }} /> : settled ? <Btn id="tsw-next" label={refit || i === ORDER.length - 1 ? 'See my fitting' : `On to the ${move(ORDER[i + 1]).name.toLowerCase()}`} onPress={next} /> : null}>
      <Body motion={id} rep={5} playing={screen === 'try'} back={skin.paper} style={{ height: Math.round(h * (screen === 'try' ? (short ? 0.4 : 0.5) : short ? 0.22 : 0.32)), marginHorizontal: -24 }} />
      {screen === 'try' ? <>
        <Arrive on={`${id}${v.lb}`}>
          {told ? <T tone="accent" kind="strong" live style={s.told}>{told}</T> : null}
          <T kind="title" size={short ? 31 : 36} header>{m.name}, {v.lb} pounds</T>
          <T style={s.sub}>{m.how} Five slow ones.{m.small ? ' A small muscle, so this is very light.' : ''}</T>
        </Arrive>
      </> : screen === 'sides' ? <Arrive on="sides" style={s.ask}>
        <T kind="title" size={short ? 29 : 34} header>Did both sides feel the same?</T>
        <T style={ks.gap}>Both sides get the same weight and the same number. This only decides which side goes first.</T>
        <View style={s.words}>{([['The same', 'Sat well on both sides'], ['The left was snugger', 'Sat well, left side goes first'], ['The right was snugger', 'Sat well, right side goes first']] as const).map(([label, why], n) => <Btn key={label} id={`tsw-side-${n}`} kind="soft" left tone={skin.ink} label={label} style={s.word} onPress={() => { w.set(id, v.lb, why, 'tried'); next(); }} />)}</View>
      </Arrive> : settled ? <Arrive on="settled" style={s.ask}>
        <T kind="title" size={34} header>{m.name}, {v.lb} pounds</T><View style={ks.gapBig}><Changed text={told ?? ''} onUndo={() => { w.undo(); setTold(null); setSettled(false); }} /></View>
        {w.changes[1] ? <T tone="soft" style={ks.gap}>{move(w.changes[1].id).name} comes down with it, to {w.changes[1].to}. It hasn’t been tried yet.</T> : null}
      </Arrive> : <Arrive on={`sit${id}`} style={s.ask}>
        <T kind="title" size={short ? 29 : 34} header>How did {v.lb} pounds sit?</T>
        <View style={s.words}>{(Object.keys(SITS) as Sits[]).map((k) => <Btn key={k} kind="soft" left id={`tsw-${k}`} tone={skin.ink} label={SITS[k]} onPress={() => sits(k)} style={s.word} />)}
          <Btn kind="plain" left id="tsw-hurt" label="It hurt somewhere" onPress={() => setWrong(true)} /></View>
      </Arrive>}
    </Screen>
  );

  const later = screen === 'home2', sheet = open ? w.now[open] : null, c = w.changes[0];
  return (
    <Screen on={screen} tabs={<Tabs on={later ? 'plan' : 'today'} />} foot={later ? null : <Btn id="tsw-save" label="Keep this fitting" onPress={() => go('home2')} />}
      over={<Sheet open={!!open} onClose={() => setOpen(null)} label="One weight">{open && sheet ? <>
        <T kind="title" size={32} header>{move(open).name}, {sheet.lb}</T><T>{sheet.known === 'open' ? 'Not known yet. This is a light guess.' : `${sheet.why}.`}</T>
        <View style={s.sheetRow}><T kind="strong" style={ks.fill}>Change it myself</T><Nudge name={move(open).name} onLess={() => w.feel(open, 'heavy', 'You asked for lighter')} onMore={() => w.feel(open, 'light', 'You asked for heavier')} /></View>
        {c?.id === open ? <Changed text={`${c.to < c.from ? 'Down' : 'Up'} from ${c.from} to ${c.to}.${w.changes[1] ? ` ${move(w.changes[1].id).name} moved with it.` : ''}`} onUndo={w.undo} /> : null}
        <Btn id="tsw-refit" label="Fit it again, two minutes" onPress={() => { setRefit(open); setOpen(null); setTries(0); setTold(null); w.quiet(); go('try'); }} style={ks.gap} />
      </> : null}</Sheet>}>
      <T tone="soft" style={s.date}>{later ? 'Tuesday 9 February' : 'Tuesday 29 December'}</T>
      <T kind="title" size={36} header>{later ? 'Has anything come loose?' : 'Your fitting'}</T>
      <T style={s.sub}>{later ? 'Six weeks in these weights. If one feels too easy or too much, tap it. If not, leave them be.' : 'Starting weights, each from how it sat today.'}</T>
      <View style={s.list}>{MOVES.filter((x) => !out.includes(x.id)).map((x, n) => { const q = w.now[x.id]; return (
        <Arrive key={x.id} delay={n * 50}><Btn id={`tsw-fit-${x.id}`} kind="plain" left tone={skin.ink} label={`${x.name}, ${q.lb}`} onPress={() => { w.quiet(); setOpen(x.id); }} style={s.name} /><T size={17} tone="soft">{q.known === 'open' ? 'Not tried yet, a light guess' : q.why}</T></Arrive>
      ); })}</View>
      {out.length ? <View style={ks.gapBig}><T tone="soft">Set aside: {out.map((x) => move(x).name.toLowerCase()).join(', ')}.</T><Btn kind="plain" left label="Put them back" onPress={() => setOut([])} style={s.name} /></View> : null}
    </Screen>
  );
}
const s = StyleSheet.create({
  told: { marginBottom: 6 }, sub: { marginTop: 8 }, ask: { marginTop: 8 }, words: { marginTop: 18, gap: 10 }, word: { minHeight: 62, borderRadius: 31 }, date: { marginTop: 14, marginBottom: 6 }, list: { marginTop: 18, gap: 14 }, name: { paddingHorizontal: 0, minHeight: 44, paddingVertical: 4 }, sheetRow: { flexDirection: 'row', alignItems: 'center', marginTop: 16 },
});
