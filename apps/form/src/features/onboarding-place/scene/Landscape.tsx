// The view: sky, sun and moon, hills, lake, meadow, and what the hopes and the trail add to it. Back to front.
import { memo, useEffect } from 'react';
import { cancelAnimation, Easing, ReduceMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Experience, GoalKey, SessionMinutes } from '../model';
import { Boat } from './landscapeBoat';
import { Close, FarLand, FirstDrops, Hill, Knoll, Lake, Meadow, Mist, Mountains, PeakLight, Ripples } from './landscapeLand';
import { Family, Independent, LessPain, Stronger } from './landscapeGoals';
import { usePresence } from './landscapeParts';
import { Clouds, Hushed, Moon, Passing, RainFall, Rainbow, RainSky, Ray, Sky, Stars, Sun, useWeather } from './landscapeSky';
import { time as T } from './landscapeTokens';
import { Walker } from './landscapeTrail';
import { useStage } from './stage';

export type LandscapeProps = {
  /** Things the hopes add to the view. Each arrives in its own way when added and leaves quietly when removed. */
  goals: readonly GoalKey[];
  /** Where the walker's marker stands on the hill trail; null shows no marker. The trail is always there. */
  trail: Experience | null;
  /** 0..11, the moment of the day; the sun (then the moon) stands in a different part of the sky at each. */
  moment: number;
  /** Clouds draw in and soft rain falls. */
  rain: boolean;
  /** How long each session is: the boat rows that far along the lake and stays there. Null: moored at its jetty. */
  minutes?: SessionMinutes | null;
  /** While a careful question is open: the first few drops under a passing cloud, or a ray of sun on the lake. */
  hush?: 'drops' | 'sun' | null;
  /** Evening: the view answers each hope, one quiet light after another. */
  settle?: boolean;
};

export const Landscape = memo(function Landscape({ goals, trail, moment, rain, minutes = null, hush = null, settle = false }: LandscapeProps) {
  const { calm, light } = useStage();
  const few = light.to.look === 'clear';
  const day = useSharedValue(moment);
  useEffect(() => {
    if (day.value === moment) return;
    cancelAnimation(day);
    day.value = calm ? moment : withTiming(moment, { duration: T.sun, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.Never });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment, calm]);
  const { wet, shown } = useWeather(rain);
  const { t: dusk, shown: evening } = usePresence(settle, T.settle, T.settleBack);
  const steps = goals.includes('independent');
  return (
    <>
      <Sky />
      <Stars on={moment >= 9} />
      <Sun day={day} />
      <Moon day={day} />
      <Clouds few={few} />
      <RainSky wet={wet} on={shown} />
      <Passing on={hush === 'drops'} />
      <Mountains day={day} taller={goals.includes('build-muscle')} />
      {evening && goals.includes('build-muscle') ? <PeakLight dusk={dusk} /> : null}
      <Rainbow rain={rain} />
      <FarLand />
      <Lake day={day} wet={wet} few={few} />
      <Ripples wet={wet} on={shown} />
      <FirstDrops on={hush === 'drops'} />
      <Boat minutes={minutes} dusk={dusk} evening={evening} />
      <Mist day={day} />
      <Ray on={hush === 'sun'} />
      <Knoll />
      <LessPain on={goals.includes('less-pain')} dusk={dusk} evening={evening} />
      <Independent on={steps} dusk={dusk} evening={evening} />
      <Hill />
      <Meadow />
      <Walker trail={trail} dusk={dusk} evening={evening} />
      <Family on={goals.includes('keep-up-family')} steps={steps} dusk={dusk} evening={evening} />
      <Stronger on={goals.includes('stronger')} dusk={dusk} evening={evening} />
      <Hushed on={hush === 'drops'} />
      <RainFall wet={wet} on={shown} />
      <Close />
    </>
  );
});
