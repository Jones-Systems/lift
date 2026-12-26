import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { quickReads } from '../data/quick';
import { shelf, topics, type Shelved, type Topic } from '../data/shelf';
import { useHost, useNav } from '../nav';
import { Chip, Round } from '../paper/controls';
import { Icon } from '../paper/Icon';
import { Pinned } from '../paper/motion';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { type } from '../theme.tokens';
import { arts } from './learnArt.tokens';
import { leaveFrom } from './learnFlow';
import { QuickReads } from './learnNotes';
import { Done, PaperLink, Sheet, Title, Vine } from './learnParts';
import { Picture, toneOf } from './learnPicture';
import { SiteHeader } from './learnSite';
import { cover, k, mark, titles } from './learn.tokens';

type Filter = Topic | 'all' | 'quick';

/** Minutes, or how far someone got. Never a score. */
function Meta({ item, ink }: { item: Shelved; ink?: string }) {
  const { reading } = useHost();
  const skin = useSkin();
  const now = reading[item.slug];
  const count = item.sections.length, read = now ? Math.floor(now.at * count) : 0;
  const color = ink ?? skin.soft;
  return <View style={k.meta}>
    <Words as="small" bold color={color}>{now?.done ? 'Read' : `${item.minutes} min read`}</Words>
    {!!now && !now.done && read > 0 && <View style={k.smallVine}><Vine count={count} read={read} stem={color} leaf={ink ?? skin.action} bud={color} /></View>}
  </View>;
}
/** Notes where the cover is as it is pressed, so the article can open out of it. */
function useCover(slug: string) {
  const ref = useRef<View>(null);
  const leave = () => {
    const box = (ref.current as unknown as { getBoundingClientRect?(): { x: number; y: number; width: number } } | null)?.getBoundingClientRect?.();
    if (box?.width) leaveFrom(slug, { x: box.x, y: box.y, w: box.width });
  };
  return { ref, leave };
}
const linkLabel = (item: Shelved, done?: boolean) => `${item.title}. ${done ? 'You’ve read this one' : item.minutes + ' minute read'}`;

/** The one to read now: a whole cover, with its title on the ground the picture stands on. */
function Lead({ item, kicker, height, size, site }: { item: Shelved; kicker: string; height: number; size: keyof typeof titles; site?: boolean }) {
  const skin = useSkin();
  const { reading } = useHost();
  const art = arts[item.art];
  const ink = skin[art.onBase];
  const { ref, leave } = useCover(item.slug);
  return <Pinned tilt={2} style={site ? undefined : k.lead}>
    <PaperLink to={{ screen: 'article', id: item.slug }} before={leave} label={`${kicker}. ${linkLabel(item, reading[item.slug]?.done)}`} testID="lead">
      <View ref={ref}>
        <View style={[k.slip]}><Sheet shape="strip" color={skin.action} /><Words as="small" bold color={skin.onAction}>{kicker}</Words></View>
        <View style={[k.art, { height }]}>
          <Sheet shape="top" color={toneOf(skin, art.sheet)} style={k.topSheet} />
          <Picture name={item.art} style={{ height, width: height * cover.ratio, marginBottom: -height * cover.sink }} />
        </View>
        <View style={k.leadWords}>
          <Sheet shape="base" color={toneOf(skin, art.base)} style={{ top: -height * 0.1 }} />
          <Title level={2} size={size} color={ink}>{item.title}</Title>
          {site && <Words color={ink}>{item.summary}</Words>}
          <Meta item={item} ink={ink} />
        </View>
      </View>
    </PaperLink>
  </Pinned>;
}
/** A picture with its title underneath. */
export function Cover({ item, tilt = 3, delay = 0, size = 'small' }: { item: Shelved; tilt?: number; delay?: number; size?: keyof typeof titles }) {
  const skin = useSkin();
  const { reading } = useHost();
  const done = reading[item.slug]?.done;
  const { ref, leave } = useCover(item.slug);
  return <Pinned tilt={tilt} delay={delay}>
    <PaperLink to={{ screen: 'article', id: item.slug }} before={leave} label={linkLabel(item, done)} testID={'cover-' + item.slug}>
      <View ref={ref} style={k.cover}>
        <Picture name={item.art} sheet style={k.picture} />
        {done && <View style={k.mark}><Done size={mark.small} paper={skin.page} ink={skin.action} /></View>}
        <View style={k.coverWords}><Title level={3} size={size}>{item.title}</Title><Meta item={item} /></View>
      </View>
    </PaperLink>
  </Pinned>;
}
/** A long strip of paper: picture on one side, title on the other. */
export function Band({ item, flip, size = 'cover' }: { item: Shelved; flip?: boolean; size?: keyof typeof titles }) {
  const skin = useSkin();
  const { reading } = useHost();
  const done = reading[item.slug]?.done;
  const art = arts[item.art], ink = skin[art.onSheet];
  const { ref, leave } = useCover(item.slug);
  const picture = <Picture name={item.art} style={k.bandArt} />;
  return <Pinned tilt={flip ? -1.6 : 1.6}>
    <PaperLink to={{ screen: 'article', id: item.slug }} before={leave} label={linkLabel(item, done)} testID={'cover-' + item.slug}>
      <View ref={ref} style={k.band}>
        <Sheet shape="band" color={toneOf(skin, art.sheet)} />
        {flip && picture}
        <View style={[k.bandWords, flip ? k.bandRight : k.bandLeft]}>
          <Title level={3} size={size} color={ink}>{item.title}</Title>
          <Meta item={item} ink={ink} />
        </View>
        {!flip && picture}
        {done && <View style={k.mark}><Done size={mark.small} paper={skin.page} ink={skin.action} /></View>}
      </View>
    </PaperLink>
  </Pinned>;
}
const inTwos = (items: Shelved[]) => Array.from({ length: Math.ceil(items.length / 2) }, (_, i) => items.slice(i * 2, i * 2 + 2));
/** Two covers of different sizes, then a long strip, so the board never falls into even rows. */
function Board({ items }: { items: Shelved[] }) {
  const rows: Shelved[][] = [];
  for (let i = 0; i < items.length;) {
    const two = rows.length % 2 === 0 && i + 1 < items.length;
    rows.push(items.slice(i, i + (two ? 2 : 1)));
    i += two ? 2 : 1;
  }
  return <View style={k.board}>{rows.map((row, r) => {
    const left = r % 4 === 0;
    return row.length === 2 ? <View key={row[0].slug} style={k.pair}>
      <View style={left ? k.wide : k.narrow}><Cover item={row[0]} /></View>
      <View style={[left ? k.narrow : k.wide, k.low]}><Cover item={row[1]} tilt={-3} delay={90} /></View>
    </View> : <Band key={row[0].slug} item={row[0]} flip={r % 4 === 3} />;
  })}</View>;
}

