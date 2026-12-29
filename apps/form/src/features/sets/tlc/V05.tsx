// 5. Refined. Learned from the answering machine: say it while you lift, and hear nothing back until you rest. The page keeps
// each sentence as it was heard; the answers come one at a time, in order. Only a warning sign breaks the silence.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Answers, Arrive, Blocked, Body, Btn, Chip, Controls, Foot, IconBtn, MicSign, SaidList, SampleLines, Sound, Spoken, StopScreen, T, Today, Top, TypeBox, Unsure, b, ease, useEnv, useScreen, useTalk } from './kit';
import { MOVES, cap, line, openAt, reduce, understand, word, type Line, type LineId } from './model';
import { k, sp } from './tokens';

const LINES: readonly LineId[] = ['where', 'see', 'mumble', 'aside', 'knee', 'sharp'];
const URGENT: readonly LineId[] = ['chest', 'dizzy', 'sharp'];
type Note = Readonly<{ id: number; line: Line }>;
const notesOf = (...ids: LineId[]): Note[] => ids.map((id, i) => ({ id: i + 1, line: line(id, 'reverse-lunge') }));

export function V05({ at }: { at: string | null }) {
  const { skin, calm, short } = useEnv(), talk = useTalk(opened(at)), { s, act, say } = talk;
  const [view, setView] = useState<'work' | 'said' | 'later'>(at === 'said' ? 'said' : at === 'later' ? 'later' : 'work');
  const [notes, setNotes] = useState<readonly Note[]>(at === 'listening' || at === 'answer' || at === 'waiting' ? notesOf('where', 'see') : at === 'loud' ? notesOf('mumble') : at === 'knee' ? notesOf('where', 'knee') : []), [page, setPage] = useState(0), [reading, setReading] = useState(at === 'answer' || at === 'loud' || at === 'knee'), [gone, setGone] = useState<Note | null>(null);
  const live = s.mic === 'on', resting = s.phase === 'rest', current = notes[page], move = MOVES[s.move];
  useScreen(`${view}-${s.phase}-${notes.length}-${page}-${reading}-${s.stage}`);
  // Opening an answer says it once.
  const answerId = reading && current ? current.id : null;
  useEffect(() => { if (answerId !== null && current) say(current.line); /* one page, one answer */ /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [answerId]);
  if (view === 'later') return (
    <Today day="Thursday" onStart={() => setView('work')}>
      <View style={z.letter}><T tone="soft">On Tuesday, while you lunged, you asked</T><T k="lead" quote>“Am I doing this right?”</T><T>I couldn’t see you then and still can’t. A mirror beside you today would tell you more than I can.</T></View>
      <View style={[z.rule, { backgroundColor: skin.tint2 }]} /><T tone="soft">Say things during your sets again. I’ll answer when you rest.</T>
    </Today>
  );
  if (view === 'said') return <><Top left={<T k="title" accessibilityRole="header">Said and answered</T>} right={<Sound />} /><Body><SaidList talk={talk} /></Body><Foot><Btn label="Done" onPress={() => setView('later')} testID="tlc-done" /></Foot></>;
  const keep = (l: Line) => { if (URGENT.includes(l.id)) { say(l); act({ type: 'mic', on: false }); return; } setGone(null); setNotes((all) => [...all, { id: (all[all.length - 1]?.id ?? 0) + 1, line: l }]); };
  const drop = (n: Note) => { setNotes((all) => all.filter((x) => x.id !== n.id)); setGone(n); };
  const rest = () => { act({ type: 'mic', on: false }); act({ type: 'rest-turn' }); setPage(0); setReading(false); };
  const next = () => { if (page < notes.length - 1) setPage(page + 1); else { setNotes([]); setReading(false); setPage(0); act({ type: 'rest-turn' }); } };
  const start = () => { setNotes([]); setPage(0); setReading(false); act({ type: 'mic', on: true }); };
  const many = notes.length === 1 ? 'one thing' : `${word(notes.length)} things`;
  return (
    <View style={b.fill}>
      <View style={[b.fill, { backgroundColor: live ? skin.field : skin.paper }, ease(calm, 'background-color', 480)]}>
        <Top left={<MicSign talk={talk} off={resting ? 'Mic off while you rest' : 'Mic off'} onPress={resting || s.phase === 'done' ? undefined : () => act({ type: 'mic', on: !live })} />} right={<Sound />} />
        {resting || s.phase === 'done' ? (
          <Body>
            <Blocked talk={talk} />
            {!notes.length ? <Arrive style={z.gap}><T k="far">{s.phase === 'done' ? 'Three sets done.' : 'All answered.'}</T><T k="lead" tone="soft">{s.phase === 'done' ? 'You can read it all back below.' : 'Rest as long as you like. I’ll listen again when you start.'}</T><TypeBox talk={talk} />{s.turn ? <><Spoken talk={talk} far="title" /><Answers talk={talk} /></> : null}</Arrive>
              : !reading ? <Arrive style={z.gap}><T k="far">{`You said ${many}.`}</T><View style={z.notes}>{notes.map((n) => <T key={n.id} k="lead" quote tone="soft">{`“${n.line.say}”`}</T>)}</View><Btn label={notes.length === 1 ? 'Hear the answer' : 'Hear the answers'} onPress={() => setReading(true)} testID="tlc-read" /></Arrive>
                : <Arrive key={current?.id} from="side" style={z.gap}>
                  <T tone="soft">{notes.length > 1 ? `${cap(word(page + 1))} of ${word(notes.length)}` : 'You said'}</T><T k="lead" quote>{`“${s.turn?.said ?? current?.line.say}”`}</T>
                  <Spoken talk={talk} more={short ? 'body' : 'lead'} /><Unsure talk={talk} /><Answers talk={talk} />
                  <TypeBox talk={talk} /><Btn kind="quiet" label={page < notes.length - 1 ? 'Next answer' : 'That’s everything'} icon={page < notes.length - 1 ? 'arrow-right' : undefined} onPress={next} testID="tlc-next" />
                </Arrive>}
          </Body>
        ) : (
          <>
            <Body middle={!notes.length}>
              <Blocked talk={talk} />
              {notes.length ? <View style={z.notes}>{notes.map((n) => <Arrive key={n.id} style={z.note}><T k="title" quote style={[b.grow, { fontFamily: skin.quote }]}>{`“${n.line.say}”`}</T><IconBtn icon="circle-x" label={`Leave out: ${n.line.say}`} onPress={() => drop(n)} testID={`tlc-drop-${n.id}`} /></Arrive>)}<T k="lead" tone="soft">Kept for your rest.</T></View>
                : <><T k="far">{live ? 'I’m listening. Keep going.' : move.cue}</T><T k="lead" tone="soft">{live ? 'Say anything. I’ll stay quiet and answer when you rest.' : 'Talk while you lift, and I’ll answer when you rest.'}</T></>}
              {gone ? <View style={z.note}><T tone="soft" style={b.grow}>Left out.</T><Btn small kind="plain" label="Put it back" icon="undo-2" onPress={() => { setNotes((all) => [...all, gone].sort((x, y) => x.id - y.id)); setGone(null); }} testID="tlc-unforget" /></View> : null}
              {!live && s.mic !== 'blocked' ? <Btn label="Start listening" icon="mic" onPress={() => act({ type: 'mic', on: true })} testID="tlc-listen" style={b.start} /> : null}
            </Body>
            <View style={z.under}>{live ? <SampleLines talk={talk} ids={LINES} label={null} fill={skin.white} onSay={(id) => keep(line(id, s.move))} /> : null}<TypeBox talk={{ ...talk, type: (text) => { if (text.trim()) keep(understand(text, s.move)); } }} placeholder="Or type it, for later" style={z.type} /></View>
          </>
        )}
      </View>
      <Controls slim talk={talk} onLog={rest} onStart={start} onFinish={() => setView('said')} />
      <StopScreen talk={talk} onEnd={() => setView('said')} />
    </View>
  );
}

function opened(at: string | null) {
  const move = 'reverse-lunge' as const;
  if (at === 'answer' || at === 'loud' || at === 'waiting' || at === 'knee') return reduce(openAt(move, null), { type: 'log' });
  return openAt(move, at);
}

const z = StyleSheet.create({
  gap: { gap: sp.s14 }, notes: { gap: sp.s14 }, note: { flexDirection: 'row', alignItems: 'center', gap: sp.s8 }, under: { gap: sp.s8, paddingBottom: sp.s10 }, type: { marginHorizontal: k.gutter }, letter: { gap: sp.s10 }, rule: { height: k.hair },
});
