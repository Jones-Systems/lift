import './transport.mjs';
import './public-interactions.mjs';
const today = () => new Date().toISOString().slice(0, 10);
const lines = (value) =>
  value
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
export function createDraft(input) {
  const { slug, siteId, title, summary, author, sections, sources, rights = 'pending', statement } = input;
  return {
    schemaVersion: 1,
    slug,
    siteId,
    title,
    summary,
    author,
    created: input.created || today(),
    sections: sections.map(({ heading, paragraphs, checklist }) => ({
      heading,
      paragraphs: lines(paragraphs),
      ...(checklist?.trim() ? { checklist: lines(checklist) } : {}),
    })),
    sources: sources.map(({ sourceTitle, url, publisher, accessed, supports }) => ({
      title: sourceTitle,
      url,
      publisher,
      accessed,
      supports,
    })),
    rights: {
      status: rights,
      statement:
        statement ||
        ({ pending: 'Rights need confirmation.', original: 'Original work by the author.' }[rights] ?? ''),
    },
    provenance: {
      kind: 'original',
      origin: 'Form article composer',
      note: 'Author submission awaiting editorial and source review.',
    },
    lifecycle: { state: 'draft' },
  };
}

export function exportDraft(input) {
  const draft = createDraft(input);
  function check(ok, label) {
    if (!ok) throw new Error('Check ' + label + '.');
  }
  function text(value, max, label) {
    check(
      typeof value === 'string' &&
        value.trim() &&
        value.length <= max &&
        !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value),
      label,
    );
  }
  function date(value) {
    check(
      /^\d{4}-\d\d-\d\d$/.test(value) &&
        Number.isFinite(Date.parse(value)) &&
        new Date(value).toISOString().startsWith(value) &&
        value <= today(),
      'the date',
    );
  }
  for (const name of ['title', 'summary', 'author', 'slug', 'siteId']) {
    text(draft[name], { title: 180, summary: 600, author: 160 }[name] ?? 80, name);
  }
  for (const id of [draft.slug, draft.siteId])
    check(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && id !== 'compose', 'slug and collection');
  date(draft.created);
  for (const list of [draft.sections, draft.sources])
    check(list.length >= 1 && list.length <= 12, 'the number of sections and sources (1–12 each)');
  for (const s of draft.sections) {
    text(s.heading, 160, 'section heading');
    check(s.paragraphs.length >= 1 && s.paragraphs.length <= 8, 'paragraph count (1–8)');
    s.paragraphs.forEach((p) => text(p, 2400, 'each paragraph (2,400 characters max)'));
    if (s.checklist) {
      check(s.checklist.length >= 1 && s.checklist.length <= 12, 'checklist length');
      s.checklist.forEach((p) => text(p, 400, 'checklist item'));
    }
  }
  for (const source of draft.sources) {
    text(source.title, 240, 'source title');
    text(source.publisher, 160, 'publisher');
    text(source.supports, 800, 'source scope');
    date(source.accessed);
    const link = source.url;
    text(link, 2048, 'link');
    check(
      /^https:\/\//.test(link) &&
        !/[\s\\<>"'#]|%(?:0[0-9a-f]|1[0-9a-f]|7f|5c)/i.test(link) &&
        URL.canParse(link),
      'source URL',
    );
    const url = new URL(link);
    check(!url.username && !url.password && url.hostname.includes('.'), 'source URL');
  }
  check(['pending', 'original', 'permission-confirmed'].includes(draft.rights.status), 'publication rights');
  text(draft.rights.statement, 1200, 'permission note');
  const data = JSON.stringify(draft, null, 2);
  check(new TextEncoder().encode(data).length <= 65536, 'draft size (64 KiB max)');
  return data;
}

const storageKey = 'form.composer.drafts.v1';
const draftLimit = 20;
function readDrafts(storage) {
  const drafts = JSON.parse(storage.getItem(storageKey) || '[]');
  const ids = new Set();
  let migrated = false;
  for (const draft of drafts) {
    if (!draft.draftId || ids.has(draft.draftId)) {
      draft.draftId = crypto.randomUUID();
      migrated = true;
    }
    ids.add(draft.draftId);
  }
  if (migrated) storage.setItem(storageKey, JSON.stringify(drafts));
  return drafts;
}

