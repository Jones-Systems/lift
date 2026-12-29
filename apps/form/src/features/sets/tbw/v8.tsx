// 8. Clinical: fill the minutes. You start with the time you have, and the workout is drawn to scale down the side of it.
// Every movement is as tall as the minutes it takes; two taken back to back stand side by side and the open time grows.
// Whatever is still open says what would fit, and running over offers trims that add up. Over weeks the minutes are the
// thing that is held. Pattern: a calendar day, where things have the height of their time.
import { useState } from 'react';
import { Animated, View } from 'react-native';
import { Dial, Sets } from './dial';
import { Arrive, Bar, Box, Btn, Chip, Coach, Ico, IconBtn, Input, Link, Page, T, Tabs, Tap, useBuild, useGlide, useLook, useRoom, Week, st, useTell } from './kit';
import { about, add, compose, dateIn, dayOf, draft, gaps, GAPS, groups, inWeek, item, join, joined, minutes, moveOf, MOVES, patch, plural, remove, restSay, RULES, say, seconds, secondsIn, setsBy, shift, step, type Day, type Draft, type Field, type Item } from './model';

type At = 'plan' | 'build' | 'weeks' | 'saved' | 'later';
const base = (over: Partial<Draft> = {}) => draft({ items: [item('romanian-deadlift', { load: 65, key: 'a' }), item('overhead-press', { load: 20, key: 'b' }), item('biceps-curl', { load: 15, key: 'c' }), item('side-leg-raise', { key: 'd' })], name: 'Thursday 35', day: 'Thu', ...over });
const tooLong = () => base({ items: [...base().items, item('goblet-squat', { load: 35, key: 'e' }), item('bent-over-row', { load: 45, key: 'f' })] });

