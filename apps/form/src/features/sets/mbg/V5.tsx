// 5. Only ever the next thing. There is no plan to read: the app says what comes next, and "Not this" gets another answer.
// The app decides the most here. Learned from turn-by-turn directions, which find a new way without showing you the map.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Appear, Bar, Btn, changeOf, Fill, Gap, Icon, Link, Page, Pic, Round, Row, Say, T, useKit, useRoom, useRoomy, useTight } from './kit';
import { clock, count, Count, current, fit, INFO, lastText, linesOf, load, minutesOf, NEXT_DAY, outIn, plan, secondsOf, setsIn, swapInfo, swapped, understand, type Kind, type Move } from './model';
import { NextTime, SavedPage, waits } from './parts';
import { px, sp } from './tokens';

type Step = 'next' | 'why' | 'time' | 'doing' | 'number';
const words = (n: number) => Count(n);

export function V5() {
  const { flow, act, left, skin, state } = useKit(), roomy = useRoomy(), tight = useTight(), pic = useRoom(568 + Math.max(0, flow.changes.length - 1) * 48, 64, 340), line = current(flow), { phase } = flow;
  const [step, setStep] = useState<Step>(state === 'changed' || state === 'short' ? 'time' : phase === 'check' ? 'doing' : 'next'), [minutes, setMinutes] = useState(state === 'short' ? 3 : 12), [lost, setLost] = useState(false);
  if (phase === 'saved') return <SavedPage title="That’s today, done" note="You changed two things and kept going. Friday starts from your usual plan." />;
  if (phase === 'next') return <NextTime title="Back squats come first" note="Ten at 40 kilos, for two sets. Your usual plan is back, and bench press follows." list={false} start="I’m ready"><Pic move="back-squat" width="100%" height={300} label="Back squat" /></NextTime>;
  const cap = (last: { kind: Kind } | undefined, text: string) => { const c = last ? changeOf(flow, last.kind) : undefined; return c ? <Row wrap gap={4}><T v="small" soft>{text}</T><Link label="Undo" icon="undo-2" onPress={() => act({ type: 'undo', id: c.id })} testID={`mbg-undo-${c.kind}`} /></Row> : null; };
  if (!line) return <Page testID="mbg-v5" top={<Bar />} foot={<Btn label="Save workout" onPress={() => act({ type: 'finish' })} testID="mbg-finish" />}><Gap n={16} /><T v="title" heading>That was the last one.</T><Gap /><T soft>{`${words(flow.saved.length)} sets today.`}</T></Page>;
  const info = INFO[line.move], lines = plan(flow), swap = changeOf(flow, 'swap'), time = changeOf(flow, 'time'), isSwap = line.move !== line.usual, again = line.done.length > 0, note = swapInfo(line.move), trial = fit(flow.choices, flow.saved, minutes), trialLines = linesOf(trial, flow.saved);
  const swapTo = (move: Move) => { act({ type: 'change', kind: 'swap', text: `${INFO[move].name} instead`, to: swapped(flow.choices, 'bench-press', move) }); setStep('next'); };
  const say = (text: string) => { const h = understand(text); if (h.hurt) { act({ type: 'hurt' }); return; } setLost(!h.busy && !h.minutes && !h.stand); if (h.stand) swapTo('overhead-press'); else if (h.busy) swapTo('push-up'); if (h.minutes) { setMinutes(h.minutes); setStep('time'); } };

  if (phase === 'rest' || phase === 'ready') {
    const over = phase === 'ready';
    return (
      <Page testID="mbg-v5-rest" top={<Bar />} foot={<Btn label={over ? 'I’m ready' : 'I’m ready now'} onPress={() => { act({ type: 'begin' }); setStep('next'); }} testID="mbg-begin" />}>
        <Appear key={String(over)}><Gap n={tight ? 3 : 8} /><T soft>{over ? 'Take all the time you like' : 'Rest'}</T><T v="huge" most={px.mid}>{over ? 'Ready' : clock(left)}</T>
          <Row gap={4}><Link label="A little longer" onPress={() => act({ type: 'rest-by', seconds: 30, now: Date.now() })} testID="mbg-rest-plus" /><Link label="A little less" onPress={() => act({ type: 'rest-by', seconds: -30, now: Date.now() })} testID="mbg-rest-minus" /></Row></Appear>
        <Gap n={tight ? 3 : 7} />{tight || roomy ? null : <Pic move={line.move} width="100%" height={210} />}
        <T v="head">{again ? 'The same again next' : `${info.name} next`}</T><T>{again ? `Stay where you are. Set ${count(line.done.length + 1)} of ${count(line.done.length + line.todo)}.` : `Get your things ready: ${info.gear.replace(/^./, (x) => x.toLowerCase())}.`}</T>
      </Page>
    );
  }
  if (step === 'why') return (
    <Page testID="mbg-v5-why" top={<Bar back={`Back to ${info.many}`} onBack={() => setStep('next')} />}>
      <Appear><Gap n={5} /><T v="title" heading>What’s in the way?</T><Gap n={4} />
        {line.move === 'bench-press' ? <Answer label="The bench is busy" onPress={() => swapTo('push-up')} testID="mbg-busy" /> : null}
        {info.onFloor ? <Answer label="I’d rather stand" onPress={() => swapTo('overhead-press')} testID="mbg-stand" /> : null}
        <Answer label="I’m short of time" onPress={() => setStep('time')} testID="mbg-less" />
        <Answer label="Something hurts" onPress={() => act({ type: 'hurt' })} testID="mbg-hurts" />
        <Gap n={4} /><Say placeholder="Or tell Coach" onSay={say} testID="mbg-say" />{lost ? <><Gap n={2} /><T v="small" live>I didn’t follow that. Is it the bench, or the time?</T></> : null}</Appear>
    </Page>
  );
  if (step === 'time') return (
    <Page testID="mbg-v5-time" top={<Bar back="Back" onBack={() => setStep('next')} />} foot={setsIn(trialLines) ? <><Btn label="That suits me" onPress={() => { act({ type: 'change', kind: 'time', text: `${minutes} minutes`, to: trial }); setStep('next'); }} testID="mbg-agree" /><Link label="Keep everything" onPress={() => setStep('next')} style={v.middle} /></> : <Btn label="Save what I did and stop" onPress={() => act({ type: 'finish' })} />}>
      <Appear><Gap n={5} /><T v="title" heading>How long have you got?</T><Gap n={5} />
        <Row><Round icon="minus" label="Fewer minutes" onPress={() => setMinutes(Math.max(2, minutes - 1))} testID="mbg-minutes-minus" /><Fill><T v="huge" center most={px.mid}>{String(minutes)}</T><T soft center>minutes</T></Fill><Round icon="plus" label="More minutes" onPress={() => setMinutes(Math.min(30, minutes + 1))} testID="mbg-minutes-plus" /></Row><Gap n={7} />
        <T v="head" live>{setsIn(trialLines) ? `That’s ${count(setsIn(trialLines))} more ${setsIn(trialLines) === 1 ? 'set' : 'sets'}.` : 'That’s too short for a set.'}</T><Gap n={1} /><T testID="mbg-waits">{setsIn(trialLines) ? waits(trialLines) : `Your ${count(flow.saved.length)} sets are saved. The rest is in ${NEXT_DAY}’s plan as usual.`}</T></Appear>
    </Page>
  );
  if (step === 'doing' || step === 'number') {
    const { reps } = flow.draft, last = INFO[line.move].last;
    return (
      <Page testID="mbg-v5-doing" top={<Bar />} foot={step === 'doing' && phase !== 'check' ? <Btn label="Done" onPress={() => act({ type: 'did' })} testID="mbg-did" /> : <><Btn label={`Yes, ${flow.draft.reps}`} onPress={() => { act({ type: 'save', now: Date.now() }); setStep('next'); }} testID="mbg-save" /><Link label="I’m not finished yet" onPress={() => act({ type: 'not-yet' })} style={v.middle} /></>}>
        <Appear key={phase}><Gap n={tight ? 2 : 6} />
          <T v="title" heading>{phase === 'check' ? `Did you do ${count(reps)}?` : `${words(reps)} ${info.many}.`}</T><Gap n={1} />
          {phase === 'check' ? <><T soft>If it was more or fewer, say so.</T><Gap n={5} /><Row><Round icon="minus" label="Fewer" onPress={() => act({ type: 'step', field: 'reps', by: -1 })} testID="mbg-reps-minus" /><Fill><T v="huge" center most={px.mid}>{String(reps)}</T></Fill><Round icon="plus" label="More" onPress={() => act({ type: 'step', field: 'reps', by: 1 })} testID="mbg-reps-plus" /></Row></>
            : <><T>{`${info.cue}${flow.draft.kg === null ? '' : ` ${load(flow.draft.kg, info.each)}.`}`}</T><Gap n={2} />
              {flow.beforeFill ? <Row wrap gap={4}><T v="small" soft>{`Same as ${last?.when}`}</T><Link label="Undo" icon="undo-2" onPress={() => act({ type: 'unfill' })} testID="mbg-unfill" /></Row> : last ? <Link label={`Last time: ${lastText(line.move)}. Do the same`} onPress={() => act({ type: 'fill' })} testID="mbg-fill" /> : <T v="small" soft>Your first time with this one. Start with a weight you’re sure of.</T>}
              <Gap n={3} />{roomy ? null : <Pic move={line.move} width="100%" height={pic} label={info.name} />}</>}
          <Gap n={2} />{flow.draft.kg !== null ? <Row><Round icon="minus" label="Less weight" onPress={() => act({ type: 'step', field: 'kg', by: -1 })} testID="mbg-kg-minus" /><Fill><T v="number" center>{load(flow.draft.kg, info.each)}</T></Fill><Round icon="plus" label="More weight" onPress={() => act({ type: 'step', field: 'kg', by: 1 })} testID="mbg-kg-plus" /></Row> : null}
        </Appear>
      </Page>
    );
  }
  const rest = setsIn(lines) - line.todo;
  return (
    <Page testID="mbg-v5" top={<Bar />} foot={<><Btn label="I’m ready" onPress={() => setStep('doing')} testID="mbg-ready" /><Link label="Not this" onPress={() => setStep('why')} style={v.middle} testID="mbg-not-this" /></>}>
      <Appear key={line.move + line.done.length}>
        {roomy ? <Gap n={4} /> : <View style={[v.ground, { backgroundColor: skin.quiet, borderRadius: skin.radius }]}><Pic move={line.move} width="100%" height={pic} label={info.name} /></View>}
        <Gap n={5} /><T v="title" heading>{again ? `${words(line.todo)} more ${line.todo === 1 ? 'set' : 'sets'} of ${info.many}.` : `${info.name === info.many ? info.name : info.many.replace(/^./, (x) => x.toUpperCase())} next.`}</T><Gap n={2} />
        <T>{isSwap && note ? `${note.keeps} ${note.changes}` : `${words(info.reps)} at a time, ${load(info.kg, info.each)}.`}</T><Gap n={2} />
        <T soft>{`You’ll need: ${info.gear.replace(/^./, (x) => x.toLowerCase())}. ${info.space}.`}</T><Gap n={1} />
        {isSwap && swap && !again ? cap(swap, 'In place of bench press') : null}
        {time ? cap(time, outIn(lines) ? `${words(outIn(lines))} ${outIn(lines) === 1 ? 'set waits' : 'sets wait'} for ${NEXT_DAY}` : time.text) : null}
        {!time && !isSwap ? <T v="small" soft>{rest ? `${words(rest)} more sets after this, about ${minutesOf(secondsOf(lines, flow.choices.rest))} minutes in all.` : 'This is the last movement.'}</T> : null}
      </Appear>
    </Page>
  );
}
function Answer({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  const { skin } = useKit();
  return <Pressable accessibilityRole="button" onPress={onPress} testID={testID} style={({ pressed }) => [v.answer, { borderBottomColor: skin.line }, pressed && v.pressed]}><Fill><T v="head">{label}</T></Fill><Icon name="chevron-right" size={px.icon} color={skin.soft} /></Pressable>;
}

const v = StyleSheet.create({ middle: { alignSelf: 'center' }, ground: { paddingVertical: sp(3), marginTop: sp(3) }, answer: { flexDirection: 'row', alignItems: 'center', minHeight: px.button + sp(3), borderBottomWidth: px.hair }, pressed: { opacity: px.pressed } });
