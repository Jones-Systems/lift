// The long road. The page is complete without this file: ten still pictures in order.
// When motion is welcome, this turns them into one journey that travels sideways as the
// visitor scrolls. It only ever listens to native scrolling. It loads as a plain blocking
// script so that the first paint already has the right shape.
(() => {
  if (typeof document === 'undefined') return;
  const page = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // Very low windows, such as a page enlarged to 400%, read better as the still version.
  const room = matchMedia('(min-height: 500px), (min-height: 300px) and (min-width: 701px)');
  const able = CSS.supports('width', '1cqw') && CSS.supports('height', '1lvh');
  const moving = () => page.classList.contains('lr-on');
  const shape = () => page.classList.toggle('lr-on', able && room.matches && !calm.matches);
  shape();

  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const smooth = (from, to, value) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t); };
  const PARALLAX = .06;   // how much of its own width a picture lags behind its frame
  const NEAR = .1;        // how much faster than the pictures the words travel, wide screens
  const DRIFT = 14;       // how far the words drift each way while they hold, tall screens
  const EASE = .62;       // travel speed at rest, compared with the average
  const LINGER = .25;     // when a lingering scene reaches its second spot, in lengths after its rest
  const FOLLOW = 20;      // time constant of the light follow, in ms

  addEventListener('DOMContentLoaded', () => {
    const road = document.querySelector('.lr-road'), stage = road.querySelector('.lr-stage');
    const track = road.querySelector('.lr-track'), sky = [...road.querySelectorAll('.lr-sky i')];
    const dawn = road.querySelector('.lr-dawn'), cue = road.querySelector('.lr-cue'), button = road.querySelector('.lr-motion');
    const scenes = [...road.querySelectorAll('.lr-scene')].map(node => ({
      node, frame: node.querySelector('.lr-frame'), frames: [...node.querySelectorAll('.lr-frame')], views: [...node.querySelectorAll('.lr-view')],
      image: node.querySelector('img'), held: node.hasAttribute('data-hold'), words: node.querySelector('.lr-words'), film: null, visible: null
    }));
    const last = scenes.length - 1;
    const map = {top: 0, stops: [], knots: [], wide: 0, high: 0, hold: false};
    let place = 0, shown = null, frame = 0, before = 0, paused = Boolean(navigator.connection?.saveData), watched = '';

    // Layout ---------------------------------------------------------------------------
    function measure() {
      map.wide = stage.clientWidth; map.high = stage.clientHeight;
      map.hold = getComputedStyle(stage).getPropertyValue('--hold').trim() === '1';
      map.top = road.getBoundingClientRect().top + scrollY;
      let at = 0;
      scenes.forEach((scene, index) => {
        const style = getComputedStyle(scene.node), read = name => parseFloat(style.getPropertyValue(name));
        scene.left = scene.node.offsetLeft; scene.width = scene.node.offsetWidth;
        scene.length = read('--len') * read('--pace') * map.high;
        scene.rest = scene.left + (scene.width - map.wide) * read('--rest');
        if (index) at += (scenes[index - 1].length + scene.length) / 2;
        scene.at = at;
      });
      const end = scenes[last];
      map.stops = [...scenes.map(scene => [scene.at, scene.rest]), [end.at + end.length / 2, end.left + end.width - map.wide]];
      // A scene may linger on a second spot of its picture before the road goes on.
      map.knots = map.stops.flatMap((stop, index) => {
        const scene = scenes[index], linger = scene ? parseFloat(getComputedStyle(scene.node).getPropertyValue('--linger')) : NaN;
        if (scene) scene.lingers = linger > 0;
        return linger > 0 ? [stop, [scene.at + scene.length * LINGER, scene.left + (scene.width - map.wide) * linger]] : [stop];
      });
      const slopes = map.knots.slice(1).map(([s, x], index) => (x - map.knots[index][1]) / (s - map.knots[index][0])), final = slopes.length;
      map.pace = map.knots.map((_, index) => index === 0 ? slopes[0] * .9 : index === final ? slopes[final - 1] * .4 : EASE * Math.min(slopes[index - 1], slopes[index]));
    }
    // Scroll distance to journey: a smooth, monotone curve through every scene at rest.
    function cell(scroll, stops = map.stops) {
      let index = 0;
      while (index < stops.length - 2 && scroll >= stops[index + 1][0]) index += 1;
      const from = stops[index], to = stops[index + 1];
      return {index, from, to, t: clamp((scroll - from[0]) / (to[0] - from[0]))};
    }
    function travel(scroll) {
      const {index, from, to, t} = cell(scroll, map.knots), span = to[0] - from[0], t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * from[1] + (t3 - 2 * t2 + t) * span * map.pace[index] + (3 * t2 - 2 * t3) * to[1] + (t3 - t2) * span * map.pace[index + 1];
    }
    const inside = () => clamp(scrollY - map.top, 0, map.stops[last + 1][0]);
    const placeOf = scroll => { const {index, t} = cell(scroll); return index + t; };
    const scrollOf = spot => { const index = Math.min(last, Math.floor(spot)), from = map.stops[index][0]; return from + (map.stops[index + 1][0] - from) * (spot - index); };

    // Drawing --------------------------------------------------------------------------
    function draw(scroll, settled) {
      const spot = placeOf(scroll);
      const snap = value => settled ? Math.round(value * devicePixelRatio) / devicePixelRatio : value, x = snap(travel(scroll));
      track.style.transform = `translate3d(${-x}px,0,0)`;
      scenes.forEach((scene, index) => {
        const {left, width} = scene, away = spot - index;
        const seen = Math.min(left + width, x + map.wide) - Math.max(left, x), visible = seen > -80;
        if (visible !== scene.visible) { scene.visible = visible; for (const part of scene.frames) part.style.visibility = visible ? '' : 'hidden'; }
        if (visible) for (const view of scene.views) view.style.transform = `translate3d(${-PARALLAX * width * (1 - clamp((x - left + map.wide) / (width + map.wide)))}px,0,0)`;
        scene.share = seen / map.wide;
        const still = map.hold || scene.held, late = scene.lingers ? .07 : 0;
        const out = index === last ? 1 : 1 - (scene.held && !map.hold ? smooth(.12, .26, away) : still ? smooth(.34 + late, .47 + late, away) : smooth(.4, .66, away));
        const into = index === 0 ? 1 : scene.held ? (map.hold ? smooth(-.34, -.1, away) : smooth(-.17, -.03, away)) : still ? smooth(-.47, -.34, away) : smooth(-.6, -.3, away);
        const light = Math.min(out, into);
        // Small words beside labels keep step with the picture, so they never slide over anyone.
        const lead = scene.frames.length > 1 ? -PARALLAX * width / (width + map.wide) : NEAR;
        const offset = still || (index === last && away > 0) ? x - left - (still ? clamp(away, -.5, .5) * 2 * DRIFT : 0) : scene.rest - left - (x - scene.rest) * lead;
        if (light > 0) scene.words.style.transform = `translate3d(${snap(offset)}px,0,0)`;
        if (light !== scene.light) { scene.light = light; scene.words.style.opacity = light; scene.words.style.pointerEvents = light > .5 ? '' : 'none'; }
      });
      sky.forEach((layer, index) => {
        const light = index ? smooth(index - .8, index - .2, spot) : 1, value = spot > index + 1 ? 0 : light;
        if (layer.light !== value) { layer.light = value; layer.style.opacity = value; }
      });
      // The turn: the light comes up, holds for a breath, and clears on the open field.
      const turn = scenes.findIndex(scene => scene.held);
      const glow = turn < 1 ? 0 : .6 * smooth(turn - .8, turn - .58, spot) * (1 - smooth(turn - .46, turn - .1, spot));
      if (glow !== dawn.light) { dawn.light = glow; dawn.style.opacity = glow; }
      if (glow > 0) dawn.style.transform = `translate3d(${x}px,0,0)`;
      cue.style.opacity = 1 - smooth(.02, .16, spot);
      tend(spot);
    }
    function wake() { if (!frame && moving()) { before = performance.now(); frame = requestAnimationFrame(tick); } }
    function tick(now) {
      frame = 0;
      if (!moving()) return;
      if (stage.clientWidth !== map.wide || stage.clientHeight !== map.high) return relayout();
      const goal = inside();
      place = placeOf(goal);
      const gap = goal - (shown ?? goal), far = Math.abs(gap) > map.high * 1.2;
      const step = shown === null || far ? gap : gap * (1 - Math.exp(-Math.min(50, Math.max(4, now - before)) / FOLLOW));
      before = now;
      const settled = shown === null || far || Math.abs(gap - step) < .8;
      shown = settled ? goal : shown + step;
      draw(shown, settled);
      if (!settled) frame = requestAnimationFrame(tick);
    }
    // A new size or orientation keeps the visitor in the same moment of the story.
    function relayout() {
      if (!moving()) return;
      const span = map.stops.length ? map.stops[last + 1][0] : 0, past = scrollY - map.top - span;
      const inStory = map.stops.length && scrollY > map.top && past <= 0;
      measure();
      if (inStory) scrollTo({top: map.top + scrollOf(place), behavior: 'instant'});
      else if (map.stops.length && span && past > 0) scrollTo({top: map.top + map.stops[last + 1][0] + past, behavior: 'instant'});
      shown = null; wake();
    }
    const goTo = index => scrollTo({top: map.top + map.stops[index][0], behavior: 'instant'});

    // Pictures and films ---------------------------------------------------------------
    function fetchPicture(scene) { if (scene?.image && scene.image.loading === 'lazy') scene.image.loading = 'eager'; }
    function film(scene, eager) {
      const {webm, mp4} = scene.frame.dataset;
      if (scene.film || !(webm || mp4)) return scene.film;
      const video = document.createElement('video');
      Object.assign(video, {muted: true, defaultMuted: true, loop: true, playsInline: true, preload: eager ? 'auto' : 'none', tabIndex: -1});
      video.setAttribute('playsinline', ''); video.setAttribute('aria-hidden', 'true');
      for (const [src, type] of [[webm, 'video/webm'], [mp4, 'video/mp4']]) if (src) video.append(Object.assign(document.createElement('source'), {src, type}));
      // The first frame is the poster's moment, so the film fades in over it before it has moved on.
      for (const event of ['loadeddata', 'playing']) video.addEventListener(event, () => video.classList.add('lr-live'), {once: true});
      video.lastChild.addEventListener('error', () => video.remove());
      scene.image.after(video);
      return scene.film = video;
    }
    function tend(spot) {
      const near = Math.round(clamp(spot, 0, last)), running = !paused && !document.hidden && scrollY < map.top + map.stops[last + 1][0] + map.high * .8;
      const playing = running ? scenes.map((scene, index) => index).filter(index => index === near || (Math.abs(index - spot) < 1 && scenes[index].share > .2)) : [];
      const key = `${near}:${playing}`;
      if (key === watched) return;
      watched = key;
      const pictures = () => { for (const step of [1, -1, 2]) fetchPicture(scenes[near + step]); };
      fetchPicture(scenes[near]);
      const now = scenes[near].image;
      if (!now || now.complete) pictures(); else now.addEventListener('load', pictures, {once: true});
      scenes.forEach((scene, index) => {
        if (playing.includes(index)) {
          const video = film(scene, true);
          if (video?.paused) video.play().catch(error => { if (error.name === 'NotAllowedError') hold(true); });
        } else if (scene.film && !scene.film.paused) scene.film.pause();
      });
      if (running && scenes[near + 1]) film(scenes[near + 1], true);
    }
    function hold(value) { paused = value; button.title = button.textContent = paused ? 'Play motion' : 'Pause motion'; button.classList.toggle('lr-held', paused); watched = ''; if (shown !== null) tend(placeOf(shown)); }
    if (scenes.some(scene => scene.frame.dataset.webm || scene.frame.dataset.mp4)) { button.hidden = false; hold(paused); }
    button.addEventListener('click', () => hold(!paused));
    for (const {image} of scenes) if (image && !image.complete) {
      image.classList.add('lr-wait');
      for (const event of ['load', 'error']) image.addEventListener(event, () => image.classList.remove('lr-wait'), {once: true});
    }

    // Ways in --------------------------------------------------------------------------
    const linked = () => /^#scene-(\d+)$/.exec(location.hash)?.[1];
    function follow() { const number = Number(linked()); if (moving() && number >= 1 && number <= last + 1) { goTo(number - 1); shown = null; wake(); } }
    addEventListener('hashchange', follow);
    road.addEventListener('focusin', event => {
      const index = scenes.findIndex(scene => scene.words.contains(event.target));
      if (moving() && index >= 0 && Math.abs(place - index) > .28) goTo(index);
    });
    addEventListener('scroll', wake, {passive: true});
    document.addEventListener('visibilitychange', () => { watched = ''; if (moving() && shown !== null) tend(placeOf(shown)); });
    new ResizeObserver(() => { if (moving() && (stage.clientWidth !== map.wide || stage.clientHeight !== map.high)) relayout(); }).observe(stage);
    for (const query of [calm, room]) query.addEventListener('change', () => {
      const spot = Math.round(place), inStory = moving() ? inside() < map.stops[last + 1][0] : false;
      if (moving() === shape()) return;
      if (moving()) { measure(); shown = null; wake(); return; }
      for (const node of [track, dawn, ...scenes.flatMap(scene => [...scene.frames, ...scene.views, scene.words])]) node.removeAttribute('style');
      dawn.light = null;
      for (const scene of scenes) { scene.film?.remove(); scene.film = null; scene.visible = scene.light = null; }
      if (inStory) scenes[spot]?.node.scrollIntoView({behavior: 'instant'});
    });
    if (moving()) {
      measure();
      const restored = ['reload', 'back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type);
      if (linked() && !(restored && scrollY > 0)) {
        follow();
        // The browser makes its own jump to the address late; settle on the scene once more.
        addEventListener('load', () => requestAnimationFrame(follow), {once: true});
      }
      wake();
    }
  });
})();
