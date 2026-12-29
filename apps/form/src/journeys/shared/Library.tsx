import React, { useState } from 'react';
import { Image, TextInput, View } from 'react-native';
import { Athlete } from '../athlete/Athlete';
import { clips } from '../athlete/poses';
import { stills } from '../harbor/figure/stills';
import { portraits } from '../portraits';
import type { Guide } from '../port';
import type { Journey } from '../model';
import { Icon } from './Icon';
import { credit, hasPerson, Player as PersonPlayer } from './Player';
import { Action, Choice, CircleButton, Copy, Link, Row, Screen, useColors, useVariant, Well } from './ui';
import { useCuePlayer } from './speech';
import { s } from './tokens';

export function Thumbnail({ guide }: { guide: Guide }) {
  const p = useColors();
  const harbor = useVariant() === 'harbor';
  const still = harbor && guide.movement ? stills[guide.movement] : undefined;
  if (harbor) return <View style={[s.thumb, { backgroundColor: p.light }]}>
    {still ? <Image accessible={false} source={still} resizeMode="contain" style={s.thumb} />
      : <Icon name="person" color={p.muted} />}
  </View>;
  return <View style={[s.thumb, { backgroundColor: p.light }]}>
    {guide.movement ? <Image accessible={false} source={portraits[guide.movement]} resizeMode="contain" style={s.thumb} />
      : <Icon name="motion" color={p.action} />}
  </View>;
}

export type Search = { query: string; filter: 'All' | 'Dumbbells' | 'No weights' };
export function Library({ j, search, set }: { j: Journey; search: Search; set(s: Search): void }) {
  const p = useColors();
  const { query, filter } = search;
  const matches = j.data.catalog.filter(g => {
    const dumbbell = g.equipment.toLowerCase().includes('dumbbell');
    if (filter === 'Dumbbells' && !dumbbell || filter === 'No weights' && dumbbell) return false;
    return (g.name + ' ' + g.focus + ' ' + g.equipment).toLowerCase().includes(query.toLowerCase().trim());
  });
  const reset = () => set({ query: '', filter: 'All' });
  const root = j.tab === 'library';
  return <Screen title="Movement library" root={root} onBack={root ? undefined : j.back}
    right={<CircleButton icon="options" label="Settings" onPress={() => j.go('settings')} />}>
    <View style={s.stack}>
      <View style={s.center}>
        <TextInput style={[s.textInput, s.search, { backgroundColor: p.light, color: p.ink, width: '100%' }]}
          value={query} onChangeText={value => set({ ...search, query: value })} returnKeyType="search"
          autoCorrect={false} accessibilityLabel="Find a movement" placeholder={j.variant === 'harbor' ? 'Movement or muscle' : 'Movement, muscle or equipment'} placeholderTextColor={p.muted} />
        <View pointerEvents="none" style={s.searchIcon}><Icon name="search" color={p.muted} /></View>
        {!!query && <View style={s.clear}><CircleButton icon="close" plain label="Clear search" onPress={() => set({ ...search, query: '' })} /></View>}
      </View>
      <View style={s.wrap}>{(['All', 'Dumbbells', 'No weights'] as const).map(value =>
        <Choice key={value} label={value} selected={filter === value} onPress={() => set({ ...search, filter: value })} />)}</View>
    </View>
    {matches.length ? <View>
      <Copy variant="label" muted>{matches.length} {matches.length === 1 ? 'movement' : 'movements'}</Copy>
      {matches.map(guide => <Row key={guide.id} label={guide.name} detail={[guide.focus, guide.equipment].filter(Boolean).join(' · ')}
        start={<Thumbnail guide={guide} />} onPress={() => j.go('guide', { guide })} />)}
    </View> : <Well><Copy variant="heading">{j.data.catalog.length ? 'No matching movements' : 'Movement list unavailable'}</Copy>
      <Link label={j.data.catalog.length ? 'Clear filters' : 'Refresh'} onPress={j.data.catalog.length ? reset : j.data.refresh ?? j.back} />
    </Well>}
  </Screen>;
}

