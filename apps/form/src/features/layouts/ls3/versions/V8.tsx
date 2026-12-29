// 8. Design version of 2: the workday as one band of light. No cards and no lines; morning is pale, evening is deep green, and
// the evening gets shorter when sets come off it. The snack opens in the light of its own hour.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Figure } from '../Figure';
import { Amount, Btn, C, Enter, Icon, logButton, ModeSwitch, Page, Row, Sets, T, Tap, Undo, useCue, useGlide, useSettings, useTop, Weight } from '../kit';
import { clock, cueNow, DAY, didText, ORDER, planText, SNACKS, TONIGHT, tonight, type Flow } from '../model';
import type { MoveId } from '../moves';

const AHEAD = DAY.filter((b) => b.to > 640), PANE = 'rgba(252,251,247,0.62)', MORNING = '#f8efdd', NOON = '#dfe9e6';
/** The day's light. `dusk` is where evening begins, as a share of the height. */
function Light({ minutes }: { minutes: number }) {
  const v = useGlide(minutes, 700), [m, setM] = useState(minutes);
  useEffect(() => { const id = v.addListener(({ value }) => setM(value)); setM((v as unknown as { __getValue: () => number }).__getValue()); return () => v.removeListener(id); }, [v, minutes]);
  const dusk = 1 - (m / 33) * 0.19;
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs><LinearGradient id="ls3day" x1="0" y1="0" x2="0" y2="1">
        <Stop offset={0} stopColor={MORNING} /><Stop offset={0.3} stopColor="#e6ecea" /><Stop offset={dusk - 0.06} stopColor="#b4d0c8" /><Stop offset={dusk} stopColor="#1f554b" /><Stop offset={1} stopColor="#12332e" />
      </LinearGradient></Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#ls3day)" />
    </Svg>
  );
}