export function saveDraft(storage, input) {
  const draft = { ...input, draftId: input.draftId || crypto.randomUUID() };
  const others = readDrafts(storage).filter((d) => d.draftId !== draft.draftId);
  if (others.length >= draftLimit)
    throw new RangeError(`Draft not saved. This browser already has ${draftLimit} drafts. Download this draft before leaving.`);
  storage.setItem(storageKey, JSON.stringify([draft, ...others]));
  return draft;
}
function mount() {
  const $ = (s) => document.querySelector(s);
  const form = $('#draft');
  form.onsubmit = (e) => e.preventDefault();
  let dirty = false,
    draftId,
    stored = [];
  function pane(name) {
    $('.compose').dataset.pane = name;
    for (const b of document.querySelectorAll('button[data-pane]'))
      b.setAttribute('aria-pressed', String(b.dataset.pane === name));
  }
  for (const b of document.querySelectorAll('button[data-pane]')) b.onclick = () => pane(b.dataset.pane);
  function add(name, values = {}) {
    const section = $('#' + name + '-template').content.firstElementChild.cloneNode(true);
    for (const field of section.querySelectorAll('[name]'))
      field.value = values[field.name] ?? (field.type === 'date' ? today() : '');
    section.querySelector('button').onclick = () => {
      section.remove();
      update();
    };
    $('#' + name).append(section);
  }
  const read = (name) =>
    [...$('#' + name).children].map((el) =>
      Object.fromEntries([...el.querySelectorAll('[name]')].map((field) => [field.name, field.value])),
    );
  function input() {
    const { title, slug, summary, author, siteId, rights, statement } = Object.fromEntries(
      new FormData(form),
    );
    return {
      draftId,
      title,
      slug,
      summary,
      author,
      siteId,
      rights,
      statement,
      sections: read('sections'),
      sources: read('sources'),
    };
  }
  function update(changed = true) {
    if (changed) {
      dirty = true;
      $('#saved').textContent = 'Unsaved changes';
    }
    const data = input();
    const preview = $('#preview');
    preview.replaceChildren();
    function show(tag, text) {
      const el = document.createElement(tag);
      el.textContent = text;
      preview.append(el);
    }
    show('h2', data.title || 'Untitled article');
    show('p', data.summary);
    show('p', data.author);
    for (const section of data.sections) {
      show('h3', section.heading);
      show('p', section.paragraphs);
      for (const item of lines(section.checklist)) show('p', '• ' + item);
    }
    for (const source of data.sources)
      show(
        'p',
        [source.sourceTitle, source.publisher, source.url, source.supports].filter(Boolean).join(' · '),
      );
    try {
      const json = exportDraft(data);
      $('#checks').textContent = 'Ready to download for review.';
      $('#download').setAttribute('aria-disabled', 'false');
      return json;
    } catch (error) {
      $('#checks').textContent = error.message;
      $('#download').setAttribute('aria-disabled', 'true');
    }
  }
  function load(data) {
    draftId = data.draftId || crypto.randomUUID();
    form.reset();
    menu.value = data.draftId ?? '';
    for (const key of ['title', 'slug', 'summary', 'author', 'siteId', 'rights', 'statement'])
      if (data[key]) form.elements.namedItem(key).value = data[key];
    for (const name of ['sections', 'sources']) {
      $('#' + name).replaceChildren();
      for (const row of data[name] ?? [{}]) add(name, row);
    }
    dirty = false;
    update(false);
  }
  function list() {
    stored = readDrafts(localStorage);
    const menu = $('#draft-list');
    menu.replaceChildren(new Option('New draft', ''));
    stored.forEach((item) => menu.add(new Option(item.title || 'Untitled', item.draftId)));
    menu.value = draftId ?? '';
  }
  const menu = document.createElement('select');
  menu.id = 'draft-list';
  menu.className = 'input';
  menu.setAttribute('aria-label', 'Saved drafts');
  form.prepend(menu);
  menu.onchange = () => {
    if (dirty && !confirm('Discard unsaved changes?')) {
      menu.value = stored.some((item) => item.draftId === draftId) ? draftId : '';
      return;
    }
    load(stored.find((item) => item.draftId === menu.value) ?? {});
    $('#saved').textContent = menu.value ? 'Saved in this browser' : 'New draft';
  };
  try {
    list();
    load(stored[0] ?? {});
    if (stored.length) $('#saved').textContent = 'Saved in this browser';
  } catch {
    load({});
    $('#saved').textContent = 'Draft storage unavailable. Download before leaving.';
  }
  form.oninput = (e) => {
    if (e.target !== menu) update();
  };
  for (const b of form.querySelectorAll('[data-add]'))
    b.onclick = () => {
      add(b.dataset.add);
      update();
    };
  $('#save').onclick = () => {
    try {
      saveDraft(localStorage, input());
      list();
      dirty = false;
      $('#saved').textContent = 'Saved in this browser';
    } catch (error) {
      $('#saved').textContent = error instanceof RangeError ? error.message : 'Could not save. Download before leaving.';
    }
  };
  $('#download').onclick = () => {
    const json = update(false);
    if (!json) {
      pane('preview');
      $('#checks').scrollIntoView();
      return;
    }
    const link = document.createElement('a');
    link.download = input().slug + '.json';
    link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  addEventListener('beforeunload', (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
}
if (typeof document !== 'undefined') mount();
