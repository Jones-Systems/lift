<!-- Generated from surfaces.json by render.cjs. Edit surfaces.json, then run: node ui-map/render.cjs -->

# Articles

Published articles: a list with search and topics, and a reader with numbered sources. They come from the public `/v1/library/articles` feed.

All screens: [screens.md](screens.md). About this map: [README](README.md).

## Watch out for

- There is no way in while no articles are published. Only the **Articles** row under Today opens the list.
- Articles are saved on the phone once read. Without a connection the saved copy shows with a notice.

## Articles

- Map id: `library.list`
- How you get there: Today > Articles
- Reachable: Shipped
- Source: [features/library/LibraryScreens.tsx](../src/features/library/LibraryScreens.tsx)
- States: loading; could not load; list; saved copy; no match; empty
- Test ids: `screen-articles` `a-articles-search` `a-topic-*` `a-articles-more-topics` `a-articles-count` `a-articles-clear` `a-articles-saved` `a-article-*`

## Article

- Map id: `library.article`
- How you get there: Articles > an article
- Reachable: Shipped
- Source: [features/library/LibraryScreens.tsx](../src/features/library/LibraryScreens.tsx)
- States: loading; could not load; article; saved copy
- Test ids: `screen-article` `a-article-title` `a-article-answer` `a-article-review` `a-article-saved` `a-source-*` `a-source-error`

## This article is no longer available

- Map id: `library.withdrawn`
- How you get there: Articles > an article withdrawn since the list was read
- Reachable: Shipped
- Source: [features/library/LibraryScreens.tsx](../src/features/library/LibraryScreens.tsx)
- States: withdrawn
- Test ids: `a-article-all`

## Source

- Map id: `library.source-sheet`
- How you get there: Article > a citation number
- Reachable: Shipped
- Source: [features/library/LibraryScreens.tsx](../src/features/library/LibraryScreens.tsx)
- States: source; could not open
- Test ids: `a-source-sheet` `a-source-close` `a-source-open`
