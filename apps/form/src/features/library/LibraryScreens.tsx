// Published articles: the way in on Today, the list, and the reader. Articles are public, so nothing here belongs to an account.
// Wording follows the website's reader (apps/form-website/live/browser/library/reader.mjs).
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import { createLibraryClient, type LibraryArticle, type LibraryBlock, type LibraryClient, type LibrarySummary } from '../../api/library';
import { LoadingSkeleton } from '../../variants/a/components';
import type { HomeSlotContext } from '../contract';
import { useAnnounce } from '../shared/announce';
import { t } from '../shared/tokens';
import {
  AccountRow, ChipChoice, ChipSet, Eyebrow, Gutter, HiddenScreens, Nav, Notice, OutlineAction, Panel, PlainAction, PrimaryAction, Screen, Section,
  Sheet, Stack, StatusLine, Subtitle, TextAnswer, Title, Txt, useUiCustomization,
} from '../shared/ui';

const SAVED = 'Can’t reach Form right now. This is the copy saved on this phone.';
const kinds: Record<LibrarySummary['kinds'][number], string> = {
  guideline: 'Guideline', review_of_trials: 'Review of trials', trial: 'Trial', observational_study: 'Observational study', other: 'Other',
};
const TOPICS_SHOWN = 6, SEARCH_WAIT_MS = 300, WORDS_A_MINUTE = 200;

const topicName = (area: string) => area.replaceAll('-', ' ').replace(/^./, c => c.toUpperCase());
const minRead = (minutes: number) => `${minutes} min read`;
const counted = (n: number) => `${n} ${n === 1 ? 'article' : 'articles'}`;
const longDate = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' });

let shared: LibraryClient | undefined;
const sharedClient = () => shared ??= createLibraryClient();

/* ---------------- the way in ---------------- */

// How many articles are published. Zero until Form, or the saved list, says otherwise, so an unread list offers no way in.
let published = 0;
const watchers = new Set<() => void>();
function publish(count: number) { published = count; watchers.forEach(notify => notify()); }
const watch = (notify: () => void) => { watchers.add(notify); return () => { watchers.delete(notify); }; };

function onForeground(work: () => void) {
  const subscription = AppState.addEventListener('change', state => { if (state === 'active') work(); });
  return () => subscription.remove();
}

/** Gives Home its Articles entry only while at least one article is published. */
export function LibraryHomeEntry({ ctx, render, client }: {
  ctx: HomeSlotContext; render: (ctx: HomeSlotContext) => ReactNode; client?: LibraryClient;
}) {
  const count = useSyncExternalStore(watch, () => published);
  const enabled = ctx.openArticles !== undefined;
  useEffect(() => {
    if (!enabled) return;
    // A failed read changes nothing: the last known list still decides.
    const check = () => void (client ?? sharedClient()).list().then(index => publish(index.articles.length), () => undefined);
    check();
    return onForeground(check);
  }, [enabled, client]);
  if (count > 0 || !enabled) return render(ctx);
  const { openArticles: _hidden, ...rest } = ctx;
  return render(rest);
}

/* ---------------- reading ---------------- */

type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: T; saved: boolean };

/** Reads now and whenever the app returns to the front. A later failure keeps what is already shown. */
function useLoad<T>(read: (onSaved: () => void) => Promise<T>) {
  const [state, setState] = useState<Load<T>>({ status: 'loading' });
  const turn = useRef(0);
  const load = useCallback(async () => {
    const mine = ++turn.current;
    setState(old => old.status === 'error' ? { status: 'loading' } : old);
    try {
      let saved = false;
      const value = await read(() => { saved = true; });
      if (mine === turn.current) setState({ status: 'ready', value, saved });
    } catch {
      if (mine === turn.current) setState(old => old.status === 'ready' ? old : { status: 'error' });
    }
  }, [read]);
  useEffect(() => {
    void load();
    const stop = onForeground(() => void load());
    return () => { turn.current++; stop(); };
  }, [load]);
  return [state, load] as const;
}

function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return <Section><Notice kind="error" announce text={`Couldn’t load ${what}. Check your connection and try again.`}
    action={{ label: 'Try again', onPress: onRetry }} /></Section>;
}