export function Take8({ state }: { state: string }) {
  const l = useLook(), room = useRoom(), begun = ['build', 'open', 'pair', 'over', 'missing', 'weeks', 'saved', 'later'].includes(state);
  const b = useBuild(() => (state === 'over' ? tooLong() : state === 'pair' ? base({ items: join(base().items, 'b') }) : state === 'later' ? base({ weeks: 6, rule: 'reps', items: base().items.map((x) => inWeek(x, 3, 'reps')) }) : begun ? base({ weeks: ['weeks', 'saved', 'later'].includes(state) ? 6 : 1, rule: 'reps' }) : draft({ day: 'Thu' })), shift);
  const [at, go] = useState<At>(({ weeks: 'weeks', saved: 'saved', later: 'later' } as Record<string, At>)[state] ?? (begun ? 'build' : 'plan')), [limit, setLimit] = useState(35), [sel, setSel] = useState<string | null>(state === 'build' || state === 'pair' ? 'b' : null), [field, setField] = useState<Field>('sets'), [effect, setEffect] = useState<string | undefined>(), [scope, setScope] = useState<'on' | 'only'>('on');
  useTell(at);
  const items = b.d.items, total = minutes(items), left = limit - total, x = items.find((i) => i.key === sel), i = x ? items.indexOf(x) : -1, day = dayOf(b.d.day ?? 'Thu'), later = at === 'later', gap = gaps(items)[0];
  const num = (f: Field, by: 1 | -1) => { if (!x) return; const next = step(items, x.key, f, by), d = minutes(next) - total; b.change({ items: next }); setEffect(d ? `${d > 0 ? '+' : '−'}${Math.abs(d)} min` : f === 'load' ? 'same time' : 'under a minute'); };

  if (at === 'plan') return (
    <Page tabs={<Tabs at="plan" />} head={<Box minH={48} jc="center"><T b>Plan</T></Box>} g={20}>
      <T s="title" head>{`How long do you have\non ${day.name}?`}</T>
      <Week on={b.d.day} onPick={(d: Day) => b.change({ day: d })} />
      <Box row wrap g={10}>{[20, 30, 35, 45, 60].map((n) => <Tap key={n} testID={`tbw-mins-${n}`} label={`${n} minutes`} onPress={() => { setLimit(n); go('build'); }} w={room.w < 390 ? 102 : 113} minH={88} ai="center" jc="center" r={l.round} bg={l.quiet} down={l.quietDown}><T s="number">{n}</T><T s="small" soft>min</T></Tap>)}<Tap testID="tbw-filled" label="Fill 35 minutes for me" onPress={() => { b.change({ items: compose(['hips', 'shoulders', 'back'], 35), name: '' }); setLimit(35); go('build'); }} w={room.w < 390 ? 102 : 113} minH={88} px={8} ai="center" jc="center" r={l.round} bg={l.wash} down={l.quietDown}><T s="small" b c={l.main} center>Fill 35 for me</T></Tap></Box>
      <T soft>You place movements in the time. Each one is drawn as long as it takes, rests included.</T>
    </Page>
  );
  if (at === 'saved') return (
    <Page tabs={<Tabs at="plan" />} head={<Box minH={48} jc="center"><T b>Plan</T></Box>} g={18}>
      <Week on={b.d.day} busy={{ [b.d.day ?? 'Thu']: b.d.name }} onPick={() => undefined} />
      <Arrive><Box bg={l.raised} r={l.round} p={18} g={12}><Box row jc="space-between" ai="flex-end" wrap={room.big}><Box f><T s="small" soft>{b.d.weeks > 1 ? `${day.name}s, ${dateIn(day.id, 1)} to ${dateIn(day.id, b.d.weeks)}` : `${day.name}, ${day.date}`}</T><T s="head" head>{b.d.name || `${day.name} ${limit}`}</T></Box><Box row ai="baseline" g={5}><T s="small" soft>about</T><T s="number">{total}</T><T s="small" soft>min</T></Box></Box>
        <Box row g={3} h={10}>{groups(items).map((g) => <View key={g[0].key} style={[{ flex: secondsIn(g), backgroundColor: l.main, opacity: g.length > 1 ? 1 : 0.55 }, st.share]} />)}<View style={[{ flex: Math.max(1, limit * 60 - seconds(items)), backgroundColor: l.quiet }, st.share]} /></Box>
        {items.map((o) => <Box key={o.key} row jc="space-between" g={8}><T f>{moveOf(o.move).name}</T><T soft>{say(o)}</T></Box>)}</Box></Arrive>
      <T soft>Saved. It starts when you press Start.</T>
      <Box row wrap g={18}><Link testID="tbw-open" label="Open the minutes" onPress={() => go('build')} /><Link label="Copy into 20 minutes" testID="tbw-copy" onPress={() => { setLimit(20); setSel(null); b.change({ name: 'Thursday 20', weeks: 1 }); go('build'); }} /></Box>
    </Page>
  );
  if (at === 'weeks') { const all = Array.from({ length: Math.max(b.d.weeks, 1) }, (_, n) => minutes(items.map((o) => inWeek(o, n + 1, b.d.rule)))), most = Math.max(...all, limit), longest = all.findIndex((m) => m > limit); return (
    <Page g={18} head={<Bar back={() => go('build')} title="Weeks" />} foot={<Btn testID="tbw-save" label={b.d.weeks > 1 ? `Save ${b.d.weeks} weeks` : 'Save this one'} onPress={() => go('saved')} />}>
      <Input testID="tbw-name" s="title" face="title" value={b.d.name} onChangeText={(name) => b.change({ name })} placeholder={`${day.name} ${limit}`} accessibilityLabel="Name" />
      <Box row wrap g={8}>{([1, 4, 6, 8] as const).map((n) => <Chip key={n} testID={`tbw-weeks-${n}`} label={n === 1 ? 'Once' : `${n} weeks`} on={b.d.weeks === n} onPress={() => b.change({ weeks: n })} />)}</Box>
      <Box bg={l.raised} r={l.round} px={16} pt={16} pb={12} g={8}><T s="small" soft>About how many minutes each week takes</T>
        <Box row g={room.w < 390 ? 4 : 8} h={150} ai="flex-end" pr={28}>{all.map((m, n) => <Box key={n} f ai="center" g={4}><Bar2 n={m} h={Math.round((m / most) * 112)} over={m > limit} /><T s="small" soft>{n + 1}</T></Box>)}
          <View pointerEvents="none" style={[st.limit, { bottom: 26 + Math.round((limit / most) * 112), borderColor: l.edge }]}><View style={st.limitName}><T s="small" soft>{limit}</T></View></View></Box></Box>
      <Box g={8}><T b>What grows</T><Box row wrap g={8}>{RULES.map((r) => <Chip key={r.id} label={r.name} on={b.d.rule === r.id} onPress={() => b.change({ rule: r.id })} testID={`tbw-rule-${r.id}`} />)}</Box></Box>
      {longest >= 0 ? <Coach items={items} onAct={(a) => b.act(a)} says={`Week ${longest + 1} comes to about ${all[longest]} minutes, ${all[longest] - limit} over what you said you have.`} answers={[{ label: `Hold every week to ${limit}`, testID: 'tbw-hold', go: () => b.change({ rule: 'load' }) }, { label: 'A few more minutes is fine', go: () => setLimit(Math.max(...all)) }]} /> : <T s="small" soft>{b.d.weeks > 1 ? `Every week stays within ${limit} minutes.` : `One time, on ${day.name}.`}</T>}
    </Page>); }

  const scale = room.low ? 13 : 14.5, over = left < 0, tally = setsBy(items);
  // What fills a gap comes first, then one of each kind of work, as many as there is room for in the open time.
  const free = MOVES.filter((m) => !items.some((o) => o.move === m.id)).map((m) => ({ m, mins: minutes([...items, item(m.id)]) - total })).filter((o) => o.mins <= Math.max(left, 0) + 1), turn = (o: (typeof free)[number]) => free.filter((k) => k.m.kind === o.m.kind).indexOf(o) + (items.some((k) => moveOf(k.move).kind === o.m.kind) ? 1.5 : 0) - (gap && items.length && GAPS[gap].moves.includes(o.m.id) ? 9 : 0);
  const fits = [...free].sort((p, q) => turn(p) - turn(q)).slice(0, Math.min(6, Math.max(2, Math.floor((left * scale - 58) / 54))));
  const trims = trimsOf(items), foot = x ? (
    <Box g={6}><Box row jc="space-between" g={8}><T s="name" f lines={1}>{moveOf(x.move).name}</T><IconBtn testID="tbw-close" name="check" label="Done with this one" c={l.main} onPress={() => setSel(null)} /></Box>
      <Dial id="tbw-dial" on={field === 'load' && moveOf(x.move).load !== 'lb' ? 'sets' : field} pick={(f) => { setField(f); setEffect(undefined); }} step={num} effect={effect} fields={[{ id: 'sets' as Field, name: x.pair ? 'Rounds' : 'Sets', value: String(x.sets), low: x.sets <= 1, high: x.sets >= 6 }, { id: 'amount' as Field, name: moveOf(x.move).hold ? 'Seconds' : 'Reps', value: String(x.amount), low: x.amount <= 1 }, ...(moveOf(x.move).load === 'lb' ? [{ id: 'load' as Field, name: 'Pounds', value: x.load === null ? 'Open' : String(x.load), low: x.load === null }] : []), { id: 'rest' as Field, name: 'Rest', value: x.rest ? `${Math.floor(x.rest / 60)}:${String(x.rest % 60).padStart(2, '0')}` : '0', low: x.rest <= 0 }]} />
      <Box row wrap={room.big} jc="space-between"><IconBtn testID="tbw-up" name="chevron-up" label="Earlier" off={i === 0} onPress={() => b.move(i, i - 1)} /><IconBtn testID="tbw-down" name="chevron-down" label="Later" off={i === items.length - 1} onPress={() => b.move(i, i + 1)} />
        <Link s="small" testID="tbw-pair" off={i === items.length - 1 && !x.pair} label={x.pair ? 'One at a time' : 'Pair with next'} onPress={() => { const k = joined(items, i) ? x.key : x.pair ? items[i - 1].key : x.key, next = join(items, k); b.change({ items: next }, x.pair ? 'One at a time again' : `Paired, ${Math.abs(total - minutes(next))} min shorter`, 'time'); }} /><Link s="small" soft testID="tbw-drop" label="Take out" onPress={() => { setSel(null); b.change({ items: remove(items, x.key) }, `Took out ${moveOf(x.move).low}`, 'time'); }} /></Box></Box>
  ) : <Btn testID="tbw-next" off={!items.length} label={later ? (scope === 'on' ? 'Use from week 3 on' : `Use on ${dateIn('Thu', 3)} only`) : 'Next: weeks'} onPress={() => go(later ? 'saved' : 'weeks')} />;
  return (
    <Page g={12} foot={foot} head={<Box g={2} pb={8}><Bar back={() => go(later ? 'saved' : 'plan')} title={later ? 'Week 3 of 6' : `${day.name}, ${day.date}`} right={b.note && b.at === 'time' ? <Link testID="tbw-undo" icon="undo-2" label="Undo" onPress={b.undo} end /> : undefined} />
      <Box row wrap={room.big} ai="flex-end" jc="space-between" g={room.big ? 0 : 10}><Box row ai="baseline" g={6}><T s="poster" face="number" c={over ? l.note : undefined}>{total}</T><T s="lead" soft>{`of ${limit} min`}</T></Box><Box pb={8} ai="flex-end"><T b c={over ? l.note : l.main} live>{over ? `${-left} min over` : left ? `${left} min open` : 'Full'}</T>{b.note && b.at === 'time' ? <T s="small" soft>{b.note}</T> : null}</Box></Box></Box>}>
      {later ? <Box bg={l.quiet} r={l.round} p={14} g={10}><T>Weeks 1 and 2 are done. From here on you can have more or less time, and the workout follows.</T><Box row wrap g={8}>{[25, 30, 35, 45].map((n) => <Chip key={n} testID={`tbw-limit-${n}`} label={`${n} min`} on={limit === n} onPress={() => setLimit(n)} />)}</Box><Box row wrap g={8}><Chip label="Weeks 3 to 6" on={scope === 'on'} onPress={() => setScope('on')} /><Chip label={`Only ${dateIn('Thu', 3)}`} on={scope === 'only'} onPress={() => setScope('only')} testID="tbw-only" /></Box></Box> : null}
      {over ? <Arrive><Box bg={l.quiet} r={l.round} p={14} g={8}><T b>{`${-left} min to give back`}</T><Box row wrap g={8}>{trims.map((t) => <Chip key={t.name} role="button" label={`${t.name}, −${t.saves}`} onPress={() => b.change({ items: t.items }, t.name, 'time')} testID={`tbw-trim-${t.id}`} />)}<Chip role="button" label={`Make it ${Math.ceil(total / 5) * 5} min`} onPress={() => setLimit(Math.ceil(total / 5) * 5)} testID="tbw-more-time" /></Box></Box></Arrive> : null}
      <Box row ai="flex-start" g={10}>
        {room.big ? null : <Rail limit={Math.max(limit, total)} mark={limit} scale={scale} />}
        <Box f g={3}>
          {groups(items).map((g) => <Slot key={g[0].key} g={g} high={Math.max(46, Math.round((secondsIn(g) / 60 + 0.75) * scale) - 3)} sel={sel} onPick={(k) => { setEffect(undefined); setSel(sel === k ? null : k); }} />)}
          {left > 1 ? <Box testID="tbw-open-time" minH={Math.max(52, Math.round(left * scale))} r={l.small + 4} bw={1.5} bc={l.edge} style={{ borderStyle: 'dashed' } as object} px={12} py={10} g={8}>
            <Box><T b c={l.main}>{items.length ? `${left} min open` : 'All of it is open'}</T>{fits.length ? <T s="small" soft>{gap && items.length && GAPS[gap].moves.includes(fits[0].m.id) ? `Nothing ${GAPS[gap].verb} yet. ${fits[0].m.name} would` : items.length ? 'These would fit' : 'Tap what goes in first'}</T> : null}</Box>
            <Box row wrap g={8}>{fits.map((o) => <Tap key={o.m.id} testID={`tbw-fit-${o.m.id}`} label={`Add ${o.m.name}, about ${o.mins} minutes`} onPress={() => { setSel(null); b.change({ items: add(items, o.m.id) }, `Added ${o.m.low}`, 'time'); }} row g={7} minH={46} pl={11} pr={14} r={23} bg={l.raised} down={l.quietDown}><Ico name="plus" s={18} c={l.main} /><View style={st.shrink}><T s="small" b>{o.m.name}</T></View><T s="small" soft>{`${o.mins} min`}</T></Tap>)}</Box>
          </Box> : null}
        </Box>
      </Box>
      {items.length ? <Sets tally={tally} /> : null}
      <Coach items={items} says={null} onAct={(a) => b.act(a, undefined, 'time')} place="Tell Coach what to change" />
    </Page>
  );
}
function trimsOf(items: readonly Item[]): { id: string; name: string; saves: number; items: Item[] }[] {
  const now = minutes(items), rest = items.map((x) => ({ ...x, rest: Math.max(30, x.rest - 30) })), last = [...items].reverse().find((x) => x.sets > 2), less = last ? patch(items, last.key, { sets: last.sets - 1 }) : null, at = items.findIndex((x, i) => !x.pair && items[i + 1] && !items[i + 1].pair), two = at >= 0 ? join(items, items[at].key) : null;
  return [{ id: 'rest', name: 'Rests 30 sec shorter', items: rest }, ...(two ? [{ id: 'pair', name: `Pair ${moveOf(items[at].move).low} with the next`, items: two }] : []), ...(less && last ? [{ id: 'set', name: `One set less of ${moveOf(last.move).low}`, items: less }] : [])].map((t) => ({ ...t, saves: now - minutes(t.items) })).filter((t) => t.saves > 0);
}
/** The minutes, down the side. */
function Rail({ limit, mark, scale }: { limit: number; mark: number; scale: number }) {
  const l = useLook(), n = Math.floor(limit / 5); return <Box w={30} h={limit * scale + 16}>{Array.from({ length: n + 1 }, (_, k) => k * 5).map((m) => <View key={m} style={{ position: 'absolute', top: m * scale - (m ? 11 : 0), left: 0, right: 0, alignItems: 'flex-end' } as object}><T s="small" soft={m !== mark} b={m === mark} c={m === mark ? l.main : undefined}>{m}</T></View>)}</Box>;
}
/** One movement, as tall as it takes. A pair stands side by side. */
function Slot({ g, high, sel, onPick }: { g: readonly Item[]; high: number; sel: string | null; onPick: (key: string) => void }) {
  const l = useLook(), h = useGlide(high);
  return (
    <Animated.View style={[st.slot, { minHeight: h }]}>
      {g.map((x, n) => { const on = sel === x.key; return <Tap key={x.key} testID={`tbw-slot-${x.key}`} on={on} label={`${moveOf(x.move).name}, ${say(x)}${g.length > 1 ? ', back to back' : ''}`} onPress={() => onPick(x.key)} f r={l.small + 4} bg={on ? l.wash : l.raised} bw={1.5} bc={on ? l.main : l.raised} pl={12} pr={10} py={5} row g={10} down={l.quietDown}>
        {n ? null : <Box w={4} self="stretch" g={3}>{Array.from({ length: x.sets }, (_, s) => <Box key={s} f bg={l.main} r={2} op={0.75} />)}</Box>}
        <Box f><T s={g.length > 1 ? 'small' : 'name'} b lines={2}>{moveOf(x.move).name}</T><T s="small" soft lines={1}>{g.length > 1 ? `${x.sets} × ${x.amount}` : say(x, 'open')}</T></Box>{g.length > 1 ? null : <T s="small" soft>{`${Math.round(secondsIn(g) / 60)} min`}</T>}</Tap>; })}
    </Animated.View>
  );
}
function Bar2({ n, h, over }: { n: number; h: number; over: boolean }) { const l = useLook(), v = useGlide(h); return <Animated.View style={[st.column, { height: v, backgroundColor: over ? l.quietDown : l.main }]}><T s="small" b center c={over ? l.note : l.onMain}>{n}</T></Animated.View>; }