function Player({ j, guide }: { j: Journey; guide: Guide }) {
  const p = useColors();
  const [playing, setPlaying] = useState(!j.quiet);
  const [mirror, setMirror] = useState(false);
  const [phase, setPhase] = useState<number | undefined>(j.quiet ? 0.5 : undefined);
  const [angle, setAngle] = useState(0);
  const [free, setFree] = useState(false);
  const [replay, setReplay] = useState(0);
  const movement = guide.movement;
  if (!movement) return <Well><Copy>This movement has no 3D demonstration yet. The available cues are below.</Copy></Well>;
  const clip = clips[movement];
  // A full turn asks for the same view again after a drag has moved away from it.
  const view = (degrees: number) => { setFree(false); setAngle(free && facing(degrees) ? angle + 360 : degrees); };
  const facing = (degrees: number) => ((angle - degrees) % 360) === 0;
  const play = () => { setPlaying(!playing); setPhase(undefined); };
  return <View style={s.stack}>
    <View style={[s.crop, { backgroundColor: p.light, borderRadius: p.radius }]}>
      <View style={s.trainer}>
        <Athlete key={replay} movement={movement} playing={playing && !j.quiet} mirrored={mirror}
          label={guide.name + '. ' + guide.steps.join(' ')} variant={j.variant}
          angle={angle} phase={phase} turnable enter={!replay} onTurn={() => setFree(true)} />
      </View>
      <View style={[s.pair, s.padded]}>
        {!j.quiet ? <>
          <CircleButton icon={playing ? 'pause' : 'play'} label={playing ? 'Pause demo' : 'Play demo'} active onPress={play} />
          <CircleButton icon="replay" label="Replay" onPress={() => { setPhase(undefined); setPlaying(true); setReplay(n => n + 1); }} />
        </> : <Copy variant="label" muted>Step through the movement</Copy>}
        <CircleButton icon="mirror" label="Mirror movement" active={mirror} onPress={() => setMirror(v => !v)} />
        <CircleButton icon="replay" label="Rotate view by 30 degrees" onPress={() => { setFree(true); setAngle(angle + 30); }} />
      </View>
    </View>
    <View style={s.wrap}>
      <Choice label="Coach view" selected={!free && facing(0)} onPress={() => view(0)} />
      <Choice label="Side" selected={!free && facing(-clip.azimuth)} onPress={() => view(-clip.azimuth)} />
      <Choice label="Front" selected={!free && facing(90 - clip.azimuth)} onPress={() => view(90 - clip.azimuth)} />
    </View>
    <View style={s.wrap}>{['Start', 'Middle', 'Hold', 'Return'].map((name, i) => (
      <Choice key={name} label={name} selected={phase === i / 4}
        onPress={() => { setPlaying(false); setPhase(i / 4); }} />
    ))}</View>
  </View>;
}

function Constraints({ guide }: { guide: Guide }) {
  const p = useColors();
  const harbor = useVariant() === 'harbor';
  if (!guide.constraints.length) return null;
  if (harbor) return <View style={s.rowTop}><Icon name="info" color={p.muted} /><View style={[s.fill, s.tiny]}>
    {guide.constraints.map((text, i) => <Copy key={i} variant="note">{text}</Copy>)}</View></View>;
  return <View style={[s.quote, { borderLeftColor: p.pop }]}>{guide.constraints.map((text, i) =>
    <Copy key={i} variant="note">{text}</Copy>)}</View>;
}

export function MovementPage({ j }: { j: Journey }) {
  const guide = j.route.guide ?? j.run?.move;
  if (!guide) return <Screen title="Movement unavailable" onBack={j.back}><Copy>Reopen the movement list to try again.</Copy></Screen>;
  return <GuidePage key={guide.id} j={j} guide={guide} />;
}

