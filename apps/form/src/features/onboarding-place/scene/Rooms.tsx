// The place itself: a room at home, a clearing outside, or a gym, each built around the same view.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import Reanimated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import type { Place, Weekday } from '../model';
import { motion as M } from '../tokens';
import { GymRoom } from './roomsGym';
import { HomeRoom } from './roomsHome';
import { Clock, Drops, Leaves, type Times } from './roomsDetails';
import { BuildContext, FloorWorld, useAir, useGust } from './roomsKit';
import { Lanterns } from './roomsLanterns';
import { OutsideRoom } from './roomsOutside';
import { useStage } from './stage';

export type RoomsProps = {
  /** null: open country, nothing built yet. Changing it takes one place down and puts the next one up. */
  place: Place | null;
  /** The chosen days: one paper lantern hangs for each. */
  days?: readonly Weekday[];
  /** The lanterns are burning. */
  lit?: boolean;
  /** Each time this counter goes up, one gust passes through. */
  breeze?: number;
  /** Minutes of warming up and seconds of rest, shown on the clock in the place. */
  clock?: Times | null;
  /** A few raindrops linger on the panes and leaves. */
  drops?: boolean;
};
/** World-unit rectangle of open view in each place, relative to the floor line (y 0). */
export const OPENING: Readonly<Record<Place, { x: number; y: number; w: number; h: number }>> = {
  home: { x: 88, y: -300, w: 214, h: 230 }, outside: { x: -200, y: -700, w: 790, h: 690 }, gym: { x: 62, y: -312, w: 266, h: 244 },
};

const UP = { duration: 1150, wait: 160 } as const;
const DOWN = 460;
const ROOM = { home: HomeRoom, outside: OutsideRoom, gym: GymRoom } as const;

const NONE: readonly Weekday[] = [];

export const Rooms = memo(function Rooms({ place, days = NONE, lit = false, breeze = 0, clock = null, drops = false }: RoomsProps) {
  const { calm } = useStage();
  const puff = useGust(breeze, calm);
  // Places on stage, oldest first: a place that is being taken down stays until it is gone, and can be called back.
  const [shown, setShown] = useState<readonly Place[]>(place ? [place] : []);
  const first = useRef(true);
  if (place && !shown.includes(place)) setShown([...shown, place]);
  useEffect(() => { first.current = false; }, []);
  if (!shown.length) return null;
  const gone = (which: Place) => setShown((all) => all.filter((r) => r !== which));
  return (
    <FloorWorld>
      {shown.map((which) => <Building key={which} which={which} up={which === place} alone={shown.length === 1} ready={first.current} onGone={gone} puff={puff} days={days} lit={lit} clock={clock} drops={drops} />)}
    </FloorWorld>
  );
});

/** One place, going up or coming down. `ready` means it already stood here when the scene opened. */
type BuildingProps = {
  which: Place; up: boolean; alone: boolean; ready: boolean; onGone: (which: Place) => void;
  puff: SharedValue<number>; days: readonly Weekday[]; lit: boolean; clock: Times | null; drops: boolean;
};
function Building({ which, up, alone, ready, onGone, puff, days, lit, clock, drops }: BuildingProps) {
  const { calm } = useStage();
  const build = useSharedValue(ready || calm ? 1 : 0);
  const show = useSharedValue(calm && !ready ? 0 : 1);
  const air = useAir(up && !calm);
  const wait = useRef(alone ? 0 : UP.wait);
  const gone = useRef(onGone);
  gone.current = onGone;
  useEffect(() => {
    let live = true;
    const finish = () => { if (live) gone.current(which); };
    if (calm) {
      build.value = 1;
      show.value = withTiming(up ? 1 : 0, { duration: M.calm, reduceMotion: ReduceMotion.Never }, (done) => { if (done && !up) runOnJS(finish)(); });
    } else if (up) {
      show.value = 1;
      const rise = withTiming(1, { duration: UP.duration, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
      build.value = wait.current ? withDelay(wait.current, rise, ReduceMotion.Never) : rise;
      wait.current = 0;
    } else {
      build.value = withTiming(0, { duration: DOWN, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (done) => { if (done) runOnJS(finish)(); });
    }
    return () => { live = false; };
  }, [air, build, calm, show, up, which]);
  const style = useAnimatedStyle(() => ({ opacity: show.value }));
  const value = useMemo(() => ({ build, air, puff }), [air, build, puff]);
  const Room = ROOM[which];
  return (
    <BuildContext.Provider value={value}>
      <Reanimated.View pointerEvents="none" style={style}>
        <Room />
        <Clock which={which} times={clock} />
        {drops ? <Drops which={which} /> : null}
        <Lanterns which={which} count={days.length} lit={lit} />
        {which === 'outside' && !calm ? <Leaves /> : null}
      </Reanimated.View>
    </BuildContext.Provider>
  );
}