type Hit = { item: Shelved; line: string };
/** Finds words in titles, summaries and the articles themselves, and shows the sentence they are in. */
function search(query: string): { hits: Hit[]; notes: number[] } {
  const words = query.toLowerCase().split(/\s+/).filter(w => w.length > 1);
  if (!words.length) return { hits: [], notes: [] };
  const all = (text: string) => words.every(w => text.toLowerCase().includes(w));
  const hits = shelf.flatMap((item): Hit[] => {
    if (all(item.title + ' ' + item.label)) return [{ item, line: item.summary }];
    const sentences = [item.summary, ...item.sections.flatMap(s => [s.heading, ...s.paragraphs.flatMap(p => p.match(/[^.?!]+[.?!]*/g) ?? []), ...(s.checklist ?? [])])];
    const line = sentences.find(all);
    return line ? [{ item, line: line.trim() }] : [];
  });
  return { hits, notes: quickReads.flatMap((q, i) => all(q.title + ' ' + q.insight + ' ' + q.context) ? [i] : []) };
}
function Results({ query, clear }: { query: string; clear(note: boolean): void }) {
  const { hits, notes } = useMemo(() => search(query), [query]);
  return <View style={k.results}>
    <Words as="small" soft live>{hits.length + notes.length === 0 ? 'No articles use those words. Try a single word, such as “calendar”.' : `${hits.length + notes.length} to read`}</Words>
    {hits.map(({ item, line }) => <PaperLink key={item.slug} to={{ screen: 'article', id: item.slug }} label={linkLabel(item)} testID={'hit-' + item.slug}>
      <View style={k.hit}><Picture name={item.art} sheet style={k.hitArt} /><View style={k.shrink}><Words as="label">{item.title}</Words><Words as="small" soft lines={3}>{line}</Words></View></View>
    </PaperLink>)}
    {notes.length > 0 && <Chip label={notes.length === 1 ? quickReads[notes[0]].title : `${notes.length} quick reads mention this`} selected={false} onPress={() => clear(true)} />}
  </View>;
}

function Field({ query, change, close, site }: { query: string; change(text: string): void; close?(): void; site?: boolean }) {
  const skin = useSkin();
  const scale = useTextScale();
  const [focused, setFocused] = useState(false);
  return <View style={[k.field, site && k.siteSearch, { backgroundColor: skin.quiet, borderColor: focused ? skin.action : skin.quiet }]}>
    <Icon name="search" color={skin.soft} size={21} />
    <TextInput value={query} onChangeText={change} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} autoFocus={!site} accessibilityLabel="Search the articles" placeholder="Search the articles" placeholderTextColor={skin.soft}
      autoCorrect={false} returnKeyType="search" style={[k.input, { color: skin.ink, fontFamily: skin.book, fontSize: type.body.size * scale }]} />
    {(close || !!query) && <Round label="Close search" icon="close" size={20} onPress={close ?? (() => change(''))} />}
  </View>;
}

