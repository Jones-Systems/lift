// 10. Clinical. Learned from meeting transcripts: one line stays open for the whole workout and writes itself down, set by set.
// Coach only answers questions; numbers get a silent tick. Everything can be read, taken back, left out or deleted afterwards.
// Consent comes first, in two plain questions, and a no still gives a full workout.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Answers, Arrive, Blocked, Body, Btn, Chip, Controls, Foot, Heard, MicSign, PhoneAsks, SampleLines, ServiceKeys, ServiceQuestion, Sound, Spoken, StopScreen, T, Today, Top, TypeBox, Unsure, b, ease, useEnv, useScreen, useTalk } from './kit';
import { MOVES, followUp, after, openAt, type LineId, type Turn } from './model';
import { k, sp } from './tokens';

const LINES: readonly LineId[] = ['where', 'ten', 'other', 'aside', 'mumble', 'knee', 'chest'];
const FILTERS = [['all', 'All'], ['asked', 'Questions'], ['wrote', 'Changes'], ['body', 'Body']] as const;
type Filter = (typeof FILTERS)[number][0];
const BODY: readonly LineId[] = ['knee', 'kneeYes', 'kneeNo', 'sharp', 'dizzy', 'chest', 'hurts', 'tired'];
const clock = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

export function V10({ at }: { at: string | null }) {
  const { skin, calm, short, tight, scale } = useEnv(), talk = useTalk(opened(at)), { s, act, say } = talk;
  const [view, setView] = useState<'home' | 'service' | 'work' | 'said' | 'later'>(!at || at === 'start' ? 'home' : at === 'service' ? 'service' : at === 'said' || at === 'deleted' ? 'said' : at === 'later' ? 'later' : 'work'), [asks, setAsks] = useState(false), [seconds, setSeconds] = useState(at && at !== 'start' ? 754 : 0), [tab, setTab] = useState(s.set), [filter, setFilter] = useState<Filter>('all'), [kept, setKept] = useState<'words' | 'changes' | 'none'>(at === 'deleted' ? 'none' : 'words');
  const live = s.mic === 'on';
  const { notes } = followUp(s, kept === 'none'), last = notes[notes.length - 1];
  useScreen(`${view}-${asks}-${s.phase}-${s.stage}-${tab}-${filter}-${kept}`);
  useEffect(() => { if (view !== 'work' || s.phase === 'done') return undefined; const id = setInterval(() => setSeconds((n) => n + 1), 1000); return () => clearInterval(id); }, [view, s.phase]);
  useEffect(() => setTab(s.set), [s.set]);
  const lines = useMemo(() => [...s.turns].filter((x) => x.set === tab).reverse(), [s.turns, tab]), newest = s.turn && s.turn.set === tab ? s.turn : null, older = lines.filter((x) => x.id !== newest?.id);
  if (view === 'home' || view === 'later') return (
    <View style={b.fill}>
      <Today day={view === 'later' ? 'Thursday' : 'Today'} start={view === 'later' || s.service === 'ask' ? 'Start with the line open' : 'Start workout'} onStart={() => { if (view === 'later') { act({ type: 'restart' }); setSeconds(0); setKept('words'); setFilter('all'); if (s.mic === 'blocked') setView('work'); else { setView('work'); act({ type: 'mic', on: true }); } } else if (s.service === 'ask') setView('service'); else if (s.mic === 'off' && view === 'home') setAsks(true); else setView('work'); }}
        second={s.service === 'ask' ? <Btn kind="quiet" label="Start with the microphone off" onPress={() => { if (view === 'later') { act({ type: 'restart' }); setSeconds(0); setKept('words'); setFilter('all'); } setView('work'); }} testID="tlc-start-off" /> : undefined}>
        {view === 'later' ? <View style={[z.card, { backgroundColor: skin.tint, borderRadius: skin.radius }]}>
          <T strong>{last ? 'From Tuesday’s line' : 'Nothing kept from Tuesday'}</T>
          <T k="lead">{last ? `“${last.said}”` : kept === 'none' ? 'You deleted what was said. The sets are still in your log.' : 'Your sets are in your log.'}</T>
          {last ? <Btn small kind="plain" label="Read the whole line" onPress={() => { setFilter('all'); setView('said'); }} testID="tlc-read-line" style={b.start} /> : null}
        </View>
          : <View style={[z.card, { backgroundColor: skin.tint, borderRadius: skin.radius }]}><T strong>Talk to Coach all the way through</T><T>One line, open for the whole workout. It writes down what you say, set by set, and you can mute it with one touch.</T></View>}
      </Today>
      {asks ? <PhoneAsks why="For the line to Coach during this workout. You can mute it whenever you like." onAllow={() => { setAsks(false); act({ type: 'mic', on: true }); setView('work'); }} onDeny={() => { setAsks(false); act({ type: 'block' }); setView('work'); }} /> : null}
    </View>
  );
  if (view === 'service') return <View style={b.fill}><Top left={<Btn small kind="plain" icon="arrow-left" label="Back" onPress={() => setView('home')} style={b.start} />} /><Body><ServiceQuestion /></Body><Foot><ServiceKeys talk={talk} onDone={() => { setView('home'); setAsks(true); }} /></Foot></View>;
  if (view === 'said') {
    const all = s.turns.filter((x) => (filter === 'all' ? true : filter === 'wrote' ? !!x.reply.change : filter === 'body' ? BODY.includes(x.lineId) : !x.reply.change && !BODY.includes(x.lineId)));
    return (
      <View style={b.fill}><Top left={<T k="title" accessibilityRole="header">The line, 21 minutes</T>} right={<Sound />} />
        {kept === 'words' ? <View style={z.filters}>{FILTERS.map(([id, label]) => <Chip key={id} label={label} on={filter === id} onPress={() => setFilter(id)} testID={`tlc-filter-${id}`} />)}</View> : null}
        <Body>{kept === 'words' ? (all.length ? all.map((x) => <Row key={x.id} turn={x} talk={talk} />) : <T k="lead" tone="soft">Nothing of that kind.</T>) : <Arrive style={z.gap}><T k="far">Deleted.</T><T k="lead">Your words are gone from this phone. Sets, reps and weights stay.</T><Btn small kind="plain" icon="undo-2" label="Undo" onPress={() => setKept('words')} testID="tlc-undelete" style={b.start} /></Arrive>}</Body>
        <Foot>{kept === 'words' ? <Btn kind="quiet" label="Delete what was said" onPress={() => setKept('none')} testID="tlc-delete" /> : null}<Btn label="Done" onPress={() => setView('later')} testID="tlc-done" /></Foot></View>
    );
  }
  return (
    <View style={b.fill}>
      <View style={[{ backgroundColor: live ? skin.field : skin.tint }, ease(calm)]}><Top left={<MicSign talk={talk} on="Mic on" off={s.phase === 'done' ? 'Line closed' : 'Mic off. Nothing is heard'} />} right={<><Sound />{s.mic === 'blocked' || s.phase === 'done' ? null : <Btn small kind="white" icon={live ? 'mic-off' : 'mic'} label={live ? 'Mute' : 'Open'} onPress={() => act({ type: 'mic', on: !live })} testID="tlc-mute" />}</>} style={z.bar} /></View>
      <View style={z.tabs}>{s.sets.map((r, i) => <Pressable key={i} testID={`tlc-tab-${i}`} accessibilityRole="tab" accessibilityState={{ selected: tab === i }} accessibilityLabel={`Set ${i + 1}${r.done ? `, ${r.reps} reps` : ''}`} onPress={() => setTab(i)} style={[z.tab, { borderBottomColor: tab === i ? skin.main : skin.clear }]}><T strong tone={tab === i ? 'ink' : 'soft'}>{`Set ${i + 1}`}</T></Pressable>)}{scale > 1.3 ? null : <T tone="soft" style={z.name} numberOfLines={1}>{live ? `open ${clock(seconds)}` : MOVES[s.move].name}</T>}</View>
      <Body style={z.lines}>
        <Blocked talk={talk} />
        {s.stage === 'hearing' && tab === s.set ? <Heard talk={talk} k={short ? 'title' : 'far'} plain />
          : newest ? <Arrive key={newest.id} style={z.gap}><Row turn={newest} talk={talk} newest /><Spoken talk={talk} more="body" />{s.stage === 'answering' ? <Btn small kind="quiet" icon="circle-stop" label="Stop talking" onPress={talk.cut} testID="tlc-cut" style={b.start} /> : null}<Unsure talk={talk} /><Answers talk={talk} /></Arrive>
            : !older.length ? <><T k={short ? 'title' : 'far'}>{live ? 'Say anything, any time.' : tab === s.set ? MOVES[s.move].cue : 'Nothing said here yet.'}</T><T k="lead" tone="soft">{live ? 'I write it down here and only speak when you ask.' : 'Open the line, or type below.'}</T></> : null}
        {older.length ? <View style={z.older}>{older.map((x) => <Row key={x.id} turn={x} talk={talk} full />)}</View> : null}
      </Body>
      <View style={z.under}>{live && !(tight && s.turn && s.stage !== 'hearing') ? <SampleLines talk={talk} ids={LINES} label={null} onSay={(id) => { if (s.stage === 'answering') talk.cut(); say(id); }} /> : null}<TypeBox talk={talk} style={z.type} /></View>
      <Controls slim talk={talk} onFinish={() => setView('said')} />
      <StopScreen talk={talk} onEnd={() => setView('said')} />
    </View>
  );
}