export function LibrarySlot({ onClose, client = sharedClient() }: { onClose: () => void; client?: LibraryClient }) {
  const [list, reload] = useLoad(useCallback((onSaved: () => void) => client.list({}, onSaved), [client]));
  const [open, setOpen] = useState<LibrarySummary | null>(null);
  const count = list.status === 'ready' ? list.value.articles.length : null;
  useEffect(() => { if (count !== null) publish(count); }, [count]);
  // The list stays underneath, so going back finds the same search, topics and place.
  return <View style={s.fill}>
    <View style={[s.fill, open && s.hidden]} accessibilityElementsHidden={!!open} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}>
      <HiddenScreens hidden={!!open}>
        <ArticleList list={list} client={client} onRetry={() => void reload()} onOpen={setOpen} onClose={onClose} />
      </HiddenScreens>
    </View>
    {open ? <View style={s.layer}><ArticlePage summary={open} client={client} onBack={() => { setOpen(null); void reload(); }} /></View> : null}
  </View>;
}

/* ---------------- the list ---------------- */

type Found = { q: string; slugs: Set<string> | null };

/** The service also searches inside each article. Until it answers, and if it can't, the list still matches what it shows. */
function useSearch(client: LibraryClient, q: string) {
  const [found, setFound] = useState<Found | null>(null);
  useEffect(() => {
    if (!q) return;
    let live = true;
    const settle = (slugs: Found['slugs']) => { if (live) setFound({ q, slugs }); };
    const timer = setTimeout(() => {
      client.list({ q }).then(index => settle(new Set(index.articles.map(a => a.slug))), () => settle(null));
    }, SEARCH_WAIT_MS);
    return () => { live = false; clearTimeout(timer); };
  }, [client, q]);
  return q && found?.q === q ? found : null;
}

