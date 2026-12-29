// 1. The plan is a sentence you edit. The person says what is wrong, all at once: every underlined word can be tapped, and
// the plan under the sentence follows. Learned from search filters that read as a sentence.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appear, Bar, Btn, Changed, Chip, Fill, Gap, Page, Person, Pic, Row, Say, T, useKit, useRoom, useRoomy } from './kit';
import { current, fit, INFO, Many, linesOf, minutesOf, REST, secondsOf, swapInfo, swapped, SWAPS, understand, USUAL_CHOICES, type Choices, type Move } from './model';
import { Dock, KeepsChanges, lineText, newMove, NextTime, NextUp, SavedLine, SavedPage, waits } from './parts';
import { px, sp } from './tokens';

type Word = 'bench' | 'time' | 'instead' | 'rest';
const TIMES = [5, 8, 12, 15, null] as const;
const timeWords = (m: number | null) => (m === null ? 'all the time I need' : `${m} minutes`);

export function V1() {
  const kit = useKit(), { flow, act, state } = kit, [draft, setDraft] = useState<Choices | null>(() => (state === 'changed' ? fit(swapped(flow.choices, 'bench-press', 'push-up'), flow.saved, 12) : state === 'short' ? fit(flow.choices, flow.saved, 3) : null)), [open, setOpen] = useState<Word | null>(state === 'short' ? 'time' : null);
  const line = current(flow), height = useRoom((flow.changes.length ? 440 : 400) + flow.changes.length * 48, 170, 430);
  if (flow.phase === 'saved') return <SavedPage note="The sentence goes back to how it always starts. Today’s changes end here." />;
  if (flow.phase === 'next') return <Later />;
  if (draft) return <Edit draft={draft} setDraft={setDraft} open={open} setOpen={setOpen} close={() => { setDraft(null); setOpen(null); }} />;
  const start = (word: Word) => { setOpen(word); setDraft(flow.choices); }, resting = flow.phase === 'rest' || flow.phase === 'ready';
  return (
    <Page testID="mbg-v1" foot={<Dock />} top={line && !resting ? <Person move={line.move} height={height} top={px.top + px.step} hill><Bar over /></Person> : <Bar />}>
      <Gap n={resting ? 5 : 1} />
      {resting && line ? <Appear key="rest"><NextUp line={line} title={newMove(line) ? 'Get ready for' : 'Next'} picture={px.art + sp(8)} /><Gap n={5} /></Appear> : line ? <><T strong soft heading>{INFO[line.move].name}</T><Gap n={1} /></> : <><Gap n={8} /><T v="title" heading>That’s all of today’s sets</T><Gap /></>}
      {line ? <Sentence c={flow.choices} onWord={start} big /> : null}
      {line ? <Gap n={2} /> : null}
      {flow.changes.map((c) => <Changed key={c.id} change={c} />)}
    </Page>
  );
}

/** The sentence. Underlined words open their answers. */
function Sentence({ c, onWord, open, big }: { c: Choices; onWord: (w: Word) => void; open?: Word | null; big?: boolean }) {
  const { skin } = useKit(), move = c.swaps['bench-press'];
  const word = (id: Word, text: string) => <T key={id} v={big ? 'title' : 'body'} strong color={open === id ? skin.ink : skin.go} onPress={() => onWord(id)} testID={`mbg-word-${id}`} style={[v.word, open === id && { backgroundColor: skin.tint }]}>{text}</T>;
  return (
    <T v={big ? 'title' : 'body'} >
      The bench is {word('bench', move ? 'busy' : 'free')} and I have {word('time', timeWords(c.minutes))}{move ? <>, so I’ll do {word('instead', INFO[move].many)}</> : null}{c.rest !== REST || c.minutes ? <> and rest {word('rest', `${c.rest} seconds`)}</> : null}.
    </T>
  );
}

