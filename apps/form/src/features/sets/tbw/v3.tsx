// 3. Standard: one sentence you can change. What you ask Coach for becomes a sentence, and the sentence is the whole editor:
// tap a word to change it and the workout under it follows. Leaving something out adds "without …" to the sentence, and
// tapping that puts it back. Weeks are more words at the end. Pattern: trip search that reads as one sentence.
import { useMemo, useState } from 'react';
import { Arrive, Bar, Box, Btn, Chip, Coach, Ico, IconBtn, Input, Link, Numbers, Page, T, Tabs, Tap, useLook, useType, Week, useTell } from './kit';
import { about, Cap, AREAS, compose, dateIn, dayOf, findMove, gaps, GAPS, inWords, list, moveOf, patch, ruleSay, RULES, say, step, type Area, type Day, type Item, type Rule } from './model';
import { Typed } from './v2';

type Wish = { areas: readonly Area[]; mins: number; pairs: boolean; day: Day; weeks: number; rule: Rule; without: readonly string[]; plus: readonly string[]; /** Changes count from now on, or for one day. */ from: 'on' | 'only' };
type Slot = 'areas' | 'mins' | 'pairs' | 'day' | 'weeks' | 'rule' | 'from';
const START: Wish = { areas: ['arms', 'hips'], mins: 30, pairs: false, day: 'Thu', weeks: 1, rule: 'reps', without: [], plus: [], from: 'on' };
/** Reads a wish. Whatever it could not use comes back word for word. */
export function readWish(text: string): { wish: Wish; unused: string | null } {
  const parts = text.toLowerCase().split(/[,.;]/).map((p) => p.trim()).filter(Boolean); let wish: Wish = { ...START, areas: [] }; const unused: string[] = [];
  for (const p of parts) {
    let hit = false; const found = AREAS.filter((a) => p.includes(a.name.toLowerCase().replace(/s$/, ''))).map((a) => a.id); if (found.length) { wish = { ...wish, areas: [...new Set([...wish.areas, ...found])] }; hit = true; }
    const n = /half an hour/.test(p) ? 30 : /quarter/.test(p) ? 15 : /an hour/.test(p) ? 60 : Number(/(\d+)\s*min/.exec(p)?.[1] ?? 0); if (n) { wish = { ...wish, mins: n }; hit = true; } else if (/short/.test(p)) { wish = { ...wish, mins: 20 }; hit = true; }
    if (/two at a time|back to back|superset/.test(p)) { wish = { ...wish, pairs: true }; hit = true; }
    const no = /(?:no|without)\s+(.+)/.exec(p), id = no ? findMove(no[1]) : null; if (id) { wish = { ...wish, without: [...wish.without, id] }; hit = true; }
    const w = /(\d+|four|six|eight)\s*weeks/.exec(p); if (w) { wish = { ...wish, weeks: Number(w[1]) || { four: 4, six: 6, eight: 8 }[w[1]] || 4 }; hit = true; }
    if (!hit) unused.push(p);
  }
  return { wish: { ...wish, areas: wish.areas.length ? wish.areas : START.areas }, unused: unused.length ? unused.join(', ') : null };
}
const areaSay = (a: readonly Area[]) => list(AREAS.filter((x) => a.includes(x.id)).sort((x, y) => a.indexOf(x.id) - a.indexOf(y.id)).map((x) => x.name.toLowerCase()));
type At = 'coach' | 'sentence' | 'saved' | 'later';

