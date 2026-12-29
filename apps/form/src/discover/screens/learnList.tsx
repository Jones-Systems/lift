import React, { useRef } from 'react';
import { View } from 'react-native';
import type { Shelved } from '../data/shelf';
import { useHost } from '../nav';
import { Ground } from '../paper/Ground';
import { Icon } from '../paper/Icon';
import { Pinned } from '../paper/motion';
import { useSkin, useTextScale, Words } from '../theme';
import { k, titles } from './learn.tokens';
import { carryOn, leaveFrom } from './learnFlow';
import { left, Meta, PageLink, Prose, Title, Track } from './learnParts';

/** Notes where the title is as it is pressed, so the article can carry it to the top of its page. */
function useTitlePlace(slug: string, size: keyof typeof titles) {
  const ref = useRef<View>(null);
  const leave = () => {
    const box = (ref.current as unknown as { getBoundingClientRect?(): { y: number; height: number } } | null)?.getBoundingClientRect?.();
    if (box?.height) leaveFrom(slug, { y: box.y, size: titles[size].size });
  };
  return { ref, leave };
}
export const linkLabel = (item: Shelved, done?: boolean) => `${item.title}. ${done ? 'You’ve read this one' : item.minutes + ' minute read'}`;
/** How far someone got, once they are past the first section. Before that the article still counts as new. */
export const placeIn = (item: Shelved, reading: ReturnType<typeof useHost>['reading']) => {
  const now = reading[item.slug];
  return now && !now.done && now.at * item.sections.length >= 1 ? now.at : 0;
};

/** The one to read now, on the deep ground: its whole title and summary, and where to carry on. */
export function Lead({ item, kicker, site, alone }: { item: Shelved; kicker: string; site?: boolean; /** Nothing stands beside it. */ alone?: boolean }) {
  const { reading } = useHost();
  const size = site ? 'hero' : 'lead';
  const { ref, leave } = useTitlePlace(item.slug, size);
  const at = placeIn(item, reading), done = reading[item.slug]?.done;
  return <Pinned style={site ? !alone && k.siteLead : k.lead}>
    <PageLink to={{ screen: 'article', id: item.slug }} before={at > 0 ? () => carryOn(item.slug) : leave} label={`${kicker}. ${linkLabel(item, done)}`} testID="lead" style={site && k.whole}>
      <View style={site ? k.siteLeadCard : k.leadCard}><Ground tone="deep"><LeadWords {...{ item, kicker, site, at, size, title: ref }} /></Ground></View>
    </PageLink>
  </Pinned>;
}
function LeadWords({ item, kicker, site, at, size, title }: { item: Shelved; kicker: string; site?: boolean; at: number; size: keyof typeof titles; title: React.RefObject<View | null> }) {
  const skin = useSkin();
  const next = item.sections[Math.min(item.sections.length - 1, Math.floor(at * item.sections.length))];
  return <>
    <Words as="small" bold color={skin.sun}>{kicker}</Words>
    <View ref={title}><Title level={2} size={size}>{item.title}</Title></View>
    {at > 0 ? <View style={k.place}>
      <Track at={at} on={skin.sun} off={skin.line} />
      <Words soft>Next: {next.heading}</Words>
    </View> : site ? <Prose size="wide" soft>{item.summary}</Prose> : <Words soft>{item.summary}</Words>}
    {site && <View style={k.shrink} />}
    <View style={k.leadGo}>
      <View style={[k.go, { backgroundColor: skin.action }]}><Words as="label" color={skin.onAction}>{at > 0 ? 'Carry on' : 'Read it'}</Words><Icon name="next" color={skin.onAction} size={19} /></View>
      <Words as="small" bold soft>{at > 0 ? `${left(item.minutes, at)} min left` : `${item.minutes} min read`}</Words>
    </View>
  </>;
}

/** An article lying straight on the page: title, a line or two about it, and its minutes. */
export function Open({ item, size = 'big', delay = 0, site }: { item: Shelved; size?: keyof typeof titles; delay?: number; site?: boolean }) {
  const { reading } = useHost();
  const { ref, leave } = useTitlePlace(item.slug, size);
  const done = reading[item.slug]?.done;
  return <Pinned delay={delay} from={14}>
    <PageLink to={{ screen: 'article', id: item.slug }} before={leave} label={linkLabel(item, done)} testID={'cover-' + item.slug}>
      <View style={site ? k.siteItem : k.open}>
        <View ref={ref}><Title level={3} size={size}>{item.title}</Title></View>
        <Words soft>{item.summary}</Words>
        <Meta minutes={item.minutes} at={placeIn(item, reading)} done={done} />
      </View>
    </PageLink>
  </Pinned>;
}
/** A smaller one on its own soft panel, for two side by side. */
export function Small({ item, delay = 0 }: { item: Shelved; delay?: number }) {
  const skin = useSkin();
  const { reading } = useHost();
  const { ref, leave } = useTitlePlace(item.slug, 'small');
  const done = reading[item.slug]?.done;
  return <Pinned delay={delay} from={14} style={k.whole}>
    <PageLink to={{ screen: 'article', id: item.slug }} before={leave} label={linkLabel(item, done)} testID={'cover-' + item.slug} style={k.whole}>
      <View style={[k.panel, { backgroundColor: skin.surface }]}>
        <View ref={ref}><Title level={3} size="small">{item.title}</Title></View>
        <Meta minutes={item.minutes} at={placeIn(item, reading)} done={done} />
      </View>
    </PageLink>
  </Pinned>;
}
/** One across, then two side by side, then one across again, so the page never falls into even rows. */
export function Shelf({ items }: { items: Shelved[] }) {
  const roomy = useTextScale() < 1.2;
  const rows: Shelved[][] = [];
  for (let i = 0; i < items.length;) {
    const two = rows.length % 2 === 1 && i + 1 < items.length;
    rows.push(items.slice(i, i + (two ? 2 : 1)));
    i += two ? 2 : 1;
  }
  return <View style={k.list}>{rows.map((row, r) => row.length === 1 ? <Open key={row[0].slug} item={row[0]} size={r ? 'item' : 'big'} />
    : <View key={row[0].slug} style={[k.pair, !roomy && k.stack]}>{row.map((item, i) =>
      <View key={item.slug} style={roomy ? (i === 0) === (r % 4 === 1) ? k.wide : k.narrow : undefined}><Small item={item} delay={i * 70} /></View>)}</View>)}</View>;
}