function GuidePage({ j, guide }: { j: Journey; guide: Guide }) {
  const p = useColors();
  const { data } = j;
  const cuePage = j.route.page === 'cues';
  const { play, stop, speaking } = useCuePlayer(data.prefs.rate, j.notify);
  const known = data.catalog.find(item => item.id === guide.id) ?? guide;
  const primary = data.primary[guide.id] ?? known.cues[0];
  const sequence = [primary, ...known.cues.filter(text => text !== primary), ...known.constraints].filter(Boolean);
  const [repeat, repetitions] = useState(1);
  const [spacing, delay] = useState(700);
  const [confirm, setConfirm] = useState('');
  const active = j.run?.move.id === guide.id;
  // On Harbor's cue page the cues themselves come first.
  const cueFirst = cuePage && j.variant === 'harbor';
  return <Screen scrollKey={j.variant === 'harbor' ? j.route.page : undefined} title={cuePage ? 'Your cues' : guide.name} kicker={cuePage ? guide.name : guide.focus}
    onBack={j.back} right={!cuePage && <Link label="Cues" icon="pin" onPress={() => j.go('cues', { guide: known })} />}
    footer={active && <Action label="Back to workout" icon="arrow" onPress={() => j.go('workout')} />}>
    {!cuePage && <>
      {j.variant !== 'harbor' ? <Player j={j} guide={guide} />
        : hasPerson(guide) ? <PersonPlayer quiet={j.quiet} large={j.large} guide={guide} />
        : <Copy muted>There is no demonstration for this movement yet. Follow the steps below.</Copy>}
      {!!guide.steps.length && <View style={s.section}>
        <Copy variant="heading">How to move</Copy>
        {guide.steps.map((step, i) => <View key={i} style={s.rowTop}>
          <View style={[s.index, { backgroundColor: p.tint }]}><Copy variant="label" color={p.action}>{i + 1}</Copy></View>
          <Copy>{step}</Copy>
        </View>)}
      </View>}
      {known.loadLabel && <Copy variant="label" muted>{known.loadLabel}</Copy>}
    </>}
    {!cueFirst && <Constraints guide={known} />}
    <View>
      <Copy variant="heading">{cuePage ? 'What helps you most?' : 'Pin a cue'}</Copy>
      <Copy muted>{known.cues.length ? 'Choose the reminder you want to see first during a set.' : 'No extra cues are available yet.'}</Copy>
      {known.cues.map((cue, i) => <Row key={i} label={cue} selected={primary === cue}
        icon={cue === primary ? 'pin' : undefined} disabled={data.busy} onPress={() => {
          if (primary === cue) return;
          setConfirm(cue); data.pin(guide.id, cue);
        }} />)}
      {!!confirm && primary === confirm && <Copy live color={p.action} variant="label">Pinned for {known.name.toLowerCase()}.</Copy>}
    </View>
    {cueFirst && <Constraints guide={known} />}
    {!!sequence.length && <Well tint>
      <Copy variant="heading">Hear your cues</Copy>
      <Copy>Listen with your device’s voice. Your pinned cue plays first.</Copy>
      <View style={s.wrap}>{[0.75, 1, 1.25].map(rate => <Choice key={rate} label={rate + '×'} selected={data.prefs.rate === rate}
        onPress={() => { stop(); data.updatePrefs({ rate }); }} />)}</View>
      {data.prefs.advanced && <>
        <Copy variant="label">Pause between cues</Copy>
        <View style={s.wrap}>{[700, 2000, 4000].map(n => <Choice key={n} label={n / 1000 + ' s'} selected={spacing === n} onPress={() => delay(n)} />)}</View>
        <Choice label="Hear twice" selected={repeat === 2} onPress={() => repetitions(n => n === 1 ? 2 : 1)} />
      </>}
      <Action icon={speaking ? 'stop' : 'volume'} label={speaking ? 'Stop playback' : 'Play cues'}
        onPress={() => speaking ? stop() : play(repeat === 2 ? sequence.concat(sequence) : sequence, spacing)} />
      <Choice label="Speak at the start of each set" icon="volume" selected={data.prefs.speak}
        onPress={() => data.updatePrefs({ speak: !data.prefs.speak })} />
      <Copy variant="note" muted>Spoken cues follow your device volume and silent mode.</Copy>
    </Well>}
    {data.account && <Row label="Manage saved cues" icon="options" onPress={() => data.account?.cues(guide.id)} />}
    {!active && <Link label="Explore the movement library" icon="book" onPress={() => j.go('library')} />}
    {!cuePage && j.variant === 'harbor' && hasPerson(guide) && <Copy variant="micro" muted>{credit}</Copy>}
  </Screen>;
}
