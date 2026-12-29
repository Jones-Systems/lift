// 6. Refined: four places to fill. A new workout is never blank: it opens as one page with four named places, and an empty
// place is the only thing that ever mentions a gap. Numbers belong to a place, not to each movement, and are written as a
// phrase. Over weeks you choose which one place grows. A change makes a new edition; the earlier one is kept.
// Pattern: a menu for a dinner, where the courses stand and only the dishes are chosen.
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { Arrive, Bar, Box, Btn, Chip, Coach, Ico, Input, Link, Page, Step, T, Tabs, Tap, useLook, useRoom, Week, st, useTell } from './kit';
import { about, Cap, dateIn, dayOf, inWords, item, list, moveOf, restSay, type Act, type Day, type Item } from './model';

type PlaceId = 'begin' | 'main' | 'small' | 'end';
type Place = { id: PlaceId; moves: readonly string[]; sets: number; amount: number; rest: number; /** Taken in turn, with the rest at the end of each round. */ turn: boolean; /** Left out on purpose. */ shut: boolean };
type Sheet = readonly Place[];
const ABOUT: Record<PlaceId, { name: string; open: string; from: readonly string[] }> = {
  begin: { name: 'To begin', open: 'Something easy to get warm', from: ['glute-bridge', 'dead-bug', 'band-pull-apart', 'step-up'] }, main: { name: 'The main work', open: 'One or two that ask the most of you', from: ['romanian-deadlift', 'goblet-squat', 'overhead-press', 'bent-over-row', 'bench-press', 'reverse-lunge'] },
  small: { name: 'The small muscles', open: 'Around your hips, shoulders or feet', from: ['side-leg-raise', 'band-turn-out', 'band-walk', 'toe-raise'] }, end: { name: 'To finish', open: 'One last thing before you go', from: ['farmer-carry', 'plank', 'side-plank', 'calf-raise'] },
};
const empty: Sheet = [{ id: 'begin', moves: [], sets: 2, amount: 10, rest: 30, turn: false, shut: false }, { id: 'main', moves: [], sets: 3, amount: 8, rest: 90, turn: false, shut: false }, { id: 'small', moves: [], sets: 2, amount: 12, rest: 30, turn: false, shut: false }, { id: 'end', moves: [], sets: 2, amount: 30, rest: 45, turn: false, shut: false }];
const full: Sheet = empty.map((p) => ({ ...p, moves: ({ begin: ['glute-bridge'], main: ['romanian-deadlift', 'overhead-press'], small: [], end: ['farmer-carry'] } as Record<PlaceId, string[]>)[p.id] }));
/** Two weeks on, the one place that grows has grown. */
const grown: Sheet = full.map((p) => (p.id === 'main' ? { ...p, amount: p.amount + 2 } : p));
/** Seconds for what is held, repetitions for the rest, so one phrase can cover a place. */
const amountOf = (p: Place, id: string) => (moveOf(id).hold ? (p.amount < 15 ? 30 : p.amount) : p.amount > 20 ? 10 : p.amount);
const itemsOf = (s: Sheet): Item[] => s.flatMap((p) => (p.shut ? [] : p.moves.map((id) => item(id, { key: `${p.id}-${id}`, sets: p.sets, amount: amountOf(p, id), rest: p.rest, ...(p.turn && p.moves.length > 1 ? { pair: p.id } : {}) }))));
const phrase = (p: Place) => { const held = p.moves.length > 0 && p.moves.every((id) => moveOf(id).hold), n = held ? `${amountOf(p, p.moves[0])} seconds` : inWords(p.moves.length ? amountOf(p, p.moves[0]) : p.amount > 20 ? 10 : p.amount); return `${Cap(inWords(p.sets))} ${p.turn && p.moves.length > 1 ? 'rounds' : 'sets'} of ${n}, ${p.rest >= 90 ? 'a good rest' : p.rest >= 45 ? 'a short rest' : 'hardly a rest'} between`; };
type At = 'plan' | 'sheet' | 'weeks' | 'saved' | 'later';