function ArticleList({ list, client, onRetry, onOpen, onClose }: {
  list: Load<{ articles: LibrarySummary[] }>; client: LibraryClient; onRetry: () => void; onOpen: (article: LibrarySummary) => void; onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const [allTopics, setAllTopics] = useState(false);
  const q = query.trim().toLowerCase();
  const found = useSearch(client, q);
  const articles = list.status === 'ready' ? list.value.articles : [];
  const topics = useMemo(() => [...new Set(articles.map(a => a.area))].sort(), [articles]);
  // A topic whose last article was withdrawn must not go on hiding the others.
  const areas = chosen.filter(area => topics.includes(area));
  const shown = articles.filter(a => (!areas.length || areas.includes(a.area)) &&
    (!q || found?.slugs?.has(a.slug) || [a.title, a.summary, topicName(a.area)].join(' ').toLowerCase().includes(q)));
  const filtering = !!q || areas.length > 0, searching = !!q && !found;
  const result = shown.length ? counted(shown.length) : searching ? 'Searching…'
    : found && !found.slugs ? 'The search couldn’t finish. Check your connection and try again.'
    : 'No articles match. Try another word or clear the filters.';
  useAnnounce(filtering && !searching ? result : null);
  const clear = () => { setQuery(''); setChosen([]); };
  return <Screen testID="screen-articles" nav={<Nav back="Today" onBack={onClose} />}>
    <Gutter><Title text="Articles" /></Gutter>
    {list.status === 'loading' ? <Section><LoadingSkeleton /></Section>
      : list.status === 'error' ? <LoadFailed what="the articles" onRetry={onRetry} />
      : !articles.length ? <Gutter><Subtitle text="There are no articles to read right now." /></Gutter> : <>
        {list.saved ? <Section tight><Notice kind="info" text={SAVED} captureId="a-articles-saved" announce /></Section> : null}
        <Section tight>
          <TextAnswer label="Search articles" value={query} onChangeText={setQuery} testID="a-articles-search" maxLength={200} autoCapitalize="none" />
        </Section>
        {topics.length > 1 ? <Section tight>
          <Txt role="meta" tone="secondary">Show only these topics</Txt>
          <ChipSet label="Topic">
            {topics.filter((area, i) => allTopics || i < TOPICS_SHOWN || areas.includes(area)).map(area => <ChipChoice key={area}
              label={topicName(area)} selected={areas.includes(area)} testID={`a-topic-${area}`}
              onPress={() => setChosen(areas.includes(area) ? areas.filter(other => other !== area) : [...areas, area])} />)}
          </ChipSet>
          {topics.length > TOPICS_SHOWN ? <PlainAction label={allTopics ? 'Fewer topics' : 'More topics'} captureId="a-articles-more-topics"
            chevron={null} expanded={allTopics} onPress={() => setAllTopics(!allTopics)} /> : null}
        </Section> : null}
        <Section tight>
          <Txt role="meta" tone="secondary" testID="a-articles-count">{result}</Txt>
          {filtering ? <PlainAction label="Clear search and topics" captureId="a-articles-clear" chevron={null} lead="x" onPress={clear} /> : null}
          <View>
            {shown.map((a, i) => <AccountRow key={a.slug} label={a.title} testID={`a-article-${a.slug}`} last={i === shown.length - 1}
              detail={`${a.summary}\n${[topicName(a.area), a.minutes && minRead(a.minutes)].filter(Boolean).join(' · ')}`} onPress={() => onOpen(a)} />)}
          </View>
        </Section>
      </>}
  </Screen>;
}

/* ---------------- one article ---------------- */

const citation = /\[\[(s\d+(?:,s\d+)*)\]\]/;
const numbers = (refs: string) => refs.split(',').map(ref => Number(ref.slice(1)));

/** An article's own words, with each citation shown as its source's number. */
function Cited({ text, onSource }: { text: string; onSource: (number: number) => void }) {
  const parts = text.split(citation); // every second part is one citation's list of sources
  if (parts.length === 1) return <Txt>{text}</Txt>;
  // VoiceOver hears the source numbers in the sentence and opens the sources from their list, where each has a full-size button.
  const spoken = parts.map((part, i) => i % 2 ? `(${numbers(part).map(n => `source ${n}`).join(', ')})` : part).join('');
  return <Txt accessibilityLabel={spoken}>{parts.map((part, i) => i % 2 === 0 ? part : <Txt key={i} role="meta">
    [{numbers(part).map((n, at) => <Txt key={n} role="meta">{at ? ', ' : ''}<Txt role="meta" tone="action" style={s.link}
      onPress={() => onSource(n)}>{n}</Txt></Txt>)}]
  </Txt>)}</Txt>;
}

const wordsOf = (a: LibraryArticle) => [...a.answer ?? [a.summary], ...a.sections.flatMap(part => [part.heading, ...part.paragraphs, ...part.checklist ?? []])];
const minutesOf = (a: LibraryArticle) => a.minutes ?? Math.max(1, Math.round(wordsOf(a).join(' ').split(/\s+/).length / WORDS_A_MINUTE));
function reviewOf({ clinicianReview }: LibraryArticle) {
  if (clinicianReview) return `Reviewed by a clinician on ${longDate(clinicianReview)}.`;
  return clinicianReview === null ? 'No clinician has reviewed this article.' : 'There is no record of a clinician reviewing this article.';
}
function sourceDetail({ sources, sourceYears }: LibraryArticle, i: number) {
  const { kind, accessed, publisher } = sources[i]!, year = sourceYears?.[i];
  return [kinds[kind], year ? String(year) : accessed ? `Accessed ${accessed.slice(0, 4)}` : 'Year unavailable', publisher].filter(Boolean).join(' · ');
}

function Block({ block, cite }: { block: LibraryBlock; cite: (text: string) => ReactNode }) {
  if (block.type === 'interactive') return <Section>{cite(block.fallback)}</Section>;
  return <Section>{([['Finding', block.finding], ['Kind of study', block.study], ['Who was studied', block.who], ['Limits', block.limits]] as const)
    .map(([label, value]) => <Stack key={label} gap="s4"><Txt role="bodyStrong">{label}</Txt>{cite(value)}</Stack>)}</Section>;
}

function ArticlePage({ summary, client, onBack }: { summary: LibrarySummary; client: LibraryClient; onBack: () => void }) {
  const [state, reload] = useLoad(useCallback((onSaved: () => void) => client.article(summary.slug, onSaved), [client, summary.slug]));
  const nav = <Nav back="Articles" onBack={onBack} />;
  if (state.status === 'ready' && !state.value) return <Screen testID="screen-article" page="withdrawn" nav={nav}>
    <Gutter><Title text="This article is no longer available" /><Subtitle text="It has been withdrawn, and any copy saved on this phone has been removed." /></Gutter>
    <Section><PrimaryAction label="All articles" captureId="a-article-all" onPress={onBack} /></Section>
  </Screen>;
  const article = state.status === 'ready' ? state.value : null;
  return <Screen testID="screen-article" nav={nav}>
    <Gutter><Eyebrow text={topicName(summary.area)} /><Title text={article?.title ?? summary.title} testID="a-article-title" /></Gutter>
    {article ? <ArticleBody article={article} saved={state.status === 'ready' && state.saved} />
      : state.status === 'error' ? <LoadFailed what="this article" onRetry={() => void reload()} /> : <Section><LoadingSkeleton /></Section>}
  </Screen>;
}

function ArticleBody({ article, saved }: { article: LibraryArticle; saved: boolean }) {
  const { theme } = useUiCustomization();
  const [source, setSource] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const cite = (text: string, key?: number) => <Cited key={key} text={text} onSource={n => { setFailed(false); setSource(n); }} />;
  const visit = async (i: number) => {
    setFailed(false);
    try { await Linking.openURL(article.sources[i]!.url); setSource(null); } catch { setFailed(true); }
  };
  const notice = failed ? <Notice kind="error" text="Couldn’t open this source. Please try again." captureId="a-source-error" announce /> : null;
  const cited = source === null ? null : article.sources[source - 1];
  return <>
    <Gutter><Subtitle text={[article.form, minRead(minutesOf(article)), article.updated && `Updated ${longDate(article.updated)}`].filter(Boolean).join(' · ')} /></Gutter>
    {saved ? <Section tight><Notice kind="info" text={SAVED} captureId="a-article-saved" announce /></Section> : null}
    <Section tight><Panel testID="a-article-answer" style={theme && { backgroundColor: theme.atmosphere }}>
      {(article.answer ?? [article.summary]).map(cite)}
    </Panel></Section>
    <Section tight><StatusLine text={reviewOf(article)} testID="a-article-review" last /></Section>
    {article.sections.map((part, i) => <Section key={i}>
      <Txt role="sectionTitle" accessibilityRole="header">{part.heading}</Txt>
      {part.paragraphs.map(cite)}
      {part.checklist?.map((item, at) => <View key={`item-${at}`} style={s.item}>
        <Txt accessibilityElementsHidden importantForAccessibility="no">•</Txt><View style={s.itemText}>{cite(item)}</View>
      </View>)}
    </Section>)}
    {article.blocks?.map((block, i) => <Block key={i} block={block} cite={cite} />)}
    <Section>
      <Txt role="sectionTitle" accessibilityRole="header">Sources</Txt>
      <Txt role="meta" tone="secondary">Each one opens in your browser.</Txt>
      {source === null ? notice : null}
      <View>{article.sources.map((item, i) => <AccountRow key={i} label={`${i + 1}. ${item.title}`} detail={sourceDetail(article, i)}
        testID={`a-source-${i + 1}`} last={i === article.sources.length - 1} onPress={() => void visit(i)} />)}</View>
    </Section>
    <Sheet visible={!!cited} title={`Source ${source ?? ''}`} testID="a-source-sheet" closeTestID="a-source-close" onClose={() => setSource(null)}
      actions={<OutlineAction label="Open in browser" icon="external-link" testID="a-source-open" onPress={() => void visit(source! - 1)} />}>
      {cited ? <><Txt role="bodyStrong">{cited.title}</Txt><Txt tone="secondary">{sourceDetail(article, source! - 1)}</Txt></> : null}
      {notice}
    </Sheet>
  </>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
  layer: StyleSheet.absoluteFill,
  link: { textDecorationLine: 'underline' },
  item: { flexDirection: 'row', gap: t.space.s8 },
  itemText: { flex: 1 },
});
