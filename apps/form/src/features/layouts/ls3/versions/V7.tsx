// 7. A plan of where you are. Four places fill the screen; the one you tap grows to take all of it and becomes the logger,
// and shrinks back when you leave. New here: tie a snack to something you already do, such as making coffee.
import { useState } from 'react';
import { Animated, View } from 'react-native';
import { Figure } from '../Figure';
import { Amount, Btn, C, Enter, IconBtn, logButton, ModeSwitch, Row, Sets, T, Tap, Undo, useGlide, useSettings, useTop, Weight } from '../kit';
import { cueNow, didText, lengthText, movesBody, planText, SNACKS, tonight, type Flow, type SnackId } from '../model';

type Place = { id: string; name: string; snack: SnackId; habit: string; ask: string; bg: string; fg: string; soft: string; pale: string; mat: string };
const PLACES: readonly Place[] = [
  { id: 'kitchen', name: 'Kitchen', snack: 'calf', habit: 'while the kettle boils', ask: 'When I make coffee', bg: C.sand, fg: C.ink, soft: C.soft, pale: '#fbf7ee', mat: '#e0d8c6' },
  { id: 'stairs', name: 'Stairs', snack: 'stairs', habit: 'on your way up', ask: 'After I’ve been out', bg: C.mist, fg: C.ink, soft: C.soft, pale: C.paper, mat: '#cddbdc' },
  { id: 'desk', name: 'Desk', snack: 'squat', habit: 'before you sit back down', ask: 'When a call ends', bg: C.green, fg: C.onDark, soft: '#d5e6e0', pale: 'rgba(252,251,247,0.16)', mat: '#0a5f4f' },
  { id: 'living', name: 'Living room', snack: 'pushup', habit: 'before you turn the TV on', ask: 'Before I sit down', bg: '#c9ddd3', fg: C.ink, soft: C.soft, pale: '#e4efe9', mat: '#b5cdc1' },
];

export function V7({ f }: { f: Flow }) {
  const { s, act } = f, { height } = useSettings(), space = useTop(), [open, setOpen] = useState<string | null>(s.view === 'offer' ? null : 'desk');
  const top = useGlide(open === null ? 0.5 : open === 'kitchen' || open === 'stairs' ? 1 : 0), leftTop = useGlide(open === 'stairs' ? 0 : open === 'kitchen' ? 1 : 0.6), leftLow = useGlide(open === 'living' ? 0 : open === 'desk' ? 1 : 0.52);
  const share = (v: Animated.Value, second = false) => v.interpolate({ inputRange: [0, 1], outputRange: second ? ['100%', '0%'] : ['0%', '100%'] });
  const body = height - (open ? 0 : 124 + space.top - 50), pick = (p: Place) => { act({ type: 'choose', snack: p.snack }); setOpen(p.id); };
  const area = (p: Place) => open === p.id ? <Room key={p.id} f={f} p={p} close={() => { if (s.view === 'doing') act({ type: 'stop' }); if (s.view === 'done' || s.view === 'later') act({ type: 'again' }); setOpen(null); }} /> : open ? null : (
    <Tap key={p.id} label={`${p.name}. ${SNACKS[p.snack].name} ${p.habit}`} onPress={() => pick(p)} style={{ flex: 1, padding: 18, justifyContent: 'space-between', minWidth: 130 }}>
      <T kind="head" color={p.fg}>{p.name}</T>
      <View style={{ gap: 2 }}><T kind="strong" color={p.fg}>{SNACKS[p.snack].name}</T><T kind="small" color={p.soft}>{p.habit}</T></View>
    </Tap>
  );
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      {open ? null : <View style={{ paddingTop: space.top, paddingHorizontal: 20, height: 124 + space.top - 50 }}><T kind="title" size={34} header max={1.4}>Where are you?</T><Undo f={f} only={(t) => t.startsWith('Stopped')} /></View>}
      <View style={{ flex: 1, minHeight: body }}>
        <Animated.View style={{ flexDirection: 'row', height: share(top), overflow: 'hidden' }}>
          {PLACES.slice(0, 2).map((p, i) => <Animated.View key={p.id} style={{ width: share(leftTop, i === 1), backgroundColor: p.bg, overflow: 'hidden' }}>{area(p)}</Animated.View>)}
        </Animated.View>
        <Animated.View style={{ flexDirection: 'row', height: share(top, true), overflow: 'hidden' }}>
          {PLACES.slice(2).map((p, i) => <Animated.View key={p.id} style={{ width: share(leftLow, i === 1), backgroundColor: p.bg, overflow: 'hidden' }}>{area(p)}</Animated.View>)}
        </Animated.View>
      </View>
    </View>
  );
}

