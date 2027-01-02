// The frame: the row of faces over every page, full-screen moments, what opens from below, Coach, the workout under way and Undo. No tab bar.
import { useCallback, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated, PanResponder, View, useWindowDimensions } from 'react-native';
import { L } from '../../variants/a/theme';
import { screens } from '../../whole/areas';
import { allDone, nameOf } from '../../whole/core/facts';
import { TAB_IDS, useForm } from '../../whole/core/store';
import type { TabId } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { SpotContext } from '../../whole/place';
import { Behind, Layers, Screen } from '../shared/Layers';
import { Coach } from './Coach';
import { FaceRow, rowRoom } from './Faces';
import { Reading } from './parts';
import { box, fade, lift, round } from './tokens';

const TOP = L.viewport.safeTop, LOW = L.viewport.safeBottom;
export function Frame() {
  const { s } = useForm(), { nav } = s, styles = useStyles(), { short, scale, roomy } = useLook(), [seen, setSeen] = useState<TabId[]>([nav.tab]), [down, setDown] = useState(false);
  useEffect(() => { setSeen((was) => (was.includes(nav.tab) ? was : [...was, nav.tab])); }, [nav.tab]);
  // A page opens with the faces full size. One that was already read down says so itself, right after this.
  const open = nav.stacks[nav.tab].at(-1)?.key; useLayoutEffect(() => setDown(false), [nav.tab, open]);
  const covered = nav.covers.length > 0, over = !!nav.sheet || nav.coach, strip = !!s.live && !covered, tell = useCallback((on: boolean) => setDown(on), []);
  const top = TOP + rowRoom(short, scale) + space.s8, bottom = LOW + space.s24 + (strip ? size.strip + (roomy ? space.s24 : 0) + space.s8 : 0);
  return <View style={styles.app}><Reading.Provider value={tell}>
    <Behind hidden={covered || over}>
      {TAB_IDS.filter((id) => id === nav.tab || seen.includes(id)).map((id) => <Layers key={id} routes={nav.stacks[id]} showing={id === nav.tab && !covered} spot={{ place: 'page', top, bottom }} />)}
      <FaceRow tight={down} top={TOP - space.s4} />
      {strip ? <Going /> : null}
    </Behind>
    {covered ? <Behind hidden={over}><Layers routes={nav.covers} showing cover spot={{ place: 'cover', top: TOP, bottom: LOW + (short ? 0 : space.s8) }} /></Behind> : null}
    {s.notice && !over ? <Changed key={s.notice.id} style={covered ? { /* Under Pause, Change and Coach, so they always work. */ top: TOP + size.button + space.s8 } : { bottom: LOW + space.s4 + (strip ? size.strip + space.s8 : 0) }} /> : null}
    {nav.sheet ? <Below key={nav.sheet.key} title={screens[nav.sheet.name].title}><Screen route={nav.sheet} /></Below> : null}
    {nav.coach ? <Below title="Coach" coach><Coach /></Below> : null}
  </Reading.Provider></View>;
}

/** The workout under way, from any page. */
function Going() {
  const { s, go } = useForm(), styles = useStyles(), live = s.live; if (!live) return null;
  const done = allDone(live), m = live.moves[Math.min(live.at, live.moves.length - 1)], where = done ? 'Every set is done' : `Set ${live.set + 1} of ${m.sets.length}`;
  return <Tap testID="live-strip" label={`Back to your workout, ${nameOf(m.id)}, ${where}`} onPress={() => go('workout')} style={styles.going}><Pic id={m.id} box={size.step} plain playing={false} /><View style={styles.grow}><Txt role="bodyStrong" numberOfLines={1}>{done ? live.name : nameOf(m.id)}</Txt><Txt role="caption" tone="soft">{where}</Txt></View><View style={styles.goingGo}><Txt role="bodyStrong" tone="onAction">Go back</Txt></View></Tap>;
}

