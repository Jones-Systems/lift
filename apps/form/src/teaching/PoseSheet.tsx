// Every lesson movement at four moments, to check how a body looks before a lesson uses it. Not part of the app.
import { useMemo } from 'react';
import { Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { TextScaleOverride } from '../variants/a/theme';
import { LookProvider, useLook } from '../whole/look';
import { Txt } from '../whole/kit';
import { Ground } from '../daylight/open/Mat';
import { lessons, type Beat } from './core/lessons';
import { madeClips, phaseAt, showsBoth, type Show } from './figure/clips';
import { Teacher } from './figure/Teacher';

export function PoseSheet() {
  const q = new URLSearchParams(Platform.OS === 'web' ? window.location.search : ''), lesson = lessons.find((l) => l.id === q.get('lesson')), from = Number(q.get('from') ?? 0);
  const list = useMemo((): { name: string; beat: Beat }[] => lesson ? [{ name: 'main', beat: lesson.main }, ...lesson.beats.map((beat, i) => ({ name: `step ${i + 1}`, beat })), { name: 'try', beat: lesson.tryIt }, ...(lesson.pair ? [{ name: lesson.pair.a.word, beat: lesson.pair.a }, { name: lesson.pair.b.word, beat: lesson.pair.b }] : [])] : madeClips.slice(from, from + 3).map((show) => ({ name: show, beat: { show } })), [from, lesson]);
  return <TextScaleOverride fontScale={1}><LookProvider palette="day" scale={1} calm={false}><Cells list={list} at={lesson ? [1] : [0, 0.5, 1]} /></LookProvider></TextScaleOverride>;
}
function Cells({ list, at }: { list: { name: string; beat: Beat }[]; at: number[] }) {
  const { c } = useLook(), { width, height } = useWindowDimensions(), across = at.length === 1 ? 2 : at.length, w = width / across, h = height / (at.length === 1 ? Math.ceil(list.length / 2) : list.length);
  const one = (show: Show, share: number) => (showsBoth(show) ? phaseAt(share) / 2 : phaseAt(share));
  return <ScrollView testID="poses" style={{ backgroundColor: c.page }}><View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{list.flatMap(({ name, beat }) => at.map((share) => <View key={`${name}-${share}`} style={{ width: w, height: h, overflow: 'hidden' }}><Ground w={w} h={h} /><Teacher show={beat.show} marks={beat.marks} face={beat.face} near={beat.near} warm={beat.warm} turns={false} w={w} h={h} phase={one(beat.show, share)} /><View style={{ position: 'absolute' }}><Txt role="caption">{`${name} ${share}`}</Txt></View></View>))}</View></ScrollView>;
}
