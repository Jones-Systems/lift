// 2. Standard: two taps, before or after. Plus, then the thing. Say it as you leave and Form keeps the time; say it later and it
// takes your usual length. Either way it is in at once, the plan adjusts itself, and the receipt is where you say more, or nothing. Learned from expense trackers: your regular items first, details afterwards.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../shared/icons';
import { accept, addEntry, after, answer, cap, changeBy, changeLine, clock, dayName, editEntry, EFFORTS, EMPTY, entryFrom, keepPlan, kindOf, KINDS, long, notSame, PARTS, partList, planNow, removeEntry, sameThing, sources, START, total, twinOf, when, type Effort, type Entry, type Part, type State } from './core';
import { back, between, Btn, center, Done, Field, fill, gap, high, IconBtn, Link, Many, pad, Page, Panel, Pick, Press, Rise, round, row, SeeSomeone, shrink, Step, T, Tabs, top, useAnnounce, useColors, useLog, useScale, useShort, wrap } from './kit';
import { gutter, z } from './tokens';

/** The choice that means it is about to start. */
const NOW = 1;
/** What this person logs, most used first, with the length they last gave. */
const YOURS: readonly { kind: string; last: number }[] = [{ kind: 'tennis', last: 75 }, { kind: 'walk', last: 60 }, { kind: 'garden', last: 120 }, { kind: 'physio', last: 15 }, { kind: 'yoga', last: 60 }, { kind: 'boxes', last: 240 }, { kind: 'child', last: 180 }, { kind: 'clean', last: 90 }];
/** Something you said as you left. `now` is the clock when this page is looked at. */
type Going = { kind: string | null; name: string; since: number; now: number; last: number | null };
const OUT: Going = { kind: 'tennis', name: 'Tennis', since: 9.5, now: 9.5, last: 75 };
type Start = { s: State; tray?: boolean; focus?: string; more?: boolean; going?: Going };
/** Adding settles the plan in the same step. It can only do that once it knows how hard the thing felt. */
const settleIn = (s: State, id: string): State => { const e = s.entries.find((x) => x.id === id)!; return answer(s, e).kind === 'change' ? accept(s, id, 'lighter') : s; };
const put = (s: State, e: Entry): State => { const one = addEntry(s, e), twin = twinOf(one, e); return settleIn(twin ? sameThing(one, e.id, twin.id, e.src.minutes === 'guess') : one, e.id); };
const make = (kind: string, day: number, minutes: number, effort: Effort | null, id: string): Entry => ({ ...entryFrom({ kind, name: kindOf(kind)!.name, day, minutes, effort }, id, 0), src: { minutes: 'guess', effort: effort ? 'you' : 'none', parts: 'guess' } });
export const states: Record<string, () => Start> = {
  start: () => ({ s: START }), tray: () => ({ s: START, tray: true }), going: () => ({ s: START, going: OUT }), forgot: () => ({ s: START, going: { ...OUT, now: 19.5 } }), added: () => ({ s: put(START, make('garden', 0, 120, null, 'e1')), focus: 'e1' }), changed: () => ({ s: put(START, make('garden', 0, 120, 'hard', 'e1')), focus: 'e1' }),
  health: () => ({ s: put(START, make('tennis', 0, 75, 'medium', 'e1')), focus: 'e1' }), more: () => ({ s: put(START, make('garden', 0, 120, 'medium', 'e1')), focus: 'e1', more: true }),
  pain: () => ({ s: after(START, (s) => put(s, { ...make('garden', 0, 120, 'medium', 'e1'), pain: true, painAt: ['back'] })), focus: 'e1', more: true }), empty: () => ({ s: EMPTY, tray: true }), later: () => ({ s: { ...put(START, make('tennis', 0, 75, 'medium', 'e1')) } }),
};

