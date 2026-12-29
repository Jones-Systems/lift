// 7. Refined: the week comes first. You write a few words on a day and that is already a plan; what is inside can wait until
// the evening before, or the day itself. Weeks are pages you turn, and a week ahead is only pencilled in until you get
// there. What is missing is said about the week, never about one workout.
// Pattern: a trip planner, where a day gets a title long before it gets a schedule. New: a workout can stay a title.
import { useState } from 'react';
import { Arrive, Bar, Box, Btn, Changed, Chip, Coach, Ico, IconBtn, Input, Link, Numbers, Page, st, T, Tabs, Tap, useBuild, useItemRows, useLook, useRoom, useTell } from './kit';
import { about, add, AREAS, Cap, compose, dateIn, DAYS, dayOf, draft, gaps, GAPS, inWords, item, join, joined, list, lower, moveOf, MOVES, plural, remove, say, shift, type Area, type Day, type Draft, type Item } from './model';

type Entry = { title: string; items: readonly Item[]; /** The numbers stay blank until you do it. */ blank: boolean };
type WeekPage = Partial<Record<Day, Entry>>;
type Scope = 'only' | 'on';
const known = (title: string, moves: readonly string[]): Entry => ({ title, items: moves.map((id) => item(id)), blank: false });
const BASE: WeekPage = { Mon: known('Full body', ['goblet-squat', 'bench-press', 'farmer-carry']), Sat: { title: 'Long walk', items: [], blank: true } };
const TITLES = ['Arms and hips', 'Legs', 'Something short', 'Back and shoulders'] as const;
const areasIn = (title: string): Area[] => AREAS.filter((a) => title.toLowerCase().includes(a.name.toLowerCase().replace(/s$/, ''))).map((a) => a.id);
type At = 'week' | 'day' | 'after';

