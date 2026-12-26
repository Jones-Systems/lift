// What every Open Mat 3D screen shares: the state and its actions, the size of the phone, and the box the 3D body stands in.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Txt } from '../a/primitives';
import { t } from '../a/theme';
import { Stage } from './body/Stage';
import type { StageHandle, StageProps } from './body/stageProps';
import type { Action, State } from './model';
import { describeMove, moveInfo, type MoveId } from './moves';
import { k, skin } from './tokens';
import { Hill, RoundButton, useCalm, useRoomy } from './ui';

export type Api = {
  state: State; act: (action: Action) => void; /** Closes the sheet on top with its exit motion, then runs `after`. */ closeSheet: (after?: () => void) => void;
  now: number; size: { width: number; height: number }; top: number; bottom: number;
};
export const ApiContext = createContext<Api | null>(null);
export function useApi(): Api { const api = useContext(ApiContext); if (!api) throw new Error('Open Mat 3D screens need their app'); return api; }

/** Stage height as a share of the phone, less of it when the words are large. */
export function useStageHeight(share: number): number {
  const { size } = useApi(), roomy = useRoomy(); return Math.round(Math.max(k.stage.least, size.height * (roomy ? Math.min(share, k.stage.roomy) : share)));
}

/** The body moves until you pause it. With Reduce Motion it stands still at the far end of the movement until you press play. */
export function usePlayback(move: MoveId) {
  const calm = useCalm(), [choice, setChoice] = useState<boolean | null>(null), playing = choice ?? !calm;
  return { playing, toggle: () => setChoice(!playing), pause: () => setChoice(false), mode: playing ? 'play' as const : 'still' as const, at: choice === null && calm ? moveInfo(move).stills[1] : null };
}
type Playback = ReturnType<typeof usePlayback>;

/** Nobody needs to be told twice that the body turns. */
let hasTurned = false;

export function StageBox({ height, move, playback, mode, at, children, hill = true, controls = true, hint, top = 0, bottom = k.hill, style, ...stage }: {
  height: number; playback?: Playback; children?: ReactNode; hill?: boolean; /** Pause and turn buttons. */ controls?: boolean; /** Says once that the body can be turned. */ hint?: boolean; style?: StyleProp<ViewStyle>; mode?: StageProps['mode'];
} & Omit<StageProps, 'reduceMotion' | 'label' | 'handle' | 'onLive' | 'onTurn' | 'mode'> & { label?: string }) {
  const calm = useCalm(), [live, setLive] = useState(false), [turned, setTurned] = useState(hasTurned), handle = useRef<StageHandle | null>(null);
  const onTurn = useCallback(() => { hasTurned = true; setTurned(true); }, []);
  const [settled, setSettled] = useState(false);
  useEffect(() => { if (!live || !hint) return undefined; const id = setTimeout(() => setSettled(true), k.hintMs); return () => clearTimeout(id); }, [live, hint]);
  return (
    <View style={[{ height }, s.clip, style]}>
      <Stage {...stage} move={move} mode={mode ?? playback?.mode ?? 'play'} at={at ?? playback?.at} top={top} bottom={bottom} reduceMotion={calm} label={stage.label ?? describeMove(move)} handle={handle} onLive={setLive} onTurn={onTurn} />
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>{children}</View>
      {live && hint && !turned && !settled ? <View pointerEvents="none" style={s.hint}><Txt role="caption">Drag me to turn</Txt></View> : null}
      {live && controls ? (
        <View pointerEvents="box-none" style={s.controls}>
          <RoundButton glyph="turn" label="Turn the figure" onPress={() => { onTurn(); handle.current?.turn(); }} testID="d-turn" />
          {playback && !mode ? <RoundButton glyph={playback.playing ? 'pause' : 'play'} label={playback.playing ? 'Pause the figure' : 'Play the movement'} onPress={playback.toggle} testID="d-play" /> : null}
        </View>
      ) : null}
      {hill ? <Hill style={s.hill} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  clip: { overflow: 'hidden' }, hill: { position: 'absolute', bottom: 0, left: 0, right: 0, marginTop: 0 },
  controls: { position: 'absolute', right: t.space.s12, bottom: k.hill + t.space.s4, gap: t.space.s8 },
  hint: { position: 'absolute', left: t.space.s16, bottom: k.hill + t.space.s12, backgroundColor: skin.glass, borderRadius: k.radius, paddingHorizontal: t.space.s12, paddingVertical: t.space.s4 },
});
