// 8. Design version of 2: the workday as full-width bands. No cards and no lines; busy hours are tinted, free ones are paper,
// and the evening band at the foot gets shorter when sets come off it.
import { Animated, View } from 'react-native';
import { Figure } from '../Figure';
import { Amount, Btn, C, Enter, Icon, logButton, ModeSwitch, Page, Row, Sets, T, Tap, Undo, useCue, useGlide, useSettings, useTop, Weight } from '../kit';
import { clock, cueNow, DAY, didText, ORDER, planText, SNACKS, TONIGHT, tonight, type Flow } from '../model';
import type { MoveId } from '../moves';

const AHEAD = DAY.filter((b) => b.to > 640);
export function V8({ f }: { f: Flow }) {
  const { s, act } = f, { height, scale } = useSettings(), space = useTop(), short = height < 740, snack = SNACKS[s.snack], move = s.snack as MoveId, left = tonight(s), main = logButton(f), { cue, show, auto } = useCue();
  const done = s.view === 'done' || s.view === 'later', evening = useGlide(76 + space.bottom + (short ? 34 : 70) * (left.minutes / 33), 700);
  if (s.view === 'doing') return (
    <Page pad={0} top={false} bg={C.paper} style={{ paddingBottom: 0 }}>
      <View style={{ height: short ? 250 : 420, flexGrow: 1 }}>
        <Figure move={move} bg={C.paper} mat={C.mist} cue={cue} top={space.top + (short ? 60 : 84)} label={`3D person doing ${snack.name.toLowerCase()}`} />
        <Row style={{ paddingTop: space.top, paddingHorizontal: 22, alignItems: 'flex-start' }}><View style={{ flex: 1 }}><T kind="title" size={short ? 32 : 40} header>{snack.name}</T><T>{cueNow(s)}</T></View><Btn label="Stop here" look="plain" fg={C.ink} tall={48} onPress={() => act({ type: 'stop' })} /></Row>
        <Btn label="Show me" look="plain" icon="play" fg={C.ink} tall={44} style={{ position: 'absolute', right: 14, bottom: 0 }} onPress={show} />
      </View>
      <View style={{ paddingHorizontal: 22, gap: short ? 6 : 10, paddingBottom: 14 }}>
        <Row style={{ justifyContent: 'space-between' }}><Sets f={f} /><Undo f={f} color={C.ink} style={{ flexShrink: 1 }} /></Row>
        <Amount f={f} />{snack.canLoad ? <Weight f={f} /> : null}
        <Btn label={main.label} tall={58} onPress={main.go} />
      </View>
      <View style={{ height: 64 + space.bottom, backgroundColor: C.sageDeep, paddingHorizontal: 22, paddingTop: 14 }}><Row style={{ justifyContent: 'space-between' }}><T>Tonight</T><T kind="strong" live>{left.minutes} minutes</T></Row></View>
    </Page>
  );
  return (
    <Page pad={0} bg={C.paper} top={false} style={{ paddingBottom: 0 }}>
      <View style={{ height: space.top }} />
      <View style={{ flexGrow: 1 }}>
        {AHEAD.map((b) => {
          if (b.from === s.slot) return (
            <View key={b.from} style={{ backgroundColor: C.paper, paddingHorizontal: 22, paddingBottom: short ? 12 : 20, paddingTop: (short ? 12 : 20) + (b === AHEAD[0] ? space.top - 12 : 0), marginTop: b === AHEAD[0] ? -space.top : 0, gap: short ? 8 : 14 }}>
              {done ? <Enter on="done" style={{ gap: 4 }}>
                <T kind="title" size={40} header>{didText(s)}</T>
                <T>{s.counts ? `Your evening is ${33 - left.minutes} minutes shorter.` : 'Your evening stays as planned.'}</T>
                <Undo f={f} color={C.ink} />
                <Row gap={8} style={{ flexWrap: 'wrap' }}><Btn label={s.counts ? 'Keep all of tonight' : 'Shorten tonight'} look="soft" tall={50} onPress={() => act({ type: 'set', patch: { counts: !s.counts }, says: s.counts ? 'Tonight is full length' : 'Tonight is shorter' })} />{s.stoppedEarly ? <Btn label="Do set 2" tall={50} onPress={() => act({ type: 'resume' })} /> : null}</Row>
              </Enter> : <Enter on={`${s.slot}${s.snack}`} style={{ gap: short ? 8 : 14 }}>
                <View><T>{b.from === 640 ? 'Free now, until 11:00' : `Set for ${clock(b.from)}`}</T><T kind="title" size={short ? 40 : 52} header>{snack.name}</T><T>{planText(s)}, about 5 minutes</T></View>
                <Row gap={8} style={{ flexWrap: 'wrap' }}><Btn label={b.from === 640 ? 'Start now' : 'Start early'} tall={54} style={{ paddingHorizontal: 28 }} onPress={() => { act({ type: 'start' }); auto(); }} /><Btn label="Swap" look="soft" onPress={() => act({ type: 'choose', snack: ORDER[(ORDER.indexOf(move) + 1) % ORDER.length] })} /><ModeSwitch f={f} /></Row>
                <Undo f={f} color={C.ink} height={0} />
              </Enter>}
            </View>
          );
          const free = b.name === null, row = <><T style={{ width: 62 * scale }}>{clock(b.from)}</T><T kind={free ? 'strong' : 'body'} style={{ flex: 1 }}>{b.name ?? `Free, ${b.to - b.from} ${scale > 1.3 ? 'min' : 'minutes'}`}</T>{free ? <Row gap={4}><Icon name="plus" size={20} />{scale > 1.3 ? null : <T kind="smallStrong">{done ? 'Another' : 'Move'}</T>}</Row> : null}</>;
          return free ? <Tap key={b.from} label={`Free at ${clock(b.from)}. ${done ? 'Plan another snack' : 'Move the snack'} here`} onPress={() => { if (done) act({ type: 'again' }); act({ type: 'slot', at: b.from }); }} style={{ flexGrow: b.to - b.from, minHeight: 50, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, backgroundColor: C.paper }}>{row}</Tap>
            : <View key={b.from} style={{ flexGrow: b.to - b.from, minHeight: short ? 36 : 48, flexDirection: 'row', alignItems: b.to === 1020 ? 'flex-start' : 'center', paddingTop: b.to === 1020 ? 12 : 0, paddingHorizontal: 22, backgroundColor: C.mist }}>{row}</View>;
        })}
      </View>
      <Animated.View style={{ backgroundColor: C.sageDeep, minHeight: evening, paddingTop: 12, justifyContent: 'flex-end', paddingHorizontal: 22, paddingBottom: space.bottom + 6 }}>
        <Row style={{ alignItems: 'baseline' }}><T style={{ width: 50 * scale }}>6:00</T><View style={{ flex: 1 }}><T kind="strong">{TONIGHT.name}</T><T live>{left.off ? `${left.minutes} minutes, was 33` : `${left.minutes} minutes`}</T></View></Row>
      </Animated.View>
    </Page>
  );
}
