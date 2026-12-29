// The first choice, made by looking. One workout stands in one room with a light on each side. Drag the edge between them.
import React, { memo, useRef, useState } from 'react';
import { PanResponder, Platform, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { dayShort, load, monthDay, TODAY, WORKOUTS } from '../data';
import { Figure } from '../figure/Figure';
import { Arrive } from '../motion';
import { useForm } from '../store';
import { cast, LightContext, lightOf, useLight, wash, type Experience } from '../theme';
import { border, fixed, round, size, space } from '../tokens';
import { Button, Press, Screen, T, useSay } from '../ui';
import { Icon } from '../../shared/Icon';

const w = WORKOUTS.squat, first = w.items[0].sets[0];
/** The same moment of the same workout, as one experience shows it. Each keeps its words on its own side of the room. */
const Side = memo(function Side({ as, night, width, height, big }: { as: Experience; night: boolean; big: boolean; width: number; height: number }) {
  const l = lightOf(as, night), warm = as === 'friendly', words = width < 360 || big ? 'head' : 'title', col: ViewStyle = { position: 'absolute', width: width * 0.4, [warm ? 'left' : 'right']: 18 };
  return <LightContext.Provider value={l}><View style={[{ width, height }, wash(l.stage)]}>
    <View style={{ position: 'absolute', left: (width - 300) / 2, top: space.figureTop }}><Figure move="back-squat" width={300} height={height - 176} skin={warm ? 'person' : 'muscle'} air="none" /></View>
    <View style={[col, { top: space.broad }]}>{warm ? <><T kind="note" soft>Good morning</T><T kind={words}>{w.warm}</T></> : <><T kind="note" soft style={{ textAlign: 'right' }}>{dayShort(TODAY)}, {monthDay(TODAY)}</T><T kind={words} style={{ textAlign: 'right' }}>{w.name}</T></>}</View>
    <View style={[col, { bottom: space.roomy }]}>{warm ? <T kind="label" style={{ width: width * 0.33 }}>Start light, and take your time.</T> : <><T kind={words} style={{ textAlign: 'right' }}>{first.reps} × {load(first)}</T><T kind="note" soft style={{ textAlign: 'right' }}>Set 1 of 3</T></>}</View>
  </View></LightContext.Provider>;
});

export function Choose() {
  const { s, act } = useForm(), l = useLight(), say = useSay(), win = useWindowDimensions(), width = Math.min(402, win.width), height = Math.max(290, Math.min(470, win.height - 374)), [held, hold] = useState<number | null>(null);
  const at = held ?? (s.as === 'friendly' ? 0.52 : 0.48), edge = at * width, from = useRef(0), now = useRef(at); now.current = at;
  const choose = (x: number) => act({ do: 'as', as: x > 0.5 ? 'friendly' : 'clinical' });
  const pan = useRef(PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => { from.current = now.current; }, onPanResponderMove: (_, g) => hold(Math.min(0.94, Math.max(0.06, from.current + g.dx / width))), onPanResponderRelease: () => choose(now.current) })).current;
  /** Whichever side fills more of the room is the one chosen. */
  const move = (x: number) => { const to = Math.min(0.94, Math.max(0.06, x)); hold(to); choose(to); };
  const pick = (as: Experience) => { hold(null); act({ do: 'as', as }); };
  const card = (as: Experience, name: string, line: string) => { const on = s.as === as, own = lightOf(as, s.night); return <Press key={as} role="radio" selected={on} label={`${name}. ${line}`} onPress={() => pick(as)} style={[{ flex: 1, borderRadius: own.round.plate, padding: space.large, borderWidth: border.chosen, borderColor: on ? own.action : 'transparent', gap: space.hair }, wash(own.stage), cast(own.shadow)]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><T kind="head" color={own.ink} style={{ fontFamily: own.font.head }}>{name}</T>{on && <Icon name="check" color={own.action} size={22} />}</View>
    <T kind="note" color={own.soft} style={{ fontFamily: own.font.text }}>{line}</T></Press>; };
  return <Screen tabs={false} foot={<Button testID="choose-start" label={s.as === 'friendly' ? 'Start with Friendly' : 'Start with Clinical'} onPress={() => act({ do: 'go', screen: 'today' })} />}>
    <T kind="title" style={{ marginTop: -space.hair }}>{say('Which feels like you?', 'Which suits you?')}</T>
    <View style={{ marginHorizontal: -space.page, height, overflow: 'hidden' }} {...pan.panHandlers} testID="room">
      <Side as="friendly" night={false} big={s.large} width={width} height={height} />
      <View style={[{ position: 'absolute', top: 0, bottom: 0, left: edge - 16, width: width - edge + 16, overflow: 'hidden' }, Platform.OS === 'web' && { maskImage: 'linear-gradient(90deg, transparent, #000 32px)' } as never]}><View style={{ marginLeft: space.page - edge }}><Side as="clinical" night={s.night} big={s.large} width={width} height={height} /></View></View>
      <View accessible accessibilityRole="adjustable" accessibilityLabel="Edge between Friendly and Clinical" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(at * 100)} aria-valuetext={`${Math.round(at * 100)} percent Friendly`} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => move(at + (e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1))}
        {...(Platform.OS === 'web' ? { tabIndex: 0, onKeyDown: (e: { key: string }) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') move(at + (e.key === 'ArrowRight' ? 0.06 : -0.06)); } } as object : {})}
        style={[{ position: 'absolute', left: edge - 28, bottom: space.medium, width: size.control, height: size.touch, borderRadius: round.touch, backgroundColor: fixed.knob, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }, cast(fixed.knobShadow), Platform.OS === 'web' && { cursor: 'ew-resize' } as never]}><Icon name="back" color={fixed.knobInk} size={18} /><Icon name="next" color={fixed.knobInk} size={18} /></View>
    </View>
    <Arrive><View accessibilityRole="radiogroup" accessibilityLabel="Experience" style={{ flexDirection: 'row', gap: space.medium }}>{card('friendly', 'Friendly', 'Warm words, an easy pace.')}{card('clinical', 'Clinical', 'Numbers first, few words.')}</View></Arrive>
    <T kind="note" soft center>{say('It is the same workout either way, and you can switch any time.', 'Same workout, same tools. Switch any time.')}</T>
  </Screen>;
}
