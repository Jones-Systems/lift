// 6. Refined: a page a day. Pages behind you hold what you did, pages ahead hold the plan. You write a line, nothing is
// asked, and nothing changes on its own: a note waits on the next workout's page and you decide there, on the day.
// Learned from one-line-a-day diaries.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View, type TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { accept, addEntry, after, answer, cap, changeBy, dateOf, dayName, editEntry, EFFORTS, EMPTY, entryFrom, entryOfReading, keepPlan, KINDS, LENGTHS, long, notSame, PARTS, partList, planNow, read, removeEntry, sameThing, sources, START, total, twinOf, weekdayOf, when, type Entry, type Part, type State } from './core';
import { back, between, bottom, Btn, Done, Field, fill, gap, high, IconBtn, Link, Many, pad, Pick, Press, Rise, round, SeeSomeone, shrink, T, Tabs, top, useAnnounce, useColors, useLog, useRadius, wrap } from './kit';
import { gutter, z } from './tokens';

const PAGES = [-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7];
type Start = { s: State; page: number; text?: string; fix?: string };
const written = (text: string, day: number, id: string): Entry => { const r = read(text, 0); return entryOfReading({ ...r, day }, id, 0, text); };
const LINE = 'Moved boxes with my brother most of the day. Legs and back are tired.';
const withLine = (s: State): State => addEntry(s, written(LINE, 0, 'e1'));
const DIARY: State = { ...START, entries: START.entries.map((e) => ({ ...e, note: ({ garden: 'Two hours in the garden, mostly digging.', tennis: 'Tennis with Ruth. Hard, but good.', yoga: 'Yoga in the evening. Easy.' } as Record<string, string>)[e.kind ?? ''] ?? e.name })) };
/** Yesterday's line has already made tomorrow lighter, and today is still blank. */
const BEGUN: State = after(DIARY, (s) => addEntry(s, written('Long walk by the river, an hour and a half. Hilly and quite hard.', -1, 'e0')), (s) => sameThing(s, 'e0', 'h-walk', false), (s) => accept(s, 'e0', 'lighter'));
export const states: Record<string, () => Start> = {
  start: () => ({ s: BEGUN, page: 0 }), writing: () => ({ s: DIARY, page: 0, text: LINE }), added: () => ({ s: withLine(DIARY), page: 0 }), note: () => ({ s: withLine(DIARY), page: 1 }), changed: () => ({ s: after(DIARY, withLine, (s) => accept(s, 'e1', 'lighter')), page: 1 }),
  fix: () => ({ s: withLine(DIARY), page: 0, fix: 'e1' }), health: () => ({ s: after(DIARY, (s) => addEntry(s, written('Long walk by the river, an hour and a half.', -1, 'e1')), (s) => sameThing(s, 'e1', 'h-walk', false)), page: -1 }), later: () => ({ s: withLine(DIARY), page: -3 }),
  pain: () => ({ s: addEntry(DIARY, written('Moved boxes. Sharp pain in my lower back since.', 0, 'e1')), page: 0 }), empty: () => ({ s: EMPTY, page: -1 }),
};

