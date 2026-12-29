// 1. Standard: write it like a note. The workout is a page of lines. Each line is typed the way people scribble it and is
// read as they go; a line that is not clear asks its own question. The day and the weeks are the last line of the page.
// Pattern: a notes app, and recipe apps that read an ingredient out of a typed line.
import { useRef, useState, type ReactNode } from 'react';
import type { TextInput } from 'react-native';
import { Arrive, Bar, Box, Btn, Chip, Coach, Ico, Input, Link, Page, T, Tabs, Tap, useLook, useRoom, useRows, Week, useTell } from './kit';
import { about, dateIn, dayOf, fromRead, gaps, GAPS, hear, inWeek, lower, moveOf, NOTE, plural, read, readWhen, ruleSay, SAVED, say, settle, shift, suggest, tidy, weigh, type Act, type Ask, type Item, type Read, type Rule } from './model';

type Line = { key: string; r: Read };
type Held = { lines: readonly Line[]; was: readonly Line[] | null; note: string | null; at: string | null };
let made = 0;
const line = (words: string, over: Partial<Read> = {}): Line => { made += 1; return { key: `l${made}`, r: Object.keys(over).length ? settle(read(words), over) : read(words) }; };
const clear = (l: Line) => !!l.r.move && !l.r.ask;
/** The workout the page describes. Lines that still ask something are kept as words and left out of the count. */
function itemsOf(lines: readonly Line[]): Item[] {
  const out: Item[] = []; for (const l of lines) { if (!clear(l)) continue; const last = out[out.length - 1]; if (l.r.pair && last && !last.pair) { last.pair = `p${last.key}`; out.push(fromRead(l.r, { key: l.key, pair: last.pair, sets: last.sets })); } else out.push(fromRead(l.r, { key: l.key })); } return tidy(out);
}
const SNIPS = ['3 x 10', 'each side', '30 sec', '@ 20 lb', 'rest 1 min'] as const;
type At = 'plan' | 'page' | 'saved' | 'later';
const settled = () => [line(NOTE[0]), line(NOTE[1]), line(NOTE[2]), line('curls 3x12 15'), line('band turn out 2x12 each side'), line(NOTE[5])];