function Room({ f, p, close }: { f: Flow; p: Place; close: () => void }) {
  const { s, act, left } = f, { height } = useSettings(), space = useTop(), short = height < 740, [cue, setCue] = useState(0), [tied, setTied] = useState(false), main = logButton(f), snack = SNACKS[s.snack], t = tonight(s), dark = p.id === 'desk';
  const doing = s.view === 'doing', done = s.view === 'done' || s.view === 'later', solid = dark ? { bg: C.paper, fg: C.ink } : { bg: C.green, fg: C.onDark };
  return (
    <Enter style={{ height, paddingTop: space.top, paddingBottom: space.bottom, paddingHorizontal: 20, gap: short ? 6 : 10 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}><T kind="title" size={34} color={p.fg} header>{done ? didText(s) : snack.name}</T><T color={p.soft}>{done ? (movesBody(s.snack) ? (s.counts ? `Tonight is now ${t.minutes} minutes.` : 'Tonight stays at 33 minutes.') : 'Extra to tonight’s workout.') : doing ? cueNow(s) : `${planText(s)}, ${p.habit}.`}</T></View>
        <IconBtn icon="x" label="Back to all places" color={p.fg} bg={p.pale} onPress={close} />
      </Row>
      <View style={{ flex: 1, marginHorizontal: -20 }}>
        {movesBody(s.snack) ? <Figure move={s.snack} bg={p.bg} mat={p.mat} light={dark ? 'night' : 'day'} cue={cue} hold={done ? 'start' : 'far'} label={`3D person doing ${snack.name.toLowerCase()}`} />
          : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><T kind="hero" size={short ? 90 : 120} color={p.fg} max={1.2} live>{done ? lengthText(s.done.reduce((n, e) => n + (e.seconds ?? 0), 0)) : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</T></View>}
        {movesBody(s.snack) && !done ? <Btn label="Show me" look="plain" icon="play" tall={44} fg={p.fg} style={{ position: 'absolute', right: 12, bottom: 0 }} onPress={() => setCue(cue + 1)} /> : null}
      </View>
      {done ? <Enter on="done" style={{ gap: 8 }}>
        <Undo f={f} color={p.fg} link={p.fg} />
        <T kind="strong" color={p.fg}>{tied ? 'I’ll ask then, and only then.' : 'Make it a regular thing here?'}</T>
        <Btn label={p.ask} icon={tied ? 'check' : 'bell'} bg={tied ? solid.bg : p.pale} fg={tied ? solid.fg : p.fg} tall={56} hint="Turns a reminder on or off" onPress={() => setTied(!tied)} />
        {movesBody(s.snack) ? <Btn label={s.counts ? 'Keep tonight full length' : 'Take these off tonight'} bg={p.pale} fg={p.fg} tall={56} onPress={() => act({ type: 'set', patch: { counts: !s.counts }, says: s.counts ? 'Tonight is full length' : 'Tonight is shorter' })} /> : null}
        <Btn label={s.stoppedEarly ? 'Finish set 2' : 'Done'} bg={solid.bg} fg={solid.fg} tall={58} onPress={s.stoppedEarly ? () => act({ type: 'resume' }) : close} />
      </Enter> : <View style={{ gap: short ? 6 : 10 }}>
        <Row style={{ justifyContent: 'space-between' }}><Sets f={f} color={p.fg} bg={p.pale} done={dark ? C.paper : C.green} onDone={dark ? C.green : C.onDark} />{doing ? <Btn label="Stop here" look="plain" fg={p.fg} tall={50} onPress={() => act({ type: 'stop' })} /> : movesBody(s.snack) ? <ModeSwitch f={f} bg={p.pale} on={dark ? 'rgba(252,251,247,0.2)' : p.bg} color={p.fg} /> : <View style={{ height: 50 }} />}</Row>
        <Amount f={f} color={p.fg} bg={p.pale} />
        {snack.canLoad ? <Weight f={f} color={p.fg} bg={p.pale} /> : null}
        <Undo f={f} color={p.fg} link={p.fg} style={{ justifyContent: 'center' }} />
        <Btn label={doing ? main.label : 'Start now'} bg={solid.bg} fg={solid.fg} tall={58} onPress={() => { if (doing) main.go(); else { act({ type: 'start' }); setCue(cue + 1); } }} />
      </View>}
    </Enter>
  );
}