/** One line of the record: when, what was said, and what came of it. */
function Row({ turn, talk, newest, full }: { turn: Turn; talk: ReturnType<typeof useTalk>; newest?: boolean; full?: boolean }) {
  const { skin } = useEnv(), c = turn.reply.change, aside = turn.lineId === 'aside';
  return (
    <View style={z.row} testID={`tlc-line-${turn.id}`}>
      <T k="small" tone="soft" numberOfLines={1} style={z.time}>{turn.at}</T>
      <View style={z.said}>
        <T tone={newest || aside ? 'soft' : 'ink'}>{aside ? 'Someone else spoke. Left out.' : `“${turn.said}”`}</T>
        {newest || aside ? null : <T strong>{turn.reply.big}</T>}
        {c && !newest ? <View style={z.change}><Icon name={turn.undone ? 'undo-2' : 'check'} size={18} color={skin.main} /><T tone="soft" style={b.shrink}>{turn.undone ? 'Taken back' : c.label}</T><Btn small kind="plain" label={turn.undone ? 'Put back' : 'Undo'} onPress={() => talk.act({ type: turn.undone ? 'redo' : 'undo', id: turn.id })} testID={`tlc-line-undo-${turn.id}`} /></View> : null}
        {full || newest || c ? null : <Btn small kind="plain" label={aside ? 'Remove this line' : 'Delete'} onPress={() => talk.act({ type: 'forget', id: turn.id })} style={b.start} />}
      </View>
    </View>
  );
}