export function V8({ f }: { f: Flow }) {
  const { s, act } = f, { height, scale } = useSettings(), space = useTop(), short = height < 740, snack = SNACKS[s.snack], move = s.snack as MoveId, left = tonight(s), main = logButton(f), { cue, show, auto } = useCue();
  const done = s.view === 'done' || s.view === 'later', foot = 76 + space.bottom;
  if (s.view === 'doing') return (
    <Page pad={0} top={false} bg={NOON} style={{ paddingBottom: 0 }}>
      <View style={{ height: short ? 250 : 420, flexGrow: 1 }}>
        <Figure move={move} bg={MORNING} bgTo="#e9ede2" mat="#dcdfcf" cue={cue} top={space.top + (short ? 60 : 84)} label={`3D person doing ${snack.name.toLowerCase()}`} />
        <Row style={{ paddingTop: space.top, paddingHorizontal: 22, alignItems: 'flex-start' }}><View style={{ flex: 1 }}><T kind="title" size={short ? 32 : 40} header>{snack.name}</T><T>{cueNow(s)}</T></View><Btn label="Stop here" look="plain" fg={C.ink} tall={48} onPress={() => act({ type: 'stop' })} /></Row>
        <Btn label="Show me" look="plain" icon="play" fg={C.ink} tall={44} style={{ position: 'absolute', right: 14, bottom: 0 }} onPress={show} />
      </View>
      <View style={{ backgroundColor: '#e9ede2', paddingHorizontal: 22, gap: short ? 6 : 10, paddingBottom: 14 }}>
        <Row style={{ justifyContent: 'space-between' }}><Sets f={f} bg={C.paper} /><Undo f={f} color={C.ink} style={{ flexShrink: 1 }} /></Row>
        <Amount f={f} bg={C.paper} />{snack.canLoad ? <Weight f={f} bg={C.paper} /> : null}
        <Btn label={main.label} tall={58} onPress={main.go} />
      </View>
      <View style={{ height: 64 + space.bottom, backgroundColor: '#12332e', paddingHorizontal: 22, paddingTop: 14 }}><Row style={{ justifyContent: 'space-between' }}><T color={C.onDark}>Tonight</T><T kind="strong" color={C.onDark} live>{left.minutes} minutes</T></Row></View>
    </Page>
  );
  return (
    <Page pad={0} bg={C.night} top={false} style={{ paddingBottom: 0 }}>
      <Light minutes={left.minutes} />
      <View style={{ height: space.top }} />
      <View style={{ flexGrow: 1 }}>
        {AHEAD.map((b) => {
          if (b.from === s.slot) return (
            <View key={b.from} style={{ backgroundColor: PANE, paddingHorizontal: 22, paddingBottom: short ? 12 : 20, paddingTop: (short ? 12 : 20) + (b === AHEAD[0] ? space.top - 12 : 0), marginTop: b === AHEAD[0] ? -space.top : 0, gap: short ? 8 : 14 }}>
              {done ? <Enter on="done" style={{ gap: 4 }}>
                <T kind="title" size={40} header>{didText(s)}</T>
                <T>{s.counts ? `Your evening is ${33 - left.minutes} minutes shorter.` : 'Your evening stays as planned.'}</T>
                <Undo f={f} color={C.ink} />
                <Row gap={8} style={{ flexWrap: 'wrap' }}><Btn label={s.counts ? 'Keep all of tonight' : 'Shorten tonight'} look="paper" tall={50} onPress={() => act({ type: 'set', patch: { counts: !s.counts }, says: s.counts ? 'Tonight is full length' : 'Tonight is shorter' })} />{s.stoppedEarly ? <Btn label="Do set 2" tall={50} onPress={() => act({ type: 'resume' })} /> : null}</Row>
              </Enter> : <Enter on={`${s.slot}${s.snack}`} style={{ gap: short ? 8 : 14 }}>
                <View><T>{b.from === 640 ? 'Free now, until 11:00' : `Set for ${clock(b.from)}`}</T><T kind="title" size={short ? 40 : 52} header>{snack.name}</T><T>{planText(s)}, about 5 minutes</T></View>
                <Row gap={8} style={{ flexWrap: 'wrap' }}><Btn label={b.from === 640 ? 'Start now' : 'Start early'} tall={54} style={{ paddingHorizontal: 28 }} onPress={() => { act({ type: 'start' }); auto(); }} /><Btn label="Swap" look="paper" onPress={() => act({ type: 'choose', snack: ORDER[(ORDER.indexOf(move) + 1) % ORDER.length] })} /><ModeSwitch f={f} bg={PANE} /></Row>
                <Undo f={f} color={C.ink} height={0} />
              </Enter>}
            </View>
          );
          const free = b.name === null, row = <><T style={{ width: 62 * scale }}>{clock(b.from)}</T><T kind={free ? 'strong' : 'body'} style={{ flex: 1 }}>{b.name ?? `Free, ${b.to - b.from} ${scale > 1.3 ? 'min' : 'minutes'}`}</T>{free ? <Row gap={4}><Icon name="plus" size={20} />{scale > 1.3 ? null : <T kind="smallStrong">{done ? 'Another' : 'Move'}</T>}</Row> : null}</>;
          return free ? <Tap key={b.from} label={`Free at ${clock(b.from)}. ${done ? 'Plan another snack' : 'Move the snack'} here`} onPress={() => { if (done) act({ type: 'again' }); act({ type: 'slot', at: b.from }); }} style={{ flexGrow: b.to - b.from, minHeight: 50, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, backgroundColor: 'rgba(252,251,247,0.34)' }}>{row}</Tap>
            : <View key={b.from} style={{ flexGrow: b.to - b.from, minHeight: short ? 36 : 48, flexDirection: 'row', alignItems: b.to === 1020 ? 'flex-start' : 'center', paddingTop: b.to === 1020 ? 12 : 0, paddingHorizontal: 22 }}>{row}</View>;
        })}
      </View>
      <View style={{ minHeight: short ? foot + 34 : foot + 70, justifyContent: 'flex-end', paddingHorizontal: 22, paddingBottom: space.bottom + 6 }}>
        <Row style={{ alignItems: 'baseline' }}><T color={C.onDark} style={{ width: 50 * scale }}>6:00</T><View style={{ flex: 1 }}><T kind="strong" color={C.onDark}>{TONIGHT.name}</T><T color={C.onDark} live>{left.off ? `${left.minutes} minutes, was 33` : `${left.minutes} minutes`}</T></View></Row>
      </View>
    </Page>
  );
}
