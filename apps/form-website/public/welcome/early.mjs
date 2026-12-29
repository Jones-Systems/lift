// Runs before the first paint. After a reload it keeps the page out of sight for a moment, so a part that was
// already read never flashes in its usual form first. The stylesheet shows the page again even if nothing else runs.
(() => {
  const html = document.documentElement;
  // Controls that need the page's scripts keep their room while those load, and step aside if they never arrive.
  html.classList.add('w-try');
  const without = () => { if (!html.classList.contains('w-on')) html.classList.remove('w-try', 'w-restoring'); };
  addEventListener('error', event => { if (event.target instanceof HTMLScriptElement) without(); }, true);
  setTimeout(without, 6000);
  try {
    const saved = JSON.parse(sessionStorage.getItem('form.welcome.' + html.dataset.version));
    if (saved && saved.answer && !/[?&](show|for)=/.test(location.search)) html.classList.add('w-restoring');
  } catch { /* No storage in this frame. The page starts fresh. */ }
})();
