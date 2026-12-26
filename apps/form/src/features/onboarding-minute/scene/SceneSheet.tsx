// A contact sheet for looking at the art on its own: ?state=art-scene-compose-1, -kettle-3, -sky-2, -boiled, -mug.
// `-still` on the end shows the still version.
import { useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { color, layout, space, type } from '../tokens';
import { BoiledScene, Kettle, KETTLE_RATIO } from './Kettle';
import { Mug } from './Mug';
import { Sky } from './Sky';

type Heat = 0 | 1 | 2 | 3 | 4;
export function SceneSheet({ state }: { state: string }) {
  const { width, height } = useWindowDimensions();
  const still = state.endsWith('-still');
  const start = Number(state.match(/-(\d)/)?.[1] ?? 1) as Heat;
  const [heat, setHeat] = useState<Heat>(start);
  const [nudge, setNudge] = useState(0);
  const stage = Math.min(heat, 3) as 0 | 1 | 2 | 3;
  const buttons = (
    <View style={{ position: 'absolute', bottom: space.s20, left: layout.gutter, right: layout.gutter, flexDirection: 'row', gap: space.s16 }}>
      <Pressable testID="heat" onPress={() => setHeat(((heat + 1) % 5) as Heat)}><Text style={[type.button, { color: color.ink }]}>Heat {heat}</Text></Pressable>
      <Pressable testID="nudge" onPress={() => setNudge(nudge + 1)}><Text style={[type.button, { color: color.ink }]}>Nudge {nudge}</Text></Pressable>
    </View>
  );
  if (state.includes('-sky')) return <View style={{ width, height }}><Sky stage={stage} width={width} height={height} still={still} plain={state.includes('plain')} />{buttons}</View>;
  if (state.includes('-kettle')) return <View style={{ width, height, backgroundColor: color.sky[stage][1], alignItems: 'center', justifyContent: 'center' }}><Kettle size={width - space.s40} heat={heat} still={still} nudge={nudge} />{buttons}</View>;
  if (state.includes('-boiled')) return <View style={{ width, height, backgroundColor: color.cream, justifyContent: 'center' }}><BoiledScene width={width} still={still} /></View>;
  if (state.includes('-mug')) return <View style={{ width, height, backgroundColor: color.sky[0][1], justifyContent: 'center', alignItems: 'center' }}><Mug size={width / 2} full={heat > 0} still={still} />{buttons}</View>;
  const counter = height * 0.6;
  const size = Math.min(230, height * 0.28);
  return (
    <View style={{ width, height }}>
      <Sky stage={stage} width={width} height={height} still={still} />
      <View style={{ padding: layout.gutter, paddingTop: layout.topBar + space.s32 }}>
        <Text style={[type.hero, { color: color.ink }]}>Ready before the kettle boils</Text>
        <Text style={[type.body, { color: color.ink }]}>A few taps. About a minute.</Text>
      </View>
      <Svg width={width} height={height - counter + space.s24} viewBox={`0 0 100 100`} preserveAspectRatio="none" style={{ position: 'absolute', top: counter - space.s24 }}>
        <Path d="M0 7C30 1.500 70 1.500 100 7V100H0Z" fill={color.creamEdge} />
        <Path d="M0 9.500C30 4 70 4 100 9.500V100H0Z" fill={color.cream} />
      </Svg>
      <View style={{ position: 'absolute', left: (width - size) / 2, top: counter - size * KETTLE_RATIO + space.s2 }}>
        <Kettle size={size} heat={heat} still={still} nudge={nudge} />
      </View>
      {buttons}
    </View>
  );
}