export function Take7({ state }: { state: string }) {
  const l = useLook(), room = useRoom(), filled = ['day', 'inside', 'missing', 'weeks', 'saved', 'later', 'ahead'].includes(state), mine: Entry = { title: 'Arms and hips', items: ['inside', 'saved', 'missing', 'weeks', 'ahead', 'later'].includes(state) ? compose(['arms', 'hips'], 26).map((x, i) => ({ ...x, key: `a${i}` })) : [], blank: true };
  const [pages, setPages] = useState<readonly WeekPage[]>(() => { const one = filled ? { ...BASE, Thu: mine } : BASE; return state === 'saved' || state === 'later' || state === 'ahead' ? [one, one, one, one, one, one] : state === 'weeks' ? [one, one, one, one] : [one]; });
  const [week, setWeek] = useState(state === 'later' ? 2 : state === 'ahead' ? 3 : 0), [at, go] = useState<At>(state === 'day' || state === 'inside' ? 'day' : state === 'weeks' ? 'after' : 'week'), [writing, setWriting] = useState<Day | null>(state === 'write' || state === 'clash' ? (state === 'clash' ? 'Sat' : 'Thu') : null), [words, setWords] = useState(''), [open, setOpen] = useState<Day>('Thu');
  useTell([at, week, writing].join());
  const [note, setNote] = useState<{ day: Day; text: string; was: readonly WeekPage[] } | null>(null), [ask, setAsk] = useState<{ day: Day; entry: Entry | null } | null>(null), [hush, setHush] = useState(false), here = pages[week] ?? {}, now = state === 'later' ? 2 : 0;
  const put = (day: Day, entry: Entry | null, scope: Scope = 'on', text?: string) => { setNote({ day, text: text ?? (entry ? 'Written down' : 'Rubbed out'), was: pages }); setPages(pages.map((p, i) => { if (i < week || (scope === 'only' && i !== week)) return p; const { [day]: _, ...more } = p; return entry ? { ...more, [day]: entry } : more; })); setAsk(null); };
  /** In a week with others behind it, a change asks whether it is for this one day or from here on. */
  const offer = (day: Day, entry: Entry | null, text?: string) => { if (pages.length > 1 && week < pages.length - 1) setAsk({ day, entry }); else put(day, entry, 'on', text); };
  const write = (day: Day, text: string) => { const t = text.trim(); setWriting(null); setWords(''); if (!t) return; const had = here[day]; offer(day, had ? { ...had, title: `${had.title}, then ${lower(t)}` } : { title: Cap(t), items: [], blank: true }); };
  const all = Object.values(here).flatMap((e) => e?.items ?? []), gap = gaps(all).filter((g) => g === 'pull' || g.startsWith('small'))[0], range = dateIn('Mon', week + 1).replace('Jan', 'January').replace('Feb', 'February').replace('Mar', 'March');
  // The day this person wrote on; anything not in the week they began with.
  const own = DAYS.find((d) => here[d.id] && here[d.id] !== BASE[d.id])?.id, ownDay = own ? here[own]! : null, ownName = own ? dayOf(own).name : '', empty = DAYS.slice(2).filter((d) => !here[d.id]).map((d) => d.name), addTo = (move: string) => { if (own && ownDay) put(own, { ...ownDay, items: add(ownDay.items, move) }, 'on', `Added ${moveOf(move).low}`); };

  if (at === 'after') return (
    <Page g={20} head={<Bar back={() => go('week')} />} foot={<Btn testID="tbw-save" label={pages.length > 1 ? `Keep ${inWords(pages.length)} weeks` : 'Keep just this week'} onPress={() => { setWeek(0); go('week'); }} />}>
      <T s="title" head>Carry on like this?</T><T soft>The weeks ahead are copies you can still change, one day at a time. They count only when you get there.</T>
      <Box row wrap g={8}>{([1, 4, 6, 8] as const).map((n) => <Chip key={n} testID={`tbw-weeks-${n}`} label={n === 1 ? 'Only this week' : `${Cap(inWords(n))} weeks`} on={pages.length === n} onPress={() => setPages(Array.from({ length: n }, () => pages[0]))} />)}</Box>
      <Box>{pages.map((p, i) => <Box key={i} row g={14} minH={56}><Box w={72}><T s="lead" face="title" soft={i > 0}>{dateIn('Mon', i + 1)}</T></Box><T soft={i > 0} f>{DAYS.filter((d) => p[d.id]).map((d) => `${d.name}, ${lower(p[d.id]!.title)}`).join('. ')}</T></Box>)}</Box>
    </Page>
  );
  if (at === 'day') return <DayPage day={open} week={week} entry={here[open] ?? { title: 'Something', items: [], blank: true }} onBack={() => go('week')} onKeep={(entry) => { go('week'); offer(open, entry, 'Filled in'); }} />;
  return (
    <Page g={0} tabs={<Tabs at="plan" />} head={<Box row minH={56} jc="space-between"><Box ml={-10}><IconBtn testID="tbw-prev-week" name="chevron-left" label="The week before" off={week === 0} onPress={() => { setNote(null); setWeek(week - 1); }} /></Box><Box ai="center"><T s="head" head>{`Week of ${range}`}</T><T s="small" soft>{week > now ? 'Pencilled in' : week < now ? 'Done' : 'This week'}</T></Box><Box mr={-10}><IconBtn testID="tbw-next-week" name="chevron-right" label="The week after" off={week >= pages.length - 1} onPress={() => { setNote(null); setWeek(week + 1); }} /></Box></Box>}
      foot={pages.length === 1 && own ? <Btn testID="tbw-after" label="Carry on after this week" kind="quiet" onPress={() => go('after')} /> : undefined}>
      {own || week ? null : <Box pt={6} pb={10}><T soft>Tap an empty day and write what it is for. A few words are enough to begin with.</T></Box>}
      <Arrive key={week} from={0}>{DAYS.map((d) => { const e = here[d.id], on = writing === d.id, past = week < now, ahead = week > now, thisNote = note?.day === d.id ? note : null, thisAsk = ask?.day === d.id ? ask : null; return (
        <Box key={d.id}>
          <Box row g={10} ai="flex-start" minH={on ? 60 : 64} py={7}>
            <Box w={84} pt={4}><T face="italic" s="name" c={d.id === 'Tue' && week === 0 ? l.main : l.soft}>{room.big ? d.id : d.name}</T><T s="small" soft>{dateIn(d.id, week + 1).split(' ')[1]}</T></Box>
            {on ? (
              <Box f g={8} pb={6}><Box row bb={2} bc={l.main}><Input testID="tbw-title" autoFocus s="lead" face="title" value={words} onChangeText={setWords} onSubmitEditing={() => write(d.id, words)} placeholder="What is this day for?" accessibilityLabel={`What is ${d.name} for?`} style={st.fill} /><IconBtn name={words.trim() ? 'check' : 'x'} label={words.trim() ? 'Write it down' : 'Close'} onPress={() => (words.trim() ? write(d.id, words) : setWriting(null))} c={l.main} /></Box>
                {e ? <T s="small" c={l.note}>{`${e.title} is already on this day. Writing here adds to it.`}</T> : null}
                <Box row wrap g={8}>{(e ? ['Hips, short', 'Shoulders, short'] : TITLES).map((t) => <Chip key={t} role="button" label={t} onPress={() => write(d.id, t)} testID={`tbw-title-${t.split(' ')[0].toLowerCase()}`} />)}</Box></Box>
            ) : e ? (
              <Tap testID={`tbw-open-${d.id}`} label={`${d.name}: ${e.title}. ${insideSay(e)}`} onPress={() => { setOpen(d.id); if (!past && d.id !== 'Sat') go('day'); else setWriting(past ? null : d.id); }} f minH={48} down={l.quiet} r={l.small}><T s="lead" face={ahead ? 'italic' : 'title'} c={ahead ? l.soft : undefined}>{e.title}</T><T s="small" soft>{insideSay(e)}</T></Tap>
            ) : <Tap testID={`tbw-write-${d.id}`} label={`${d.name} is empty. Write something`} onPress={() => { setNote(null); setWriting(d.id); }} off={past} f minH={48} down={l.quiet} r={l.small}>{past ? null : <Ico name="plus" s={20} c={l.main} />}</Tap>}
            {e && !on && !past && d.id !== 'Mon' ? <Box mr={-12}><IconBtn testID={`tbw-rub-${d.id}`} name="x" s={18} c={l.soft} label={`Take ${e.title} off ${d.name}`} onPress={() => offer(d.id, null)} /></Box> : null}
          </Box>
          {thisAsk ? <Arrive><Box bg={l.quiet} r={l.round} p={14} mb={10} g={10}><T>{thisAsk.entry ? `Only on ${dateIn(d.id, week + 1)}, or every ${d.name} from then on?` : `Take it off ${dateIn(d.id, week + 1)} only, or every ${d.name} from then on?`}</T><Box row wrap g={8}><Chip role="button" testID="tbw-scope-only" label={`Only ${dateIn(d.id, week + 1)}`} onPress={() => put(d.id, thisAsk.entry, 'only', `Changed on ${dateIn(d.id, week + 1)}`)} /><Chip role="button" testID="tbw-scope-on" label="From then on" onPress={() => put(d.id, thisAsk.entry, 'on', `Changed from ${dateIn(d.id, week + 1)} on`)} /></Box></Box></Arrive> : null}
          {thisNote ? <Arrive><Box row jc="space-between" g={8} minH={44}><T s="small" soft f live>{thisNote.text}</T><Link testID="tbw-undo" label="Undo" icon="undo-2" s="small" onPress={() => { setPages(thisNote.was); setNote(null); }} end /></Box></Arrive> : null}
        </Box>); })}</Arrive>
      <Box pt={16} g={12}>
        {own && ownDay && !hush ? <Coach items={all} place="Or tell Coach about your week" onAct={(a) => { if (a.do === 'add') addTo(a.move); }}
          says={!ownDay.items.length ? `${ownName} has a name. Choose what goes in now, or let me suggest something the evening before.` : gap ? `Nothing written this week ${GAPS[gap].verb}. ${empty.length ? `${list(empty)} ${empty.length > 1 ? 'are' : 'is'} empty, and ` : ''}${ownName} has room for one more.` : null}
          answers={!ownDay.items.length ? [{ label: 'The evening before is good', go: () => setHush(true) }, { label: 'Choose now', go: () => { setOpen(own); go('day'); } }] : gap ? [{ label: `${moveOf(GAPS[gap].moves[0]).name} on ${ownName}`, testID: 'tbw-gap-add', go: () => addTo(GAPS[gap].moves[0]) }, { label: 'The week is fine', go: () => setHush(true) }] : []} /> : null}
        <T s="small" soft>{pages.length > 1 ? `${plural(pages.length, 'week')} are written, to ${dateIn('Sun', pages.length)}. Nothing starts until you press Start.` : 'What you write is kept as you write it. Nothing starts until you press Start.'}</T>
      </Box>
    </Page>
  );
}
const insideSay = (e: Entry) => (e.items.length ? `${plural(e.items.length, 'movement')}, ${about(e.items)}` : /walk/i.test(e.title) ? 'Your own time' : 'To be chosen later');

