// 3. The rest asks before you get up. The app speaks first, one short question at a time, and only while you rest. The set
// page has nothing on it but the set. Learned from a checklist read aloud before take-off: ask in order, note the answer.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appear, Bar, Btn, Changed, changeOf, Chip, Fill, Gap, Link, Page, Person, Pic, Round, Row, T, Tick, useKit, useRoom, useRoomy, useTight } from './kit';
import { clock, Count, current, fit, INFO, Many, linesOf, minutesOf, place, plan, secondsOf, setsIn, swapInfo, swapped, type Move } from './model';
import { Dock, FillLast, NextTime, SavedPage, waits } from './parts';
import { px, sp } from './tokens';

type Ask = 'gear' | 'floor' | 'time' | 'how-long' | 'agree' | 'ready';

export function V3() {
  const { flow, act } = useKit(), line = current(flow), high = useRoom(318, 240, 520);
  if (flow.phase === 'saved') return <SavedPage note="Next time the questions start from the usual plan again." />;
  if (flow.phase === 'next') return <NextTime title="Full-body strength" note="Nothing carries over from Tuesday. The first question comes in your first rest." onStart={() => act({ type: 'again', now: Date.now() })} />;
  if (!line) return <Page testID="mbg-v3" top={<Bar />} foot={<Dock />}><Gap n={10} /><T v="title" heading>That’s all of today’s sets</T></Page>;
  if (flow.phase === 'rest' || flow.phase === 'ready') return <Resting key={flow.saved.length} />;
  return (
    <Page testID="mbg-v3" foot={<Dock />} top={<Person move={line.move} height={high} top={px.top + px.step} hill><Bar over /></Person>}>
      <T v="title" heading>{INFO[line.move].name}</T><T soft>{INFO[line.move].cue}</T>
    </Page>
  );
}

