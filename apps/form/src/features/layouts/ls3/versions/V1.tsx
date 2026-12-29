// 1. Person on stage, controls at your thumb. The figure owns the screen; one deck at the bottom offers, logs and closes the
// snack without a single control changing place. New here: an easier or harder way to do the movement, in place.
import { useState } from 'react';
import { View } from 'react-native';
import { Figure } from '../Figure';
import { Amount, Asking, Btn, C, Enter, IconBtn, logButton, ModeSwitch, Page, Row, Sets, T, Tap, Undo, useCue, useSettings, Weight } from '../kit';
import { cueNow, didText, ORDER, planText, SNACKS, tonight, type Flow, type State } from '../model';
import type { MoveId } from '../moves';

const WAYS: readonly State['way'][] = ['easier', 'usual', 'harder'];
const WAY = { easier: 'Easier', usual: 'Usual', harder: 'Harder' } as const;

export function V1({ f }: { f: Flow }) {
  const { s, act } = f, { height, scale } = useSettings(), snack = SNACKS[s.snack], move = s.snack as MoveId, { cue, show, auto } = useCue(), [ways, setWays] = useState(false);
  const doing = s.view === 'doing', later = s.view === 'later', done = s.view === 'done', main = logButton(f), left = tonight(s), short = height < 740;
  const turn = (by: number) => { setWays(false); act({ type: 'choose', snack: ORDER[(ORDER.indexOf(move) + by + ORDER.length) % ORDER.length] }); };
  return (
    <Page bg={C.mist} pad={0}>
      <View style={{ paddingHorizontal: 22, minHeight: short ? 104 : 122 }}>
        <Enter on={`${s.view}${s.snack}`}>
          <T kind="title" size={short ? 34 : 40} header>{later ? 'Next one, if you like' : done ? didText(s) : snack.name}</T>
          <T color={C.soft}>{later ? 'Form asks only when your day has room.' : done ? (s.stoppedEarly ? 'A short one still counts.' : 'That’s your five minutes.') : doing ? cueNow(s) : s.way === 'usual' ? `${planText(s)}, about 5 minutes. You’re free until 11:00.` : cueNow(s)}</T>
        </Enter>
      </View>
      <View style={{ flexGrow: 1, minHeight: 230 }}>
        <Figure move={move} bg={C.mist} mat="#cddbdc" cue={cue} hold={done || later ? 'start' : 'far'} label={`3D person doing ${snack.name.toLowerCase()}`} />
        {done || doing || later || ways ? null : <>
          <IconBtn icon="chevron-left" label="Snack before this one" onPress={() => turn(-1)} style={{ position: 'absolute', left: 8, top: '42%' }} />
          <IconBtn icon="chevron-right" label="Next snack" onPress={() => turn(1)} style={{ position: 'absolute', right: 8, top: '42%' }} />
        </>}
        {done || later ? null : <Btn label={cue ? 'Show again' : 'Show me'} look="plain" icon="play" tall={44} fg={C.ink} style={{ position: 'absolute', right: 12, bottom: 4 }} onPress={show} />}
        {done || later ? null : (
          <View style={{ position: 'absolute', left: 14, bottom: 4 }}>
            {ways ? <Enter><View style={{ gap: 2 }}>{WAYS.map((w) => <Btn key={w} label={WAY[w]} tall={44} start look="plain" fg={C.ink} bg={s.way === w ? C.paper : C.clear} style={{ paddingHorizontal: 14 }} onPress={() => { act({ type: 'set', patch: { way: w } }); setWays(false); }} />)}</View></Enter>
              : <Btn label={s.way === 'usual' ? (scale > 1.3 ? 'Easier' : 'Make it easier') : `${WAY[s.way]} way`} look="plain" tall={44} fg={C.ink} onPress={() => setWays(true)} />}
          </View>
        )}
      </View>
      <View style={{ backgroundColor: C.paper, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 26, marginBottom: -26, gap: short ? 8 : 12, minHeight: short ? 300 : 324 }}>
        {later ? <View style={{ paddingTop: 20 }}><Asking f={f} /></View> : <><Row style={{ justifyContent: 'space-between', minHeight: 50 }}>
          <Sets f={f} />
          {doing || done ? null : <ModeSwitch f={f} />}
          {doing ? <Btn label="Stop here" look="plain" tall={44} onPress={() => act({ type: 'stop' })} /> : null}
        </Row>
        {done ? (
          <Enter style={{ gap: 4 }}>
            <Tap role="switch" chosen={s.counts} label="Take these off tonight’s workout" onPress={() => act({ type: 'set', patch: { counts: !s.counts }, says: s.counts ? 'Tonight is full length again' : 'Tonight is shorter' })} style={{ paddingVertical: 8 }}>
              <T kind="strong">{s.counts ? `Tonight is now ${left.minutes} minutes` : 'Tonight stays at 33 minutes'}</T>
              <T kind="small" color={C.soft}>{s.counts ? `${left.off} of 11 sets done. Tap to keep the full workout.` : 'Tap to take these sets off tonight.'}</T>
            </Tap>
          </Enter>
        ) : <><Amount f={f} />{snack.canLoad ? <Weight f={f} /> : <View style={{ minHeight: 48, justifyContent: 'center' }}><T kind="small" color={C.soft} style={{ textAlign: 'center' }}>Bodyweight</T></View>}</>}</>}
        <View style={{ flexGrow: 1, justifyContent: 'flex-end' }}>
          <Undo f={f} style={{ justifyContent: 'center' }} />
          {later ? <Btn label="Back to snacks" look="soft" tall={58} onPress={() => act({ type: 'again' })} /> : done ? <Row><Btn label={s.stoppedEarly ? 'Finish set 2' : 'Another snack'} look="soft" tall={58} style={{ flex: 1 }} onPress={() => act({ type: s.stoppedEarly ? 'resume' : 'again' })} /><Btn label="Done" tall={58} style={{ flex: 1 }} onPress={() => act({ type: 'view', view: 'later' })} /></Row>
            : <Btn label={doing ? main.label : 'Start now'} tall={58} onPress={() => (doing ? main.go() : (act({ type: 'start' }), auto()))} />}
        </View>
      </View>
    </Page>
  );
}