/** What is inside one day. It may stay empty, and its numbers may stay blank. */
function DayPage({ day, week, entry, onBack, onKeep }: { day: Day; week: number; entry: Entry; onBack: () => void; onKeep: (e: Entry) => void }) {
  const l = useLook(), b = useBuild((): Draft => draft({ name: entry.title, items: entry.items }), shift), [blank, setBlank] = useState(entry.blank), [open, setOpen] = useState<string | null>(null), [more, setMore] = useState(!entry.items.length), items = b.d.items, rows = useItemRows(b, (k) => setOpen(open === k ? null : k));
  const areas = areasIn(b.d.name), near = MOVES.filter((m) => !items.some((x) => x.move === m.id) && (!areas.length || areas.some((a) => m.areas[0] === a))).slice(0, 6);
  return (
    <Page r={rows} g={8} head={<Bar back={onBack} right={<T soft>{items.length ? about(items) : ''}</T>} />} foot={<Btn testID="tbw-keep" label={items.length ? 'Keep this day' : 'Keep it as a title'} onPress={() => onKeep({ title: b.d.name || 'Something', items, blank })} />}>
      <T s="lead" face="italic" soft>{`${dayOf(day).name}, ${dateIn(day, week + 1)}`}</T>
      <Input testID="tbw-name" s="title" face="title" value={b.d.name} onChangeText={(name) => b.change({ name })} accessibilityLabel="What this day is for" />
      {items.length ? null : <Box g={12} pb={6}><T soft>It can stay a title. Or put something in it now.</T><Box self="flex-start"><Btn kind="quiet" testID="tbw-suggest" label="Let Coach suggest, I will check" onPress={() => { b.change({ items: compose(areas.length ? areas : ['legs', 'back'], 26) }, 'Coach wrote these in', 'gap0'); setMore(false); }} /></Box></Box>}
      <Changed b={b} at="gap0" />
      {items.map((x, i) => { const on = open === x.key; return rows.row(x.key, (
        <Box key={x.key}>
          <Box row><Tap testID={`tbw-row-${i + 1}`} label={`${moveOf(x.move).name}. ${blank ? 'Numbers on the day' : say(x)}`} expanded={on} onPress={() => setOpen(on ? null : x.key)} f minH={62} py={8} down={l.quiet} r={l.small}><T s="lead" face="title">{moveOf(x.move).name}</T><T s="small" soft>{`${blank && !on ? 'You fill in the numbers as you go' : say(x)}${joined(items, i) ? ', then straight to' : ''}`}</T></Tap>{rows.dots(x.key, i)}</Box>
          {on ? <Arrive><Box g={6} pb={8}>{blank ? <Box self="flex-start"><Link s="small" label="Set the numbers now instead" onPress={() => setBlank(false)} testID="tbw-numbers" /></Box> : <Numbers x={x} on={(f, by) => b.num(x.key, f, by)} />}<Box row wrap g={20}>{i < items.length - 1 ? <Link s="small" testID="tbw-pair" label={joined(items, i) ? 'One at a time' : 'Back to back with the next'} onPress={() => b.change({ items: join(items, x.key) })} /> : null}<Link s="small" soft testID="tbw-drop" label="Take it out" onPress={() => { setOpen(null); b.change({ items: remove(items, x.key) }, `Took out ${moveOf(x.move).low}`, `gap${i}`); }} /></Box></Box></Arrive> : null}
          <Changed b={b} at={x.key} />{b.at === `gap${i + 1}` ? <Changed b={b} at={b.at} /> : null}
        </Box>)); })}
      <Changed b={b} at="list" />
      {items.length ? <Box g={8} pt={8}><T b>Sets, repetitions and weight</T><Box row wrap g={8}><Chip label="I fill them in on the day" on={blank} onPress={() => setBlank(true)} /><Chip label="Write them in now" on={!blank} onPress={() => setBlank(false)} testID="tbw-now" /></Box></Box> : null}
      <Box self="flex-start" pt={6}><Link icon={more ? 'minus' : 'plus'} label={more ? 'Close the list' : 'Add a movement'} onPress={() => setMore(!more)} testID="tbw-more" /></Box>
      {more ? <Box>{near.map((m) => <Tap key={m.id} testID={`tbw-add-${m.id}`} label={`Add ${m.name}. ${m.about}`} onPress={() => b.change({ items: add(items, m.id) })} row g={12} minH={60} py={6} down={l.quiet} r={l.small}><Box f><T s="name" face="title">{m.name}</T><T s="small" soft>{m.about}</T></Box><Ico name="plus" s={20} c={l.main} /></Tap>)}</Box> : null}
    </Page>
  );
}
