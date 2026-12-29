// Three choices that never touch each other: how Form looks and speaks, how movements are shown, and how much is on screen.
// Each has its own shape and shows its own example, so they cannot be taken for one another.
import React from 'react';
import { useWindowDimensions, View } from 'react-native';
import { setCount } from '../data';
import { CREDIT, Figure } from '../figure/Figure';
import { Arrive } from '../motion';
import { resumeAt, tally, useForm } from '../store';
import { cast, lightOf, useLight, wash, type Detail, type Experience, type Skin } from '../theme';
import { border, round, size, space, type } from '../tokens';
import { Plate, Press, Screen, T, useSay } from '../ui';
import { Icon } from '../../shared/Icon';

function Head({ name, line }: { name: string; line: string }) { return <View style={{ paddingHorizontal: space.tight }}><T kind="head">{name}</T><T kind="note" soft>{line}</T></View>; }
function Flip({ label, line, on, set, off }: { label: string; line: string; on: boolean; set: (on: boolean) => void; off?: boolean }) {
  const l = useLight();
  return <Press role="switch" selected={on} disabled={off} label={`${label}. ${line}`} onPress={() => set(!on)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.large, minHeight: size.row }}><View style={{ flex: 1 }}><T kind="label">{label}</T><T kind="note" soft>{line}</T></View>
    <View style={[{ width: size.control, height: size.badge, borderRadius: round.badge, padding: space.hair, backgroundColor: on ? l.action : l.soft, alignItems: on ? 'flex-end' : 'flex-start' }]}><View style={{ width: size.mark, height: size.mark, borderRadius: round.mark, backgroundColor: on ? l.onAction : l.plate }} /></View></Press>;
}

export function Settings() {
  const { s, act, skin, advanced, workout } = useForm(), l = useLight(), say = useSay(), stack = s.large || useWindowDimensions().width < 370;
  const light = (as: Experience, name: string, sample: string, line: string) => { const own = lightOf(as, s.night), on = s.as === as; return <Press key={as} role="radio" selected={on} label={`${name}. ${line}`} onPress={() => act({ do: 'as', as })} style={[{ flex: 1, padding: space.large, borderRadius: own.round.plate, borderWidth: border.chosen, borderColor: on ? own.action : 'transparent', gap: space.tight }, wash(own.stage), cast(own.shadow)]}>
    <T kind="note" color={own.soft} style={{ fontFamily: own.font.text }}>{line}</T><T kind="head" color={own.ink} style={{ fontFamily: own.font.head, minHeight: size.tile }}>{sample}</T>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><T kind="label" color={own.action} style={{ fontFamily: own.font.bold }}>{name}</T>{on && <Icon name="check" color={own.action} size={22} />}</View></Press>; };
  const body = (id: Skin, name: string, line: string) => { const on = skin === id; return <Press key={id} role="radio" selected={on} label={`${name}. ${line}`} onPress={() => act({ do: 'skin', skin: id })} style={{ flex: 1, flexDirection: stack ? 'column' : 'row', alignItems: 'center', paddingBottom: stack ? space.medium : space.none, borderRadius: l.round.plate, borderWidth: border.chosen, borderColor: on ? l.action : 'transparent', backgroundColor: on ? l.actionSoft : l.well, overflow: 'hidden' }}>
    <Figure move="reverse-lunge" width={84} height={116} skin={id} still air="none" /><View style={stack ? { alignSelf: 'stretch', paddingHorizontal: space.medium } : { flex: 1, paddingRight: space.small }}><T kind="label" color={on ? l.onActionSoft : l.ink}>{name}</T><T kind="small" color={on ? l.onActionSoft : l.soft}>{line}</T></View></Press>; };
  const much = (id: Detail, name: string) => { const on = s.detail === id; return <Press key={id} role="radio" selected={on} label={name} onPress={() => act({ do: 'detail', detail: id })} style={{ flex: 1, borderRadius: round.touch, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? l.action : 'transparent' }}><T kind="label" color={on ? l.onAction : l.soft}>{name}</T></Press>; };
  return <Screen title="Settings">
    {s.live && <Press label="Back to your workout" onPress={() => { const to = resumeAt(s.live!); act({ do: 'resume' }); act({ do: 'go', screen: to }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: space.cosy, paddingHorizontal: space.page, borderRadius: round.touch, backgroundColor: l.actionSoft }}><View style={{ width: size.dot, height: size.dot, borderRadius: round.line, backgroundColor: l.signal }} /><T kind="note" style={{ flex: 1 }}>{say('Your workout is safe', 'Workout kept')}, {tally(s.live).sets} of {setCount(workout(s.live.workout))} sets done.</T><Icon name="next" color={l.ink} /></Press>}
    <Head name="Experience" line={say('How Form looks and talks to you.', 'Look and wording')} />
    <View accessibilityRole="radiogroup" accessibilityLabel="Experience" style={{ flexDirection: 'row', gap: space.medium }}>{light('friendly', 'Friendly', 'Nicely done. Take a breath.', 'Warm and gentle')}{light('clinical', 'Clinical', '8 × 95 lb\nRest 2:00', 'Cool and direct')}</View>
    <Head name="Figure" line={say('Who shows you each movement.', 'Finish of the 3D body')} />
    <View accessibilityRole="radiogroup" accessibilityLabel="Figure" style={{ flexDirection: 'row', gap: space.medium }}>{body('person', 'Everyday', 'In training clothes')}{body('muscle', 'Muscles', 'What is working')}</View>
    <Head name="Detail" line={say('How much you want to see at once.', 'Amount of data on screen')} />
    <Plate style={{ gap: space.medium }}><View accessibilityRole="radiogroup" accessibilityLabel="Detail" style={{ flexDirection: 'row', borderRadius: round.touch, padding: space.hair, backgroundColor: l.well }}>{much('basic', 'Basic')}{much('advanced', 'Advanced')}</View>
      <View style={{ minHeight: size.tile, gap: space.hair }}><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.cosy }}><T kind="label">Back squat</T><T kind="label" soft>8 reps, 95 lb</T></View>{advanced ? <Arrive key="more"><T kind="note" soft>About 2 reps left · 760 lb this set · quads and glutes working</T></Arrive> : <T kind="note" soft>Just the set in front of you.</T>}</View></Plate>
    <Arrive order={1}><Plate pad={14} style={{ paddingHorizontal: space.roomy }}><Flip label="Larger text" line="Everywhere in Form" on={s.large} set={on => act({ do: 'large', on })} /><Flip label="Night" line={s.as === 'clinical' ? 'A dark version of Clinical' : 'Ready in Clinical, not in Friendly yet'} on={s.night && s.as === 'clinical'} off={s.as !== 'clinical'} set={on => act({ do: 'night', on })} /></Plate></Arrive>
    <T kind="note" soft style={{ paddingHorizontal: space.tight }}>Changing any of these keeps your plan, history and workout. Everything shown is a made-up sample.</T>
    <T kind="small" soft style={{ paddingHorizontal: space.tight}}>{CREDIT}. Body: Human Base Meshes, Blender Studio, CC0.</T>
  </Screen>;
}