export function Take1({ state }: { state: string }) {
  const l = useLook(), room = useRoom(), begin = state === 'pasted' || state === 'writing' ? NOTE.map((w) => line(w)) : ['when', 'missing', 'saved', 'later'].includes(state) ? settled() : [];
  const [at, go] = useState<At>(state === 'later' ? 'later' : state === 'saved' ? 'saved' : state === 'start' || !state ? 'plan' : 'page');
  useTell(at);
  const [h, setH] = useState<Held>({ lines: begin, was: null, note: null, at: null }), [name, setName] = useState(begin.length ? 'Thursday, legs and arms' : ''), [edit, setEdit] = useState<string | null>(null), [words, setWords] = useState(''), [next, setNext] = useState('');
  const [when, setWhen] = useState(['when', 'saved', 'later'].includes(state) ? 'thu, 4 weeks, +1 rep' : ''), [whenOpen, setWhenOpen] = useState(state === 'when'), [quiet, setQuiet] = useState(false), [day, setDay] = useState<'Thu' | string>('Thu'), [scope, setScope] = useState<'on' | 'only'>('on');
  const nextRef = useRef<TextInput>(null), base = useRef(begin), later = at === 'later', items = itemsOf(h.lines), open = h.lines.filter((x) => !clear(x)).length, plan = readWhen(when), gap = gaps(items).filter((g) => g !== 'legs')[0];
  const change = (lines: readonly Line[], note?: string, where?: string) => setH((s) => ({ lines, was: s.lines, note: note ?? null, at: where ?? null })), undo = () => setH((s) => (s.was ? { lines: s.was, was: null, note: null, at: null } : s));
  const nameOf = (key: string) => { const r = h.lines.find((x) => x.key === key)?.r; return r?.move ? moveOf(r.move).name : r?.words ?? ''; };
  const rows = useRows({ keys: h.lines.map((x) => x.key), nameOf, move: (from, to) => change(shiftLines(h.lines, from, to), `Moved to line ${to + 1}`, h.lines[from].key), hush: () => { setEdit(null); setH((s) => ({ ...s, note: null, at: null })); }, onTap: (key) => begins(key) });
  const begins = (key: string) => { const x = h.lines.find((i) => i.key === key); if (!x) return; setEdit(key); setWords(x.r.words); };
  const keep = (key: string) => { const old = h.lines.find((x) => x.key === key); setEdit(null); if (!old || old.r.words === words) return; if (!words.trim()) { drop(key); return; } change(h.lines.map((x) => (x.key === key ? { key, r: read(words) } : x)), 'Line changed', key); };
  const drop = (key: string) => { const i = h.lines.findIndex((x) => x.key === key); setEdit(null); change(h.lines.filter((x) => x.key !== key), `Took out ${lower(nameOf(key))}`, `gap${i}`); };
  const push = (text = next) => { if (!text.trim()) return; change([...h.lines, line(text.trim())]); setNext(''); setTimeout(() => nextRef.current?.focus(), 30); };
  const act = (a: Act) => { if (a.do === 'add') { const mv = moveOf(a.move); change([...h.lines, line(`${mv.name} ${mv.sets}x${mv.amount}${mv.sides ? ' each side' : ''}`)], `Wrote down ${mv.low}`, 'end'); } else if (a.do === 'drop') drop(a.key); else if (a.do === 'shorter') { const first = h.lines.find((x) => (x.r.sets ?? 0) > 2); if (first) change(h.lines.map((x) => (x.key === first.key ? { ...x, r: { ...x.r, sets: (x.r.sets ?? 3) - 1 } } : x)), 'One set less', first.key); } };
  const Note = ({ where }: { where: string }) => (h.note && h.at === where ? <Arrive><Box row g={8} jc="space-between" minH={44}><T s="small" soft f live>{h.note}</T><Link testID="tbw-undo" label="Undo" icon="undo-2" s="small" onPress={undo} end /></Box></Arrive> : null);

  if (at === 'plan' || at === 'saved') {
    const done = at === 'saved', set = done ? plan.day : null, on = done ? !set || day === set : day === 'Thu';
    return (
      <Page tabs={<Tabs at="plan" />} head={<Box minH={48} jc="center"><T b>Plan</T></Box>} g={18}>
        <T s="title" head>{'Your week,\nyour pace.'}</T>
        <Week on={day as 'Thu'} busy={set ? { [set]: name } : {}} onPick={setDay} />
        {done && on ? (
          <Arrive><Box bg={l.wash} r={l.round + 4} p={18} g={6}>
            <T s="small" soft>{set ? `${dayOf(set).name}, ${dateIn(set, 1)}` : 'Not on a day yet'}</T><T s="head" head>{name || 'Untitled'}</T>
            <T soft>{`${plural(items.length, 'movement')}, ${about(items)}${plan.weeks > 1 ? `. ${set ? `${dayOf(set).name}s for ` : ''}${plan.weeks} weeks` : ''}`}</T>
            <T s="small" soft>{open ? `Saved. ${plural(open, 'line')} kept as you wrote ${open === 1 ? 'it' : 'them'}.` : set ? 'Saved. It starts when you press Start on the day.' : 'Saved. Open it and write a day when you know.'}</T>
            <Box row wrap g={16} pt={4}><Link testID="tbw-open" label="Open the page" onPress={() => go('page')} /><Link testID="tbw-copy" label="Make a copy" onPress={() => { setName(`${name}, copy`); setWhen(''); go('page'); }} /></Box>
          </Box></Arrive>
        ) : (
          <Box g={4}>
            <T s="head" head>{on || !done ? `${dayOf(day as 'Thu').name} is ${dayOf(day as 'Thu').has ? 'set' : 'open'}` : dayOf(day as 'Thu').name}</T>
            <Tap testID="tbw-write" label="Write a workout" onPress={() => { go('page'); setTimeout(() => nextRef.current?.focus(), 60); }} row g={12} minH={64} bg={l.raised} r={l.round} px={16} down={l.quiet}><Ico name="pencil" c={l.main} /><T s="lead" soft f>Write what you have in mind</T></Tap>
            <Box self="flex-start"><Link testID="tbw-paste" icon="clipboard-list" label="Paste from your notes" onPress={() => { change(NOTE.map((w) => line(w))); setName('Thursday, legs and arms'); go('page'); }} /></Box>
          </Box>
        )}
        <Box g={2}><T s="small" soft>Written earlier</T>{SAVED.map((w) => <Tap key={w.id} label={w.name} onPress={() => { change(w.moves.map((id) => line(moveOf(id).name))); setName(`${w.name}, copy`); go('page'); }} row minH={56} jc="space-between" down={l.quiet}><Box f><T s="name">{w.name}</T><T s="small" soft>{`${w.when}, ${w.moves.length} movements`}</T></Box><Ico name="copy" s={19} c={l.soft} /></Tap>)}</Box>
      </Page>
    );
  }
  const typing = !!next.trim(), hints = typing ? suggest(next) : [];
  return (
    <Page r={rows} g={0} head={<Bar back={() => go(later ? 'saved' : 'plan')} right={later ? <T s="small" soft>Week 3 of 4</T> : <T s="small" soft>{items.length ? about(items) : ''}</T>} />}
      foot={edit || typing ? <Box g={6}><Box row wrap g={8}>{SNIPS.slice(0, room.w < 390 ? 4 : 5).map((s) => <Chip key={s} role="button" label={s} onPress={() => (edit ? setWords((w) => `${w.trim()} ${s}`) : setNext((w) => `${w.trim()} ${s}`))} />)}</Box><Btn testID="tbw-keep" label={edit ? 'Keep this line' : 'Next line'} onPress={() => (edit ? keep(edit) : push())} /></Box>
        : <Btn testID="tbw-save" label={later ? (scope === 'on' ? 'Save from week 3 on' : 'Save for January 28 only') : plan.day ? 'Save' : 'Save without a day'} note={open ? `${plural(open, 'line')} still ${open === 1 ? 'has' : 'have'} a question` : undefined} off={!h.lines.length} onPress={() => { if (plan.day) setDay(plan.day); go('saved'); }} />}>
      <Input testID="tbw-name" s="title" face="title" value={name} onChangeText={setName} placeholder="Name it, or leave it" accessibilityLabel="Name of the workout" />
          {h.lines.length > 1 && !typing && !edit ? <Box g={6}>
            <Tap testID="tbw-when" label={`When. ${plan.day ? whenSay(when) : 'Not on a day yet'}`} expanded={whenOpen} onPress={() => setWhenOpen(!whenOpen)} row g={12} minH={52} down={l.quiet}><Ico name="calendar-days" c={l.main} /><Box f>{plan.day || plan.weeks > 1 ? <T>{whenSay(when)}</T> : <T soft>No day yet. Write one here.</T>}</Box><Ico name={whenOpen ? 'chevron-up' : 'chevron-down'} s={20} c={l.soft} /></Tap>
            {whenOpen ? <Arrive><Box bg={l.quiet} r={l.round} px={16} py={6} g={8} pb={14}><Input testID="tbw-when-words" value={when} onChangeText={setWhen} placeholder="thu, 4 weeks, +1 rep" accessibilityLabel="When, in your own words" autoCapitalize="none" s="lead" /><Box row wrap g={8}>{(['thu', '4 weeks', '+1 rep', '+5 lb'] as const).map((s) => <Chip key={s} role="button" label={s} onPress={() => setWhen((w) => (w.trim() ? `${w.trim().replace(/,$/, '')}, ${s}` : s))} />)}</Box>{plan.unknown ? <T s="small" c={l.note}>{`I did not use “${plan.unknown}”. A day, a number of weeks, and what grows is what I can read here.`}</T> : null}{plan.weeks > 1 ? <Weeks items={items} weeks={plan.weeks} rule={plan.rule} /> : null}</Box></Arrive> : null}
          </Box> : null}
      {later ? <Box g={10} pb={8}><T soft>Weeks 1 and 2 are done and stay as you did them. What you change here counts for:</T><Box row wrap g={8}><Chip on={scope === 'on'} label="Week 3 and after" onPress={() => setScope('on')} /><Chip on={scope === 'only'} label="Only January 28" onPress={() => setScope('only')} /></Box></Box> : null}
      {!h.lines.length ? <T soft>One movement on each line, any way you like. “rdl 3x10 65” is fine. Start a line with + to do it back to back with the one above.</T> : null}
      <Note where="gap0" />
      {h.lines.map((x, i) => rows.row(x.key, <Box key={x.key}>
        <Written x={x} i={i} week={later ? 3 : 1} rule={plan.rule} items={items} old={later ? base.current.find((o) => o.key === x.key) : undefined} editing={edit === x.key} words={words} setWords={setWords} onOpen={() => begins(x.key)} onKeep={() => keep(x.key)} dots={rows.dots(x.key, i)} first={i === 0}
          answer={(to) => change(h.lines.map((o) => (o.key === x.key ? { ...o, r: settle(o.r, to) } : o)), 'Got it', x.key)} drop={() => drop(x.key)} pair={() => change(h.lines.map((o) => (o.key === x.key ? { ...o, r: { ...o.r, pair: !o.r.pair } } : o)), x.r.pair ? 'On its own again' : 'Back to back with the line above', x.key)} />
        <Note where={x.key} />{h.at === `gap${i + 1}` ? <Note where={`gap${i + 1}`} /> : null}
      </Box>))}
      {later ? null : <Box bg={l.raised} r={l.round} px={14} mx={-14} mt={6} minH={58} jc="center"><Input testID="tbw-next" inputRef={nextRef} s="lead" value={next} onChangeText={setNext} onSubmitEditing={() => push()} blurOnSubmit={false} autoCapitalize="none" placeholder={h.lines.length ? 'Next movement' : 'First movement'} accessibilityLabel="Write a movement" /></Box>}
      {typing ? <Reading words={next} hints={hints.map((m) => m.name)} onHint={(n) => setNext(`${n.toLowerCase()} `)} /> : null}
      <Note where="end" />
      {h.lines.length > 1 && !typing && !edit ? (
        <Box pt={18} g={16}>
          {quiet || later ? null : <Coach items={items} onAct={act} says={gap ? `Nothing on this page ${GAPS[gap].verb}. ${moveOf(GAPS[gap].moves[0]).name}s would. If you meant it that way, leave it.` : 'That reads as a whole workout. Anything you want different?'} answers={gap ? [{ label: `Write down ${moveOf(GAPS[gap].moves[0]).low}`, go: () => act({ do: 'add', move: GAPS[gap].moves[0] }), testID: 'tbw-gap-add' }, { label: 'Leave it', go: () => setQuiet(true) }] : [{ label: 'It is good', go: () => setQuiet(true) }, { label: 'Make it shorter', go: () => act(hear('shorter', items).answers[0].act) }]} />}
        </Box>
      ) : null}
    </Page>
  );
}
function shiftLines(lines: readonly Line[], from: number, to: number): Line[] { const next = [...lines], [one] = next.splice(from, 1); next.splice(to, 0, one); return next; }
function whenSay(words: string): string { const p = readWhen(words); if (!p.day) return p.weeks > 1 ? `${p.weeks} weeks, no day yet` : 'No day yet'; return p.weeks > 1 ? `Thursdays from ${dateIn(p.day, 1)} to ${dateIn(p.day, p.weeks)}, ${ruleSay(p.rule)}`.replace('Thursdays', `${dayOf(p.day).name}s`) : `${dayOf(p.day).name}, ${dateIn(p.day, 1)}`; }

