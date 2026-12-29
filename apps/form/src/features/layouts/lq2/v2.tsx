// 2. On the body. A person stands as tall as the screen and each cue sits beside the part of the body it is about.
// Feature: choose your own cue. Tapping a place, or its words, makes that the one thing to think about in this set.
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Camera } from './figure/figureProps';
import { Arrive, LogBar, Mover, Sets, st, Txt, Undo, Upper, useFlow, useLook, useRest } from './kit';
import { cueOf, moveOf, type Place } from './model';
import { EndPage, StartBar, Stop, useOpening, Ways } from './parts';

type Places = Record<Place, readonly [number, number]>;
const HEIGHT: readonly Place[] = ['shoulders', 'elbows', 'hands', 'hips', 'knees', 'feet'], LEANING: readonly Place[] = ['hips', 'elbows', 'hands'];

export function OnTheBody({ close = false }: { /** The person stands nearer, and the words are larger. */ close?: boolean }) {
  const { s, act, room } = useFlow(), look = useLook(), rest = useRest(), opening = useOpening(), [places, setPlaces] = useState<Places | null>(null), [box, setBox] = useState({ w: 1, h: 1 }), [lines, setLines] = useState<Record<string, readonly [number, number]>>({});
  const work = s.screen === 'work', m = moveOf(s), cue = cueOf(s), lying = m.id === 'push-up', leaning = m.id === 'bent-over-row';
  const camera = useMemo<Camera>(() => (lying ? { yaw: 1.25, pitch: 0.14, zoom: 1.02, rise: -0.16 } : leaning ? { yaw: 1.12, pitch: 0.07, zoom: close ? 1.04 : 0.94, shift: close ? 0.27 : 0.25 } : { yaw: 1.12, pitch: 0.07, zoom: close ? 1.16 : 1.02, shift: close ? 0.36 : 0.31, rise: close ? 0.02 : 0 }), [lying, leaning, close]);
  if (s.screen === 'done' || s.screen === 'later') return <EndPage />;
  // From the top of the body to the bottom, so the words and the places keep the same order.
  const order = leaning ? LEANING : HEIGHT, cues = [...m.cues].sort((a, b) => order.indexOf(a.place) - order.indexOf(b.place));
  // With large words there is no person beside them, so the chosen cue comes first.
  if (room.big) cues.sort((a, b) => Number(b.id === cue.id) - Number(a.id === cue.id));
  // A fine line leads from the chosen words to their place on the body.
  const goal = places?.[cue.place], words = lines[cue.id], goalY = goal ? goal[1] * box.h : 0, under = !!words && goalY > words[1], fromX = box.w * (under ? 0.4 : 0.54), fromY = words ? (under ? words[1] + 2 : Math.max(words[0] + 20, goalY)) : 0, leads = work && !lying && !room.big && goal && words, dx = leads ? goal[0] * box.w - 11 - fromX : 0, dy = leads ? goalY - fromY : 0, far = Math.hypot(dx, dy);
  const spots = [...new Set(cues.map((c) => c.place))];
  return (
    <View style={[st.fill, { backgroundColor: look.room, paddingTop: room.top + (room.low ? 4 : 14), paddingBottom: room.bottom }]}>
      <Upper>
      <View style={{ paddingHorizontal: room.side }}>
        <View style={v.head}><Txt size={room.big && work ? 'heading' : work || room.low ? 'title' : close ? 'poster' : 'display'} header style={st.fill}>{work ? m.name : opening.title}</Txt>{work ? <Stop /> : null}</View>
        {work ? <Txt size="small" soft>{rest ? `Set ${s.at.set + 1} is next. You have rested ${rest}.` : 'Tap a place to choose what to think about.'}</Txt> : <Txt size="body" soft style={v.under}>{s.screen === 'resume' ? `${opening.line} ${opening.time}` : `${opening.time}. ${opening.line}`}</Txt>}
      </View>
      <View style={st.fill} onLayout={({ nativeEvent: { layout } }) => setBox({ w: layout.width, h: layout.height })}>
        {s.choosing ? <Ways style={{ paddingHorizontal: room.side, marginTop: 26 }} /> : (
          <>
            {room.big ? null : <Mover camera={camera} at={work ? cue.at : 0} quiet={!work} onPlaces={setPlaces} style={StyleSheet.absoluteFill} />}
            {work ? (
              <>
                {leads ? <View pointerEvents="none" style={[v.lead, { backgroundColor: look.deep, width: far, left: fromX + dx / 2 - far / 2, top: fromY + dy / 2, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] }]} /> : null}
                {room.big || !places ? null : spots.map((place) => {
                  const at = places[place], chosen = cue.place === place, here = cues.filter((c) => c.place === place), next = here.find((c) => c.id !== cue.id) ?? here[0];
                  return (
                    <Pressable key={place} testID={`lq2-place-${place}`} accessibilityRole="button" accessibilityLabel={`Think about: ${next.lead}`} onPress={() => act({ type: 'pick', cue: next.id })} style={[v.spot, { left: at[0] * box.w - 22, top: at[1] * box.h - 22 }]}>
                      <View style={[v.dot, { backgroundColor: chosen ? look.deep : look.room, borderColor: look.deep }, chosen && v.dotOn]} />
                    </Pressable>
                  );
                })}
                <View pointerEvents="box-none" style={[v.words, { paddingLeft: room.side, width: lying || room.big ? '100%' : '54%' }, lying && !room.big && v.wordsLying, room.big && v.wordsBig]}>
                  {cues.map((c) => { const chosen = c.id === cue.id; return (
                    <Pressable key={c.id} testID={`lq2-pick-${c.id}`} accessibilityRole="button" accessibilityState={{ selected: chosen }} accessibilityLabel={c.lead} onPress={() => act({ type: 'pick', cue: c.id })} onLayout={({ nativeEvent: { layout } }) => setLines((was) => ({ ...was, [c.id]: [layout.y, layout.y + layout.height] }))} style={({ pressed }) => [v.word, pressed && st.pressed]}>
                      {chosen ? <Arrive id={c.id}><Txt testID="lq2-cue" size={room.low ? 'heading' : 'cue'} face="serifStrong">{c.lead}</Txt>{room.low && !lying ? null : <Txt size="small" soft style={v.under}>{c.more}</Txt>}</Arrive> : <Txt size="lead" soft>{c.short}</Txt>}
                    </Pressable>); })}
                </View>
              </>
            ) : (
              <View pointerEvents="none" style={[v.first, { paddingLeft: room.side }, room.big && v.wordsBig]}>
                <Txt size="small" face="strong" soft>{s.screen === 'resume' ? 'Your next cue' : 'Your first cue'}</Txt>
                <Txt size="heading" face="serifStrong">{cue.lead}</Txt>
              </View>
            )}
          </>
        )}
      </View>
      </Upper>
      <View style={{ paddingHorizontal: room.side }}>
        <Undo small />
        {work ? <><Sets style={v.sets} /><LogBar /></> : <StartBar />}
      </View>
    </View>
  );
}
export function V2() { return <OnTheBody />; }

const v = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 }, lead: { position: 'absolute', height: 1.5, opacity: 0.55 }, under: { marginTop: 6 }, sets: { marginBottom: 14, marginTop: 4 }, spot: { position: 'absolute', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2 }, dotOn: { width: 18, height: 18, borderRadius: 9 },
  wordsBig: { position: 'relative', bottom: 0, width: '100%', paddingRight: 24, gap: 18, marginTop: 18 }, words: { position: 'absolute', left: 0, top: 0, bottom: 0, justifyContent: 'space-evenly' }, wordsLying: { bottom: '52%', paddingRight: 26 }, word: { minHeight: 48, justifyContent: 'center' }, first: { position: 'absolute', left: 0, bottom: 30, width: '56%', gap: 4 },
});
