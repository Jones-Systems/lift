import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, ScrollView, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { credits } from '../data/articles.generated';
import { movementById } from '../data/movements';
import { nextAfter, onShelf, type Shelved } from '../data/shelf';
import { Mover } from '../figure/Mover';
import { useHost, useLatest, useNav } from '../nav';
import { Button, Round } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { native, Pinned, Tap } from '../paper/motion';
import { familyShape } from '../paper/shapes';
import { useCalm, useSkin, Words } from '../theme';
import { Checklist, Contents, Finish, Prose, Strip, TextSizes } from './articleParts';
import { useReadAloud } from './articleVoice';
import { band, r, reading as shape } from './article.tokens';
import { Band, Cover } from './Learn';
import { arts } from './learnArt.tokens';
import { arrive } from './learnFlow';
import { PaperLink, Sheet, SourceLink, Title } from './learnParts';
import { Picture, Sprig, toneOf } from './learnPicture';
import { SiteHeader } from './learnSite';
import { k } from './learn.tokens';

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
  if (!article) return <View style={[r.page, r.center, r.words]}><Words center>That page isn’t here any more.</Words><Button label="See all articles" onPress={() => nav.go({ screen: 'learn' })} /></View>;
  return <Reader article={article} site={site} />;
}

function Reader({ article, site }: { article: Shelved; site: boolean }) {
  const nav = useNav();
  const host = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const { top } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { slug, sections } = article;
  const count = sections.length;
  const art = arts[article.art];
  const sheet = toneOf(skin, art.sheet), onSheet = skin[art.onSheet], onBase = skin[art.onBase];
  const leaf = art.onSheet === 'page' ? skin.papers.middle.sheet : skin.action;
  const size = host.prefs.textSize;
  // On a short phone with the largest text, the words need the room more than the pictures do.
  const tight = !site && size === 2 && height < 720;
  const rail = site && width >= shape.wide;

  const scroll = useRef<ScrollView>(null);
  const tops = useRef<number[]>([]);
  const text = useRef({ y: 0, end: 0 });
  const y = useRef(0);
  const saved = host.reading[slug];
  const latest = useLatest(host);
  const [start] = useState(saved && !saved.done ? saved.at : 0);
  const far = useRef(saved?.at ?? 0);
  const [read, setRead] = useState(saved?.done ? count : Math.floor(far.current * count));
  const [now, setNow] = useState(0);
  const [lifted, setLifted] = useState(false);
  const [past, setPast] = useState(false);
  const [panel, setPanel] = useState<'contents' | 'text' | null>(null);
  const [offer, setOffer] = useState(start * count >= 0.35);
  const done = !!saved?.done;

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
  const toSection = (i: number) => { setPanel(null); setOffer(false); jump(text.current.y + (tops.current[i] ?? 0) - (site ? 70 : top + shape.strip) - 4); };

  const keep = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const save = useCallback(() => {
    clearTimeout(keep.current);
    const was = latest.current.reading[slug];
    if (far.current > (was?.at ?? 0) + 0.004) latest.current.read(slug, { at: far.current });
  }, [latest, slug]);
  useEffect(() => save, [save]);
  const moved = ({ nativeEvent: { contentOffset, layoutMeasurement } }: NativeSyntheticEvent<NativeScrollEvent>) => {
    y.current = contentOffset.y;
    setLifted(contentOffset.y > 24);
    setPast(contentOffset.y > text.current.y);
    if (!text.current.end) return;
    const { i, at } = placeAt(contentOffset.y + line);
    setNow(i);
    const ended = contentOffset.y + layoutMeasurement.height * 0.86 >= text.current.y + text.current.end;
    if (contentOffset.y > 40) far.current = Math.max(far.current, ended ? 1 : at);
    setRead(n => Math.max(n, Math.floor(far.current * count + 0.001)));
    if (offer && contentOffset.y > height * 0.9) setOffer(false);
    if (ended && contentOffset.y > 40 && !latest.current.reading[slug]?.done) latest.current.read(slug, { at: 1, done: true });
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
  const listen = () => { setPanel(null); if (voice.at === null) void voice.start(y.current < 80 ? 0 : firstOf[now]); else voice.stop(); };

  const contents = <Contents sections={sections} read={read} now={now} go={toSection} leaf={skin.action} />;
  const body = <View onLayout={({ nativeEvent: { layout } }) => { if (!site) text.current.y = layout.y; text.current.end = layout.height; }} style={[r.text, site && r.siteText, site && !rail && r.siteCentred]}>
    {sections.map((s, i) => <View key={s.heading} style={r.section} onLayout={({ nativeEvent: { layout } }) => { tops.current[i] = layout.y; }}>
      <View style={r.heading}>
        <Title level={2} size="section" style={k.shrink}>{s.heading}</Title>
        {!tight && <Sprig index={i} color={toneOf(skin, art.mark)} style={r.piece} />}
      </View>
      {s.paragraphs.map((p, n) => <Prose key={n} lit={voice.at === firstOf[i] + 1 + n}>{p}</Prose>)}
      {s.checklist && <Checklist slug={slug} items={s.checklist} color={skin.papers.back.pale} />}
    </View>)}
  </View>;
  const credit = credits[slug];
  const sources = <View style={r.after}>
    <Title level={2} size="cover">Where this comes from</Title>
    {article.sources.map(s => <SourceLink key={s.url} url={s.url} title={s.title} about={s.publisher} />)}
    <Words as="small" soft>Written by {credit.author}. {day(article.published)}. {reviews[credit.review]}</Words>
  </View>;
  const people = article.moves.flatMap(id => movementById[id] ?? []);
  const moves = people.length > 0 && <View style={r.after}>
    <Title level={2} size="cover">Movements to go with it</Title>
    <View style={r.people}>{people.map((item, i) => <Pinned key={item.id} delay={i * 70} style={k.shrink}>
      <PaperLink to={{ screen: 'movement', id: item.id }} label={item.name} testID={'move-' + item.id}>
        <View style={r.person}><Cutout shape={familyShape[item.family]} color={skin.papers[item.family].sheet} style={r.personPaper} turn={i * 5 - 5} /><Mover item={item} playing={!calm} label="" /></View>
        <Words as="label" center>{item.name}</Words>
      </PaperLink>
    </Pinned>)}</View>
  </View>;
  const next = nextAfter(slug, s => !!host.reading[s]?.done);
  const aloud = <Button quiet icon={voice.at === null ? 'sound' : 'stop'} label={voice.at === null ? 'Read aloud' : 'Stop'} onPress={listen} />;
  const end = <>
    <Finish done={done} ticks={saved?.ticks.length ?? 0} />
    {sources}
    {moves}
  </>;

  if (site) return <ScrollView ref={scroll} onScroll={moved} scrollEventThrottle={32} style={[r.page, { backgroundColor: skin.page }]} testID="article-site">
    <SiteHeader current="article" />
    <View>
      <View style={[k.fill, { backgroundColor: sheet }]} />
      <Sheet shape="shelfEdge" color={sheet} style={r.siteEdge} />
      <View style={r.siteOpening}>
        <View style={r.siteWords}>
          <Title level={1} size={rail ? 'hero' : 'page'} color={onSheet}>{article.title}</Title>
          <Prose lede="open" color={onSheet}>{article.summary}</Prose>
          <Words as="small" bold color={onSheet}>{article.minutes} min read. {day(article.published)}</Words>
        </View>
        <View style={r.siteArt}><Picture name={article.art} style={{ height: rail ? band.site : band.siteSmall, width: (rail ? band.site : band.siteSmall) * band.ratio }} /></View>
      </View>
    </View>
    {!rail && <><View style={r.siteGap} /><Strip site paper={past ? skin.quiet : skin.page} ink={skin.ink} leaf={skin.action} lifted={past} count={count} read={read} now={now} listening={voice.at !== null} listen={listen}
      panel={panel} open={setPanel} contents={contents} sizes={<TextSizes />} /></>}
    <View style={r.siteBody} onLayout={({ nativeEvent: { layout } }) => { text.current.y = layout.y; }}>
      {rail && <View style={[r.siteRail, r.siteStay]}>{contents}<TextSizes onPage />{aloud}</View>}
      {body}
    </View>
    <View style={[r.siteBody]}>{rail && <View style={r.siteRail} />}<View style={[r.siteText, !rail && r.siteCentred]}>{end}</View></View>
    <View style={r.siteNext}><Title level={2} size="section">Read next</Title>
      <View style={k.pair}>{next.slice(0, 3).map((item, i) => <View key={item.slug} style={[k.shrink, i === 1 && k.low]}><Cover item={item} tilt={i % 2 ? -2.5 : 2.5} size="cover" /></View>)}</View></View>
  </ScrollView>;

  const room = Math.min(band.most, Math.max(band.least, height * band.share));
  const high = tight ? room * 0.55 : room;
  return <View style={[r.page, { backgroundColor: skin.page }]}>
    <ScrollView ref={scroll} onScroll={moved} scrollEventThrottle={32} showsVerticalScrollIndicator={false} contentContainerStyle={r.foot}>
      <Opening slug={slug} width={Math.min(width, 430)}>
        <View style={[r.bandPaper, { backgroundColor: sheet }]} />
        <View style={[r.bandArt, { paddingTop: top + shape.strip }]}>
          <Picture name={article.art} style={{ height: high, width: high * band.ratio, marginBottom: -high * band.sink }} />
        </View>
        <View style={[r.words, tight && r.tight]}>
          <Sheet shape="opening" color={toneOf(skin, art.base)} style={r.groundUp} />
          <Title level={1} size="lead" color={onBase}>{article.title}</Title>
          <Prose lede={tight ? 'tight' : 'open'} color={onBase}>{article.summary}</Prose>
          <Words as="small" bold color={onBase}>{article.minutes} min read</Words>
        </View>
      </Opening>
      {body}
      {end}
      <View style={r.next}><Title level={2} size="cover">Read next</Title>{next.slice(0, 1).map(item => <Band key={item.slug} item={item} />)}</View>
    </ScrollView>
    {offer && <Return heading={sections[Math.min(count - 1, Math.floor(start * count))].heading} go={() => { setOffer(false); jump(yFor(start) - line); }} close={() => setOffer(false)} />}
    <Strip top={top} paper={sheet} ink={onSheet} leaf={leaf} lifted={lifted} back={nav.back} count={count} read={read} now={now} listening={voice.at !== null} listen={listen}
      panel={panel} open={setPanel} contents={contents} sizes={<TextSizes />} />
  </View>;
}

/** The cover that was pressed grows into the top of the page. The words below are in place from the start. */
function Opening({ slug, width, children }: { slug: string; width: number; children: React.ReactNode }) {
  const calm = useCalm();
  const [from] = useState(() => calm ? null : arrive(slug));
  const grow = useRef(new Animated.Value(from ? 0 : 1)).current;
  const ref = useRef<View>(null);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!from) return;
    // The phone may sit in the middle of a wider window.
    if (Platform.OS === 'web') setLeft(Math.max(0, (window.innerWidth - width) / 2));
    const open = Animated.spring(grow, { toValue: 1, stiffness: 190, damping: 22, mass: 0.9, useNativeDriver: native, isInteraction: false });
    open.start();
    return () => open.stop();
  }, [from, grow, width]);
  if (!from) return <View style={r.opening}>{children}</View>;
  const small = from.w / width;
  return <Animated.View ref={ref} style={[r.opening, { transformOrigin: 'top left', transform: [
    { translateX: grow.interpolate({ inputRange: [0, 1], outputRange: [from.x - left, 0] }) },
    { translateY: grow.interpolate({ inputRange: [0, 1], outputRange: [from.y, 0] }) },
    { scale: grow.interpolate({ inputRange: [0, 1], outputRange: [small, 1], extrapolateRight: 'clamp' }) }] }]}>{children}</Animated.View>;
}

/** Offers the way back to where someone stopped. The page itself stays put until they say so. */
function Return({ heading, go, close }: { heading: string; go(): void; close(): void }) {
  const skin = useSkin();
  const { bottom } = useSafeAreaInsets();
  return <View style={[r.tab, { bottom: Math.max(bottom, 10) + 4 }]}><Pinned tilt={2}>
    <View style={r.tabInner} testID="return">
      <Sheet shape="strip" color={skin.sun} />
      <Tap label={`Carry on from ${heading}`} onPress={go} style={k.shrink}><View><Words as="small" color={skin.ink}>Carry on from</Words><Words as="label" color={skin.ink}>{heading}</Words></View></Tap>
      <Round label="Start from the top instead" icon="close" size={20} color={skin.sun} onPress={close} />
    </View>
  </Pinned></View>;
}
