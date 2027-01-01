import { subscriptionGate } from './auth-billing-pages.mjs';

export function appPage(files) {
  const styles = ['assets/styles/tokens.css', 'assets/styles/base.css', 'assets/styles/app-shell.css', 'assets/styles/app-look.css'];
  const extra = files.filter(
    (file) => file.endsWith('.css') && !styles.includes(file) && file !== 'assets/styles/public.css',
  );
  const modules = files
    .filter((file) => file.endsWith('.mjs'))
    .map((file) => './' + file.slice('assets/'.length));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta name="robots" content="noindex,nofollow"><title>Workspace · Form</title>
 <link rel="icon" href="/assets/form.svg" type="image/svg+xml">
 ${[...styles, ...extra].map((file) => `<link rel="stylesheet" href="/${file}">`).join('')}
 </head><body><a class="skip" href="#workspace">Skip to workspace</a>
 <div id="app" data-modules="${modules.join(' ')}"><header class="app-head"><a class="mark" href="/">form</a>
 <a id="library" href="/app/library/" hidden>Library</a><a id="studio" href="/studio/" hidden>Studio</a><a href="/account/">Account</a><button id="exit" class="btn btn--quiet btn--compact" hidden>Sign out</button></header>
 <nav aria-label="Workspace" id="tabs" hidden></nav>
 <main id="workspace" tabindex="-1"><p role="status">Opening your workspace…</p></main></div>
 ${subscriptionGate}<script type="module" src="/assets/app-shell.mjs"></script></body></html>`;
}
