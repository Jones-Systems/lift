// 5. It starts and ends on the lock screen. The reminder grows into the logger where it stands, so the app never has to open.
// New here: the rules for reminders are one sentence you change by tapping its words.
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Figure } from '../Figure';
import { Amount, Btn, C, Enter, Icon, IconBtn, logButton, Page, Row, Sets, T, Tap, Undo, useCue, useSettings, useTop, Weight } from '../kit';
import { clock, cueNow, didText, moments, NOW, planText, SNACKS, tonight, type Flow, type Reminders } from '../model';
import type { MoveId } from '../moves';

type Word = 'most' | 'days' | 'from' | 'to' | 'free';
const CHOICES: { [K in Word]: readonly Reminders[K][] } = { most: [1, 2, 3, 5], days: ['weekdays', 'every day', 'weekends'], from: ['7:00 AM', '9:00 AM', '11:00 AM'], to: ['12:00 PM', '3:00 PM', '5:00 PM'], free: [10, 15, 30] };
const say = (w: Word, v: string | number) => (w === 'most' ? (v === 1 ? 'once' : v === 2 ? 'twice' : `${v} times`) : w === 'free' ? `${v} minutes` : `${v}`);

export function V5({ f }: { f: Flow }) { return f.s.view === 'reminders' ? <Rules f={f} /> : <Lock f={f} />; }

function Lock({ f }: { f: Flow }) {
  const { s, act } = f, { height } = useSettings(), short = height < 740, snack = SNACKS[s.snack], move = s.snack as MoveId, { cue, show, auto } = useCue(), main = logButton(f), left = tonight(s), at = s.slot !== 640;
  const doing = s.view === 'doing', done = s.view === 'done', gone = s.view === 'later';
  return (
    <Page bg={C.mistDeep} pad={12}>
      <Enter on={doing} style={{ alignItems: 'center', paddingTop: doing ? 0 : short ? 12 : 44 }}>
        {doing ? <T kind="strong" color={C.soft}>{NOW}</T> : <><T color={C.soft}>Tuesday</T><T size={short ? 76 : 96} kind="hero" header>{NOW}</T></>}
      </Enter>
      <View style={{ flexGrow: 1, minHeight: 12 }} />
      <View style={{ backgroundColor: C.paper, borderRadius: 30, padding: 18, gap: 10, overflow: 'hidden' }}>
        <Row gap={8} style={{ minHeight: 44, justifyContent: 'space-between' }}>
          <Row gap={8}><View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}><T kind="smallStrong" color={C.onDark} size={16} max={1}>F</T></View><T kind="smallStrong" color={C.soft}>Form</T></Row>
          {doing ? <Btn label="Stop here" look="plain" tall={44} onPress={() => act({ type: 'stop' })} /> : <IconBtn icon="settings-2" label="Change reminders" size={44} onPress={() => act({ type: 'view', view: 'reminders' })} />}
        </Row>
        {doing ? <Enter on="doing" style={{ gap: 10 }}>
          <View style={{ height: short ? 170 : 290, marginHorizontal: -18, marginTop: -8 }}><Figure move={move} bg={C.paper} mat={C.mist} cue={cue} label={`3D person doing ${snack.name.toLowerCase()}`} /><Btn label="Show me" look="plain" icon="play" tall={44} style={{ position: 'absolute', right: 10, bottom: 0 }} onPress={show} /></View>
          <View><T kind="head">{snack.name}</T><T color={C.soft}>{cueNow(s)}</T></View>
          <Row style={{ justifyContent: 'space-between' }}><Sets f={f} /><Undo f={f} style={{ flexShrink: 1 }} /></Row>
          <Amount f={f} />{snack.canLoad ? <Weight f={f} /> : null}
          <Btn label={main.label} tall={58} onPress={main.go} />
        </Enter> : done ? <Enter on="done" style={{ gap: 10 }}>
          <View><T kind="head">{didText(s)}</T><T color={C.soft} live>{s.counts ? `Tonight is ${33 - left.minutes} minutes shorter.` : 'Tonight stays full length.'}</T></View>
          <Undo f={f} />
          <View style={{ gap: 8 }}>
            <Btn label={s.counts ? 'Keep tonight full length' : 'Shorten tonight'} look="soft" onPress={() => act({ type: 'set', patch: { counts: !s.counts }, says: s.counts ? 'Tonight is full length' : 'Tonight is shorter' })} />
            {s.stoppedEarly ? <Btn label="Do set 2" onPress={() => act({ type: 'resume' })} /> : <Btn label="Clear" onPress={() => act({ type: 'view', view: 'later' })} />}
          </View>
        </Enter> : gone || at ? <Enter on="gone" style={{ gap: 6 }}>
          <T kind="head">{gone ? (s.done.length ? `Next at ${clock(moments(s)[0] ?? 870)}` : 'Quiet for today') : `I’ll ask at ${clock(s.slot)}`}</T>
          <T color={C.soft}>{gone && !s.done.length ? 'Snacks are still in the app if you want one.' : 'Only if your calendar is still free.'}</T>
          <Undo f={f} />
          <Btn label="Do one now anyway" look="soft" onPress={() => { act({ type: 'slot', at: 640 }); act({ type: 'start' }); auto(); }} />
        </Enter> : <Enter on="offer" style={{ gap: 14 }}>
          <View><T kind="head">20 minutes before Project review</T><T>{snack.name}, {planText(s)}. About 5 minutes.</T></View>
          <Undo f={f} height={0} />
          <Btn label="Start" tall={58} onPress={() => { act({ type: 'start' }); auto(); }} />
          <Row gap={8}><Btn label="At 2:30" look="soft" style={{ flex: 1 }} onPress={() => act({ type: 'slot', at: 870 })} /><Btn label="Not today" look="soft" style={{ flex: 1 }} onPress={() => act({ type: 'skip' })} /></Row>
        </Enter>}
      </View>
    </Page>
  );
}