/** What opens from below. Pull it down, tap outside, or close it. Coach keeps the page behind it in clear view, because it changes there. */
function Below({ title, coach, children }: { title: string; coach?: boolean; children: ReactNode }) {
  const { s, back } = useForm(), styles = useStyles(), { calm, short, roomy } = useLook(), { height } = useWindowDimensions(), [at] = useState(() => new Animated.Value(0)), [pull] = useState(() => new Animated.Value(0));
  useEffect(() => { const run = Animated.timing(at, { toValue: 1, duration: motion.settle, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at]);
  const [pan] = useState(() => PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && g.dy > Math.abs(g.dx), onPanResponderMove: (_, g) => pull.setValue(Math.max(0, g.dy)), onPanResponderRelease: (_, g) => { if (g.dy > 90 || g.vy > 0.9) back(); else Animated.timing(pull, { toValue: 0, duration: motion.quick, useNativeDriver: false }).start(); } }));
  return <View style={styles.over} accessibilityViewIsModal role="dialog" aria-modal aria-label={title}>
    <Animated.View style={[styles.cover, { opacity: at }]}><Tap label="Close" testID="scrim" onPress={back} down={null} style={[styles.scrim, coach && styles.scrimLight]}><View /></Tap></Animated.View>
    <Animated.View testID="sheet" style={[styles.sheet, { maxHeight: Math.round(coach && !(short && roomy) ? height * box.coachMost : height - TOP - box.sheetTop) }, { opacity: calm ? at : 1, transform: [{ translateY: Animated.add(pull, at.interpolate({ inputRange: [0, 1], outputRange: [calm ? 0 : 320, 0] })) }] }]}>
      <View {...pan.panHandlers} style={styles.head}><View style={styles.grow}><Txt role="sectionTitle" accessibilityRole="header">{title}</Txt>{coach ? <Txt role="caption" tone="soft">{short && roomy ? 'Part of the app' : 'Part of the app, not a person'}</Txt> : null}</View><IconButton icon="x" label="Close" testID="sheet-close" onPress={back} /></View>
      <SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: true, top: 0, bottom: LOW }}>{children}</SpotContext.Provider>
    </Animated.View>
    {s.notice && !coach ? <Changed key={s.notice.id} style={{ top: TOP }} /> : null}
  </View>;
}
/** What just changed, with the way to put it back. */
function Changed({ style }: { style: { top: number } | { bottom: number } }) {
  const { s, undo, hush } = useForm(), styles = useStyles(), notice = s.notice;
  useEffect(() => { const timer = setTimeout(hush, notice?.before ? 8000 : 4500); return () => clearTimeout(timer); }, [hush, notice]);
  if (!notice) return null;
  return <View pointerEvents="box-none" style={[styles.changedSpot, style]}><Arrive fast><View accessibilityLiveRegion="polite" testID="notice" style={styles.changed}><Icon name="check" tone="onAction" box={size.iconSmall} /><Txt role="meta" tone="onAction" style={styles.grow}>{notice.text}</Txt>{notice.before ? <Button small kind="quiet" label="Undo" testID="undo" onPress={undo} /> : null}</View></Arrive></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  app: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  going: { position: 'absolute', left: space.s12, right: space.s12, bottom: LOW, minHeight: size.strip + (roomy ? space.s24 : 0), borderRadius: size.radius, backgroundColor: c.panel, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s8, ...lift.high }, goingGo: { minHeight: size.buttonSmall, borderRadius: size.buttonSmall / 2, backgroundColor: c.action, paddingHorizontal: space.s16, justifyContent: 'center' },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrim: { flex: 1, backgroundColor: c.scrim }, scrimLight: { opacity: fade.veil },
  sheet: { backgroundColor: c.panel, borderTopLeftRadius: round.sheet, borderTopRightRadius: round.sheet, ...lift.high }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: size.gutter, paddingRight: space.s12, paddingTop: space.s16, paddingBottom: space.s12 },
  changedSpot: { position: 'absolute', left: space.s12, right: space.s12 }, changed: { flexDirection: 'row', flexWrap: roomy ? 'wrap' : 'nowrap', alignItems: 'center', gap: space.s12, minHeight: size.strip, backgroundColor: c.ink, borderRadius: size.radius, paddingLeft: space.s20, paddingRight: space.s8, paddingVertical: space.s8 },
}));
