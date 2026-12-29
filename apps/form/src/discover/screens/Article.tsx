import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, ScrollView, useWindowDimensions, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { credits } from '../data/articles.generated';
import { movementById } from '../data/movements';
import { nextAfter, onShelf, type Shelved } from '../data/shelf';
import { needs } from './libraryLayout';
import { Mover } from '../figure/Mover';
import { useHost, useLatest, useNav } from '../nav';
import type { MovementItem } from '../contract';
import { Credit } from '../paper/Credit';
import { Button, Round, TextLink } from '../paper/controls';
import { Ground } from '../paper/Ground';
import { fold, Pinned, Tap, useUnfold } from '../paper/motion';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { Checklist, Contents, Finish, glideHome, Strip, TextSize } from './articleParts';
import { useReadAloud } from './articleVoice';
import { r, reading as shape } from './article.tokens';
import { arrive, carrying } from './learnFlow';
import { Open } from './learnList';
import { PageLink, Prose, Segments, SourceLink, Title } from './learnParts';
import { SiteHeader } from './learnSite';
import { k, titles } from './learn.tokens';

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const day = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${months[m - 1]} ${d}, ${y}`; };
/** Said plainly, because it matters most on the health pages. */
const reviews = {
  'source-author-editorial': 'Checked by its author. No clinician has reviewed it.',
  'independent-editorial': 'Checked by an independent editor. No clinician has reviewed it.',
  clinical: 'Reviewed by a clinician. It’s general information, not care for you personally.',
} as const;

export function ArticleScreen({ slug, site }: { slug: string; site: boolean }) {
  const article = onShelf(slug);
  const nav = useNav();
  if (!article) return <View style={[r.page, r.center, r.gone]}><Title level={1} size="big">That page isn’t here any more.</Title><Button label="See all articles" onPress={() => nav.go({ screen: 'learn' })} /></View>;
  return <Reader article={article} site={site} />;
}

function Reader({ article, site }: { article: Shelved; site: boolean }) {
  const nav = useNav();
  const host = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const scale = useTextScale();
  const { top } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { slug, sections } = article;
  const count = sections.length;
  const size = host.prefs.textSize;
  const rail = site && width >= shape.wide;

  const scroll = useRef<ScrollView>(null);
  const tops = useRef<number[]>([]);
  const text = useRef({ y: 0, end: 0 });
  /** On the website the text sits inside two columns, so its place is the sum of theirs. */
  const nest = useRef({ outer: 0, inner: 0 });
  const lay = (part: 'outer' | 'inner', at: number) => { nest.current[part] = at; text.current.y = nest.current.outer + nest.current.inner; };
  const y = useRef(0);
  const saved = host.reading[slug];
  const latest = useLatest(host);
  const [start] = useState(saved && !saved.done ? saved.at : 0);
  const far = useRef(saved?.at ?? 0);
  const [read, setRead] = useState(saved?.done ? count : Math.floor(far.current * count));
  const [now, setNow] = useState(0);
  const [lifted, setLifted] = useState(false);
  const [panel, setPanel] = useState(false);
  const [straight] = useState(() => start > 0 && carrying(slug));
  const [offer, setOffer] = useState(!straight && start * count >= 0.35);
  const progress = useRef(new Animated.Value(0)).current;
  const done = !!saved?.done;
  /** Someone asked for this to count as not read, so reaching the end again leaves it alone. */
  const unread = useRef(false);
  const mark = (asRead: boolean) => { unread.current = !asRead; far.current = asRead ? 1 : 0; host.read(slug, asRead ? { at: 1, done: true } : { at: 0, done: false }); };

  /** A place is a section and how far through it, so it still fits after the text size changes. */
  const placeAt = useCallback((line: number) => {
    const from = text.current.y;
    let i = 0;
    while (i + 1 < count && line >= from + tops.current[i + 1]) i++;
    const begin = from + (tops.current[i] ?? 0), end = i + 1 < count ? from + tops.current[i + 1] : from + text.current.end;
    return { i, at: Math.max(0, Math.min(1, (i + Math.max(0, Math.min(1, (line - begin) / Math.max(1, end - begin)))) / count)) };
  }, [count]);
  const yFor = useCallback((at: number) => {
    const i = Math.min(count - 1, Math.floor(at * count)), part = at * count - i;
    const begin = tops.current[i] ?? 0, end = i + 1 < count ? tops.current[i + 1] ?? 0 : text.current.end;
    return text.current.y + begin + (end - begin) * part;
  }, [count]);
  const line = height * shape.line;
  const jump = useCallback((to: number, quick = calm) => scroll.current?.scrollTo({ y: Math.max(0, to), animated: !quick }), [calm]);
  const toSection = (i: number) => { setPanel(false); setOffer(false); jump(text.current.y + (tops.current[i] ?? 0) - (rail ? 0 : top + shape.strip)); };

  useEffect(() => {
    if (!straight) return;
    // Once before anything has moved, and once more when every part has its height.
    const timers = [30, 200].map(ms => setTimeout(() => { if (text.current.end) jump(yFor(start) - line, true); }, ms));
    return () => timers.forEach(clearTimeout);
  }, []);

  const keep = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const save = useCallback(() => {
    clearTimeout(keep.current);
    const was = latest.current.reading[slug];
    if (far.current > (was?.at ?? 0) + 0.004) latest.current.read(slug, { at: far.current });
  }, [latest, slug]);
  useEffect(() => save, [save]);
  const moved = ({ nativeEvent: { contentOffset, layoutMeasurement } }: NativeSyntheticEvent<NativeScrollEvent>) => {
    y.current = contentOffset.y;
    setLifted(contentOffset.y > (site ? 80 : 10));
    if (!text.current.end) return;
    const { i, at } = placeAt(contentOffset.y + line);
    const ended = contentOffset.y + layoutMeasurement.height * 0.86 >= text.current.y + text.current.end;
    setNow(ended ? count - 1 : i);
    // The line starts empty at the top of the page and is full when the last words are in view.
    progress.setValue(ended ? 1 : at * Math.min(1, contentOffset.y / 160));
    if (contentOffset.y > 40) far.current = Math.max(far.current, ended ? 1 : at);
    setRead(n => Math.max(n, Math.floor(far.current * count + 0.001)));
    if (offer && contentOffset.y > height * 0.9) setOffer(false);
    if (ended && contentOffset.y > 40 && !unread.current && !latest.current.reading[slug]?.done) latest.current.read(slug, { at: 1, done: true });
    clearTimeout(keep.current);
    keep.current = setTimeout(save, 500);
  };
  // Changing the text size keeps the same sentence under the reader's eyes.
  const wasSize = useRef(size);
  const eye = useRef(0);
  if (wasSize.current !== size) { eye.current = placeAt(y.current + line).at; }
  useEffect(() => {
    if (wasSize.current === size) return;
    wasSize.current = size;
    if (y.current < 60) return;
    const at = eye.current;
    const timers = [40, 160].map(ms => setTimeout(() => jump(yFor(at) - line, true), ms));
    return () => timers.forEach(clearTimeout);
  }, [size, jump, yFor, line]);

  const passages = useMemo(() => [`${article.title}. ${article.summary}`, ...sections.flatMap(s => [s.heading, ...s.paragraphs, ...(s.checklist ?? [])])], [article, sections]);
  const firstOf = useMemo(() => { let n = 1; return sections.map(s => { const at = n; n += 1 + s.paragraphs.length + (s.checklist?.length ?? 0); return at; }); }, [sections]);
  const voice = useReadAloud(passages);
  const listening = voice.at !== null;
  /** Where each passage starts inside its section, so the page can keep up with the voice. */
  const spots = useRef<Record<number, number>>({});
  const spot = (n: number) => ({ nativeEvent: { layout } }: LayoutChangeEvent) => { spots.current[n] = layout.y; };
  useEffect(() => {
    if (voice.at === null) return;
    const i = voice.at === 0 ? -1 : firstOf.filter(first => first <= voice.at!).length - 1;
    const list = i >= 0 ? firstOf[i] + 1 + sections[i].paragraphs.length : 0;
    const to = i < 0 ? 0 : text.current.y + (tops.current[i] ?? 0) + (spots.current[Math.min(voice.at, list)] ?? 0);
    if (to < y.current + top + shape.strip || to > y.current + height * 0.6) jump(to - height * 0.28);
  }, [voice.at]);
  const listen = () => { setPanel(false); if (listening) voice.stop(); else void voice.start(y.current < 80 ? 0 : firstOf[now]); };

  const big = rail ? 'hero' : site ? 'page' : 'lead';
  const arrival = useArrival(slug, big);
  const contents = <Contents sections={sections} read={read} now={now} go={toSection} />;
  const headline = <View style={[r.opening, site && r.siteOpening]}>
    <Animated.View ref={arrival.ref} style={[r.title, arrival.title]}><Title level={1} size={big}>{article.title}</Title></Animated.View>
    <Prose size={site ? 'wide' : 'lede'} soft lit={voice.at === 0}>{article.summary}</Prose>
    <View style={r.byline}>
      <Words as="small" bold soft>{article.minutes} min read. {day(article.published)}</Words>
      {!rail && <TextLink icon={listening ? 'stop' : 'sound'} label={listening ? 'Stop' : 'Listen'} onPress={listen} />}
    </View>
  </View>;
  const body = <View onLayout={({ nativeEvent: { layout } }) => { lay('inner', layout.y); text.current.end = layout.height; }} style={[r.text, site && r.sitePlain]}>
    {sections.map((s, i) => <View key={s.heading} style={[r.section, i === 0 && r.sectionFirst]} onLayout={({ nativeEvent: { layout } }) => { tops.current[i] = layout.y; }}>
      <View onLayout={spot(firstOf[i])}><Title level={2} size={site ? 'big' : 'section'} style={voice.at === firstOf[i] && [k.lit, { backgroundColor: skin.sunPale }]}>{s.heading}</Title></View>
      {s.paragraphs.map((p, n) => <View key={n} onLayout={spot(firstOf[i] + 1 + n)}><Prose lit={voice.at === firstOf[i] + 1 + n}>{p}</Prose></View>)}
      {s.checklist && <View onLayout={spot(firstOf[i] + 1 + s.paragraphs.length)}><Checklist slug={slug} items={s.checklist} lit={voice.at === null ? undefined : voice.at - firstOf[i] - 1 - s.paragraphs.length} /></View>}
    </View>)}
  </View>;
  const credit = credits[slug];
  const ending = <>
    <Finish done={done} ticks={saved?.ticks.length ?? 0} site={site} mark={mark} />
    <View style={[r.after, site && r.sitePlain]}>
      <Title level={2} size="small">Where this comes from</Title>
      {article.sources.map(s => <SourceLink key={s.url} url={s.url} title={s.title} about={s.publisher} />)}
      <Words as="small" soft>Written by {credit.author}. {reviews[credit.review]}</Words>
      {article.moves.length > 0 && <Credit />}
    </View>
  </>;
  const people = article.moves.flatMap(id => movementById[id] ?? []);
  const moves = people.length > 0 && <View style={[r.people, site && r.siteWide]}><Ground tone="deep"><People people={people} site={site} /></Ground></View>;
  const next = nextAfter(slug, s => !!host.reading[s]?.done);

  if (site) return <ScrollView ref={scroll} onScroll={moved} scrollEventThrottle={32} style={r.page} testID="article-site">
    <SiteHeader current="article" />
    {!rail && <Strip site lifted={lifted} count={count} now={now} progress={progress} listening={listening} listen={listen} open={panel} toggle={setPanel} contents={contents} />}
    <View style={r.siteBody} onLayout={({ nativeEvent: { layout } }) => lay('outer', layout.y)}>
      {rail && <View style={[r.siteRail, r.siteStay]}>
        <TextLink icon="back" label="All articles" onPress={() => nav.go({ screen: 'learn' })} />
        <View style={r.siteRailInset}>{contents}</View>
        <View style={r.siteRailLine}><Segments value={progress} count={count} on={skin.action} off={skin.line} /></View>
        <View style={r.siteTools}>
          <Button quiet icon={listening ? 'stop' : 'sound'} label={listening ? 'Stop' : 'Listen'} onPress={listen} />
          <View style={k.row}><Words as="small" soft>Text size</Words><TextSize /></View>
        </View>
      </View>}
      <Animated.View style={[r.siteText, !rail && r.siteCentred, { maxWidth: shape.measure * scale }, arrival.column]}>{headline}{body}{ending}</Animated.View>
    </View>
    {moves}
    <View style={r.siteNext}><Title level={2} size="big">Read next</Title>
      <View style={r.siteNextRow}>{next.slice(0, 3).map((item, i) => <View key={item.slug} style={i ? k.shrink : k.wide}><Open site item={item} size="item" delay={i * 60} /></View>)}</View></View>
  </ScrollView>;

  return <View style={r.page}>
    <ScrollView ref={scroll} onScroll={moved} scrollEventThrottle={32} showsVerticalScrollIndicator={false} contentContainerStyle={[r.foot, { paddingTop: top + shape.strip }]}>
      <Animated.View style={arrival.column} onLayout={({ nativeEvent: { layout } }) => lay('outer', layout.y)}>{headline}{body}{ending}</Animated.View>
      {moves}
      <View style={r.next}><View style={r.nextHead}><Words as="small" bold soft>Read next</Words></View>{next.slice(0, 1).map(item => <Open key={item.slug} item={item} />)}</View>
    </ScrollView>
    {offer && <Return heading={sections[Math.min(count - 1, Math.floor(start * count))].heading} go={() => { setOffer(false); jump(yFor(start) - line); }} close={() => setOffer(false)} />}
    <Strip top={top} lifted={lifted} back={nav.back} count={count} now={now} progress={progress} listening={listening} listen={listen} open={panel} toggle={setPanel} contents={contents} />
  </View>;
}

/** The title that was pressed travels to the top of its page and brings the text along. Everything is there to read from the start. */
function useArrival(slug: string, size: keyof typeof titles) {
  const calm = useCalm();
  const [from] = useState(() => calm ? null : arrive(slug));
  const [way, setWay] = useState(0);
  const value = useRef(new Animated.Value(from ? 0 : 1)).current;
  const ref = useRef<View>(null);
  useLayoutEffect(() => {
    if (!from) return;
    const box = (ref.current as unknown as { getBoundingClientRect?(): { y: number } } | null)?.getBoundingClientRect?.();
    if (box) setWay(Math.max(-240, Math.min(480, from.y - box.y)));
    const move = glideHome(value);
    move.start();
    return () => move.stop();
  }, [from, value]);
  return { ref,
    column: from && { transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [way, 0] }) }] },
    title: from && { transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [from.size / titles[size].size, 1] }) }] } };
}

/** People who show the movements that suit the page. They stand on the deep ground, as they do in the library. */
function People({ people, site }: { people: MovementItem[]; site: boolean }) {
  const calm = useCalm();
  return <View style={site ? r.siteWideRow : undefined}>
    <View style={site ? r.siteWideHead : r.peopleHead}><Title level={2} size={site ? 'big' : 'item'}>Movements to go with it</Title>
      {site && <Words soft>Open one to see each step and add it to a workout.</Words>}</View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={site && r.siteWidePeople} contentContainerStyle={r.peopleRow}>{people.map((item, i) => <Pinned key={item.id} delay={i * 80}>
      <PageLink to={{ screen: 'movement', id: item.id }} label={item.name} testID={'move-' + item.id} style={site ? r.sitePerson : r.person}>
        <View style={site ? r.sitePersonRoom : r.personRoom}><Mover item={item} playing={!calm} label="" /></View>
        <View style={r.personWords}><Words as="label" center>{item.name}</Words><Words as="small" soft center>{needs(item)}</Words></View>
      </PageLink>
    </Pinned>)}</ScrollView>
  </View>;
}

/** Offers the way back to where someone stopped. The page itself stays put until they say so. */
function Return({ heading, go, close }: { heading: string; go(): void; close(): void }) {
  const skin = useSkin();
  const { bottom } = useSafeAreaInsets();
  const value = useUnfold(true);
  return <Animated.View style={[r.back, { bottom: Math.max(bottom, 10) + 4 }, fold(value, 'bottom')]}>
    <View style={[r.backCard, { backgroundColor: skin.sun, shadowColor: skin.shade }]} testID="return">
      <Tap label={`Carry on from ${heading}`} onPress={go} style={k.shrink}><View><Words as="small" color={skin.ink}>Carry on from</Words><Words as="label" color={skin.ink}>{heading}</Words></View></Tap>
      <Round label="Start from the top instead" icon="close" size={20} color={skin.sun} onPress={close} />
    </View>
  </Animated.View>;
}