export function Take6({ state }: { state: string }) {
  const l = useLook(), begun = ['some', 'missing', 'words', 'weeks', 'saved', 'later', 'choose'].includes(state), [at, go] = useState<At>(({ blank: 'sheet', some: 'sheet', missing: 'sheet', words: 'sheet', choose: 'sheet', weeks: 'weeks', saved: 'saved', later: 'later' } as Record<string, At>)[state] ?? 'plan');
  useTell(at);
  const [h, setH] = useState<{ now: Sheet; was: Sheet | null; note: string | null; at: PlaceId | null }>({ now: state === 'later' ? grown : begun ? full : empty, was: null, note: null, at: null }), [name, setName] = useState(begun ? 'A good Thursday' : ''), [day, setDay] = useState<Day>('Thu'), [pick, setPick] = useState<PlaceId | null>(state === 'choose' ? 'small' : null), [words, setWords] = useState<PlaceId | null>(state === 'words' ? 'main' : null), [weeks, setWeeks] = useState(['weeks', 'saved', 'later'].includes(state) ? 6 : 1), [grow, setGrow] = useState<PlaceId | null>('main'), [old, setOld] = useState(false);
  const sheet = h.now, items = itemsOf(sheet), change = (id: PlaceId, to: Partial<Place>, note?: string) => setH({ now: sheet.map((p) => (p.id === id ? { ...p, ...to } : p)), was: sheet, note: note ?? null, at: id }), undo = () => { if (h.was) setH({ now: h.was, was: null, note: null, at: null }); }, later = at === 'later';
  const act = (a: Act) => { if (a.do === 'add') { const mv = moveOf(a.move), id: PlaceId = mv.small ? 'small' : mv.kind === 'trunk' ? 'end' : 'main', p = sheet.find((x) => x.id === id)!; change(id, { moves: [...p.moves, a.move], shut: false }, `${mv.name} is under ${ABOUT[id].name.toLowerCase()}`); } else if (a.do === 'drop') { const [id, ...m] = a.key.split('-'), p = sheet.find((x) => x.id === id)!; change(id as PlaceId, { moves: p.moves.filter((x) => x !== m.join('-')) }, 'Taken out'); } else if (a.do === 'shorter') change('main', { sets: Math.max(1, sheet[1].sets - 1) }, 'One set less'); };

  if (at === 'plan' || at === 'saved') return (
    <Page tabs={<Tabs at="plan" />} head={<Box minH={48} jc="center"><T b>Plan</T></Box>} g={20}>
      <Week on={day} busy={at === 'saved' ? { [day]: name } : {}} onPick={setDay} />
      {at === 'saved' ? (
        <Arrive><Box g={14}><Box g={4}><T s="lead" face="italic" soft>{weeks > 1 ? `${dayOf(day).name}s, ${dateIn(day, 1)} to ${dateIn(day, weeks)}` : `${dayOf(day).name}, ${dateIn(day, 1)}`}</T><T s="title" head>{name || 'Untitled'}</T></Box>
          {sheet.filter((p) => !p.shut && p.moves.length).map((p) => <Box key={p.id} g={0}><T s="small" soft>{ABOUT[p.id].name}</T><T s="lead" face="title">{list(p.moves.map((id, i) => (i ? moveOf(id).low : moveOf(id).name)))}</T></Box>)}
          <T soft>{`${Cap(about(items))}. Saved, and it waits until you press Start.`}</T><Box row wrap g={20}><Link testID="tbw-open" label="Open the page" onPress={() => go('sheet')} /><Link testID="tbw-copy" label="Copy to another day" onPress={() => { setName(`${name}, again`); setDay('Sun'); go('sheet'); }} /></Box></Box></Arrive>
      ) : (
        <Box g={16}><Box g={4}><T s="title" head>{`${dayOf(day).name} is open`}</T><T soft>A workout has four places here. Fill the ones you want and leave the rest.</T></Box>
          <Tap testID="tbw-start" label="Fill the four places" onPress={() => go('sheet')} bg={l.quiet} r={l.round} px={22} py={18} g={12} down={l.quietDown}>{sheet.map((p) => <Box key={p.id}><T s="lead" face="title">{ABOUT[p.id].name}</T><T s="small" soft>{ABOUT[p.id].open}</T></Box>)}<Box row g={6}><T b c={l.main}>Fill these in</T><Ico name="arrow-right" s={19} c={l.main} /></Box></Tap></Box>
      )}
    </Page>
  );
  if (at === 'weeks') { const g = grow ? sheet.find((p) => p.id === grow) : null; return (
    <Page g={20} head={<Bar back={() => go('sheet')} />} foot={<Btn testID="tbw-save" label={weeks > 1 ? `Save for ${inWords(weeks)} ${dayOf(day).name}s` : `Save for ${dayOf(day).name}`} onPress={() => go('saved')} />}>
      <T s="title" head>How long do you want to keep this page?</T>
      <Week on={day} onPick={setDay} />
      <Box row wrap g={8}>{([[1, 'One day'], [4, 'Four weeks'], [6, 'Six weeks'], [8, 'Eight weeks']] as const).map(([n, s]) => <Chip key={n} label={s} on={weeks === n} onPress={() => setWeeks(n)} testID={`tbw-weeks-${n}`} />)}</Box>
      {weeks > 1 ? <Arrive><Box g={12}><T s="head" head>One place can grow. Which?</T><T soft>The other places stay as they are, so only one thing asks more of you.</T>
        <Box>{sheet.filter((p) => p.moves.length && !p.shut).map((p) => { const on = grow === p.id; return <Tap key={p.id} testID={`tbw-grow-${p.id}`} role="radio" on={on} label={ABOUT[p.id].name} onPress={() => setGrow(on ? null : p.id)} row g={12} minH={66} py={8} px={14} mx={-14} r={l.small} bg={on ? l.wash : undefined} down={l.quiet}><Box f><T s="lead" face="title" c={on ? l.main : undefined}>{ABOUT[p.id].name}</T><T s="small" soft>{on ? growSay(p, weeks) : phrase(p)}</T></Box>{on ? <Ico name="check" c={l.main} /> : null}</Tap>; })}</Box>
        {g ? null : <T soft>Nothing grows. Every week is the same page.</T>}</Box></Arrive> : null}
    </Page>); }
  return (
    <Page g={0} head={<Bar back={() => go(later ? 'saved' : 'plan')} right={<T soft>{items.length ? about(items) : ''}</T>} />} foot={<Btn testID="tbw-next" off={!items.length} label={later ? `Use from ${dateIn(day, 3)}` : 'Next: how long to keep it'} note={later && h.was ? 'The January 14 page is kept' : undefined} onPress={() => go(later ? 'saved' : 'weeks')} />}>
      {later ? <Box g={8} pb={10}><T s="title" head>{name}</T><Box row wrap g={8}><Chip label="From January 28" on={!old} onPress={() => setOld(false)} testID="tbw-new-page" /><Chip label="January 14 and 21" on={old} onPress={() => setOld(true)} testID="tbw-old-page" /></Box><T soft>{old ? 'This is the page you used for the first two weeks. It stays readable.' : 'You are two weeks in. A change here begins a new page from January 28.'}</T></Box>
        : <Input testID="tbw-name" s="title" face="title" value={name} onChangeText={setName} placeholder="Name this page" accessibilityLabel="Name of the workout" />}
      {(old ? full : sheet).map((p, i) => <Course key={p.id} p={p} first={!i} still={old} picking={pick === p.id} wording={words === p.id} onPick={() => { setWords(null); setPick(pick === p.id ? null : p.id); }} onWords={() => { setPick(null); setWords(words === p.id ? null : p.id); }} change={(to, note) => change(p.id, to, note)} note={h.at === p.id ? h.note : null} undo={undo} />)}
      {old ? <Box pt={14} self="flex-start"><Link label="Go back to this page for good" onPress={() => { setH({ now: full, was: sheet, note: 'Back to the January 14 page', at: 'begin' }); setOld(false); }} testID="tbw-restore" /></Box> : <Box pt={20}><Coach items={items} says={null} onAct={act} place="Tell Coach what you would like" /></Box>}
    </Page>
  );
}
function growSay(p: Place, weeks: number): string { const id = p.moves[0], a = amountOf(p, id), s = moveOf(id).hold ? 5 : 1, half = Math.ceil(weeks / 2); return `${Cap(inWords(a))}${a > 12 ? '' : ''}, then one step more each week up to ${inWords(a + s * (half - 1))}; from week ${half + 1}, one more set, starting at ${inWords(a)} again`; }

