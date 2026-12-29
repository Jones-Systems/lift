// 1. Standard. Learned from walkie-talkies: one thing to hold, one side talks at a time. The whole upper half is the button,
// so the heel of a hand finds it on the floor. The microphone is on only while it is held.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Answers, Arrive, Blocked, Body, Btn, Controls, Foot, Heard, IconBtn, MicSign, SaidList, SampleLines, Sound, Spoken, StopScreen, T, Today, Top, TypeBox, Unsure, b, ease, useEnv, useScreen, useTalk, Chip } from './kit';
import { MOVES, openAt, watchRelease, type LineId } from './model';
import { k, sp } from './tokens';

const LINES: readonly LineId[] = ['where', 'twelve', 'count', 'mumble', 'knee', 'chest'];
type View_ = 'work' | 'said' | 'later';

export function V01({ at }: { at: string | null }) {
  const { skin, calm, short, scale } = useEnv(), [held, setHeld] = useState(false), talk = useTalk(openAt('calf-raise', at), held), { s, act, say, cut } = talk;
  const [view, setView] = useState<View_>(at === 'said' ? 'said' : at === 'later' ? 'later' : 'work'), [turnAt, setTurnAt] = useState(0), wait = useRef<ReturnType<typeof setTimeout> | null>(null), holding = useRef(false);
  const live = s.mic === 'on', move = MOVES[s.move], busy = s.stage === 'answering' || s.counting !== null, line = LINES[turnAt % 3];
  useScreen(`${view}-${s.phase}-${s.stage}`);
  // Coach's turn: the microphone closes by itself before the first word.
  useEffect(() => { if (live && s.stage === 'answering' && !held) act({ type: 'mic', on: false }); }, [live, s.stage, held, act]);
  const release = useCallback((cancelled = false) => {
    if (!wait.current) return;
    clearTimeout(wait.current);
    wait.current = null;
    if (holding.current || cancelled) {
      if (cancelled && holding.current) act({ type: 'rest-turn' });
      holding.current = false;
      setHeld(false);
      act({ type: 'mic', on: false });
    }
  }, [act]);
  useEffect(() => {
    const dispose = typeof window !== 'undefined' && typeof window.addEventListener === 'function' ? watchRelease(window, release) : undefined;
    return () => { dispose?.(); if (wait.current) clearTimeout(wait.current); };
  }, [release]);
  if (view === 'later') return <Later talk={talk} onStart={(kg) => { act({ type: 'restart', kg }); setView('work'); }} />;
  if (view === 'said') return <><Top left={<T k="title" accessibilityRole="header">What you said</T>} right={<Sound />} /><Body><SaidList talk={talk} /></Body><Foot>{s.phase === 'done' ? <Btn label="Done" onPress={() => setView('later')} testID="tlc-done" /> : <Btn label="Back to your set" onPress={() => setView('work')} testID="tlc-back" />}</Foot></>;
  const down = () => {
    if (s.mic === 'blocked') return;
    if (busy) cut();
    if (live) { act({ type: 'mic', on: false }); return; }
    act({ type: 'mic', on: true });
    wait.current = setTimeout(() => { holding.current = true; setHeld(true); say(line); setTurnAt((n) => n + 1); }, k.holdMs);
  };
  return (
    <View style={b.fill}>
      <Pressable testID="tlc-pad" accessibilityRole="button" accessibilityLabel={live ? 'Microphone on. Let go, or touch again, to send' : 'Hold to talk to Coach, or touch once to keep the microphone on'} /* With no onPress a very quick touch is ignored on the web. */ onPress={() => undefined} onPressIn={down} onPressOut={() => release()}
        style={[b.fill, { backgroundColor: live ? skin.field : skin.tint }, ease(calm, 'background-color', 160), z.pad]}>
        <Top left={<T strong>{move.name}</T>} right={<><Sound /><IconBtn icon="list" label="What you said so far" onPress={() => setView('said')} testID="tlc-list" /></>} />
        <Words>
          {s.mic === 'blocked' ? <Blocked talk={talk} fill={skin.white} />
            : s.stage === 'hearing' ? <Heard talk={talk} k="far" plain />
              : live ? <T k="far">Go ahead.</T>
                : s.turn ? <Arrive key={s.turn.id} style={z.gap}><Heard talk={talk} k="body" /><Spoken talk={talk} more={short ? 'body' : 'lead'} /><Unsure talk={talk} /></Arrive>
                  : <><T k="far">{s.phase === 'done' ? 'Three sets done.' : s.phase === 'rest' ? 'Rest a little.' : move.cue}</T><T k="lead" tone="soft">Hold anywhere up here and talk. Let go, and I answer.</T></>}
        </Words>
        <View style={z.sign}><MicSign talk={talk} off={busy ? 'Mic off. Hold to talk over me' : 'Mic off. Hold to talk'} />{live && !held && s.stage !== 'hearing' ? <T tone="soft">Touch to close</T> : null}</View>
      </Pressable>
      <View style={z.under}>
        {s.turn && s.stage !== 'hearing' && !live ? <View style={z.inset}><Answers talk={talk} /></View> : <SampleLines talk={talk} ids={LINES} label={null} onSay={(id) => { if (busy) cut(); act({ type: 'mic', on: true }); say(id); }} />}
        <TypeBox talk={talk} style={z.type} />
      </View>
      <Controls slim={scale > 1.3} talk={talk} onStart={() => undefined} onFinish={() => setView('said')} />
      <StopScreen talk={talk} onEnd={() => setView('said')} />
    </View>
  );
}

/** The words over the held half. With larger text they scroll, so nothing is ever covered. */
function Words({ children }: { children: ReactNode }) { return useEnv().scale > 1.3 ? <ScrollView style={b.fill} contentContainerStyle={z.scrolls} showsVerticalScrollIndicator={false}>{children}</ScrollView> : <View style={z.words}>{children}</View>; }

function Later({ talk, onStart }: { talk: ReturnType<typeof useTalk>; onStart: (kg?: number) => void }) {
  const { skin } = useEnv(), [kg, setKg] = useState<number | null>(null), last = [...talk.s.turns].reverse().find((x) => x.lineId === 'twelve' && !x.undone), heavy = last?.reply.change?.patch.feel === 'heavy';
  return (
    <Today day="Thursday" onStart={() => onStart(kg ?? undefined)}>
      <View style={[z.last, { backgroundColor: skin.tint, borderRadius: skin.radius }]}>
        <T tone="soft">On Tuesday you said</T>
        <T k="lead">{last ? `“${last.said}”` : 'Nothing worth keeping.'}</T>
        {heavy ? <><T>{kg === null ? 'Calf raise is at 12 kg today. Keep it?' : `Calf raise: ${kg} kg today.`}</T><View style={b.answers}><Chip fill={skin.white} on={kg === 12} label="Keep 12 kg" onPress={() => setKg(12)} /><Chip fill={skin.white} on={kg === 10} label="Start at 10 kg" onPress={() => setKg(10)} /></View></> : null}
      </View>
    </Today>
  );
}

const z = StyleSheet.create({
  pad: { userSelect: 'none' } as object, words: { flex: 1, justifyContent: 'center', paddingHorizontal: k.gutter, gap: sp.s12 }, scrolls: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: k.gutter, gap: sp.s12 }, gap: { gap: sp.s10 }, sign: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: k.gutter, paddingBottom: sp.s8, minHeight: k.button },
  under: { paddingTop: sp.s10, gap: sp.s8 }, inset: { paddingHorizontal: k.gutter }, type: { marginHorizontal: k.gutter }, last: { padding: sp.s16, gap: sp.s10 },
});
