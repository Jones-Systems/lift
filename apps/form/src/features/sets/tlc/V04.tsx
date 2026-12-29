// 4. Standard. For a full gym and anyone who will not talk aloud: there is no microphone in this one at all. Touch the place
// on the body you mean and Coach answers without a sound. The touched places stay as marks and are there next time.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { BodyPoint } from './BodyPoint';
import { partAt, type Mark, type Point } from './BodyParts';
import { Answers, Arrive, Body, Btn, Chip, Controls, Foot, IconBtn, SaidList, Spoken, StopScreen, T, Today, Top, TypeBox, b, useEnv, useScreen, useTalk } from './kit';
import { MOVES, line, openAt, reduce, type LineId, type Part } from './model';
import { k, sp } from './tokens';

/** The same body, touched at the back of the thigh: where the sample marks sit. */
const THIGH: Point = { vertex: -1, group: 'hams', side: 'R', metres: 0.66, back: true };
type Pin = Readonly<{ point: Point; part: Part }>;

export function V04({ at }: { at: string | null }) {
  const { skin, calm, short, height } = useEnv(), talk = useTalk(opened(at)), { s, act, say } = talk;
  const [view, setView] = useState<'work' | 'said' | 'later'>(at === 'said' ? 'said' : at === 'later' ? 'later' : 'work'), [pin, setPin] = useState<Pin | null>(at === 'pointed' ? { point: THIGH, part: partAt(THIGH) } : null), [pins, setPins] = useState<readonly Pin[]>([]), [back, setBack] = useState(true), [list, setList] = useState(false);
  useScreen(`${view}-${s.phase}-${s.stage}-${pin?.part.name ?? ''}`);
  const marks = useMemo<Mark[]>(() => { const seen = (p: Pin | null, live: boolean): Mark[] => (p && p.point.vertex > 0 ? [{ vertex: p.point.vertex, live }] : []); return [...pins.flatMap((p) => seen(p, false)), ...seen(pin, true)]; }, [pins, pin]);
  const begin = () => { act({ type: 'restart' }); setPins([]); setPin(null); setView('work'); };
  if (view === 'later') return (
    <Today day="Thursday" onStart={begin}>
      <View style={[z.card, { backgroundColor: skin.tint, borderRadius: skin.radius }]}><T tone="soft">Your note from Tuesday</T><T k="lead">Back of the thigh was tired in set 2.</T><T>Has it settled?</T><View style={b.answers}><Chip fill={skin.white} label="Yes, all fine" onPress={begin} testID="tlc-settled" /><Chip fill={skin.white} label="No, it hurts" onPress={() => { begin(); say({ id: 'hurts', say: 'Back of the thigh still hurts', part: partAt(THIGH) }, 'tapped'); }} testID="tlc-still" /></View></View>
    </Today>
  );
  if (view === 'said') return <><Top left={<T k="title" accessibilityRole="header">What you pointed at</T>} /><Body><SaidList talk={talk} empty="You didn’t point at anything. Nothing to keep." /></Body><Foot><Btn label="Done" onPress={() => setView('later')} testID="tlc-done" /></Foot></>;
  const point = (p: Point) => { if (s.stage === 'answering') talk.cut(); act({ type: 'rest-turn' }); setPin({ point: p, part: partAt(p) }); setList(false); };
  const ask = (id: LineId) => { if (!pin) return; const word = { rightPlace: `${pin.part.name}: should I feel it there?`, tired: `${pin.part.name} is tired`, hurts: `${pin.part.name} hurts` }[id as 'tired'] ?? ''; say({ id, say: word, part: pin.part }, 'tapped'); setPins((all) => [...all, pin]); };
  const clear = () => { setPin(null); act({ type: 'rest-turn' }); }, stage = Math.round(height * (short ? 0.4 : 0.47));
  return (
    <View style={b.fill}>
      <View style={[{ height: stage, backgroundColor: skin.tint }, z.stage]}>
        {list ? <Body style={{ paddingTop: short ? k.topShort + k.target : k.topTall + k.target }}><View style={b.answers}>{LISTS.map(([name, p]) => <Chip key={name} fill={skin.white} label={name} onPress={() => point(p)} testID={`tlc-place-${p.group}`} />)}</View></Body>
          : <BodyPoint marks={marks} onPoint={point} back={back} calm={calm} top={short ? k.topShort : k.topTall} bottom={sp.s18} />}
        <View pointerEvents="box-none" style={z.over}><Top left={<View pointerEvents="none"><T strong>{MOVES[s.move].name}</T><View style={z.quiet}><Icon name="mic-off" size={16} color={skin.soft} /><T k="small" tone="soft">{'No microphone,\nno sound'}</T></View></View>} right={<View style={z.tools}><IconBtn icon="refresh-cw" label={back ? 'Show the front' : 'Show the back'} onPress={() => { setList(false); setBack((x) => !x); }} testID="tlc-turn" /><IconBtn icon="list" label={list ? 'Show the figure' : 'Choose a place from a list'} onPress={() => setList((x) => !x)} testID="tlc-list" /></View>} /></View>
      </View>
      <Body style={z.words}>
        {s.turn ? <Arrive key={s.turn.id} style={z.gap}><T tone="soft">{s.turn.said}</T><Spoken talk={talk} more="body" resume={false} /><Answers talk={talk} /><Btn small kind="plain" label="Point at something else" onPress={clear} testID="tlc-clear" style={b.start} /></Arrive>
          : pin ? <Arrive key={pin.part.name} style={z.gap}><T k="title">{pin.part.name}</T><View style={z.choices}><Btn kind="quiet" label="Should I feel it here?" onPress={() => ask('rightPlace')} testID="tlc-ask-right" style={z.choice} /><View style={b.rowTight}><Btn kind="quiet" label="It’s tired" onPress={() => ask('tired')} testID="tlc-ask-tired" style={b.grow} /><Btn kind="quiet" label="It hurts" onPress={() => ask('hurts')} testID="tlc-ask-hurts" style={b.grow} /></View></View></Arrive>
            : <><T k="title">{s.phase === 'done' ? 'Three sets done.' : 'Touch where you feel it.'}</T><View style={b.answers}><Chip label={line('see', s.move).say} onPress={() => say('see', 'tapped')} testID="tlc-say-see" /><Chip label="When do I breathe?" onPress={() => say('breathe', 'tapped')} testID="tlc-say-breathe" /></View></>}
        {pin && !s.turn ? null : <TypeBox talk={talk} placeholder="Or type it" />}
      </Body>
      <Controls slim talk={talk} onStart={clear} onFinish={() => setView('said')} />
      <StopScreen talk={talk} onEnd={() => setView('said')} />
    </View>
  );
}
const place = (name: string, group: string, metres: number, back = true) => [name, { vertex: 0, group, side: '', metres, back }] as const;
const LISTS: readonly (readonly [string, Point])[] = [place('Lower back', 'erectors', 1.05), place('Seat', 'gluteMax', 0.9), place('Back of the thigh', 'hams', 0.65), place('Front of the thigh', 'quads', 0.65, false), place('Knee', 'knee', 0.45, false), place('Calf', 'calves', 0.3), place('Shoulder', 'deltSide', 1.35), place('Chest', 'pecs', 1.3, false), place('Neck', 'neck', 1.5)];

