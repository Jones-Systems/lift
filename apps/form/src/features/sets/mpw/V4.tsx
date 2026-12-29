// 4. Asked only when you reach for it. No paywall screen: on the movement page, "Film my set" opens a place for your film
// beside the 3D movement, in the page itself, with the price for that one wish. Saying no folds it away and offers the free way.
import { useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureFile from '../../../../assets/figure/figure.json';
import { Icon } from '../../shared/icons';
import { Figure } from './Figure';
import { Appear, Button, Head, Link, Page, PayDock, s as k, Standing, T, Tap, useGlide, useSet } from './kit';
import { isMember } from './store';
import { HAIR, u } from './tokens';

const VIEWS = [{ id: 'front', label: 'Front', yaw: 0.25 }, { id: 'side', label: 'Side', yaw: 1.35 }, { id: 'back', label: 'Back', yaw: 2.85 }] as const;
const LOOK_FOR = [{ head: 'Front knee', text: 'It points where your toes point.' }, { head: 'Front heel', text: 'It stays down the whole way.' }, { head: 'Back', text: 'It stays tall as you rise.' }] as const;
const GAP = u * 2;

export function V4() {
  const { state, send, look, size, calm, openInfo, start, big } = useSet(), member = isMember(state), asking = state.view === 'ask';
  const [view, setView] = useState(1), [playing, setPlaying] = useState(!calm), [self, setSelf] = useState(start === 'no'), [hidden, setHidden] = useState(false), [filmed, setFilmed] = useState(false);
  const both = asking || member, stage = size.height < 700 ? 230 : both ? 320 : 360, wide = size.width - look.gutter * 2, half = useGlide(both ? (wide - GAP) / 2 : wide), tall = useGlide(stage);
  const away = () => { setSelf(true); send({ type: 'decline' }); };
  return (
    <Page tabs={asking ? undefined : 'workout'} dock={asking ? <PayDock onNo={away} /> : undefined}>
      <Head name="Movement" onClose={asking ? away : undefined} />
      <T r="title" header style={s.title}>Reverse lunge</T>
      {both ? null : <T c="soft">Drop straight down. 2 sets of 8 on each side.</T>}
      <Animated.View style={[s.stage, { height: tall }]}>
        <Animated.View style={[s.whole, { width: half }]}>
          <Figure move="reverse-lunge" bare yaw={VIEWS[view].yaw} playing={playing} at={0.5} bg={look.quiet} label="3D person doing a reverse lunge" style={[s.figure, { borderRadius: look.corner.panel }]} />
          <Tap label={playing ? 'Pause' : 'Play'} testID="mpw-play" onPress={() => setPlaying(!playing)} style={[k.round, s.play, { backgroundColor: look.surface }]}><Icon name={playing ? 'pause' : 'play'} size={20} color={look.ink} /></Tap>
        </Animated.View>
        {both ? (
          <View style={[s.film, { borderRadius: look.corner.panel, backgroundColor: filmed ? look.wash : look.surface, borderColor: look.line }]}>
            <Icon name={filmed ? 'circle-check' : 'plus'} size={30} color={look.accent} />
            <T r="strong" style={k.centre}>{filmed ? 'Filmed, 8 reps' : 'Your set plays here'}</T>
            {big ? null : <T r="small" c="soft" style={k.centre}>{filmed ? 'It stays on this phone.' : member ? 'Stand the phone at hip height, three steps away.' : 'Same speed, same moment.'}</T>}
          </View>
        ) : null}
      </Animated.View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Look from" style={s.views}>
        {VIEWS.map((v, i) => <Tap key={v.id} role="radio" on={i === view} label={v.label} testID={`mpw-view-${v.id}`} onPress={() => setView(i)} style={[s.view, { borderRadius: look.corner.chip, backgroundColor: i === view ? look.wash : 'transparent' }]}><T r="strong" size={16} c={i === view ? 'accent' : 'soft'} style={k.centre}>{v.label}</T></Tap>)}
      </View>
      {asking ? (
        <Appear style={s.say}>
          <T r="head">Put your own set beside this one</T>
          <T c="soft">It is part of membership, with Coach whenever you ask and a plan that refits itself.</T>
          <View style={[k.wrap, s.links]}><Link label="Check it myself, free" testID="mpw-self" onPress={away} /><Link label="All you get" testID="mpw-included" onPress={() => openInfo('included')} /></View>
        </Appear>
      ) : member ? (
        <View style={s.say}>
          {filmed ? <View style={k.wrap}><T c="soft" style={k.lead}>Both start at the same moment. Pause one and the other waits.</T><Link label="Delete the film" testID="mpw-delete-film" onPress={() => setFilmed(false)} /></View> : <Button label="Film my set" testID="mpw-film" onPress={() => setFilmed(true)} />}
          <Standing />
        </View>
      ) : (
        <View style={s.say}>
          <View style={[s.pair, big && k.column]}>
            {hidden ? null : <Button plain={self} label="Film my set" testID="mpw-film" onPress={() => { setSelf(false); send({ type: 'open' }); }} style={big ? null : k.fill} />}
            <Button plain={!self} label={self ? 'Got it' : 'Check myself'} testID="mpw-self" onPress={() => setSelf(!self)} style={big ? null : k.fill} />
          </View>
          {self ? (
            <Appear style={s.look}>
              <T r="head">Three things to look for</T>
              {LOOK_FOR.map((x) => <View key={x.head} style={[s.point, big && k.column]}><T r="strong" style={big ? null : s.pointHead}>{x.head}</T><T c="soft" style={big ? null : k.fill}>{x.text}</T></View>)}
              {hidden ? <View style={k.wrap}><T r="small" c="soft" style={k.lead}>Filming is put away. You can find it under your account.</T><Link label="Undo" icon="undo-2" testID="mpw-show-film" onPress={() => setHidden(false)} /></View>
                : state.declined ? <Link soft label="Don’t offer filming here" testID="mpw-hide-film" onPress={() => setHidden(true)} /> : null}
            </Appear>
          ) : <T r="small" c="soft">A mirror or a friend is enough for the free check.</T>}
        </View>
      )}
      <T r="small" c="soft" size={13} style={s.credit}>{`3D body: ${figureFile.body}. Muscle map: ${anatomy.attribution}, adapted.`}</T>
    </Page>
  );
}

const s = StyleSheet.create({
  title: { marginTop: u, marginBottom: u }, stage: { flexDirection: 'row', gap: GAP, marginTop: u * 3 }, whole: { height: '100%' }, figure: { flex: 1 }, play: { position: 'absolute', left: u * 2, bottom: u * 2 },
  film: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: u * 2, padding: u * 3, borderWidth: HAIR }, views: { flexDirection: 'row', gap: u, marginTop: u * 2 }, view: { flex: 1 },
  credit: { marginTop: u * 8 }, say: { marginTop: u * 3, gap: u * 2 }, links: { columnGap: u * 6 }, pair: { flexDirection: 'row', gap: u * 2.5 }, look: { gap: u * 2 }, point: { flexDirection: 'row', gap: u * 3 }, pointHead: { width: u * 26 },
});