/** What a line being typed is read as, before it is kept. */
function Reading({ words, hints = [], onHint }: { words: string; hints?: readonly string[]; onHint?: (name: string) => void }) {
  const l = useLook(), r = read(words), known = !!r.move;
  return (
    <Box py={10} g={8}>
      <T s="small" soft>{known ? `Reads as ${moveOf(r.move!).low}${r.sets ? `, ${r.sets} sets` : ''}${r.amount ? ` of ${r.amount}${moveOf(r.move!).hold ? ' seconds' : ''}` : ''}${r.load ? `, ${r.load} lb` : ''}${r.pair ? ', back to back with the line above' : ''}` : 'Keep typing. If I cannot place it, I will ask.'}</T>
      {hints.length && !r.sets ? <Box row wrap g={8}>{hints.map((n) => <Tap key={n} label={n} onPress={() => onHint?.(n)} minH={44} px={14} r={22} bg={l.wash} down={l.quietDown}><T s="small" b c={l.main}>{n}</T></Tap>)}</Box> : null}
    </Box>
  );
}
function Written({ x, i, week, rule, items, old, editing, words, setWords, onOpen, onKeep, dots, first, answer, drop, pair }: { x: Line; i: number; week: number; rule: Rule; items: readonly Item[]; old?: Line; editing: boolean; words: string; setWords: (w: string) => void; onOpen: () => void; onKeep: () => void; dots: ReactNode; first: boolean; answer: (to: Partial<Read>) => void; drop: () => void; pair: () => void }) {
  const l = useLook(), room = useRoom(), ok = clear(x), it = items.find((o) => o.key === x.key), was = old && clear(old) ? fromRead(old.r) : null, numbers = it ? say(inWeek(it, week, rule), 'on the day') : '', before = was ? say(inWeek(was, week, rule), 'on the day') : '', changed = !!was && before !== numbers;
  if (editing) return (
    <Box bg={l.wash} r={l.round} px={14} pb={8} mt={4} mb={4}>
      <Input testID="tbw-line" s="lead" autoFocus value={words} onChangeText={setWords} onSubmitEditing={onKeep} autoCapitalize="none" accessibilityLabel={`Line ${i + 1}`} />
      <Reading words={words} />
      <Box row wrap g={14}>{first ? null : <Link label={x.r.pair ? 'Do it on its own' : 'Back to back with the one above'} s="small" onPress={pair} testID="tbw-pair" />}<Link label="Take it out" s="small" soft onPress={drop} testID="tbw-drop" /></Box>
    </Box>
  );
  return (
    <Box row ai="stretch">
      {x.r.pair && ok ? <Box w={3} bg={l.main} r={2} mt={-2} mb={12} mr={13} ml={2} /> : null}
      <Box f>
        <Tap testID={`tbw-line-${i + 1}`} label={`Line ${i + 1}. ${ok ? `${moveOf(x.r.move!).name}, ${numbers}` : x.r.words}`} hint="Opens the line to change it" onPress={onOpen} minH={62} py={9} down={l.quiet}>
          <Box row={!room.big} wrap={!room.big} jc="space-between" g={room.big ? 0 : 8}><T s="name" c={ok ? undefined : l.ink}>{ok ? moveOf(x.r.move!).name : x.r.words.replace(/^\+\s*/, '')}</T>{ok ? <Box row g={8}>{changed ? <T soft strike>{before}</T> : null}<T b={changed} soft={!changed} c={changed ? l.main : undefined}>{numbers}</T></Box> : null}</Box>
          {ok ? <T s="small" soft>{x.r.pair ? 'Straight after the one above, then rest' : it && moveOf(it.move).load === 'band' ? `“${x.r.words}”, with ${weigh(it)}` : `“${x.r.words}”`}</T> : null}
        </Tap>
        {!ok ? <Asking ask={x.r.ask} answer={answer} /> : null}
      </Box>
      {dots}
    </Box>
  );
}
/** One unclear line asks for itself, where it stands. */
function Asking({ ask, answer }: { ask: Ask | null; answer: (to: Partial<Read>) => void }) {
  const l = useLook(); if (!ask) return null;
  return <Box pb={12} g={8}><T s="small" c={l.note} b>{ask.text}</T><Box row wrap g={8}>{ask.answers.map((a) => <Chip key={a.label} role="button" label={a.label} onPress={() => answer(a.to)} testID={`tbw-answer-${a.label.split(' ')[0].toLowerCase()}`} />)}</Box></Box>;
}
export function Weeks({ items, weeks, rule }: { items: readonly Item[]; weeks: number; rule: 'same' | 'reps' | 'load' | 'sets' }) {
  const first = items.find((x) => x.load !== null || rule !== 'load') ?? items[0]; if (!first) return null;
  return <Box g={2}><T s="small" soft>{`${moveOf(first.move).name}, week by week`}</T><Box row wrap g={6}>{Array.from({ length: Math.min(weeks, 6) }, (_, i) => inWeek(first, i + 1, rule)).map((x, i) => <T key={i} s="small" b>{`${i ? '→ ' : ''}${rule === 'load' ? `${x.load} lb` : `${x.sets} × ${x.amount}`}`}</T>)}</Box></Box>;
}
