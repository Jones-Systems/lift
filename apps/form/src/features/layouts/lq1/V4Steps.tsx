// 4. Up to the working weight. Lighter sets climb from left to right, each step carries one cue, and the working sets run
// on level at the top. The cue stands in the open space above the low steps.
// New here: a warm-up worked out from the working weight, with the plates for each side of the bar.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { goOn, halfDone, headline, Icon, leftLine, Main, Nudge, Others, Person, Quiet, RestLine, Round, Stages, Swap, T, Tap, Undo, useCue, useFlow, useLog } from './kit';
import { against, logsOf, moveOf, planText, platesText, PLANS, setText } from './model';
import { bg, box, flex, glide, high, least, pad, rad, row, up, wide, SP, Z } from './tokens';

export function Steps() { return <Stages open={<Climb />} work={<Climb />} />; }

function Climb() {
  const { s, act, skin, top, bottom, short, w, h, calm, big, large } = useFlow(), { move, cue, say, sets, done } = useCue(), work = s.stage === 'work', half = halfDone(s), log = useLog(), [show, setShow] = useState(false), [run, setRun] = useState(0), roll = useRef<ScrollView | null>(null);
  const ramp = done ? [] : move.ramp, warm = Math.min(ramp.length, s.warm[s.at] ?? 0), warming = work && warm < ramp.length, change = s.panel === 'change', logs = logsOf(s, move.id);
  const steps = [...ramp.map((r) => ({ reps: r.reps, load: r.load as number | null, warm: true })), ...Array.from({ length: sets }, (_, i) => ({ ...(logs[i] ?? s.draft), warm: false }))];
  const now = warming || (!work && warm < ramp.length) ? warm : ramp.length + done, W = 82, tall = Math.round(h * (short ? 0.27 : 0.3)), least_ = short ? 74 : 88, heaviest = move.load ?? 1;
  useEffect(() => { roll.current?.scrollTo({ x: Math.max(0, now * (W + 6) - w * 0.42), animated: !calm }); }, [now, w, calm, s.at, change]);
  useEffect(() => { setShow(false); }, [s.cue, s.at]);
  const heightOf = (load: number | null) => (load === null ? tall : Math.round(least_ + (tall - least_) * Math.min(1.1, Math.max(0, (load - 30) / Math.max(1, heaviest - 30)))));
  const go = () => (warming ? act({ type: 'warm', done: warm + 1, now: Date.now() }) : log()), step = steps[now];
  return (
    <View style={[flex(), { paddingTop: top, paddingBottom: bottom }]} testID="steps">
      <View style={[row(4), pad(0, Z.edge), least(48)]}>
        <View style={flex()}><T s={work ? 20 : 17} w={work ? 'strong' : 'text'} c={work ? 'ink' : 'soft'} head={work} lines={1}>{work ? move.name : half ? PLANS[s.plan].name : 'Tuesday'}</T>{work ? <T s={16} c="soft" lines={1}>{against(s.draft, move)}</T> : null}</View>
        {work ? <Round g="close" label="Stop for now" on={() => act({ type: 'leave' })} fill="none" testID="leave" /> : <Quiet say={change ? 'Keep this one' : half ? 'Other options' : 'Change'} icon={change ? 'check' : 'swap'} fill={false} tone="steel" on={() => act({ type: 'panel', panel: change ? null : 'change' })} testID="change" />}
      </View>
      <View style={[flex(), pad(0, Z.edge)]}>
        {work && show ? (
          <View style={[flex(), { paddingTop: short ? 4 : 18 }]}>
            <View style={row(8, { alignItems: 'flex-start' })}><View style={flex()}><T s={17} w="strong" c="liveInk">{cue.when}</T><T s={28 * skin.hero} w="bold">{say}</T></View><Quiet small say="Hide" icon="up" fill={false} tone="steel" on={() => setShow(false)} testID="show" /></View>
            <View style={[flex(), { marginHorizontal: -Z.edge }]}><Person run={run} /></View>
          </View>
        ) : work ? (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: short ? 8 : 22 }}>
            <Swap id={`${s.at}${say}`} style={wide(short ? '100%' : '92%')}><T s={17} w="strong" c="liveInk">{cue.when}</T><T s={(short ? 32 : 46) * skin.hero} w="bold">{say}</T><T s={17} c="soft" style={[up(10), wide('86%')]}>{cue.more}</T></Swap>
            <Quiet small say="Show me" icon="play" fill={false} tone="steel" on={() => { setShow(true); setRun((n) => n + 1); }} style={[{ alignSelf: 'flex-start' }, up(4)]} testID="show" />
            <Undo where="order" />
          </ScrollView>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} style={{ marginHorizontal: -Z.edge }} contentContainerStyle={[pad(0, Z.edge), { paddingTop: short ? 0 : 14 }]}>
            <T s={(short ? 34 : 42) * skin.hero} w="bold" head>{half ? 'Back to where you were' : PLANS[s.plan].name}</T><T s={18} w="num" style={up(6)}>{half ? leftLine(s) : headline(s, large)}</T><Undo where="plan" />
            {change ? <Others style={{ marginHorizontal: SP.outBody, marginTop: SP.inset }} /> : <View style={up(short ? 12 : 26)}><T s={17} w="strong" c="liveInk">{half ? 'Next' : 'First'}</T><T s={24} w="strong">{half ? goOn(s) : move.name}</T><T s={17} w="num" c="soft">{planText(move, sets)}</T>{short || big > 1.2 ? null : <T s={17} c="soft" style={up(10)}>Then {s.slots.filter((x) => x.id !== s.at && !logsOf(s, x.id).length).map((x) => moveOf(x.id).name.toLowerCase()).join(', ')}.</T>}</View>}
          </ScrollView>
        )}
      </View>

      {change && !work ? null : (
        <ScrollView ref={roll} horizontal showsHorizontalScrollIndicator={false} style={[{ flexGrow: 0 }, high(tall + 34)]} contentContainerStyle={[pad(0, Z.edge), row(6, { alignItems: 'flex-end' })]}>
          {steps.map((x, i) => { const over = i < now, on = i === now && work, next = i === now && !work && now > 0, tap = work && warming && i > now && !x.warm; return (
            <Tap key={i} label={`${x.warm ? 'Warm-up' : `Set ${i - ramp.length + 1}`}, ${setText(x)}${over ? ', done' : ''}`} plain off={!(tap || (work && x.warm && i < now))} on={() => act({ type: 'warm', done: x.warm ? i : ramp.length, now: Date.now() })} style={[box(W, heightOf(x.load) + 26), { justifyContent: 'flex-end' }]}>
              <View style={[high(26), { alignItems: 'center' }]}>{over ? <Icon g="check" size={18} c="steel" /> : on || next ? <View style={[box(9), rad(5), bg(skin.live), up(7)]} /> : null}</View>
              <View style={[flex(), { alignItems: 'center', borderTopLeftRadius: SP.stepTop, borderTopRightRadius: SP.stepTop, borderBottomLeftRadius: SP.stepFoot, borderBottomRightRadius: SP.stepFoot }, bg(on ? skin.deep : over ? skin.line : skin.tint), pad(12, 4), glide('background-color', Z.calm)]}>
                <Swap id={setText(x)}><T s={26} w="num" tight c={on ? 'onDeep' : 'ink'}>{x.load ?? x.reps}</T></Swap><T s={16} c={on ? 'onDeepSoft' : 'soft'} w="num">{x.load === null ? 'reps' : `× ${x.reps}`}</T>
              </View>
            </Tap>); })}
        </ScrollView>
      )}

      <View style={[pad(0, Z.edge), up(4)]}>
        {work ? (
          <>
            <RestLine style={large ? least(72) : null} empty={<T s={16} c="soft" lines={large ? 2 : 1}>{warming ? `Warm-up ${warm + 1} of ${ramp.length}` : `Set ${done + 1} of ${sets}`}{move.id === 'reverse-lunge' || step?.load == null ? '' : ` · ${platesText(step.load)}`}</T>} />
            <Main say={warming ? 'Done' : 'Log'} sub={step ? setText(step) : undefined} on={go} style={up(6)} />
            <View style={[row(4, { justifyContent: warming ? 'center' : 'space-between' }), least(46), up(6)]}>
              {warming ? <Quiet small say={`Skip to ${move.load} lb`} fill={false} tone="steel" on={() => act({ type: 'warm', done: ramp.length, now: Date.now() })} testID="skip-warm" /> : <><Nudge of="reps" /><Nudge of="load" /></>}
            </View>
          </>
        ) : <Main say={half ? 'Continue' : 'Start'} sub={half ? undefined : ramp.length > warm ? `with ${ramp[warm].load} lb` : undefined} on={() => act({ type: 'start' })} style={up(12)} />}
      </View>
    </View>
  );
}