function Rules({ f }: { f: Flow }) {
  const { s, act } = f, { scale } = useSettings(), { reminders: r } = s, space = useTop(), { height } = useSettings(), [word, setWord] = useState<Word>('most'), next = moments(s, 600, true), quiet = r.paused !== 'no';
  const edit = (w: Word) => <Text allowFontScaling={false} accessibilityRole="button" accessibilityLabel={`Change ${say(w, r[w])}`} onPress={() => setWord(w)} style={{ color: quiet ? C.soft : C.green, textDecorationLine: 'underline', backgroundColor: word === w && !quiet ? C.mist : C.clear }}>{say(w, r[w])}</Text>;
  return (
    <Page pad={22}>
      <Row style={{ justifyContent: 'space-between', marginRight: -8 }}><T kind="title" header>Reminders</T><IconBtn icon="x" label="Close reminders" onPress={() => act({ type: 'view', view: 'notice' })} /></Row>
      <T kind="head" size={27} line={44} max={1.45} color={quiet ? C.soft : C.ink} style={{ marginTop: height < 740 ? 8 : 24 }}>Ask me {edit('most')} a day at most, on {edit('days')}, between {edit('from')} and {edit('to')}, when I have {edit('free')} free.</T>
      <View style={{ flexGrow: 1, minHeight: 100, justifyContent: 'center', gap: 6 }}>{quiet ? <T>Form stays quiet {r.paused === 'today' ? 'today' : 'this week'}. Snacks are still in the app.</T> : <><Row gap={10}><Icon name="bell" size={22} color={C.green} /><T live>{next.length ? 'Today that means' : 'Today that means no reminders.'}</T></Row>{next.map((m) => <Enter key={m}><Row gap={12} style={{ alignItems: 'baseline', paddingLeft: 32 }}><T kind="head" style={{ width: 66 * scale }}>{clock(m)}</T><T color={C.soft} style={{ flex: 1 }}>{m === 640 ? 'before Project review' : m === 755 ? 'after Lunch' : 'after Planning'}</T></Row></Enter>)}</>}</View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Choices" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 54, opacity: quiet ? 0.35 : 1 }}>
        {(CHOICES[word] as readonly (string | number)[]).map((v) => <Tap key={v} role="radio" chosen={r[word] === v} label={say(word, v)} onPress={() => { if (!quiet) act({ type: 'remind', patch: { [word]: v } as Partial<Reminders>, says: `Changed to ${say(word, v)}` }); }} style={{ minHeight: 52, borderRadius: 26, paddingHorizontal: 13, justifyContent: 'center', backgroundColor: r[word] === v ? C.green : C.mist }}><T kind="smallStrong" color={r[word] === v ? C.onDark : C.ink}>{say(word, v)}</T></Tap>)}
      </View>
      <Undo f={f} />
      <Row gap={8} style={{ marginBottom: space.bottom > 20 ? 0 : 4 }}>
        {quiet ? <Btn label="Start asking again" style={{ flex: 1 }} onPress={() => act({ type: 'remind', patch: { paused: 'no' } })} /> : <><Btn label="Quiet today" look="soft" style={{ flex: 1 }} onPress={() => act({ type: 'remind', patch: { paused: 'today' }, says: 'Quiet today' })} /><Btn label="Quiet this week" look="soft" style={{ flex: 1, paddingHorizontal: 6 }} onPress={() => act({ type: 'remind', patch: { paused: 'week' }, says: 'Quiet this week' })} /></>}
      </Row>
    </Page>
  );
}