export default function V2({ state }: { state: string }) {
  const [start] = useState(() => (states[state] ?? states.start)()), { s, act, undo } = useLog(start.s), c = useColors(), safe = useSafeAreaInsets(), { big } = useScale(), short = useShort();
  const [tray, setTray] = useState(!!start.tray), [day, setDay] = useState<number>(0), [going, setGoing] = useState<Going | null>(start.going ?? null), [focus, setFocus] = useState<string | null>(start.focus ?? null), [more, setMore] = useState(!!start.more), [naming, setNaming] = useState(false), [name, setName] = useState('');
  const [yours, setYours] = useState(YOURS.map((y) => ({ id: y.kind, kind: y.kind as string | null, name: kindOf(y.kind)!.name, last: y.last as number | null })));
  useAnnounce(tray ? 'tray' : focus ? 'receipt' : going ? 'going' : 'today');
  const log = (y: (typeof yours)[number]) => {
    if (day === NOW) { setGoing({ kind: y.kind, name: y.name, since: OUT.since, now: OUT.since, last: y.last }); setTray(false); setNaming(false); setFocus(null); setDay(0); return; }
    const id = `e${s.n + 1}`, e: Entry = y.kind ? make(y.kind, day, y.last ?? 60, null, id) : entryFrom({ kind: null, name: y.name, day, minutes: y.last }, id, 0);
    act(`${y.name} added`, id, (x) => put(x, e)); setTray(false); setFocus(id); setMore(false); setNaming(false);
  };
  const addNamed = () => { const n = cap(name.trim()); if (n.length < 2) return; const y = { id: `own-${n}`, kind: null, name: n, last: null }; setYours((all) => [y, ...all.filter((x) => x.id !== y.id)]); setName(''); log(y); };
  /** Back again: Form has the time, so only the feeling is left to say. */
  const home = (minutes: number, src: 'timed' | 'you') => {
    if (!going) return; const id = `e${s.n + 1}`;
    act(`${going.name} added`, id, (x) => put(x, entryFrom({ kind: going.kind, name: going.name, day: 0, minutes, at: going.since, src: { minutes: src } }, id, 0))); setGoing(null); setFocus(id); setMore(false);
  };
  const e = s.entries.find((x) => x.id === focus) ?? null, a = e ? answer(s, e) : null, made = e ? changeBy(s, e.id) : null, twin = e?.health ? s.arrivals.find((x) => x.id === e.health) : null;
  const plan = planNow(s).filter((w) => !w.done), next = plan[0], past = [...s.entries].filter((x) => x.id !== focus).sort((x, y) => y.day - x.day).slice(0, 4);
  const edit = (p: Partial<Entry>) => act(null, '', (x) => { const n = editEntry(x, e!.id, p); return s.kept.includes(e!.id) && !p.effort ? { ...n, kept: [...n.kept, e!.id] } : settleIn(n, e!.id); });
  const tennisWeeks = e?.kind === 'tennis' && e.day === 0 && !e.weekly && s.entries.filter((x) => x.kind === 'tennis' && x.day !== e.day).length >= 2;

  const receipt = e ? (
    <Rise id={e.id} from={26} style={[round(22), back(c.field), pad(18, 18), gap(14), { borderWidth: z.s1, borderColor: c.line }]}>
      <View style={[between, big && wrap, gap(10)]}><View style={[row, gap(10), shrink]}><View style={[center, round(12), back(c.tint), { width: z.s34, height: z.s34 }]}><Icon name="check" size={20} color={c.accent} /></View><View style={shrink}><T as="strong" live>{e.name}, {when(e.day, s.today)}</T><T as="small" tone="soft">{e.minutes ? `${cap(long(e.minutes))}${e.src.minutes === 'guess' ? ', as last time' : e.src.minutes === 'health' ? ', from Apple Health' : e.src.minutes === 'timed' ? `, timed from ${clock(e.at ?? 0)}` : ''}` : 'No length yet'}</T></View></View>
        <Link label="Undo" icon="undo-2" onPress={() => { act(null, '', (x) => removeEntry(x, e.id)); setFocus(null); }} /></View>
      <View style={gap(8)}><T as="smallStrong">How hard did it feel?</T><Pick label="How hard it felt" options={EFFORTS} value={e.effort} onPick={(effort) => edit({ effort })} itemStyle={fill} /></View>
      {twin ? <View style={gap(0)}><T as="small">Apple Health had this too, so it’s counted once.</T><Link label="No, they were separate" onPress={() => act(null, '', (x) => notSame(x, e.id))} /></View> : null}
      {tennisWeeks ? <View style={[between, gap(10)]}><T as="small" style={shrink}>That’s three Tuesdays in a row.</T><Link label="Add it every Tuesday" onPress={() => edit({ weekly: true })} /></View> : e.weekly ? <View style={[between, gap(10)]}><T as="small" style={shrink}>Added every {dayName(e.day)} from now on.</T><Link label="Stop" a11y="Stop adding it every week" onPress={() => edit({ weekly: false })} /></View> : null}
      {more ? (
        <Rise style={gap(14)}>
          <Step label="How long" value={cap(long(e.minutes))} onLess={() => edit({ minutes: Math.max(5, (e.minutes ?? 30) - ((e.minutes ?? 30) > 60 ? 15 : 5)) })} onMore={() => edit({ minutes: Math.min(480, (e.minutes ?? 25) + ((e.minutes ?? 25) >= 60 ? 15 : 5)) })} />
          <Pick label="Which day" options={[{ id: 0, name: 'Today' }, { id: -1, name: 'Yesterday' }]} value={e.day} onPick={(d) => edit({ day: d })} itemStyle={fill} />
          <View style={gap(8)}><T as="smallStrong">What it worked{e.src.parts === 'guess' ? ' (Form’s guess)' : ''}</T><Many<Part> label="Parts of the body" options={PARTS.map((p) => ({ id: p.id, name: cap(p.name) }))} value={e.parts} onChange={(parts) => edit({ parts })} /></View>
          {e.pain ? <SeeSomeone where={partList(e.painAt)} /> : null}
          <View style={[between, wrap]}><Link label={e.pain ? 'No pain after all' : 'Something hurts'} onPress={() => edit({ pain: !e.pain, painAt: e.pain ? [] : e.painAt })} /><Link label="Delete" icon="trash-2" tone="soft" onPress={() => { act(`${e.name} deleted`, 'gone', (x) => removeEntry(x, e.id)); setFocus(null); }} /></View>
          <T as="small" tone="soft">{sources(e)}</T>
        </Rise>
      ) : null}
      <View style={[between, big && wrap, { marginBottom: -z.s6 }]}><Link label={more ? 'Less' : 'Change details'} after={more ? 'chevron-up' : 'chevron-down'} open={more} onPress={() => setMore(!more)} /><Link label="Done" onPress={() => setFocus(null)} /></View>
    </Rise>
  ) : null;

  const late = going ? going.now - going.since > 4 : false, usual = going?.last ?? 60;
  const outNow = going ? (
    <Rise id={going.name} from={26} style={[round(22), back(c.field), pad(18, 18), gap(14), { borderWidth: z.s1, borderColor: c.line }]}>
      <View style={gap(2)}><T as="head" live>{going.name}, since {clock(going.since)}</T><T tone="soft">{late ? `It’s ${clock(going.now)} now. When did you finish?` : 'Enjoy it. Form keeps the time and asks one thing when you’re back.'}</T></View>
      {late ? <View style={gap(8)}><Btn label={`Around ${clock(going.since + usual / 60)}, as last time`} onPress={() => home(usual, 'you')} /><View style={[row, gap(8)]}>{[60, 120, 180].filter((m) => m !== usual).slice(0, 2).map((m) => <Btn key={m} kind="soft" style={fill} label={`About ${clock(going.since + m / 60)}`} onPress={() => home(m, 'you')} />)}</View></View>
        : <Btn label="I’m back" onPress={() => home(usual, 'timed')} />}
      <View style={[between, wrap, { marginBottom: -z.s6 }]}><Link label="I didn’t go" onPress={() => setGoing(null)} />{late ? <Link label="Still at it" onPress={() => setGoing({ ...going, now: going.since })} /> : null}</View>
    </Rise>
  ) : null;

  return (
    <Page style={[gap(20), { paddingBottom: z.s86 }]} foot={<Tabs now="Today" />}
      onTop={tray ? (
        <View style={[{ position: 'absolute', left: 0, right: 0, bottom: z.s62 + safe.bottom * 0.5, top: 0, justifyContent: 'flex-end' }]}>
          <Press label="Close" onPress={() => setTray(false)} style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }, back(c.scrim)]}><View /></Press>
          <Rise from={50} style={[back(c.paper), shrink, { marginTop: safe.top, borderTopLeftRadius: z.s26, borderTopRightRadius: z.s26 }]}><ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[pad(18, gutter), gap(14)]}>
            <View style={between}><T as="head" style={shrink}>{day === NOW ? 'What are you off to?' : 'What did you do?'}</T><IconBtn name="x" label="Close the list" tone="soft" onPress={() => setTray(false)} /></View><Pick label="When" options={[{ id: NOW, name: 'Going now' }, { id: 0, name: 'Today' }, { id: -1, name: 'Yesterday' }]} value={day} onPick={setDay} itemStyle={[fill, pad(9, 8)]} />
            {naming ? <Rise style={gap(10)}><Field autoFocus accessibilityLabel="Name it" placeholder="For example, stacking firewood" value={name} onChangeText={setName} onSubmitEditing={addNamed} /><View style={[row, gap(8)]}><Btn kind="soft" label="Back" onPress={() => setNaming(false)} /><Btn style={fill} label="Add it" off={name.trim().length < 2} onPress={addNamed} /></View><T as="small" tone="soft">It joins your list for next time.</T></Rise> : (
              <View style={[wrap, gap(9)]}>
                {yours.slice(0, 9).map((y) => <Press key={y.id} label={day === NOW ? `${y.name}. Going now` : `${y.name}${y.last ? `, ${long(y.last)}` : ''}. Add it ${when(day, 0)}`} onPress={() => log(y)} down={c.quietDown} style={[pad(9, 16), round(16), back(c.quiet), high(56), { maxWidth: '100%' }]}><T as="strong">{y.name}</T>{y.last && day !== NOW ? <T as="small" tone="soft">{cap(long(y.last))}</T> : null}</Press>)}
                <Press label="Something else" onPress={() => setNaming(true)} style={[row, gap(8), pad(9, 16), round(16), high(56), { borderWidth: z.s1_5, borderColor: c.edge }]}><Icon name="pencil" size={18} color={c.ink} /><T as="strong">Something else</T></Press>
              </View>
            )}
          </ScrollView></Rise>
        </View>
      ) : e && (big || short) ? null : (
        <View pointerEvents="box-none" style={{ position: 'absolute', right: gutter, bottom: z.s76 + safe.bottom * 0.5 }}>
          <Press label="Add something you did" onPress={() => { setTray(true); setNaming(false); }} down={c.accentDown} style={[row, center, gap(8), high(56), pad(8, 20), round(28), back(c.accent)]}><Icon name="plus" size={24} color={c.onAccent} /><T as="label" tone="onAccent">Add</T></Press>
        </View>
      )}>
      <View style={top(4)}><T as="title">{dayName(0)}</T><T tone="soft">{going ? 'No workout today.' : 'Nothing planned today. Rest, or whatever the day brings.'}</T></View>
      {outNow}
      {receipt}
      {s.undo?.where === 'gone' ? <Done text={s.undo.label} onUndo={undo} /> : null}
      <View style={[gap(10)]}>
        <View style={[between, gap(12)]}><View style={shrink}><T as="small" tone="soft">{cap(when(next.day, 0))}</T><T as="head">{next.name}</T><T>{total(next)} sets, about {Math.round(next.minutes * total(next) / next.was.sets)} min</T></View></View>
        {going ? <T as="small" tone="soft">If {going.name.toLowerCase()} turns out hard, this gets lighter by itself, with Undo.</T> : null}
        {next.change ? <Rise id={next.change.how} style={[round(18), back(c.tint), pad(14, 16), gap(4)]}><T as="strong">{changeLine(next)}</T><T as="small">{e && a?.kind === 'change' ? a.why : 'Made lighter after what you did.'}</T><View style={[wrap, { columnGap: z.s22 }]}><Link label="Undo" icon="undo-2" onPress={() => act(null, '', (x) => keepPlan(x, next.change!.by))} />{next.change.how === 'lighter' ? <Link label="Move it a day instead" onPress={() => act(null, '', (x) => accept(x, next.change!.by, 'later'))} /> : <Link label="Make it lighter instead" onPress={() => act(null, '', (x) => accept(x, next.change!.by, 'lighter'))} />}</View></Rise>
          : e && a ? <T tone="soft">{a.kind === 'pain' ? 'Left as planned. Please see someone about the pain first.' : s.kept.includes(e.id) ? 'Back to how you planned it.' : a.kind === 'none' ? a.why : ''}</T> : null}
        {!made && e && s.kept.includes(e.id) ? <Link label="Make it lighter after all" onPress={() => act(null, '', (x) => accept(x, e.id, 'lighter'))} /> : null}
      </View>
      {past.length ? <View><T as="small" tone="soft">You also did</T>{past.map((x) => <Press key={x.id} label={`${x.name}, ${when(x.day, 0)}. Open`} onPress={() => { setFocus(x.id); setMore(true); }} style={[between, gap(12), high(50)]}><T style={shrink}>{x.name}</T><T tone="soft">{cap(when(x.day, 0))}</T></Press>)}</View>
        : !e && !going ? <T tone="soft">Tap plus to add a walk, a class or an afternoon of heavy lifting at home. Two taps is enough.</T> : null}
    </Page>
  );
}
void [KINDS, Panel];