function Edit({ draft, setDraft, open, setOpen, close }: { draft: Choices; setDraft: (c: Choices) => void; open: Word | null; setOpen: (w: Word | null) => void; close: () => void }) {
  const { flow, act, skin } = useKit(), roomy = useRoomy(), [lost, setLost] = useState(false), lines = linesOf(draft, flow.saved), todo = lines.filter((l) => l.todo > 0), about = minutesOf(secondsOf(lines, draft.rest)), move = draft.swaps['bench-press'];
  const put = (c: Choices, next: Word | null = open) => { setDraft(fit(c, flow.saved, c.minutes)); setOpen(next); setLost(false); }, swap = (m: Move) => put(swapped(draft, 'bench-press', m), 'instead');
  const say = (text: string) => {
    const h = understand(text); if (h.hurt) { act({ type: 'hurt' }); return; }
    if (!h.minutes && !h.busy && !h.stand) { setLost(true); return; }
    let c = draft; if (h.busy || h.stand) c = swapped(c, 'bench-press', h.stand ? 'overhead-press' : 'push-up'); if (h.minutes) c = { ...c, minutes: h.minutes }; put(c, h.busy ? 'instead' : null);
  };
  const agree = () => {
    let at = flow.choices; const step = (kind: 'swap' | 'time' | 'rest', text: string, to: Choices) => { act({ type: 'change', kind, text, to }); at = to; };
    if (draft.swaps['bench-press'] !== at.swaps['bench-press']) step('swap', move ? `${Many(move)} instead of bench press` : 'Bench press is back', { ...at, swaps: draft.swaps });
    if (draft.rest !== at.rest) step('rest', `Rest ${draft.rest} seconds`, { ...at, rest: draft.rest });
    if (draft.minutes !== at.minutes || draft.minutes !== null) step('time', timeWords(draft.minutes), { ...at, minutes: draft.minutes, way: draft.way, limit: draft.limit });
    close();
  };
  return (
    <Page testID="mbg-v1-edit" top={<Bar back="Keep it as it was" onBack={close} />} foot={todo.length ? <Btn label={`Use this plan, about ${about} minutes`} onPress={agree} testID="mbg-agree" /> : <Btn label="Save what I did and stop" onPress={() => act({ type: 'finish' })} />}>
      <Gap n={3} /><Sentence c={draft} onWord={(w) => setOpen(open === w ? null : w)} open={open} big /><Gap n={4} />
      {open ? (
        <Appear key={open} style={[v.answers, { backgroundColor: skin.quiet, borderRadius: skin.radius }]}>
          {open === 'bench' ? <Row wrap><Chip quiet label="It’s free" on={!move} onPress={() => put(swapped(draft, 'bench-press', 'bench-press'))} /><Chip quiet label="It’s busy" on={!!move} onPress={() => swap('push-up')} testID="mbg-busy" /><Chip quiet label="Something hurts" onPress={() => act({ type: 'hurt' })} /></Row> : null}
          {open === 'time' ? <Row wrap>{TIMES.map((m) => <Chip key={String(m)} quiet label={m === null ? 'No limit' : `${m} min`} on={draft.minutes === m} onPress={() => put({ ...draft, minutes: m })} testID={`mbg-time-${m}`} />)}</Row> : null}
          {open === 'rest' ? <Row wrap>{[60, 90, 120].map((r) => <Chip key={r} quiet label={`${r} seconds`} on={draft.rest === r} onPress={() => put({ ...draft, rest: r })} />)}</Row> : null}
          {open === 'instead' && move ? <><Row wrap>{SWAPS.slice(0, 2).map((x) => <Chip key={x.move} quiet label={x.move === 'push-up' ? 'Push-ups, on the floor' : 'Overhead press, standing'} on={move === x.move} onPress={() => swap(x.move)} testID={`mbg-swap-${x.move}`} />)}</Row><Gap n={3} /><KeepsChanges move={move} keeps={swapInfo(move)?.keeps ?? ''} changes={swapInfo(move)?.changes ?? ''} /></> : null}
        </Appear>
      ) : <Say placeholder="Or say it your way" onSay={say} testID="mbg-say" />}
      {lost ? <><Gap n={2} /><T v="small" live>I only caught part of that. Try “the bench is busy” or “12 minutes”.</T></> : null}
      <Gap n={5} /><T v="head">{todo.length ? 'So you’ll do' : 'No full set fits'}</T><Gap n={2} />
      {todo.length === 0 ? <T>A set with time to get ready takes about two minutes.</T> : null}
      <View style={v.lines}>{todo.map((l) => <Appear key={`${l.slot}-${l.move}`}><Row gap={3}>{roomy ? null : <Pic move={l.move} width={px.thumbWide} height={px.thumb} />}<Fill><T strong={l.move !== l.usual}>{lineText(l)}</T></Fill></Row></Appear>)}</View>
      <Gap n={3} /><T testID="mbg-waits" live>{waits(lines)}</T><Gap n={2} /><SavedLine />
    </Page>
  );
}

function Later() {
  return <NextTime title="Full-body strength" note="The sentence starts over. Tuesday’s changes ended on Tuesday."><Sentence c={USUAL_CHOICES} onWord={() => undefined} big /><Gap n={5} /></NextTime>;
}

const v = StyleSheet.create({ word: { textDecorationLine: 'underline', borderRadius: sp(1) }, answers: { padding: sp(4) }, lines: { gap: sp(1) } });