export function Take3({ state }: { state: string }) {
  const l = useLook(), later0 = state === 'later', [at, go] = useState<At>(state === 'saved' ? 'saved' : later0 ? 'later' : ['built', 'word', 'unsure', 'missing', 'weeks'].includes(state) ? 'sentence' : 'coach');
  useTell(at);
  const [name, setName] = useState(''), [naming, setNaming] = useState(false);
  const [w, setW] = useState<Wish>(() => (state === 'weeks' || state === 'saved' || later0 ? { ...START, weeks: 4 } : START)), [was, setWas] = useState<Wish | null>(null), [slot, setSlot] = useState<Slot | null>(state === 'word' ? 'areas' : state === 'weeks' ? 'rule' : null), [unused, setUnused] = useState<string | null>(state === 'unsure' ? 'like the one at camp' : null);
  const [own, setOwn] = useState<Record<string, Partial<Item>>>({}), [open, setOpen] = useState<string | null>(null), later = at === 'later';
  const items = useMemo(() => compose(w.areas, w.mins, w).map((x) => ({ ...x, key: x.move, ...own[x.move] })), [w, own]), gap = gaps(items)[0], before = useMemo(() => (was ? compose(was.areas, was.mins, was).map((x) => x.move) : null), [was]);
  const change = (to: Partial<Wish>) => { setWas(w); setW({ ...w, ...to }); }, undo = () => { if (was) { setW(was); setWas(null); } }, wish = (text: string) => { const r = readWish(text); setW(r.wish); setUnused(r.unused); setWas(null); go('sentence'); };
  const num = (key: string, f: 'sets' | 'amount' | 'load' | 'rest', by: 1 | -1) => { const next = step(items, key, f, by).find((x) => x.key === key); if (next) setOwn({ ...own, [key]: { sets: next.sets, amount: next.amount, load: next.load, rest: next.rest } }); };

  if (at === 'coach') return (
    <Page tabs={<Tabs at="coach" />} head={<Box minH={48} jc="center"><T b>Coach</T></Box>} g={20}>
      <T s="title" head>{'What do you\nhave in mind?'}</T>
      <T soft>Say it the way you would to a friend. I turn it into a sentence you can change, with the workout under it.</T>
      <Typed place="Arms and hips, half an hour" onSend={wish} />
      <Box g={2}>{['Arms and hips, half an hour', 'Something short for my back and legs', 'Shoulders and hips, two at a time, 30 minutes'].map((s, i) => <Tap key={s} testID={`tbw-wish-${i + 1}`} label={s} onPress={() => wish(s)} row g={12} minH={58} down={l.quiet}><T s="name" f>{s}</T><Ico name="arrow-up-right" s={20} c={l.main} /></Tap>)}</Box>
    </Page>
  );
  const word = (id: Slot, text: string): Piece => ({ id, text }), pieces: Piece[] = [
    ...(later ? [word('from', w.from === 'on' ? `From ${dateIn(w.day, 3)} on,` : `Only on ${dateIn(w.day, 3)},`), { text: 'about' }] : [{ text: 'About' }]), word('mins', `${w.mins} minutes`), { text: 'for' }, word('areas', areaSay(w.areas)), { text: 'done' }, word('pairs', w.pairs ? 'two at a time' : 'one at a time'),
    ...(w.weeks > 1 ? [{ text: 'every' }, word('day', dayOf(w.day).name), { text: 'for' }, word('weeks', `${inWords(w.weeks)} weeks,`), word('rule', `${ruleSay(w.rule)}`)] : [{ text: 'on' }, word('day', `${dayOf(w.day).name},`), word('weeks', 'once')]),
    ...w.without.map((id): Piece => ({ text: `without ${moveOf(id).name.toLowerCase()}`, back: () => change({ without: w.without.filter((x) => x !== id) }), strong: true })), ...w.plus.map((id): Piece => ({ text: `and a ${moveOf(id).name.toLowerCase()}`, back: () => change({ plus: w.plus.filter((x) => x !== id) }), strong: true })),
  ];
  if (at === 'saved') return (
    <Page tabs={<Tabs at="plan" />} head={<Box minH={48} jc="center"><T b>Plan</T></Box>} g={18}>
      <Week on={w.day} busy={{ [w.day]: name || 'Your sentence' }} onPick={() => undefined} />
      <Arrive><Box g={10}><T s="small" soft>{`${dayOf(w.day).name}, ${dateIn(w.day, 1)}`}</T>{naming ? <Box bg={l.raised} r={l.round} px={14}><Input testID="tbw-name" autoFocus s="head" face="title" value={name} onChangeText={setName} onSubmitEditing={() => setNaming(false)} placeholder="Call it something" accessibilityLabel="Name of the workout" /></Box> : <T s="title" head>{name.trim() || Cap(`${areaSay(w.areas)}, about ${w.mins} minutes`)}</T>}<T s="lead" soft>{w.weeks > 1 ? `Every ${dayOf(w.day).name} for ${inWords(w.weeks)} weeks, ${ruleSay(w.rule)}.` : 'Once.'}</T><T soft>{list(items.map((x, i) => (i ? moveOf(x.move).name.toLowerCase() : moveOf(x.move).name)))}.</T></Box></Arrive>
      <Box g={0}><T soft>Saved. It starts when you press Start on the day.</T><Box row wrap g={18}><Link testID="tbw-open" label="Change a word" onPress={() => go('sentence')} /><Link testID="tbw-naming" label={naming ? 'Keep the name' : 'Give it a name'} onPress={() => setNaming(!naming)} /><Link label="Start another from this" onPress={() => { change({ weeks: 1 }); setSlot('areas'); go('sentence'); }} /></Box></Box>
    </Page>
  );
  const gapWord = gap && !w.plus.length && !later ? GAPS[gap] : null;
  return (
    <Page g={0} pad={false} head={<Bar back={() => go(later ? 'saved' : 'coach')} title={later ? 'Weeks 1 and 2 are done' : undefined} right={was ? <Link testID="tbw-undo" icon="undo-2" label="Undo" onPress={undo} end /> : null} />}
      foot={<Btn testID="tbw-save" label={later ? (w.from === 'on' ? 'Save for the weeks ahead' : `Save for ${dateIn(w.day, 3)}`) : w.weeks > 1 ? `Save ${inWords(w.weeks)} ${dayOf(w.day).name}s` : `Save for ${dayOf(w.day).name}`} onPress={() => { setSlot(null); go('saved'); }} />}>
      <Box px={l.side} pb={14}>
        <Sentence pieces={pieces} open={slot} onSlot={(id) => setSlot(slot === id ? null : id)} />
        {gapWord ? <Box row wrap ai="center"><T s="lead" soft>{`There is no ${gapWord.noun} in it.`} </T><Link testID="tbw-gap-add" label={`Add a ${moveOf(gapWord.moves[0]).name.toLowerCase()}`} onPress={() => change({ plus: [gapWord.moves[0]] })} /></Box> : null}
      </Box>
      {slot ? <Arrive key={slot}><Box bg={l.quiet} px={l.side} py={16} g={12}>
        {slot === 'areas' ? <><T b>Which parts? The first one leads.</T><Box row wrap g={8}>{AREAS.map((a) => <Chip key={a.id} role="checkbox" testID={`tbw-area-${a.id}`} label={a.name} on={w.areas.includes(a.id)} onPress={() => { const next = w.areas.includes(a.id) ? w.areas.filter((x) => x !== a.id) : [...w.areas, a.id]; if (next.length) change({ areas: next }); }} />)}</Box></> : null}
        {slot === 'mins' ? <Box row wrap g={8}>{[15, 20, 30, 45].map((n) => <Chip key={n} label={`${n} minutes`} on={w.mins === n} onPress={() => change({ mins: n })} testID={`tbw-mins-${n}`} />)}</Box> : null}
        {slot === 'pairs' ? <><Box row wrap g={8}><Chip label="One at a time" on={!w.pairs} onPress={() => change({ pairs: false })} /><Chip label="Two at a time" on={w.pairs} onPress={() => change({ pairs: true })} testID="tbw-two" /></Box><T s="small" soft>Two at a time means you go from one movement straight to the other, then rest. More fits in the same minutes.</T></> : null}
        {slot === 'day' ? <Week on={w.day} onPick={(day) => change({ day })} /> : null}
        {slot === 'weeks' ? <Box row wrap g={8}>{[1, 4, 6, 8].map((n) => <Chip key={n} label={n === 1 ? 'Once' : `${Cap(inWords(n))} weeks`} on={w.weeks === n} onPress={() => change({ weeks: n })} testID={`tbw-weeks-${n}`} />)}</Box> : null}
        {slot === 'rule' ? <Box row wrap g={8}>{RULES.map((r) => <Chip key={r.id} label={r.name} on={w.rule === r.id} onPress={() => change({ rule: r.id })} />)}</Box> : null}
        {slot === 'from' ? <><Box row wrap g={8}><Chip label={`${dateIn(w.day, 3)} and after`} on={w.from === 'on'} onPress={() => change({ from: 'on' })} /><Chip label={`Only ${dateIn(w.day, 3)}`} on={w.from === 'only'} onPress={() => change({ from: 'only' })} testID="tbw-only" /></Box><T s="small" soft>The two weeks you did stay in your history as you did them.</T></> : null}
      </Box></Arrive> : null}
      {unused ? <Box px={l.side} py={14}><Coach items={items} onAct={(a) => { setUnused(null); if (a.do === 'add') change({ plus: [...w.plus, a.move] }); }} says={`I used everything except “${unused}”. Is there a movement from it you want in here?`} answers={[{ label: 'Leave that out', go: () => setUnused(null), testID: 'tbw-leave' }, { label: 'Farmer carry', go: () => { setUnused(null); change({ plus: [...w.plus, 'farmer-carry'] }); } }]} place="Or name the movement" /></Box> : null}
      <Box px={l.side} pt={14} g={2}>
        <Box row jc="space-between"><T b>{`${Cap(inWords(items.length))} movements`}</T><T soft>{about(items)}</T></Box>
        {items.map((x, i) => { const on = open === x.key, fresh = before && !before.includes(x.move), nextTo = !!x.pair && items[i + 1]?.pair === x.pair; return (
          <Box key={x.key}>
            <Box row><Tap testID={`tbw-row-${i + 1}`} label={`${moveOf(x.move).name}, ${say(x)}`} expanded={on} onPress={() => setOpen(on ? null : x.key)} f minH={60} py={8} down={l.quiet}><Box row g={8}><T s="name">{moveOf(x.move).name}</T>{fresh ? <T s="small" b c={l.main}>New</T> : null}</Box><T s="small" soft>{`${say(x)}${nextTo ? ', then straight to' : ''}`}</T></Tap><IconBtn testID={`tbw-out-${i + 1}`} name="x" s={19} label={`Leave out ${moveOf(x.move).name.toLowerCase()}`} c={l.soft} onPress={() => change(w.plus.includes(x.move) ? { plus: w.plus.filter((p) => p !== x.move) } : { without: [...w.without, x.move] })} /></Box>
            {on ? <Arrive><Box pb={14}><Numbers x={x} on={(f, by) => num(x.key, f, by)} /></Box></Arrive> : null}
          </Box>); })}
        {before ? before.filter((id) => !items.some((x) => x.move === id) && !w.without.includes(id)).map((id) => <T key={id} s="small" soft strike>{moveOf(id).name}</T>) : null}
      </Box>
      <Box px={l.side} pt={16}><Coach items={items} says={null} onAct={(a) => { if (a.do === 'add') change({ plus: [...w.plus, a.move] }); else if (a.do === 'drop') change({ without: [...w.without, a.key] }); else change({ mins: Math.max(15, w.mins - 10) }); }} place="Say it another way" /></Box>
    </Page>
  );
}
type Piece = { id?: Slot; text: string; back?: () => void; strong?: boolean };
/** The sentence. Plain words are plain; a word with a line under it opens its choices. */
function Sentence({ pieces, open, onSlot }: { pieces: readonly Piece[]; open: Slot | null; onSlot: (id: Slot) => void }) {
  const l = useLook(), t = useType('sentence');
  return (
    <Box row wrap g={0} testID="tbw-sentence">
      {pieces.flatMap((p, i) => (p.id || p.back ? [
        <Tap key={`${p.id ?? p.text}`} testID={p.id ? `tbw-word-${p.id}` : 'tbw-word-back'} label={p.back ? `${p.text}. Tap to undo` : `${p.text}. Tap to change`} expanded={p.id ? open === p.id : undefined} onPress={() => (p.id ? onSlot(p.id) : p.back?.())} minH={Math.max(46, t.lineHeight)} px={4} mr={5} r={8} bg={p.id && open === p.id ? l.wash : undefined} down={l.wash}><Box bb={2} bc={l.main}><T s="sentence" c={l.main} style={{ lineHeight: Math.round(t.fontSize * 1.18) }}>{p.text}</T></Box></Tap>,
      ] : p.text.split(' ').map((word, n) => <Box key={`${i}-${n}`} minH={Math.max(46, t.lineHeight)} jc="center" mr={6} px={1}><T s="sentence" style={{ lineHeight: Math.round(t.fontSize * 1.18) }}>{word}</T></Box>)))}
    </Box>
  );
}
