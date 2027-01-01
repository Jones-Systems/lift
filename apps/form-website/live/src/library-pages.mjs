import { page } from './public-pages.mjs';
import { catalogue } from '../browser/library/index.mjs';
import { reader } from '../browser/library/reader.mjs';

function document(title, body) {
  return page(title, `<div class="wrap library">${body}</div>`, { script: 'library-public', active: 'library' })
    .replace('</head>', '<link rel="stylesheet" href="/assets/styles/library.css"></head>');
}

export async function emitLibrary(articles, emit, route) {
  await emit('assets/library-public.mjs',
    "import { bindLibrary } from './library/index.mjs';\nbindLibrary(document.querySelector('.library'));\n");
  await route('library', document('Library', catalogue(articles)));
  for (const article of articles) {
    for (const figure of article.figures) await emit(figure.file, figure.body);
    await route('library/' + article.slug, document(article.title, reader(article, '/library/')));
  }
}
