import React, { useState } from 'react';
import { View } from 'react-native';
import type { Entry, Guide, Move, Unit } from '../port';
import { Figure } from './Figure';
import { Icon } from './Icon';
import { Squeeze } from './motion';
import { planStyle as p, tiles } from './plan.tokens';
import { alike, type Change } from './PlanChanges';
import { Exchange, Unroll } from './PlanMotion';
import { Picker, Tile } from './PlanPicture';
import { PlanSets } from './PlanSets';
import { planText, type SetTarget } from './store';
import { color, s } from './tokens';
import { Action, T, useLayout } from './ui';

/** These lie or lean along the floor, so they get the full width. */
const long = ['floor-press', 'dead-bug', 'glute-bridge', 'push-up', 'supported-row', 'forearm-plank', 'wall-push-up'];
export type Panel = { set: number | null; swap: boolean; steps: boolean };
export const closed: Panel = { set: null, swap: false, steps: false };

type Props = {
  move: Move; index: number; targets: SetTarget[]; unit: Unit; logged: Entry[]; open: boolean; toggle(): void;
  panel: Panel; drawer: React.RefObject<View | null>; show(patch: Partial<Panel>): void; fixed?: string; options: Guide[];
  /** The last change made to this exercise. */ news?: Change | null; undo(): void;
  change(targets: SetTarget[]): void; sets(count: number, without?: number): void; swap(guide: Guide): void; guide(): void;
};
export function PlanRow(props: Props) {
  const { move, index, targets, unit, logged, open, toggle } = props;
  const detail = planText(move, targets, unit);
  const tint = tiles[index % tiles.length];
  return <>
    <Squeeze accessibilityRole="button" accessibilityLabel={`${move.name}. ${detail}`} accessibilityState={{ expanded: open }} aria-expanded={open}
      accessibilityHint={open ? 'Closes the details.' : 'Shows how to do it and every set.'} onPress={toggle} style={p.row} testID={'row-' + index}>
      <Exchange mark={move.id} style={p.trade}>
        <Tile guide={move} tint={tint} />
        <View style={p.words}>
          <T kind="label">{move.name}</T>
          <T kind="detail" style={s.muted}>{detail}</T>
        </View>
      </Exchange>
      {logged.length > 0 && <View style={p.sets} aria-hidden>
        {targets.map((_, i) => <View key={i} style={[p.setSlash, i < logged.length && p.setSlashDone]} />)}
      </View>}
      <Icon name={open ? 'up' : 'down'} size={20} tint={open ? color.action : color.muted} />
    </Squeeze>
    {open && <Unroll style={p.open}><Details {...props} tint={tint} /></Unroll>}
  </>;
}

function Details({ news, undo, move, targets, unit, logged, panel, drawer, show, fixed, options, change, sets, swap, guide, tint }: Props & { tint: string }) {
  const { large, width } = useLayout();
  const wide = large || width < 350 || long.includes(move.id);
  const [others, setOthers] = useState(false);
  // First the ones for the same part of the body; the rest are one tap away.
  const near = options.filter(guide => alike(guide, move)), few = near.length > 0 && !others;
  return <>
    {news?.swap && <View style={[p.news, p.newsTop]}><T kind="small" accessibilityLiveRegion="polite" style={s.shrink}>{news.text}</T>
      <Action kind="link" icon="replay" label="Undo" onPress={undo} style={p.newsKey} /></View>}
    <Exchange mark={move.id} ghost={false}>
      <View style={[p.stage, wide && p.stageWide]}>
        <View style={[p.figureBox, wide && p.figureWide, large && p.figureLarge]}>
          <View style={[p.floor, { backgroundColor: tint }]} />
          {move.movement && <Figure movement={move.movement} name={move.name} />}
          <View style={p.turn} pointerEvents="none"><Icon name="turn" size={18} tint={color.muted} /></View>
        </View>
        <View style={[p.cues, wide && p.cuesWide]}>
          {move.cues.map(cue => <View key={cue} style={p.cue}><View style={p.cueMark} /><T kind="detail" style={s.shrink}>{cue}</T></View>)}
        </View>
      </View>
    </Exchange>
    <PlanSets move={move} targets={targets} unit={unit} logged={logged} fixed={fixed} chosen={panel.set} undo={news && !news.swap ? { text: news.text, run: undo } : undefined} drawer={panel.swap ? undefined : drawer}
      choose={set => show({ set, swap: false })} change={change} add={() => sets(targets.length + 1)}
      remove={targets.length > 1 ? i => { show({ set: null }); sets(targets.length - 1, i); } : undefined} />
    <View style={p.links}>
      {!fixed && <Action kind="chip" icon={panel.swap ? 'up' : 'swap'} label="Swap" hint={'Shows other exercises to do instead of ' + move.name + '.'}
        onPress={() => show({ swap: !panel.swap, set: null })} />}
      <Action kind="chip" icon="info" label="Full guide" onPress={guide} />
    </View>
    {panel.swap && !fixed && <Unroll style={p.how}><View ref={drawer} collapsable={false}>
      <View style={s.spread}><T kind="label">Swap for</T>
        <Action kind="link" label={'Keep ' + move.name.toLowerCase()} onPress={() => show({ swap: false })} /></View>
      <Picker key={few ? 'near' : 'all'} guides={few ? near : options} verb="Swap in" pick={swap} />
      {few && near.length < options.length && <Action kind="link" icon="down" label="Show other exercises" onPress={() => setOthers(true)} style={s.start} />}
    </View></Unroll>}
    <View style={p.how}>
      {move.steps.slice(0, panel.steps ? undefined : 1).map((step, i) => <View key={step} style={p.step}>
        <T kind="sub" style={[s.accent, p.stepMark]}>{i + 1}</T><T style={s.shrink}>{step}</T>
      </View>)}
      {move.steps.length > 1 && <Action kind="link" icon={panel.steps ? 'up' : 'down'} style={s.start}
        label={panel.steps ? 'Just the first step' : `${move.steps.length - 1} more ${move.steps.length === 2 ? 'step' : 'steps'}`}
        onPress={() => show({ steps: !panel.steps })} />}
      {panel.steps && move.constraints.map(line => <T key={line} kind="detail" style={s.muted}>{line}</T>)}
    </View>
  </>;
}