function opened(at: string | null) {
  const move = 'reverse-lunge' as const;
  if (!at || at === 'start' || at === 'service') return openAt(move, null);
  if (at === 'said' || at === 'deleted' || at === 'later') return { ...openAt(move, 'said', { service: 'yes' }), phase: 'done' as const };
  if (at === 'blocked') return openAt(move, 'blocked', { service: 'no' });
  if (at === 'answer') return { ...after(openAt(move, null, { service: 'yes' }), 'ten', 'where'), mic: 'on' as const };
  const s = openAt(move, at, { service: 'yes' }); return at === 'muted' ? s : { ...s, mic: s.alert ? ('off' as const) : ('on' as const) };
}

const z = StyleSheet.create({
  bar: { paddingBottom: sp.s8 }, tabs: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: k.gutter, gap: sp.s16 }, tab: { minHeight: k.target, justifyContent: 'center', borderBottomWidth: k.mark }, name: { flex: 1, textAlign: 'right' }, lines: { gap: sp.s12, paddingVertical: sp.s8 }, gap: { gap: sp.s10 }, older: { gap: sp.s12, marginTop: sp.s8 },
  under: { gap: sp.s8 }, type: { marginHorizontal: k.gutter }, row: { flexDirection: 'row', gap: sp.s12 }, time: { minWidth: sp.s48 }, said: { flex: 1, gap: sp.s2 }, change: { flexDirection: 'row', alignItems: 'center', gap: sp.s8 }, card: { padding: sp.s16, gap: sp.s8 }, filters: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8, paddingHorizontal: k.gutter, paddingTop: sp.s8 },
});
