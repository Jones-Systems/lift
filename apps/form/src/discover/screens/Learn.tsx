import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { care, isUrgent, mentionsPain } from '../data/care';
import { quickReads } from '../data/quick';
import { shelf, topics, type Shelved, type Topic } from '../data/shelf';
import { useHost, useNav } from '../nav';
import { Choice } from '../paper/Choice';
import { Chip, Round, TextLink } from '../paper/controls';
import { Icon } from '../paper/Icon';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { type } from '../theme.tokens';
import { Lead, linkLabel, Open, placeIn, Shelf } from './learnList';
import { QuickReads } from './learnNotes';
import { Along, Meta, PageLink, Title } from './learnParts';
import { SiteHeader } from './learnSite';
import { k } from './learn.tokens';

type Filter = Topic | 'all' | 'quick';
const filters: { id: Filter; label: string }[] = [{ id: 'all', label: 'All' }, ...topics, { id: 'quick', label: 'Quick reads' }];

const split = (query: string) => query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
const atStart = (word: string) => `(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${word.length < 4 ? 's?(?![\\p{L}\\p{N}])' : ''}`;
type Hit = { item: Shelved; line: string };
/** Finds words in titles, summaries and the articles themselves, and shows the sentence they are in. */
function search(query: string): { hits: Hit[]; notes: number[] } {
  const words = split(query);
  if (!words.length) return { hits: [], notes: [] };
  // Words match from their start, and a very short one only whole, so "set" does not find "setting".
  const looks = words.map(w => new RegExp(atStart(w), 'iu'));
  const all = (text: string) => looks.every(look => look.test(text));
  const hits = shelf.flatMap((item): Hit[] => {
    if (all(item.title + ' ' + item.label)) return [{ item, line: item.summary }];
    const sentences = [item.summary, ...item.sections.flatMap(s => [s.heading, ...s.paragraphs.flatMap(p => p.match(/[^.?!]+[.?!]*/g) ?? []), ...(s.checklist ?? [])])];
    const line = sentences.find(all) ?? (all(sentences.join(' ')) ? sentences.find(text => looks.some(look => look.test(text))) : undefined);
    return line ? [{ item, line: line.trim() }] : [];
  });
  return { hits, notes: quickReads.flatMap((q, i) => all(q.title + ' ' + q.insight + ' ' + q.context) ? [i] : []) };
}
/** The sentence a word was found in, with the word itself in bold. */
function Found({ line, query }: { line: string; query: string }) {
  const skin = useSkin();
  const words = split(query).map(atStart);
  const parts = words.length ? line.split(new RegExp(`(${words.join('|')})`, 'giu')) : [line];
  return <Words soft lines={4}>{parts.map((part, i) => i % 2 ? <Text key={i} style={{ color: skin.ink, fontFamily: skin.bold }}>{part}</Text> : part)}</Words>;
}
const tries = ['calendar', 'questions', 'access', 'clinician'];
function Results({ query, change, notes: openNotes, site }: { query: string; change(text: string): void; notes(): void; site?: boolean }) {
  const nav = useNav();
  const { reading } = useHost();
  const { hits, notes } = useMemo(() => search(query), [query]);
  const count = hits.length + notes.length;
  if (mentionsPain(query)) return <View style={[k.results, site && k.siteResults]}>
    <View style={k.none}><Title level={2} size="item">{isUrgent(query) ? 'If you feel unwell' : 'If something hurts'}</Title><Words live>{care(query)}</Words></View>
    <TextLink icon="coach" label="Ask the coach" onPress={() => nav.open({ kind: 'coach', about: query.trim() })} />
    {!isUrgent(query) && <TextLink icon="learn" label="Returning after an injury" onPress={openNotes} />}
  </View>;
  if (!count) return <View style={[k.results, site && k.siteResults]}>
    <View style={k.none}><Title level={2} size="item">No article mentions “{query.trim()}”</Title>
      <Words soft live>Try one word on its own. These all lead somewhere.</Words></View>
    <View style={k.wrap}>{tries.map(word => <Chip key={word} label={word} selected={false} onPress={() => change(word)} />)}</View>
    <TextLink icon="coach" label="Ask the coach instead" onPress={() => nav.open({ kind: 'coach', about: query.trim() })} />
  </View>;
  return <View style={[k.results, site && k.siteResults]}>
    <Words as="small" bold soft live>{count === 1 ? 'One match' : `${count} matches`}</Words>
    {hits.map(({ item, line }) => <PageLink key={item.slug} to={{ screen: 'article', id: item.slug }} label={linkLabel(item, reading[item.slug]?.done)} testID={'hit-' + item.slug}>
      <View style={k.hit}><Title level={2} size="item">{item.title}</Title><Found line={line} query={query} />
        <Meta minutes={item.minutes} at={placeIn(item, reading)} done={reading[item.slug]?.done} /></View>
    </PageLink>)}
    {notes.length > 0 && <TextLink icon="learn" label={notes.length === 1 ? `Quick read: ${quickReads[notes[0]].title}` : `${notes.length} quick reads mention this`} onPress={openNotes} />}
  </View>;
}

function Field({ query, change, close, site }: { query: string; change(text: string): void; close?(): void; site?: boolean }) {
  const skin = useSkin();
  const scale = useTextScale();
  const [focused, setFocused] = useState(false);
  return <View style={[k.field, site && k.siteSearch, { backgroundColor: skin.surface, borderColor: focused ? skin.action : skin.surface }]}>
    <Icon name="search" color={skin.soft} size={21} />
    <TextInput value={query} onChangeText={change} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} autoFocus={!site} accessibilityLabel="Search the articles" placeholder="Search the articles" placeholderTextColor={skin.soft}
      autoCorrect={false} returnKeyType="search" style={[k.input, { color: skin.ink, fontFamily: skin.book, fontSize: type.body.size * scale }]} />
    {(close || !!query) && <Round label={close ? 'Close search' : 'Clear search'} icon="close" size={20} color={skin.surface} onPress={close ?? (() => change(''))} />}
  </View>;
}