function opened(at: string | null) {
  const s = openAt('romanian-deadlift', null), part = partAt(THIGH), tell = (from: typeof s, id: LineId, say_: string, p: Part = part) => reduce(reduce(reduce(from, { type: 'say', line: { id, say: say_, part: p }, via: 'tapped' }), { type: 'heard' }), { type: 'spoken' });
  if (at === 'answer') return tell(s, 'rightPlace', 'Back of the thigh: should I feel it there?');
  if (at === 'wrote') return tell(s, 'tired', 'Back of the thigh is tired');
  if (at === 'knee') return tell(s, 'hurts', 'Knee hurts', { name: 'Knee', group: 'knee' });
  if (at === 'stop') return tell(s, 'hurts', 'Chest hurts', { name: 'Chest', group: 'pecs' });
  if (at === 'said' || at === 'later') return { ...reduce(tell(tell(s, 'rightPlace', 'Back of the thigh: should I feel it there?'), 'tired', 'Back of the thigh is tired'), { type: 'log' }), phase: 'done' as const, turn: null, stage: 'idle' as const };
  return s;
}

const z = StyleSheet.create({
  stage: { overflow: 'hidden' }, over: { position: 'absolute', top: 0, left: 0, right: 0 }, quiet: { flexDirection: 'row', gap: sp.s6, alignItems: 'flex-start', paddingTop: sp.s4 }, tools: { alignItems: 'center', alignSelf: 'flex-start' }, words: { paddingTop: sp.s14, gap: sp.s12 }, gap: { gap: sp.s10 }, choices: { gap: sp.s8 }, choice: { minHeight: k.target }, card: { padding: sp.s16, gap: sp.s10 },
});