export default function V6({ state }: { state: string }) {
  const [start] = useState(() => (states[state] ?? states.start)()), { s, act, undo } = useLog(start.s), c = useColors(), r = useRadius(), safe = useSafeAreaInsets(), window = useWindowDimensions();
  const [wide, setWide] = useState(Math.min(window.width, 440)), [page, setPage] = useState(start.page), [drafts, setDrafts] = useState<Record<number, string>>(start.text ? { [start.page]: start.text } : {}), [editing, setEditing] = useState<string | null>(null), [fix, setFix] = useState<string | null>(start.fix ?? null);
  const book = useRef<ScrollView | null>(null), line = useRef<TextInput | null>(null), placed = useRef(false);
  useAnnounce(`page-${page}`);
  const turn = useCallback((day: number, animated = true) => { const to = Math.max(PAGES[0], Math.min(PAGES[PAGES.length - 1], day)); book.current?.scrollTo({ x: PAGES.indexOf(to) * wide, animated }); setPage(to); }, [wide]);
  useEffect(() => { const t = setTimeout(() => { book.current?.scrollTo({ x: PAGES.indexOf(page) * wide, animated: false }); placed.current = true; }, 0); return () => clearTimeout(t); /* only when the width is known */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wide]);
  const keep = (day: number) => {
    const text = (drafts[day] ?? '').trim(); if (text.length < 3) return; const id = editing ?? `e${s.n + 1}`, e = written(text, day, id);
    act(editing ? 'Changed' : 'Kept', id, (x) => { const one = editing ? editEntry(x, id, { ...e, src: e.src }) : addEntry(x, e), twin = twinOf(one, e); return twin ? sameThing(one, id, twin.id, false) : one; }); setDrafts((d) => ({ ...d, [day]: '' })); setEditing(null); line.current?.blur();
  };
  // Without an effort in the words, the note still waits, and leaves the choice to how the person feels that day.
  const notes = (day: number) => s.entries.map((e) => ({ e, a: answer(s, { ...e, effort: e.effort ?? 'medium', minutes: e.minutes ?? 60 }) })).filter(({ e, a }) => e.day >= -1 && (a.kind === 'change' ? a.workout.day === day || changeBy(s, e.id)?.day === day : a.kind === 'pain' && day === 1)).filter((n, _, all) => n.a.kind === 'pain' || !all.some((o) => o.a.kind === 'change' && o.e.day > n.e.day)); // The newest line speaks for a workout.
  const facts = (e: Entry) => [e.kind ? e.name : 'Your own words', e.minutes ? long(e.minutes) : '', e.effort ? `felt ${e.effort}` : '', e.parts.length ? partList(e.parts) : ''].filter(Boolean).join(', ');

  const past = (day: number) => {
    const here = s.entries.filter((e) => e.day === day && e.id !== editing), draft = drafts[day] ?? '', reading = draft.trim().length > 5 ? written(draft, day, 'x') : null, arrived = s.health ? s.arrivals.filter((x) => x.day === day && x.state === 'new') : [], form = planNow(s).find((w) => w.day === day && w.done);
    const before = day === 0 && !here.length && !draft ? s.entries.find((e) => e.day === -1 && e.note && !e.pain && answer(s, e).kind === 'change') : undefined, wrote = before ? changeBy(s, before.id) : null, workoutThen = 'Legs and hips', sum = (n: readonly number[]) => n.reduce((x, y) => x + y, 0);
    return (
      <>
        {before ? (
          <View style={[gap(4), bottom(22)]}>
            <T as="small" tone="soft">Yesterday you wrote</T>
            <Press label={`${before.note} Turn to yesterday`} onPress={() => turn(-1)}><T as="say">{before.note}</T></Press>
            <T>{wrote ? wrote.how === 'later' ? `So ${workoutThen} is on ${dayName(wrote.day)} now.` : `So tomorrow is ${sum(wrote.sets)} sets instead of 11.` : s.kept.includes(before.id) ? 'Tomorrow is as you planned it.' : 'Coach left a note about it on tomorrow’s page. Nothing has changed.'}</T>
            <Link label="See tomorrow’s page" after="chevron-right" onPress={() => turn(1)} />
          </View>
        ) : null}
        {here.map((e) => (
          <View key={e.id} style={[gap(6), bottom(16)]}>
            <Press label={`${e.note || e.name}. Edit`} onPress={() => { setDrafts((d) => ({ ...d, [day]: e.note || e.name })); setEditing(e.id); setFix(null); setTimeout(() => line.current?.focus(), 60); }}><T as="say">{e.note || `${e.name}.`}</T></Press>
            {e.pain ? <SeeSomeone where={partList(e.painAt)} /> : <Press label={`Form read: ${facts(e)}. Correct it`} open={fix === e.id} onPress={() => setFix(fix === e.id ? null : e.id)}><T as="small" tone="soft">{cap(facts(e))}</T><T as="smallStrong" tone="accent">{fix === e.id ? 'Close' : 'Correct this'}</T></Press>}
            {fix === e.id ? <Rise style={[gap(8), pad(10, 0)]}>
              <T as="smallStrong">What it was</T><Pick label="What" value={e.kind ?? ''} onPick={(k) => act(null, '', (x) => editEntry(x, e.id, { kind: k, name: KINDS.find((q) => q.id === k)!.name, parts: KINDS.find((q) => q.id === k)!.parts, src: { ...e.src, parts: 'guess' } }))} options={[...KINDS].sort((x, y) => Number(y.id === e.kind) - Number(x.id === e.kind)).slice(0, 5).map((k) => ({ id: k.id, name: k.name }))} />
              <T as="smallStrong" style={top(8)}>How long</T><Pick label="How long" value={e.minutes} onPick={(minutes) => act(null, '', (x) => editEntry(x, e.id, { minutes }))} options={LENGTHS.slice(1).map((m) => ({ id: m, name: cap(long(m)) }))} /><T as="smallStrong" style={top(8)}>How hard</T><Pick label="How hard" value={e.effort} onPick={(effort) => act(null, '', (x) => editEntry(x, e.id, { effort }))} options={EFFORTS} itemStyle={fill} />
              <T as="smallStrong" style={top(8)}>What it worked</T><Many<Part> label="Parts" value={e.parts} onChange={(parts) => act(null, '', (x) => editEntry(x, e.id, { parts }))} options={PARTS.map((p) => ({ id: p.id, name: cap(p.name) }))} />
              <T as="small" tone="soft">{sources(e)}</T><View style={[wrap, { columnGap: z.s22 }]}><Link icon="repeat" label={e.weekly ? 'Stop writing it every week' : `Write it on every ${dayName(e.day)}`} onPress={() => act(null, '', (x) => editEntry(x, e.id, { weekly: !e.weekly }))} /><Link label="Remove" icon="trash-2" tone="soft" onPress={() => { act(changeBy(s, e.id) ? 'Removed, and the plan is back as it was' : 'Removed', `gone${day}`, (x) => removeEntry(x, e.id)); setFix(null); }} /></View>
            </Rise> : null}
            {e.health ? <View><T as="small" tone="soft">Apple Health noted this too: {s.arrivals.find((x) => x.id === e.health)?.minutes} min. It counts once.</T><Link label="They were separate" onPress={() => act(null, '', (x) => notSame(x, e.id))} /></View> : null}
          </View>
        ))}
        {s.undo?.where === `gone${day}` ? <Done text={s.undo.label} onUndo={undo} style={bottom(8)} /> : null}
        <Field bare as="say" multiline inputRef={day === page ? line : undefined} accessibilityLabel={`Write about ${dayName(day)}`} placeholder={here.length ? 'Anything else?' : day === 0 ? 'What did today ask of you?' : `What did ${dayName(day)} ask of you?`} value={draft} onChangeText={(t) => setDrafts((d) => ({ ...d, [day]: t }))} style={{ minHeight: draft ? 120 : 52 }} />
        {reading ? <Rise id="r" style={gap(10)}>{reading.pain ? <SeeSomeone where={partList(reading.painAt)} /> : <T as="small" tone="soft">Form reads: {facts(reading)}</T>}<View style={[between, gap(10)]}><Btn style={fill} label="Keep this line" onPress={() => keep(day)} /><Link label="Clear" tone="soft" onPress={() => { setDrafts((d) => ({ ...d, [day]: '' })); setEditing(null); }} /></View></Rise> : null}
        {!draft && day === 0 && here.some((e) => !e.pain && notes(1).some((n) => n.e.id === e.id)) ? <Rise style={[pad(14, 18), gap(2), round(r.panel), back(c.quiet)]}><T>Coach left a note on tomorrow’s page. Nothing has changed.</T><Link label="Turn to Wednesday" after="chevron-right" onPress={() => turn(1)} /></Rise> : null}
        {arrived.map((x) => <View key={x.id} style={[gap(0), { marginTop: z.s10 }]}><T as="small" tone="soft">Apple Health noted: {x.name.toLowerCase()}, {x.minutes} min.</T><View style={[wrap, { columnGap: z.s22 }]}><Link label="Write it in" onPress={() => { const k = KINDS.find((q) => q.health === x.kind)!, id = `e${s.n + 1}`; act('Written in', id, (z) => sameThing(addEntry(z, { ...entryFrom({ kind: k.id, name: k.name, day, note: `${x.name}, ${x.minutes} minutes.` }, id, 0) }), id, x.id, true)); }} /><Link label="Leave it off" tone="soft" onPress={() => act(null, '', (z) => ({ ...z, arrivals: z.arrivals.map((q) => (q.id === x.id ? { ...q, state: 'out' } : q)) }))} /></View></View>)}
        {form ? <T as="small" tone="soft" style={{ marginTop: z.s14 }}>With Form: {form.name}, {total(form)} sets.</T> : null}
        {!here.length && !draft && !form && !arrived.length ? <T as="small" tone="soft" style={{ marginTop: z.s6 }}>A blank page is fine too.</T> : null}
      </>
    );
  };
  const ahead = (day: number) => {
    const w = planNow(s).find((x) => x.day === day), left = planNow({ ...s, changes: {} }).find((x) => x.day === day && planNow(s).every((y) => y.id !== x.id || y.day !== day)), usual = s.entries.filter((e) => e.weekly && weekdayOf(e.day) === weekdayOf(day));
    return (
      <View style={gap(18)}>
        {w ? <View style={gap(4)}><T as="say">{w.name}</T><T tone="soft">{total(w)} sets, about {Math.round(w.minutes * total(w) / w.was.sets)} minutes</T><T as="small">{w.moves.map((m) => m.name).join(', ')}</T></View> : <T as="say" tone="soft">{left ? `${left.name} moved to ${dayName(planNow(s).find((x) => x.id === left.id)!.day)}.` : 'Nothing planned.'}</T>}
        {usual.map((e) => <T key={e.id}>{e.name}, as every {dayName(day)}.</T>)}
        {(w || left ? notes(day) : []).map(({ e, a }) => { const made = changeBy(s, e.id); return (
          <Rise key={e.id} style={[pad(18, 20), gap(12), round(r.panel), back(c.tint)]}>
            <T as="small" tone="soft">From {when(e.day, 0)}’s page</T>
            {a.kind === 'pain' ? <T>You wrote about pain. Please see a doctor or physiotherapist before you train that part. Nothing here has changed.</T> : a.kind === 'change' ? made ? <View style={[between, gap(10)]}><T as="strong" style={shrink}>{made.how === 'later' ? `Moved to ${dayName(made.day)}` : `${a.to} sets instead of ${a.from}`}</T><Link label="Undo" icon="undo-2" onPress={() => (s.undo?.where === e.id ? undo() : act(null, '', (x) => ({ ...keepPlan(x, e.id), kept: [] })))} /></View>
              : s.kept.includes(e.id) ? <View style={[between, gap(10)]}><T as="strong" style={shrink}>As planned</T><Link label="Undo" icon="undo-2" onPress={() => act(null, '', (x) => ({ ...x, kept: x.kept.filter((k) => k !== e.id) }))} /></View>
              : <><T>{e.name} worked your {partList(a.shared)}, and this asks for them again. {e.effort ? '' : 'See how they feel first.'}</T><View style={gap(8)}><Btn label={`Do ${a.to} sets instead of ${w ? total(w) : a.from}`} onPress={() => act('Lighter', e.id, (x) => accept(e.effort ? x : editEntry(x, e.id, { effort: 'medium', src: { ...e.src, effort: 'none' } }), e.id, 'lighter'))} /><View style={[wrap, gap(8)]}><Btn kind="field" style={fill} label="As planned" onPress={() => act('Kept', e.id, (x) => ({ ...keepPlan(x, e.id), changes: {} }))} />{a.laterDay !== null ? <Btn kind="field" style={fill} label={`On ${dayName(a.laterDay)}`} onPress={() => act('Moved', e.id, (x) => accept(e.effort ? x : editEntry(x, e.id, { effort: 'medium', src: { ...e.src, effort: 'none' } }), e.id, 'later'))} /> : null}</View></View></> : null}
          </Rise>
        ); })}
      </View>
    );
  };

  return (
    <View style={[fill, back(c.paper)]} onLayout={(ev) => setWide(ev.nativeEvent.layout.width)}>
      <View style={{ height: safe.top }} />
      <View style={[between, pad(2, 8)]}><IconBtn name="chevron-left" label={`Back to ${dayName(page - 1)}`} onPress={() => turn(page - 1)} />{page === 0 ? <T as="small" tone="soft">Today</T> : <Link label="Back to today" onPress={() => turn(0)} />}<IconBtn name="chevron-right" label={`On to ${dayName(page + 1)}`} onPress={() => turn(page + 1)} /></View>
      <ScrollView ref={book} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} style={fill} onScroll={(ev) => { if (!placed.current) return; const day = PAGES[Math.round(ev.nativeEvent.contentOffset.x / wide)]; if (day !== undefined && day !== page) setPage(day); }}>
        {PAGES.map((day) => (
          <ScrollView key={day} style={{ width: wide }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[pad(6, gutter + 6), bottom(24)]} accessibilityElementsHidden={day !== page} importantForAccessibility={day === page ? 'auto' : 'no-hide-descendants'}>
            {Math.abs(day - page) < 2 ? <><View style={bottom(18)}><T as="title">{dayName(day)}</T><T tone="soft">{dateOf(day)}</T></View>{day <= 0 ? past(day) : ahead(day)}</> : null}
          </ScrollView>
        ))}
      </ScrollView>
      <Tabs now="Today" onTab={{ Plan: () => turn(1) }} /><View style={{ height: safe.bottom * 0.5 }} />
    </View>
  );
}
void high;