/** One place on the page: its name, its phrase, and what stands in it, or an open line. */
function Course({ p, first, still, picking, wording, onPick, onWords, change, note, undo }: { p: Place; first: boolean; still: boolean; picking: boolean; wording: boolean; onPick: () => void; onWords: () => void; change: (to: Partial<Place>, note?: string) => void; note: string | null; undo: () => void }) {
  const l = useLook(), room = useRoom(), a = ABOUT[p.id], open = !p.moves.length, wide = Math.min(224, room.w * 0.56);
  if (p.shut) return <Box row jc="space-between" py={10} minH={64}><T s="lead" face="title" soft f>{`${a.name}: left out`}</T><Link label="Open it again" onPress={() => change({ shut: false })} testID={`tbw-reopen-${p.id}`} end /></Box>;
  return (
    <Box py={16} g={4}>
      <Box row jc="space-between" g={10}><T s="lead" face="italic" c={l.main} f head>{a.name}</T>{open || still ? null : <Link s="small" testID={`tbw-more-${p.id}`} label={picking ? 'Close' : 'Change'} onPress={onPick} end />}</Box>
      {open ? (
        <Tap testID={`tbw-open-${p.id}`} label={`${a.name} is open. Choose something`} expanded={picking} onPress={onPick} row g={12} minH={56} down={l.quiet} r={l.small}><Box f><T s="lead" face="title" soft>{a.open}</T></Box><Box w={40} h={40} r={20} bg={l.wash} ai="center" jc="center"><Ico name={picking ? 'chevron-up' : 'plus'} s={20} c={l.main} /></Box></Tap>
      ) : p.moves.map((id, i) => <Box key={id} g={0}><T s="head" head>{moveOf(id).name}</T>{p.turn && i < p.moves.length - 1 ? <T s="small" face="italic" soft>in turn with</T> : null}</Box>)}
      {open ? null : <Tap testID={`tbw-words-${p.id}`} label={`${phrase(p)}. Change`} expanded={wording} off={still} onPress={onWords} self="flex-start" minH={44} style={still ? { opacity: 1 } : undefined}><T soft under={!still}>{phrase(p)}</T></Tap>}
      {note ? <Arrive><Box row g={8} jc="space-between" minH={44}><T s="small" soft f live>{note}</T><Link testID="tbw-undo" label="Undo" icon="undo-2" s="small" onPress={undo} end /></Box></Arrive> : null}
      {wording ? <Arrive><Box bg={l.quiet} r={l.round} p={16} g={12}><Box row wrap g={10}><Step testID={`tbw-${p.id}-sets`} bg={l.raised} name={p.turn ? 'Rounds' : 'Sets'} value={String(p.sets)} canLess={p.sets > 1} canMore={p.sets < 6} less={() => change({ sets: p.sets - 1 })} more={() => change({ sets: p.sets + 1 })} /><Step testID={`tbw-${p.id}-amount`} bg={l.raised} name={p.moves.every((id) => moveOf(id).hold) ? 'Seconds' : 'Repetitions'} value={String(amountOf(p, p.moves[0]))} less={() => change({ amount: Math.max(1, amountOf(p, p.moves[0]) - (moveOf(p.moves[0]).hold ? 5 : 1)) })} more={() => change({ amount: Math.min(moveOf(p.moves[0]).hold ? 90 : 20, amountOf(p, p.moves[0]) + (moveOf(p.moves[0]).hold ? 5 : 1)) })} /><Step bg={l.raised} name="Rest" value={restSay(p.rest)} canLess={p.rest > 0} less={() => change({ rest: Math.max(0, p.rest - 15) })} more={() => change({ rest: Math.min(180, p.rest + 15) })} /></Box>{p.moves.length > 1 ? <Box row wrap g={8}><Chip label="One, then the other" on={!p.turn} onPress={() => change({ turn: false })} /><Chip label="In turn, back to back" on={p.turn} onPress={() => change({ turn: true })} testID="tbw-turn" /></Box> : null}<T s="small" soft>These words count for everything in this place. Weights stay open until the day.</T></Box></Arrive> : null}
      {picking ? <Arrive><Box g={8} pt={4}><ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -l.side, flexGrow: 0 }} contentContainerStyle={[st.aside, { paddingHorizontal: l.side }]}>{a.from.map((id) => { const mv = moveOf(id), on = p.moves.includes(id); return <Tap key={id} testID={`tbw-pick-${id}`} role="checkbox" on={on} label={`${mv.name}. ${mv.about}`} onPress={() => change({ moves: on ? p.moves.filter((x) => x !== id) : [...p.moves, id].slice(-3) }, on ? `${mv.name} is out` : undefined)} w={wide} minH={136} p={16} r={l.round} g={6} bg={on ? l.wash : l.quiet} bw={1.5} bc={on ? l.main : l.quiet} down={l.quietDown} style={{ justifyContent: 'flex-start' }}><Box row g={6} ai="flex-start"><T s="lead" face="title" f>{mv.name}</T>{on ? <Ico name="check" s={20} c={l.main} /> : null}</Box><T s="small" soft>{mv.about}</T></Tap>; })}</ScrollView>
        <Box row wrap g={20}>{p.moves.length > 1 ? <Link s="small" label="Change their order" testID="tbw-order" onPress={() => change({ moves: [...p.moves.slice(1), p.moves[0]] }, `${moveOf(p.moves[1]).name} comes first`)} /> : null}<Link s="small" soft label="Leave this place out" testID={`tbw-shut-${p.id}`} onPress={() => { onPick(); change({ shut: true }); }} /></Box></Box></Arrive> : null}
    </Box>
  );
}