export function Learn({ site }: { site: boolean }) {
  const nav = useNav();
  const { reading } = useHost();
  const calm = useCalm();
  const scale = useTextScale();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useState<Filter>(nav.route.id === 'quick' ? 'quick' : 'all');
  // Sent here for one note, that one is open.
  const [note, setNote] = useState(() => Math.max(0, quickReads.findIndex(q => q.title === nav.route.note)));
  const [side, setSide] = useState(0);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const place = (id: Filter) => filters.findIndex(f => f.id === id);
  const choose = (next: Filter) => {
    if (next === filter) return;
    setSide(place(next) - place(filter));
    setFilter(next);
    scroll.current?.scrollTo({ y: 0, animated: !calm });
  };
  // The chosen topic stays in view in its own row.
  const row = useRef<ScrollView>(null);
  useEffect(() => {
    const timer = setTimeout(() => { if (place(filter) > 2) row.current?.scrollToEnd({ animated: !calm }); else if (place(filter) < 2) row.current?.scrollTo({ x: 0, animated: !calm }); }, 60);
    return () => clearTimeout(timer);
  }, [filter]);
  const pool = filter === 'all' || filter === 'quick' ? shelf : shelf.filter(a => a.topic === filter);
  const begun = pool.filter(a => placeIn(a, reading)).sort((a, b) => reading[b.slug].at - reading[a.slug].at)[0];
  const lead = begun ?? pool.find(a => !reading[a.slug]?.done) ?? pool[0];
  // Finished ones move to the end, still easy to find again.
  const rest = pool.filter(a => a !== lead).sort((a, b) => Number(!!reading[a.slug]?.done) - Number(!!reading[b.slug]?.done));
  const kicker = begun ? 'Continue reading' : reading[lead.slug]?.done ? 'Read again' : 'Start here';
  const topicChoice = <Choice label="Topics" options={filters} value={filter} onChange={choose} style={k.topicRow} />;
  const found = query.trim() ? <Results site={site} query={query} change={setQuery} notes={() => { if (mentionsPain(query)) setNote(quickReads.findIndex(q => q.title === 'Returning after an injury')); setQuery(''); setSearching(false); choose('quick'); }} /> : null;

  if (site) {
    const small = width < 1000;
    return <ScrollView ref={scroll} style={k.page} testID="learn-site">
      <SiteHeader current="learn" />
      <View style={k.siteBody}>
        <View style={k.siteIntro}>
          <View style={k.siteIntroWords}><Title level={1} size="page">Learning center</Title><Words soft>Short, plain guides for fitting movement into real life.</Words></View>
          <Field site query={query} change={setQuery} />
        </View>
        {found ?? <>
          {topicChoice}
          <Along key={filter} from={side}><View style={k.siteStack}>
            {filter !== 'quick' && <>
              <View style={[k.siteTop, small && k.stack]}>
                <Lead site alone={small || !rest.length} item={lead} kicker={kicker} />
                {rest.length > 0 && <View style={[k.siteAside, small && k.siteAsideWide]}>{rest.slice(0, 2).map((item, i) => <View key={item.slug} style={small && k.shrink}><Open site item={item} size={i ? 'item' : 'big'} delay={60 + i * 60} /></View>)}</View>}
              </View>
              {rest.length > 2 && <View style={k.siteRow}>{rest.slice(2, small ? 4 : 6).map((item, i) => <View key={item.slug} style={i % 3 === 0 ? k.wide : k.narrow}><Open site item={item} size="item" delay={i * 60} /></View>)}</View>}
              {small && rest.length > 4 && <View style={k.siteRow}>{rest.slice(4).map((item, i) => <View key={item.slug} style={i ? k.wide : k.narrow}><Open site item={item} size="item" delay={i * 60} /></View>)}</View>}
              {!small && rest.length > 6 && <View style={k.siteRow}>{rest.slice(6).map(item => <View key={item.slug} style={k.shrink}><Open site item={item} size="item" /></View>)}</View>}
            </>}
            {(filter === 'all' || filter === 'quick') && <QuickReads site first={filter === 'quick' ? note : null} />}
          </View></Along>
        </>}
      </View>
    </ScrollView>;
  }
  return <ScrollView ref={scroll} style={k.page} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
    contentContainerStyle={[k.scroll, { paddingTop: Math.max(top, 12) }]}>
    <View style={k.head}>
      {searching ? <Along from={1} key="field" style={k.shrink}><Field query={query} change={setQuery} close={() => { setQuery(''); setSearching(false); }} /></Along> : <>
        <Round label="Back" icon="back" onPress={nav.back} />
        <Title level={1} size={scale > 1.2 || width < 380 ? 'big' : 'lead'} style={k.shrink}>Learning center</Title>
        <Round label="Search the articles" icon="search" onPress={() => setSearching(true)} />
      </>}
    </View>
    {found ?? <>
      {filter !== 'quick' && <Lead key={lead.slug} item={lead} kicker={kicker} />}
      <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} style={k.topicBand} contentContainerStyle={k.topics}>{topicChoice}</ScrollView>
      <Along key={filter} from={side}>
        {filter === 'quick' ? <QuickReads only first={note} /> : <Shelf items={rest} />}
        {filter === 'all' && <QuickReads />}
      </Along>
    </>}
  </ScrollView>;
}
