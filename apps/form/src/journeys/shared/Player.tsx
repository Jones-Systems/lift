import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import anatomy from '../../../assets/figure/anatomy.json';
import figure from '../../../assets/figure/figure.json';
import { Figure } from '../harbor/figure/Figure';
import { figureMove } from '../harbor/figure/moves';
import type { Guide } from '../port';
import { keyPoses } from './demo';
import { Icon, type Glyph } from './Icon';
import { fill, player } from './player.tokens';
import { s } from './tokens';
import { CircleButton, Copy, useColors } from './ui';

export const credit = `3D body: ${figure.body}. Muscle map: ${anatomy.attribution}, adapted.`;
/** The held position is the clearest still, so reduced motion opens on it. */
const held = 2;

function Key({ icon, label, name, onPress }: { icon: Glyph; label: string; name: string; onPress(): void }) {
  const p = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={onPress}
    style={({ pressed }) => [player.key, { backgroundColor: p.light }, pressed && s.pressed]}>
    <Icon name={icon} color={p.action} size={17} />
    <Copy variant="label" color={p.action}>{label}</Copy>
  </Pressable>;
}

/** The person moves without equipment, so the page says what is missing from the picture. */
const shown = ({ movement, equipment }: Guide) => movement === 'supported-row' ? 'Shown without the dumbbell or bench, resting a hand on the thigh.'
  : /bodyweight/i.test(equipment) ? '' : `Shown without the ${equipment.toLowerCase()}.`;
export const hasPerson = (guide: Guide) => !!figureMove(guide.movement);

/** Harbor's demonstration: the 3D person, play or pause, and the four key poses. Drag sideways to see another side. */
export function Player({ quiet, large, guide, compact }: { quiet: boolean; large?: boolean; guide: Guide; /** Shorter, with one row of controls, where the page has more to show. */ compact?: 'compact' | 'short' }) {
  const p = useColors();
  const { movement } = guide;
  const [box, measure] = useState<{ w: number; h: number }>();
  const [playing, setPlaying] = useState(!quiet);
  const [pose, setPose] = useState<number | null>(quiet ? held : null);
  const [rewind, setRewind] = useState(false);
  const [ready, setReady] = useState<'live' | 'none'>();
  useEffect(() => {
    if (!rewind) return;
    const frame = requestAnimationFrame(() => setRewind(false));
    return () => cancelAnimationFrame(frame);
  }, [rewind]);
  if (!movement || !figureMove(movement)) return null;
  // Without live 3D the person is a set of pictures: the poses still work, turning does not.
  const live = ready !== 'none';
  const toggle = () => { setPose(null); setPlaying(!playing); };
  const label = guide.name + ' demonstration' + (pose !== null ? ', ' + keyPoses[pose].toLowerCase() + ' pose' : '');
  return <View style={player.controls}>
    <View style={[player.stage, compact && player[compact]]} testID="movement-stage"
      onLayout={({ nativeEvent: { layout } }) => { if (layout.width > 0) measure({ w: layout.width, h: layout.height }); }}>
      {box && <Figure movement={movement} playing={playing && !rewind} at={rewind ? 0 : pose === null ? undefined : pose / keyPoses.length}
        place={{ x: box.w / 2, y: box.h / 2, w: box.w * fill.w, h: box.h * fill.h }} calm={quiet} turnable={live} label={label} onReady={setReady} />}
    </View>
    {!compact && !quiet && <View style={[player.row, s.center]}>
      <Key icon={playing ? 'pause' : 'play'} label={playing ? 'Pause' : 'Play'} name={playing ? 'Pause demo' : 'Play demo'} onPress={toggle} />
      <Key icon="replay" label="Replay" name="Replay" onPress={() => { setPose(null); setPlaying(true); setRewind(true); }} />
    </View>}
    <View style={player.row}>
      {compact && !quiet && <CircleButton icon={playing ? 'pause' : 'play'} label={playing ? 'Pause demo' : 'Play demo'} onPress={toggle} />}
      <View accessibilityRole="radiogroup" accessibilityLabel="Key poses"
        style={[player.poses, large && player.posesStack, { backgroundColor: p.light }]}>
        {keyPoses.map((name, i) => {
          const selected = pose === i;
          return <Pressable key={name} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ checked: selected }}
            onPress={() => { setPlaying(false); setPose(i); }}
            style={({ pressed }) => [player.pose, large && player.poseStack, selected && { backgroundColor: p.action }, pressed && s.pressed]}>
            <Copy variant="label" color={selected ? p.white : p.ink}>{name}</Copy>
          </Pressable>;
        })}
      </View>
    </View>
    {!compact && <Copy variant="note" muted center>{[live && 'Drag sideways to see another side.', shown(guide)].filter(Boolean).join(' ')}</Copy>}
  </View>;
}
