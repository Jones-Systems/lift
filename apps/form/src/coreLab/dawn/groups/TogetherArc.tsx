// The room's sky, opened up: one horizon, one sun, and the people who came today around it.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { height01 } from './Horizon';
import { Stars } from './HorizonHills';
import { horizon, scenery, together, type Scenery } from './horizon.tokens';
import { checkedIn, fullSun, nameOf, type CheckIn, type Room } from './model';
import { Beam, BigSun, Daybreak } from './TogetherLight';
import { OpenPlace, placesFor, Rising, Seat } from './TogetherSeats';

/** The picture under the header: `base` down to the horizon, and the hills below it. */
export function arcSize(short: boolean) {
  const size = short ? together.arc.short : together.arc.tall;
  return { ...size, base: size.radius + size.face / 2 + v3.space.s6 };
}

function Mound({ colors, paper, height }: { colors: Scenery; paper: string; height: number }) {
  return (
    <View style={[styles.mound, { height }]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 46" preserveAspectRatio="none">
        <Path d="M0 13C40 1 92 4 140 12H250C300 2 350 1 390 12V46H0Z" fill={colors.far} />
        <Path d="M0 24C70 10 134 2 195 2S322 8 390 22V46H0Z" fill={colors.near} />
        <Path d="M193 2.500Q211 9 188 16Q160 26 200 46H138Q134 28 172 16Q194 9 193 2.500" fill={colors.trail} />
        <Path d="M0 31C56 20 104 26 150 36C190 40 240 36 270 28S350 20 390 27V46H0Z" fill={colors.ink} />
        <Path d="M0 40C70 28 140 45 214 42S336 32 390 40V47H0Z" fill={paper} />
      </Svg>
    </View>
  );
}

export function TogetherArc({ theme, room, arrivals, short, under, open, preparing = false }: {
  theme: Theme; room: Room; arrivals: CheckIn[]; short: boolean;
  /** How far the header reaches over this sky. */
  under: number;
  /** Keeps one place for the reader, who may still check in. */
  open: boolean;
  /** Someone is choosing how they are: their place warms up. */
  preparing?: boolean;
}) {
  const size = arcSize(short);
  const { base } = size;
  const colors = scenery(theme.id, room.group.art);
  const night = room.group.art === 'moon';
  const count = arrivals.length;
  const total = count + (open ? 1 : 0);
  const face = total > 6 ? size.face * 5.5 / total : size.face;
  const half = size.face * 0.4;
  const dome = base + together.dome;
  const places = placesFor(total, size.radius);
  // Someone who arrives while the page is open comes up over the hill. Everyone else was here already.
  const early = useRef(new Set(arrivals.map(item => item.author))).current;
  const present = arrivals.map(item => item.author).join();
  useEffect(() => { for (const who of early) if (!present.split(',').includes(who)) early.delete(who); }, [present, early]);
  const names = arrivals.map(item => item.author === 'me' ? 'you' : nameOf(room, item.author)).join(', ');
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${checkedIn(count)}${names ? `: ${names}` : ''}.`}
      style={[styles.scene, { height: under + base + size.hills, backgroundColor: colors.sky }]}>
      {night && <Stars at={together.stars} color={colors.cloud} />}
      <View style={[styles.center, { top: under + base }]} pointerEvents="none">
        <Daybreak level={height01(count, fullSun)} full={count >= fullSun} base={base} colors={colors} angles={places.map(place => place.angle)} half={half} />
        <View style={{ position: 'absolute', left: -dome, top: -dome }}>
          <Svg width={dome * 2} height={dome * 2}><Circle cx={dome} cy={dome} r={dome} fill={colors.dome} /></Svg>
        </View>
        {places.map((place, i) => <Beam key={i} angle={place.angle} open={i < count} length={size.radius} half={half} color={colors.beam} />)}
        <BigSun level={height01(count, fullSun)} r={size.sun} full={count >= fullSun} moon={night} colors={colors} />
        <Rising distance={size.hills}>
          {open && <OpenPlace place={places[count]} size={face} who={room.alias} warm={preparing} plate={colors.dome} />}
          {arrivals.map((item, i) => (
            <Seat key={item.author} place={places[i]} size={face} who={nameOf(room, item.author)} mine={item.author === 'me'} late={!early.has(item.author)} />
          ))}
        </Rising>
      </View>
      <Mound colors={colors} paper={theme.paper} height={size.hills} />
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { width: '100%', overflow: 'hidden' },
  center: { position: 'absolute', left: horizon.middle, width: 0, height: 0 },
  mound: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
