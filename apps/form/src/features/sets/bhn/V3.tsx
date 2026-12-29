// 3. Standard: written like a note. One line to write on, in your own words. Form picks out the number, the arm and the
// date and says what it understood before anything is kept. No setup: writing about a number is choosing it.
// Pattern: quick-add in calendar and to-do apps, where a plain sentence becomes an entry.
import { useEffect, useState } from 'react';
import { KINDS, MIN, NOW, OTHERS, addPoint, addSit, average, check, clockLong, daysBetween, emptyDb, forget, isMorning, livedInDb, longDate, readLine, say, show, startOfDay, usual, usualShort, type Kind, type Point, type Reading, type Sit } from './data';
import { Handout, Manage, RestOfApp, VeryHigh, otherLine, type VersionProps } from './shared';
import { look } from './tokens';
import { Box, Btn, Chip, Ease, Field, Glyph, Link, Pair, RoundBtn, Screen, Sideways, T, Tap, Undo, useRoomy, useSkin, useStore, type TabId } from './ui';

type Entry = { id: string; at: number; kind: Kind; sit?: Sit; point?: Point };
const SPOKEN = '132 over 84, left arm, slept badly';

export function V3({ state, onScreen }: VersionProps) {
  const c = useSkin(), roomy = useRoomy(), empty = state === 'empty', store = useStore(() => (empty ? emptyDb() : livedInDb(['bp', 'weight', 'waist', 'grip', 'balance', 'lab']))), { db } = store;
  const [tab, setTab] = useState<TabId>('progress'), [text, setText] = useState(state === 'slip' ? '84 over 132, left arm' : state === 'high' ? '188 over 124' : ''), [find, setFind] = useState<Kind | 'all'>('all'), [open, setOpen] = useState<string | null>(null);
  const [page, setPage] = useState<'none' | 'print' | 'high'>(state === 'high' ? 'high' : 'none'), [sure, setSure] = useState(false), [hearing, setHearing] = useState(false), [fixing, setFixing] = useState<string | null>(null), [nudge, setNudge] = useState('Never');
  useEffect(onScreen, [onScreen, tab, page, find, open]);
  useEffect(() => { if (!hearing) return undefined; const id = setTimeout(() => { setText(SPOKEN); setHearing(false); }, 1100); return () => clearTimeout(id); }, [hearing]);

  const got = readLine(text), u = usual(db.sits), r: Reading | null = got?.kind === 'bp' ? { up: got.up!, low: got.low! } : null, x = r ? check(r.up, r.low, u) : null;
  const typing = !!r && String(r.low).length < 2, blocked = !!x && (x.kind === 'swap' || x.kind === 'odd' || (x.kind === 'far' && !sure)) && !typing;
  const recent = db.sits.find((s) => s.id === db.sits.at(-1)?.id && s.at > NOW - 10 * MIN && s.r.length === 1 && s.id !== fixing);
  const write = () => {
    if (!got) return;
    if (r) {
      if (x?.kind === 'veryHigh') { setPage('high'); return; }
      if (blocked) return;
      if (fixing) store.change('new', `Corrected to ${say(r)}.`, (d) => ({ ...d, sits: d.sits.map((s) => (s.id === fixing ? { ...s, r: [r], arm: got.arm ?? s.arm, how: 'hand', note: got.rest || s.note } : s)) }));
      else if (recent) store.change('new', `Second reading added. Averaged: ${say(average([...recent.r, r]))}.`, (d) => ({ ...d, sits: d.sits.map((s) => (s.id === recent.id ? { ...s, r: [...s.r, r] } : s)) }));
      else store.change('new', 'Written down.', (d) => addSit(d, { at: NOW, arm: got.arm ?? 'left', how: 'hand', r: [r], note: got.rest || undefined }));
    } else store.change('new', 'Written down.', (d) => addPoint(d, got.kind as Exclude<Kind, 'bp'>, { at: NOW, value: got.value!, side: got.arm, how: 'hand' }));
    setText(''); setSure(false); setFixing(null); setOpen(null); setFind('all');
  };
  const entries: Entry[] = [...(db.kept.includes('bp') ? db.sits.map((s) => ({ id: s.id, at: s.at, kind: 'bp' as Kind, sit: s })) : []), ...OTHERS.filter((n) => db.kept.includes(n)).flatMap((n) => db.points[n].map((p) => ({ id: `${n}${p.id}`, at: p.at, kind: n as Kind, point: p })))]
    .filter((e) => find === 'all' || e.kind === find).sort((a, b) => b.at - a.at);
  const days: { day: number; list: Entry[] }[] = [];
  for (const e of entries) { const day = startOfDay(e.at); if (days.at(-1)?.day === day) days.at(-1)!.list.push(e); else days.push({ day, list: [e] }); }

  if (tab !== 'progress') return <RestOfApp tab={tab} onTab={setTab} go={() => setTab('progress')} goLabel="Open your notebook, in Progress" />;
  const old = db.sits.find((s) => s.id === fixing), when = old ? `${longDate(old.at)}, in the ${isMorning(old.at) ? 'morning' : 'evening'}` : 'this morning';
  const heard = !got ? null : r ? `Blood pressure ${show(r)}, ${got.arm ?? old?.arm ?? 'left'} arm, ${when}${got.rest ? `. Your words: “${got.rest}”` : ''}` : `${KINDS[got.kind].name} ${got.value} ${KINDS[got.kind].unit}${got.arm ? `, ${got.arm}` : ''}, today`;

  return (
    <>
      <Screen tab="progress" onTab={setTab} scrollKey={find} footer={
        <Box gap={10}>
          {got && !typing ? <Ease on={blocked ? 'ask' : 'heard'}><Box bg={c.quiet} r={22} px={16} py={12} gap={8}>
            {x?.kind === 'swap' ? <><T live>{x.ask}</T><Pair><Btn small label={`Yes, ${say(x.fix)}`} testID="bhn-3-fix" onPress={() => setText(text.replace(/\d+\s*(\/|over|on)\s*\d+/i, say(x.fix)))} /></Pair></>
              : x?.kind === 'odd' ? <T live>{x.ask} Change it below.</T>
                : x?.kind === 'far' && !sure ? <><T live>{x.ask}</T><Pair><Btn small label="Yes, that’s right" testID="bhn-3-sure" onPress={() => setSure(true)} /></Pair></>
                  : <><T role="small" tint="soft">{fixing ? 'This replaces the old one' : recent && r ? 'Second reading of this sitting' : 'Form understood'}</T><T role="strong" live>{heard}</T></>}
          </Box></Ease> : text && !got ? <T role="small" tint="soft">Add a number and what it is, like “weight 81.4”.</T> : null}
          <Box row middle gap={8}><Box flex><Field label="Write a number in your own words" hint={hearing ? 'Listening' : recent ? (roomy ? 'The second?' : 'And the second reading?') : roomy ? '132 over 84' : '132 over 84, left arm'} value={text} onChange={(v) => { setText(v); setSure(false); }} onSend={write} testID="bhn-3-line" /></Box>
            {text ? <Tap label="Write it down" testID="bhn-3-write" onPress={write} style={[look.noteSend, { backgroundColor: got && !blocked ? c.accent : c.quiet }]}><Glyph name="check" tint={got && !blocked ? 'onAccent' : 'soft'} /></Tap>
              : <RoundBtn name="mic" label="Say it instead" testID="bhn-3-say" onPress={() => setHearing(true)} />}</Box>
        </Box>}>
        <Box row middle between wrap gap={6} pt={8} minH={48}><T role="strong">Progress</T><Link label="Page for my doctor" testID="bhn-3-page" onPress={() => setPage('print')} /></Box>
        <Box gap={14} pt={6}>
          <T role="title" heading>Notebook</T>
          {db.kept.length ? <Sideways gap={8}>{(['all', ...db.kept] as (Kind | 'all')[]).map((n) => <Chip key={n} role="radio" label={n === 'all' ? 'Everything' : KINDS[n].short} on={find === n} testID={`bhn-3-find-${n}`} onPress={() => { setFind(n); setOpen(null); }} />)}</Sideways> : null}
          {find !== 'all' ? <Ease on={find}><Box gap={6} bg={c.quiet} r={c.radius} p={20}>
            <T role="head" heading>{find === 'bp' ? (u ? `Usually ${usualShort(u)}` : 'Five sittings make a usual range') : KINDS[find].name}</T>
            <T role="small">{find === 'bp' ? (u ? `From your last ${u.from} sittings. Single readings wander; this moves slowly.` : '') : otherLine(db, find) ?? 'Nothing written yet.'}</T>
            <Manage store={store} kind={find} where="new" onGone={() => setFind('all')} />
          </Box></Ease> : null}
          <Undo store={store} at="new" />
          {!entries.length ? <Box gap={14} pt={12}>
            <T role="head" heading>Nothing here yet.</T>
            <T>Write the first number below, the way you’d say it. If you never write one, this page stays empty.</T>
            <T tint="soft">“132 over 84, left arm”{'\n'}“Waist 93 cm”{'\n'}“Stood 26 seconds on my left leg”</T>
          </Box> : null}
          {days.map(({ day, list }, i) => { const quiet = i > 0 ? daysBetween(day, days[i - 1].day) : 0; return (
            <Box key={day} gap={6} mt={6}>
              {quiet > 21 ? <T tint="soft" style={look.quietWeeks}>Nothing written for {Math.round(quiet / 7)} weeks.</T> : null}
              <T role="small" tint="soft">{day === startOfDay(NOW) ? 'Today' : longDate(day)}</T>
              {list.map((e) => { const s = e.sit, p = e.point, on = open === e.id; return (
                <Box key={e.id}>
                  <Tap on={on} testID={`bhn-3-entry-${e.id}`} label={s ? `${say(average(s.r))}. ${on ? 'Close' : 'Open'}` : undefined} onPress={() => setOpen(on ? null : e.id)} style={look.noteLine}>
                    {s ? <T><T role="numS" tabular>{show(average(s.r))}</T>  {isMorning(s.at) ? 'in the morning' : 'in the evening'}, {s.arm} arm.{s.note ? ` ${s.note}.` : ''}</T>
                      : <T><T role="numS" tabular>{p!.value}</T>  {KINDS[e.kind].unit}, {e.kind === 'lab' ? 'LDL cholesterol' : KINDS[e.kind].name.toLowerCase()}{p!.side ? `, ${p!.side}` : ''}.</T>}
                  </Tap>
                  {on ? <Ease><Box gap={4} px={16} style={[look.noteOpen, { borderLeftColor: c.accent }]}>
                    <T role="small">{s ? `${s.r.length > 1 ? `Average of ${s.r.map(show).join(' and ')}` : 'One reading'}, at ${clockLong(s.at)}. ${s.how === 'hand' ? 'Written by you.' : s.how === 'camera' ? 'Copied from the cuff.' : 'From Apple Health.'}` : p!.how === 'hand' ? 'Written by you.' : p!.how === 'paper' ? 'From a lab paper.' : 'From Apple Health.'}</T>
                    <Box row wrap gap={18}>{s ? <Link label="Correct it" icon="pencil" testID="bhn-3-correct" onPress={() => { setFixing(s.id); setText(`${say(s.r[0])}, ${s.arm} arm${s.note ? `, ${s.note.toLowerCase()}` : ''}`); }} /> : null}
                      <Link label="Tear it out" icon="trash-2" tint="ink" testID="bhn-3-tear" onPress={() => { store.change('new', 'Torn out.', (d) => (s ? { ...d, sits: d.sits.filter((y) => y.id !== s.id) } : d.points[e.kind as 'rhr'].length === 1 ? forget(d, e.kind) : { ...d, points: { ...d.points, [e.kind]: d.points[e.kind as 'rhr'].filter((y) => y.id !== p!.id) } })); setOpen(null); }} /></Box>
                  </Box></Ease> : null}
                </Box>); })}
            </Box>); })}
          {entries.length ? <Box gap={8} pt={18}><T role="small" tint="soft">The notebook never asks for anything, unless you want it to.</T><Box row wrap gap={8}>{['Never', 'Sunday evenings', 'Mornings'].map((n) => <Chip key={n} role="radio" label={n} on={nudge === n} onPress={() => setNudge(n)} />)}</Box></Box> : null}
        </Box>
      </Screen>
      {page === 'print' ? <Handout store={store} onBack={() => setPage('none')} /> : null}
      {page === 'high' ? <VeryHigh first={r ?? { up: 188, low: 124 }} onWrong={() => setPage('none')} onDone={(all) => { store.change('new', all.length > 1 ? 'Both are written down.' : 'Written down.', (d) => addSit(d, { at: NOW, arm: got?.arm ?? 'left', how: 'hand', r: all })); setText(''); setPage('none'); }} /> : null}
    </>
  );
}
