const $ = (s) => document.querySelector(s);
if (typeof document !== 'undefined') {
  if ($('[data-moves]')) {
    $('#time').disabled = $('#kit').disabled = false;
    const lifts = {
      dumbbells: ['Goblet squat', 'Dumbbell row', 'Floor press', 'Split squat', 'Overhead press'],
      bodyweight: ['Squat', 'Push-up', 'Glute bridge', 'Reverse lunge', 'Side plank'],
      gym: ['Leg press', 'Cable row', 'Chest press', 'Lat pulldown', 'Leg curl'],
    };
    const plan = { 20: [3, 2], 30: [4, 3], 45: [5, 3] };
    const kitName = { dumbbells: 'dumbbells', bodyweight: 'no equipment', gym: 'a full gym' };
    const list = $('[data-moves]');
    let done = new Set();
    function count() {
      const total = list.querySelectorAll('.set').length,
        n = done.size;
      $('[data-count]').textContent =
        n === total ? 'All ' + total + ' sets done. That’s the workout.' : n + ' of ' + total + ' sets done';
    }
    function draw() {
      const t = $('#time').value,
        k = $('#kit').value,
        [m, s] = plan[t];
      done = new Set();
      list.replaceChildren(
        ...lifts[k].slice(0, m).map((name, i) => {
          const li = document.createElement('li'),
            d = document.createElement('div'),
            b = document.createElement('b'),
            p = document.createElement('span'),
            g = document.createElement('div');
          b.textContent = name;
          p.className = 't-meta';
          p.textContent = s + ' sets of ' + (i === m - 1 && name === 'Side plank' ? '20 seconds' : '8');
          d.append(b, p);
          g.className = 'sets';
          for (let j = 1; j <= s; j++) {
            const q = document.createElement('button');
            q.type = 'button';
            q.className = 'set';
            q.setAttribute('aria-pressed', 'false');
            q.setAttribute('aria-label', name + ', set ' + j);
            const dot = document.createElement('i');
            dot.textContent = '✓';
            q.append(dot);
            q.onclick = () => {
              const on = q.getAttribute('aria-pressed') !== 'true';
              q.setAttribute('aria-pressed', on);
              on ? done.add(q) : done.delete(q);
              count();
            };
            g.append(q);
          }
          li.append(d, g);
          return li;
        }),
      );
      $('[data-why]').textContent =
        t === '20'
          ? 'Short day: the big lifts stay, the smaller ones wait for next time.'
          : t === '30'
            ? 'A usual day: four lifts, with ' + kitName[k] + '.'
            : 'More room today, so a fifth lift comes back in.';
      count();
    }
    $('#time').onchange = $('#kit').onchange = () => draw();
    draw();
    document.querySelectorAll('.change button').forEach((button, i) => {
      button.onclick = () => {
        $('.swap').children[0].hidden = !i;
        $('.swap').children[1].hidden = true;
        $('.swap').children[2].hidden = !!i;
        $('[data-swap]').textContent = i ? 'Back squat is back.' : 'Kept goblet squat.';
      };
    });
  }
  const chips = [...document.querySelectorAll('.chip')];
  if (chips.length) {
    $('.topics').hidden = false;
    function filter(topic) {
      const current = chips.find((b) => b.value === topic) ?? chips[0];
      for (const b of chips) b.setAttribute('aria-pressed', String(b === current));
      let count = 0;
      for (const card of document.querySelectorAll('[data-topic]')) {
        card.hidden = current.value !== 'all' && card.dataset.topic !== current.value;
        if (!card.hidden) count++;
      }
      $('[data-found]').textContent = count + ' articles';
    }
    function sync() {
      filter(new URL(location.href).searchParams.get('topic'));
    }
    for (const b of chips)
      b.onclick = () => {
        history.pushState(null, '', b.value === 'all' ? location.pathname : '?topic=' + b.value);
        sync();
      };
    addEventListener('popstate', sync);
    sync();
  }
  const article = $('.reader .prose');
  if (article) {
    const headings = [...article.querySelectorAll('h2[id^=section]')];
    function progress() {
      const r = article.getBoundingClientRect();
      $('.progress').style.setProperty(
        '--read',
        Math.min(1, Math.max(0, (innerHeight * 0.35 - r.top) / Math.max(1, r.height - innerHeight * 0.4))),
      );
      const current =
        headings.filter((h) => h.getBoundingClientRect().top <= innerHeight * 0.35).at(-1) ?? headings[0];
      for (const a of document.querySelectorAll('.contents a'))
        a.setAttribute('aria-current', String(a.hash === '#' + current.id));
    }
    addEventListener('scroll', progress, { passive: true });
    addEventListener('resize', progress);
    progress();
    for (const b of article.querySelectorAll('.takeaway button')) b.onclick = () => window.print();
  }

  function chooseLight(id) {
    if (!['sunrise', 'citrus', 'daylight', 'coastal', 'swiss', 'terracotta', 'evening'].includes(id)) return;
    document.documentElement.dataset.formTheme = id;
    const radio = document.querySelector('[name=light][value="' + id + '"]');
    if (!radio) return;
    radio.checked = true;
    $('[data-light-name]').textContent = radio.getAttribute('aria-label');
    $('[data-light-note]').textContent = radio.dataset.note;
  }
  try {
    chooseLight(localStorage.getItem('form-theme'));
  } catch {
    chooseLight('daylight');
  }
  for (const radio of document.querySelectorAll('[name=light]'))
    radio.onchange = () => {
      chooseLight(radio.value);
      try {
        localStorage.setItem('form-theme', radio.value);
      } catch {
        return;
      }
    };

  const showcase = $('[data-showcase]');
  if (showcase) {
    const captions = showcase.querySelectorAll('button[aria-controls]');
    for (const button of captions) {
      const select = () => {
        for (const item of captions) {
          item.setAttribute('aria-pressed', String(item === button));
          document.getElementById(item.getAttribute('aria-controls')).hidden = item !== button;
        }
      };
      button.onfocus = button.onpointerenter = button.onclick = select;
    }
  }

  // Billing owns eligibility and consent. Its live status changes after a
  // membership refresh, including code redemption on the same page.
  const prices = $('[data-prices]');
  if (prices) {
    const status = prices.querySelector('#availability');
    const sync = () => {
      const active = status.textContent === 'Buying is paused while your current membership is active.';
      prices.querySelector('#checkout').hidden = active;
      prices.querySelector('a').hidden = active;
    };
    new MutationObserver(sync).observe(status, { childList: true });
    sync();
  }
}
