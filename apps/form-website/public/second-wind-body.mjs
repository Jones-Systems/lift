// Four people, four movements. Each does a couple of repetitions as it comes on screen, and the
// chosen one leads the app beside it.
import {BASE} from './session-model.mjs';
import {calm, gust, watch} from './second-wind-breeze.mjs';
import {play} from './second-wind-figure.mjs';
import {screens, show} from './second-wind-app.mjs';

export function start() {
  const section = document.querySelector('[data-sw-body]'), device = section.querySelector('.sw-phone');
  const buttons = [...section.querySelectorAll('[data-body-part]')], sun = section.querySelector('.sw-body-sun'), field = section.querySelector('.sw-body-field');
  let state = BASE, move = 'squat', done = 1;
  const draw = options => show(device, screens.workout(state, {move, done, live: true}), options);
  // The sun waits behind whoever is chosen.
  const follow = () => {
    const person = buttons.find(button => button.getAttribute('aria-pressed') === 'true').querySelector('.sw-figure').getBoundingClientRect(), home = field.getBoundingClientRect();
    sun.style.width = `${Math.round(person.height * .92)}px`;
    sun.style.translate = `${Math.round(person.left - home.left + person.width / 2 - person.height * .46)}px ${Math.round(person.top - home.top + person.height * .02)}px`;
  };
  const choose = button => {
    if (button.getAttribute('aria-pressed') !== 'true') {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      move = button.dataset.bodyPart; done = 1;
      draw(); follow(); gust(.35);
    }
    play(button.querySelector('.sw-figure'), 2);
  };
  for (const [index, button] of buttons.entries()) {
    button.addEventListener('click', () => choose(button));
    button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') play(button.querySelector('.sw-figure'), 1); });
    watch(button, () => setTimeout(() => play(button.querySelector('.sw-figure'), 2), calm() ? 0 : 160 + index * 260), {threshold: .4});
  }
  // Confirming a set on the phone works: the next mark fills and the person does one repetition.
  device.addEventListener('click', event => {
    const button = event.target.closest('[data-app-set]');
    if (!button) return;
    const chips = [...device.querySelectorAll('.sw-app:not(.is-leaving) .sw-app-chips span')], filled = chips.filter(chip => chip.classList.contains('is-done')).length;
    if (filled === chips.length) { choose(buttons[(buttons.findIndex(item => item.dataset.bodyPart === move) + 1) % buttons.length]); device.querySelector('.sw-app:not(.is-leaving) [data-app-set]').focus({preventScroll: true}); return; }
    done = filled + 1;
    chips[filled].className = 'is-done is-just'; if (chips[filled + 1]) chips[filled + 1].className = 'is-next';
    button.textContent = done === chips.length ? 'Next movement' : `Confirm set ${done + 1}`;
    play(device.querySelector('.sw-app:not(.is-leaving) .sw-figure'), 1);
  });
  // The minutes chosen on the washing line carry on down here.
  document.addEventListener('sw:session', ({detail}) => {
    state = {...BASE, minutes: detail.minutes}; done = 1;
    section.querySelector('[data-body-note]').textContent = `The ${detail.minutes}-minute session, with dumbbells.`;
    draw({move: false});
  });
  follow();
  addEventListener('resize', follow, {passive: true});
}
