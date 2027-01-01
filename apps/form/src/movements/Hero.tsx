import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Txt } from '../features/shared/ui';
import type { MovementItem, Muscle } from './contract';
import { muscles as names, partName, partOf } from './data/muscles';
import { Mover } from './figure/Mover';
import { k, space } from './library.tokens';
import { useLook, useRoomy } from './look';
import { AreaShape, IconButton, Pill } from './parts';
import { spotOf, useTurn } from './useTurn';

/** The large moving person on the shape of the body part. Drag to turn, tap to pause, and show the muscles on the body. */
export function Hero({ item, height, calm, showing, muscles, setMuscles }: { item: MovementItem; height: number; calm: boolean; showing: boolean; muscles: boolean; setMuscles(on: boolean): void }) {
  const look = useLook(), roomy = useRoomy(), { width } = useWindowDimensions(), [playing, setPlaying] = useState(!calm), [focus, setFocus] = useState<Muscle | null>(null), [far, setFar] = useState(true);
  const turning = useTurn(calm), pick = useRef<((x: number, y: number) => Muscle | null) | null>(null), part = focus && partOf(item.id, focus);
  const show = (on: boolean) => { setMuscles(on); setFocus(null); };
  return <View>
    <View style={[s.stage, { height }]} {...turning.handlers}>
      <AreaShape area={item.family} size={Math.min(height, width) * k.shape} style={s.shape} />
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={`${item.name}. ${muscles ? 'Tap a muscle to name it' : playing ? 'Pause' : 'Play'}`} testID="hero"
        accessibilityActions={[{ name: 'increment', label: 'Turn right' }, { name: 'decrement', label: 'Turn left' }]} onAccessibilityAction={({ nativeEvent }) => turning.nudge(nativeEvent.actionName === 'decrement' ? -1 : 1)}
        onPressIn={turning.onPressIn} onPress={event => {
          if (turning.wasDrag(event)) return;
          if (!muscles) { setPlaying(!playing); return; }
          const hit = pick.current?.(...spotOf(event)) ?? null; setFocus(hit === focus ? null : hit);
        }}>
        <Mover hero item={item} playing={playing && showing} phase={calm && !playing ? far ? 0.5 : 0 : undefined} turn={turning.turn} warm={muscles ? 1 : 0} heat={look.heat} focus={focus} pick={pick} label={item.everyday} />
      </Pressable>
    </View>
    <View style={s.tools}>
      <Pill role="button" label="Muscles" on={muscles} onPress={() => show(!muscles)} testID="muscles" />
      <View style={s.gap} />
      {calm && !playing ? <Pill role="button" label={far ? 'Show the start' : 'Show halfway'} on={false} onPress={() => setFar(!far)} testID="moment" /> : null}
      <IconButton icon={playing ? 'pause' : 'play'} label={playing ? 'Pause' : 'Play the movement'} onPress={() => setPlaying(!playing)} testID="play" />
      <IconButton icon="turn" label="Turn the person" onPress={() => turning.nudge()} testID="turn" />
    </View>
    {muscles ? <View style={s.note} accessibilityLiveRegion="polite" testID="muscle-note">{focus
      ? <Txt role={roomy ? 'body' : 'meta'} style={{ color: look.ink }}><Txt role="bodyStrong" style={{ color: look.heatText }}>{names[focus].name}</Txt>{part ? `  ${partName[part]}` : '  Not one this movement is for'}</Txt>
      : <Txt role="meta" style={{ color: look.soft }}>The strongest color does most of the work. Tap a muscle to name it.</Txt>}</View> : null}
  </View>;
}

const s = StyleSheet.create({
  stage: { alignItems: 'center', justifyContent: 'center' }, shape: { position: 'absolute' }, gap: { flex: 1 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: k.gutter, paddingTop: space.s8, paddingBottom: space.s8 }, note: { paddingHorizontal: k.gutter, paddingBottom: space.s8 },
});
