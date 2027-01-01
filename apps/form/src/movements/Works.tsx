// What each muscle does here. Tap it in the words or on the body, and the other lights up with it.
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Txt } from '../features/shared/ui';
import type { MovementItem, Muscle } from './contract';
import { inPart, muscles, partName, partOf, parts, works } from './data/muscles';
import { Mover } from './figure/Mover';
import { clipFor } from './figure/clips';
import { familyName } from './find';
import { k, space } from './library.tokens';
import { useLook } from './look';
import { AreaShape, IconButton, Tap, TextButton } from './parts';
import { spotOf, useTurn } from './useTurn';

const behind = new Set<Muscle>(['upper-back', 'lower-back', 'glutes', 'back-thighs', 'calves', 'back-arms']);
/** Lying and face-down movements already show what they can from the side. */
const upright = (item: MovementItem) => clipFor(item.id).target[1] > 0.6;

export function Works({ item, calm, reveal }: { item: MovementItem; calm: boolean; /** Brings the person into view. */ reveal(): void }) {
  const look = useLook(), [muscle, setMuscle] = useState<Muscle | null>(null), turning = useTurn(calm), pick = useRef<((x: number, y: number) => Muscle | null) | null>(null);
  const part = muscle && partOf(item.id, muscle);
  const choose = (next: Muscle | null) => {
    setMuscle(next);
    if (!next) return;
    // Turn the person so that the muscle can be seen.
    if (upright(item)) turning.face((behind.has(next) ? -42 : 52) - clipFor(item.id).azimuth);
  };
  return <View style={s.all}>
    <View style={[s.stage]} {...turning.handlers}>
      <AreaShape area={item.family} size={k.works * k.shape} style={s.shape} />
      <Pressable style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPressIn={turning.onPressIn} testID="works-body"
        onPress={event => { if (turning.wasDrag(event)) return; const hit = pick.current?.(...spotOf(event)) ?? null; setMuscle(hit === muscle ? null : hit); }}>
        <Mover hero item={item} playing={false} turn={turning.turn} warm={1} heat={look.heat} focus={muscle} pick={pick} label={`The muscles at work in ${item.name}`} />
      </Pressable>
      <View style={s.turn}><IconButton icon="turn" label="Turn the person" onPress={() => turning.nudge()} testID="works-turn" /></View>
    </View>
    {muscle && !part ? <View style={[s.other, { backgroundColor: look.quiet }]} testID="works-other"><Txt role="body" style={{ color: look.ink }}><Txt role="bodyStrong" style={{ color: look.heatText }}>{muscles[muscle].name}</Txt>{`  ${muscles[muscle].proper}. This movement is not for them.`}</Txt></View> : null}
    {muscle ? <TextButton label="Show all of them" onPress={() => setMuscle(null)} testID="works-all" /> : <Txt role="meta" style={{ color: look.soft }}>Tap a muscle, on the body or below. The strongest color does most of the work.</Txt>}
    {parts.map(one => { const list = inPart(item.id, one); return list.length ? <View key={one} style={s.part}>
      <Txt role="bodyStrong" accessibilityRole="header" style={{ color: look.ink }}>{partName[one]}</Txt>
      {list.map(name => { const on = muscle === name; return (
        <Tap key={name} label={`${muscles[name].name}, ${muscles[name].proper}. ${works[item.id][one][name]}`} hint="Shows it on the body" expanded={on} onPress={() => { choose(on ? null : name); if (!on) reveal(); }} testID={`works-${name}`}
          style={[s.row, { borderColor: on ? look.heat : look.line }]}>
          <Txt role="bodyStrong" style={{ color: on ? look.heatText : look.ink }}>{muscles[name].name}<Txt role="meta" style={{ color: look.soft }}>{`  ${muscles[name].proper}`}</Txt></Txt>
          <Txt role="meta" style={{ color: look.ink }}>{works[item.id][one][name]}</Txt>
          {on ? <Txt role="meta" style={{ color: look.soft }} testID="daily">{`In daily life: ${muscles[name].daily[0].toLowerCase()}${muscles[name].daily.slice(1)}`}</Txt> : null}
        </Tap>); })}
    </View> : null; })}
    <Txt role="caption" style={{ color: look.soft }}>{`Body part: ${familyName[item.family]}. General exercise knowledge in plain words, not measurements.`}</Txt>
  </View>;
}

const s = StyleSheet.create({
  all: { gap: space.s8 }, stage: { height: k.works, alignItems: 'center', justifyContent: 'center' }, shape: { position: 'absolute' }, turn: { position: 'absolute', right: 0, bottom: 0 },
  other: { borderRadius: k.field, paddingHorizontal: space.s16, paddingVertical: space.s12 }, part: { gap: space.s8, marginTop: space.s8 }, row: { borderWidth: k.stroke, borderRadius: k.field, paddingHorizontal: space.s14, paddingVertical: space.s8, gap: space.s2 },
});
