// 2. The workday, with room in it. Meetings and gaps run down the page; the snack sits in the gap and opens there, does its
// work there, and tonight shortens at the foot of the same day. New here: a quiet movement for a meeting you only listen to.
import { useState } from 'react';
import { Animated, View } from 'react-native';
import { Figure } from '../Figure';
import { Amount, Btn, C, Enter, Icon, logButton, ModeSwitch, Page, Row, Sets, T, Tap, Undo, useCue, useGlide, useSettings, Weight } from '../kit';
import { clock, cueNow, DAY, didText, movesBody, planText, SNACKS, TONIGHT, tonight, type Block, type Flow } from '../model';

const AHEAD: readonly Block[] = DAY.filter((b) => b.to > 640);

export function V2({ f }: { f: Flow }) {
  const { s, act } = f, { height, scale } = useSettings(), short = height < 740, snack = SNACKS[s.snack], left = tonight(s), main = logButton(f), { cue, show, auto } = useCue(), [listen, setListen] = useState(false);
  const doing = s.view === 'doing', done = s.view === 'done' || s.view === 'later', here = AHEAD.find((b) => b.from === s.slot) ?? AHEAD[0], perMin = doing ? 0 : short ? 0.42 : 1, evening = useGlide(left.minutes * (short ? 1.9 : 2.6));
  const time = (at: number) => <T kind="small" color={C.soft} max={1.3} style={{ width: scale > 1.2 ? 64 : 52 }}>{clock(at)}</T>;
  const begin = () => { act({ type: 'start' }); auto(); setListen(false); };
  return (
    <Page pad={18}>
      {doing ? null : <View style={{ minHeight: short ? 52 : 70, justifyContent: 'center' }}>
        <T kind="title" size={32} header>{done ? 'Done for now' : here.from === 640 ? 'Free until 11:00' : `Set for ${clock(here.from)}`}</T>
      </View>}
      <View style={{ flexGrow: 1 }}>
        {AHEAD.map((b) => {
          const mine = b.from === s.slot, listenTo = b.name === 'Project review';
          if (mine) return (
            <Row key={b.from} gap={6} style={{ alignItems: 'flex-start' }}>
              <View style={{ paddingTop: 16 }}>{time(b.from)}</View>
              <View style={{ flex: 1, backgroundColor: done ? C.sage : doing ? C.paper : C.green, paddingHorizontal: 16, paddingVertical: doing ? 0 : 16, gap: short && doing ? 6 : 10, borderTopLeftRadius: here === AHEAD[0] && !doing ? 26 : 0, borderTopRightRadius: here === AHEAD[0] && !doing ? 26 : 0, overflow: 'hidden' }}>
                {doing ? <>
                  <Row gap={0} style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><T kind="title" size={30} header>{snack.name}</T><Btn label="Stop here" look="plain" tall={44} style={{ paddingHorizontal: 0 }} onPress={() => act({ type: 'stop' })} /></Row>
                  <View style={{ height: short ? 128 : 260, marginHorizontal: -16 }}>
                    {movesBody(s.snack) ? <Figure move={s.snack} bg={C.paper} mat={C.mist} cue={cue} label={`3D person doing ${snack.name.toLowerCase()}`} /> : null}
                    <Btn label="Show me" look="plain" icon="play" tall={44} fg={C.ink} style={{ position: 'absolute', right: 8, bottom: 0 }} onPress={show} />
                  </View>
                  <T kind="strong">{cueNow(s)}</T>
                  <Row style={{ justifyContent: 'space-between' }}><Sets f={f} size={42} /><Undo f={f} brief /></Row>
                  <Amount f={f} />
                  {snack.canLoad ? <Weight f={f} /> : null}
                  <Btn label={main.label} onPress={main.go} style={{ marginBottom: 12 }} />
                </> : done ? <Enter on="done" style={{ gap: 4 }}>
                  <Row gap={8}><Icon name="check" size={22} color={C.green} /><T kind="head" style={{ flexShrink: 1 }}>{didText(s)}</T></Row>
                  <Undo f={f} />
                  <Row style={{ flexWrap: 'wrap' }} gap={8}>
                    {s.stoppedEarly ? <Btn label="Finish set 2" look="paper" tall={46} onPress={() => act({ type: 'resume' })} /> : null}
                    <Btn label="Plan another" look="paper" tall={46} onPress={() => { act({ type: 'again' }); act({ type: 'slot', at: 870 }); }} />
                  </Row>
                </Enter> : <Enter on={s.slot} style={{ gap: 12 }}>
                  <View><T kind="head" color={C.onDark}>{snack.name}</T><T color={C.onDark}>{planText(s)}, about 5 minutes</T></View>
                  <Row style={{ flexWrap: 'wrap' }} gap={8}>
                    {b.from === 640 ? <Btn label="Start now" look="paper" tall={48} onPress={begin} /> : <Btn label="Start early" look="paper" tall={48} onPress={begin} />}
                    <Btn label="Swap" look="glass" tall={48} onPress={() => act({ type: 'choose', snack: s.snack === 'squat' ? 'calf' : s.snack === 'calf' ? 'pushup' : s.snack === 'pushup' ? 'lunge' : 'squat' })} />
                  </Row>
                  <Row gap={0}><ModeSwitch f={f} bg="rgba(252,251,247,0.16)" on="rgba(252,251,247,0.26)" color={C.onDark} /></Row>
                </Enter>}
              </View>
            </Row>
          );
          if (b.name === null) return doing ? null : (
            <Row key={b.from} gap={6}>{time(b.from)}
              <Tap label={`Free from ${clock(b.from)} to ${clock(b.to)}. Move the snack here`} onPress={() => { if (done) act({ type: 'again' }); act({ type: 'slot', at: b.from }); }} style={{ flex: 1, minHeight: short ? 46 : 58, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 }}>
                <Icon name="plus" size={20} color={C.green} /><T kind="smallStrong" color={C.green}>{done ? 'Another here' : 'Move it here'}</T>
              </Tap>
            </Row>
          );
          return (
            <Row key={b.from} gap={6} style={{ alignItems: 'flex-start' }}>
              <View style={{ paddingTop: doing ? 4 : 10 }}>{time(b.from)}</View>
              <View style={{ flex: 1, minHeight: doing ? 30 : Math.max(b.name === 'Project review' ? 44 : short ? 34 : 44, Math.min(92, (b.to - b.from) * perMin)), justifyContent: 'center', paddingHorizontal: 16, backgroundColor: C.mist }}>
                {listenTo && !doing && !done ? <Tap label="Project review. Only listening?" onPress={() => setListen(!listen)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><T kind="small">{b.name}</T><T kind="smallStrong" color={C.green}>Only listening?</T></Tap> : <T kind="small" color={doing ? C.soft : C.ink}>{b.name}</T>}
                {listenTo && listen && !doing && !done ? <Enter style={{ paddingBottom: 12, gap: 8 }}><T kind="small">Calf raises are quiet and keep you in frame.</T><Btn label="Do calf raises then" tall={46} style={{ alignSelf: 'flex-start' }} onPress={() => { act({ type: 'choose', snack: 'calf' }); act({ type: 'slot', at: b.from }); setListen(false); }} /></Enter> : null}
              </View>
            </Row>
          );
        })}
        <Row gap={6} style={{ alignItems: 'flex-start', marginTop: 0 }}>
          <View style={{ paddingTop: 12 }}>{time(1080)}</View>
          <Animated.View style={{ flex: 1, minHeight: doing ? 58 : evening, borderBottomLeftRadius: 26, borderBottomRightRadius: 26, backgroundColor: C.ink, paddingHorizontal: 16, paddingVertical: 10, justifyContent: 'center' }}>
            <T kind="strong" color={C.onDark}>{TONIGHT.name}</T>
            <T kind="small" color={C.softOnDark} live>{left.off ? `${left.minutes} minutes, was 33` : `${left.minutes} minutes, ${left.sets} sets`}</T>
            {done ? <Btn label={s.counts ? 'Keep it full length' : 'Take the sets off'} look="plain" fg={C.onDark} tall={44} start style={{ paddingHorizontal: 0 }} onPress={() => act({ type: 'set', patch: { counts: !s.counts }, says: s.counts ? 'Tonight is full length' : 'Tonight is shorter' })} /> : null}
          </Animated.View>
        </Row>
      </View>
      {doing ? null : <Undo f={f} only={(t) => t.startsWith('Moved') || t.startsWith('Stopped')} style={{ paddingLeft: 58 }} />}
    </Page>
  );
}
