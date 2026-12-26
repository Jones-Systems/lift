// The view: sky, sun and moon, hills, lake, meadow, and what the hopes and the trail add to it. Back to front.
import { memo, useEffect } from 'react';
import { cancelAnimation, Easing, ReduceMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Experience, GoalKey } from '../model';
import { Close, FarLand, Hill, Knoll, Lake, Meadow, Mist, Mountains, Ripples } from './landscapeLand';
import { Family, Independent, LessPain, Stronger } from './landscapeGoals';
import { Clouds, Moon, RainFall, Rainbow, RainSky, Sky, Stars, Sun, useWeather } from './landscapeSky';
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
};

export const Landscape = memo(function Landscape({ goals, trail, moment, rain }: LandscapeProps) {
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
  return (
    <>
      <Sky />
      <Stars on={moment >= 9} />
      <Sun day={day} />
      <Moon day={day} />
      <Clouds few={few} />
      <RainSky wet={wet} on={shown} />
      <Mountains day={day} taller={goals.includes('build-muscle')} />
      <Rainbow rain={rain} />
      <FarLand />
      <Lake day={day} wet={wet} few={few} />
      <Ripples wet={wet} on={shown} />
      <Mist day={day} />
      <Knoll />
      <Independent on={goals.includes('independent')} />
      <Hill />
      <Meadow />
      <Walker trail={trail} />
      <LessPain on={goals.includes('less-pain')} />
      <Family on={goals.includes('keep-up-family')} />
      <Stronger on={goals.includes('stronger')} />
      <RainFall wet={wet} on={shown} />
      <Close />
    </>
  );
});