export function Learn({ site }: { site: boolean }) {
  const nav = useNav();
  const { reading } = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const { top } = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const [filter, setFilter] = useState<Filter>(nav.route.id === 'quick' ? 'quick' : 'all');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const choose = (next: Filter) => { setFilter(next); scroll.current?.scrollTo({ y: 0, animated: !calm }); };
  const pool = filter === 'all' || filter === 'quick' ? shelf : shelf.filter(a => a.topic === filter);
  const begun = pool.filter(a => reading[a.slug] && !reading[a.slug].done && reading[a.slug].at * a.sections.length >= 1).sort((a, b) => reading[b.slug].at - reading[a.slug].at)[0];
  // Settled once per visit, so the board doesn't rearrange itself behind an open article.
  const lead = begun ?? pool.find(a => !reading[a.slug]?.done) ?? pool[0];
  const rest = pool.filter(a => a !== lead);
  const kicker = begun ? 'Carry on reading' : reading[lead.slug]?.done ? 'Read again' : filter === 'all' ? 'A good place to start' : 'Start here';
  const chips = <>
    <Chip label="All" selected={filter === 'all'} onPress={() => choose('all')} />
    <Chip label="Quick reads" selected={filter === 'quick'} onPress={() => choose('quick')} />
    {topics.map(t => <Chip key={t.id} label={t.label} selected={filter === t.id} onPress={() => choose(t.id)} />)}
  </>;
  const found = query.trim() ? <Results query={query} clear={note => { setQuery(''); setSearching(false); if (note) choose('quick'); }} /> : null;

  if (site) {
    const small = width < 1000;
    return <ScrollView ref={scroll} style={[k.page, { backgroundColor: skin.page }]} testID="learn-site">
      <SiteHeader current="learn" />
      <View style={k.siteBody}>
        <View style={k.siteIntro}>
          <View style={k.shrink}><Title level={1} size="hero">Learn</Title><Words soft>Short, plain guides for fitting movement into real life.</Words></View>
          <Field site query={query} change={setQuery} />
        </View>
        {found ?? <>
          <View accessibilityRole="toolbar" accessibilityLabel="Topics" style={k.row}>{chips}</View>
          {filter === 'quick' ? <QuickReads spread across={small ? 2 : 3} /> : <>
            <View style={k.siteTop}>
              <View style={k.siteLead}><Lead site item={lead} kicker={kicker} height={small ? cover.siteSmall : cover.site} size="page" /></View>
              {rest.length > 0 && <View style={k.siteAside}>{rest.slice(0, 2).map((item, i) => <Cover key={item.slug} item={item} tilt={i ? -2.5 : 2.5} delay={80 + i * 70} size="cover" />)}</View>}
            </View>
            {inTwos(rest.slice(2)).map((row, r) => <View key={row[0].slug} style={k.siteRow}>{row.map((item, i) => row.length === 1 || (r + i) % 2
              ? <View key={item.slug} style={k.siteMore}><Band item={item} flip={i === 0} size={small ? 'cover' : 'section'} /></View>
              : <View key={item.slug} style={k.siteLess}><Cover item={item} tilt={i ? -2.5 : 2.5} size="cover" /></View>)}</View>)}
            {filter === 'all' && <QuickReads spread across={small ? 2 : 5} />}
          </>}
        </>}
      </View>
    </ScrollView>;
  }
  const art = Math.min(cover.most, Math.max(cover.least, height * cover.share));
  return <ScrollView ref={scroll} onScroll={({ nativeEvent }) => nav.scrolled(nativeEvent)} scrollEventThrottle={48} style={[k.page, { backgroundColor: skin.page }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
    contentContainerStyle={[k.scroll, { paddingTop: Math.max(top, 14) }]}>
    <View style={k.head}>
      {searching ? <Field query={query} change={setQuery} close={() => { setQuery(''); setSearching(false); }} /> : <>
        <Round label="Back" icon="back" onPress={nav.back} />
        <Title level={1} size="page" style={k.shrink}>Learn</Title>
        <Round label="Search the articles" icon="search" onPress={() => setSearching(true)} />
      </>}
    </View>
    {found ?? <>
      {filter !== 'quick' && <Lead key={lead.slug} item={lead} kicker={kicker} height={art} size="lead" />}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={k.chipBand} contentContainerStyle={k.chips}>{chips}</ScrollView>
      {filter === 'quick' ? <QuickReads spread first={0} /> : <Board key={filter} items={rest} />}
      {filter === 'all' && <QuickReads spread={false} />}
    </>}
  </ScrollView>;
}
