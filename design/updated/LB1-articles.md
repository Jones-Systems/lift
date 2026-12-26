# One set of articles for the website and the app

A short proposal, and a plain account of what already works.

## The idea

Write an article once. Approve it once. Both the website and the app read that same file.

The files are the ones the website already uses, in `apps/form-website/content/articles`. Each holds
the words, the sources, who wrote it and a record of its review. That record includes a fingerprint
of the exact text, so an article that changes after its review no longer counts as approved.

## How it works

1. Someone writes or edits an article and it goes through the website's existing review steps.
2. The website builds its own pages from the file, as it does now.
3. `node scripts/build-articles.mjs`, run in `apps/form`, copies the approved articles into the app.
   It asks the website's own rule whether each one may be shown, so the two can never disagree.
4. `node scripts/build-articles.mjs --check` fails when the app's copy no longer matches.

## What stays separate

| Shared, from the article file | Only in the app | Only on the website |
| --- | --- | --- |
| Title, summary and every paragraph | Cover picture and shelf order | Web address and page description |
| Checklists | A short label for tight places | The seven reader collections |
| Sources, author and review | Which movements suit the page | Its own look, until it takes this one |

The app's part is in `src/discover/data/shelf.ts`. A new article needs nothing there. It appears at the
end of the shelf with a plain cover until someone draws one.

What a person has read, where they stopped and what they ticked belong to that person. They stay
with the app and never go into the article files.

## New articles between app releases (proposed, not built)

Today a new article reaches the app with its next release. To bring them sooner:

- When the website is built, it also writes one small file with the same approved articles.
- The app keeps the copy it shipped with, so reading works offline and on the first day. Now and then
  it asks for the newer file and saves it.
- The app accepts the new file only if it is complete and in the expected form. Otherwise it keeps what it has.
- An article taken down from the website also leaves the app at the next check.

This needs a public address for the file and a decision about who may publish to it.

## What is built and what is not

Built: the copying script, its check, four tests, the learning center, the reader and a wide layout
of both for a browser.

One of the tests fails when the app's copy falls behind, so a forgotten copy is caught before a release.

Not built: the file for updates between releases, and any change to the live website. The wide layout here shows how the website could look. The website still
uses its own pages.

## Before real people read these

- Two articles, about clearance after an illness and about instructions after physical therapy, say
  in their own text that they need a clinical review before public use. They are here so the design can be judged.
- A few sentences mention "this preview". Those should be rewritten and approved again before release.