function Resting() {
  const { flow, act, left, skin, state } = useKit(), pic = useRoom(590, 0, 300), roomy = useRoomy(), tight = useTight(), line = current(flow)!, info = INFO[line.move], fresh = line.done.length === 0, firstTime = flow.saved.length <= 2;
  const [ask, setAsk] = useState<Ask>(() => (state === 'changed' ? 'how-long' : state === 'short' ? 'agree' : fresh ? 'gear' : 'ready')), [minutes, setMinutes] = useState<number | null>(state === 'short' ? 3 : 12), [way, setWay] = useState<'main' | 'each'>('main');
  const swap = changeOf(flow, 'swap'), time = changeOf(flow, 'time'), usualLeft = minutesOf(secondsOf(plan(flow), flow.choices.rest)), timeAsked = flow.choices.minutes !== null || !firstTime;
  const next = fit(flow.choices, flow.saved, minutes, way), nextLines = linesOf(next, flow.saved), shown = clock(left), over = flow.phase === 'ready';
  const longer = (by: number) => act({ type: 'rest-by', seconds: by, now: Date.now() });
  const swapTo = (m: Move) => { act({ type: 'change', kind: 'swap', text: `${Many(m)} instead of bench press`, to: swapped(flow.choices, 'bench-press', m) }); setAsk(timeAsked ? 'ready' : 'time'); };
  const agree = () => { act({ type: 'change', kind: 'time', text: `${minutes} minutes, ${setsIn(nextLines)} sets`, to: next }); setAsk('ready'); };
  const start = () => act({ type: 'begin' }), question = (text: string) => <T v="head" heading live>{text}</T>, small = (text: string) => <T v="small" soft>{text}</T>;
  return (
    <Page testID="mbg-v3-rest" ground={skin.quiet} top={<Bar onQuiet />} foot={(
      <Appear key={ask}><Gap n={2} />
        {ask === 'gear' ? <>{question(info.uses.includes('bench') ? 'Is the bench free?' : `Is the bar free for ${info.many}?`)}<Gap /><Row wrap><Chip quiet label="Yes, it’s free" onPress={() => setAsk(timeAsked ? 'ready' : 'time')} testID="mbg-free" /><Chip quiet label={info.uses.includes('bench') ? 'It’s busy' : 'I’ll wait for it'} onPress={() => (info.uses.includes('bench') ? setAsk('floor') : longer(60))} testID="mbg-busy" />{firstTime ? <Chip quiet label="Haven’t looked" onPress={() => longer(30)} /> : null}</Row></> : null}
        {ask === 'floor' ? <>{question('Are you fine on the floor?')}<Gap n={1} />{small(`Push-ups are the closest match. ${swapInfo('push-up')?.changes} You’d need about 2 m by 1 m.`)}<Gap /><Row wrap><Chip quiet label="Yes, push-ups" onPress={() => swapTo('push-up')} testID="mbg-swap-push-up" /><Chip quiet label="I’d rather stand" onPress={() => swapTo('overhead-press')} testID="mbg-swap-overhead-press" /><Chip quiet label="I’ll wait for the bench" onPress={() => { longer(60); setAsk('time'); }} /></Row></> : null}
        {ask === 'time' ? <>{question(`Still have about ${usualLeft} minutes?`)}<Gap /><Row wrap><Chip quiet label="Yes" onPress={() => setAsk('ready')} testID="mbg-enough" /><Chip quiet label="No, less" onPress={() => setAsk('how-long')} testID="mbg-less" /></Row></> : null}
        {ask === 'how-long' ? <>{question('How long have you got?')}<Gap /><Row wrap>{[5, 8, 12, 15].map((m) => <Chip key={m} quiet label={`${m} minutes`} onPress={() => { setMinutes(m); setAsk('agree'); }} testID={`mbg-time-${m}`} />)}</Row></> : null}
        {ask === 'agree' ? <>{question(setsIn(nextLines) ? `${Count(setsIn(nextLines))} ${setsIn(nextLines) === 1 ? 'set fits' : 'sets fit'} in ${minutes} minutes` : `Nothing fits in ${minutes} minutes`)}<Gap n={1} />{setsIn(nextLines) ? <T v="small" testID="mbg-waits">{waits(nextLines)}</T> : small('Save your two sets now and come back on Friday.')}<Gap />
          <Row wrap>{setsIn(nextLines) ? <Chip on label="That’s fine" onPress={agree} testID="mbg-agree" /> : <Chip on label="Save and stop" onPress={() => act({ type: 'finish' })} />}{setsIn(nextLines) > 1 ? <Chip quiet label={way === 'main' ? 'One set of each instead' : 'Fewer movements instead'} onPress={() => setWay(way === 'main' ? 'each' : 'main')} testID="mbg-way" /> : null}<Chip quiet label="Change the time" onPress={() => setAsk('how-long')} /></Row></> : null}
        {ask === 'ready' ? <>{question(over ? 'Ready when you are' : fresh ? `${info.name} next, when you’re ready` : 'Same place, one more set')}<Gap />{!firstTime && !roomy ? <Row><Fill>{small('For your next set')}</Fill><FillLast /></Row> : null}<Btn label={`Start set ${place(line).n}`} onPress={start} testID="mbg-begin" /></> : null}
        <Link label="Something hurts" color={skin.soft} onPress={() => act({ type: 'hurt' })} testID="mbg-hurts" />
      </Appear>
    )}>
      <Gap n={2} />
      <Row><Fill><T soft>{over ? 'Rest is over' : 'Rest'}</T><T v="huge" lines={1} most={px.mid}>{shown}</T></Fill><Round icon="minus" label="15 seconds less" tone="paper" onPress={() => longer(-15)} testID="mbg-rest-minus" /><Round icon="plus" label="15 seconds more" tone="paper" onPress={() => longer(15)} testID="mbg-rest-plus" /></Row>
      <Gap n={tight ? 1 : 4} />
      {tight || roomy ? null : <Appear key={line.move}><Pic move={line.move} width="100%" height={pic} label={`${info.name}, the far point`} /></Appear>}
      <View style={v.facts}><T v="head">{info.name}</T><T v="small">{`${info.gear}. ${info.place}.`}</T></View>
      <Gap n={3} />
      {swap ? <Row><Tick size={px.iconSmall} /><Fill><Changed change={swap} /></Fill></Row> : null}
      {time ? <Row><Tick size={px.iconSmall} /><Fill><Changed change={time} /></Fill></Row> : null}
      {!swap && !time ? <Row><Tick size={px.iconSmall} /><Fill><T v="small" soft>{`${Count(flow.saved.length)} squat sets saved. They stay as they are.`}</T></Fill></Row> : null}
    </Page>
  );
}

const v = StyleSheet.create({ facts: { gap: sp(0.5) } });
