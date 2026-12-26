// Four people, four movements. Each does a couple of repetitions as it comes on screen, and the
// chosen one leads the app beside it.
import {BASE} from './session-model.mjs';
import {calm, gust, watch} from './second-wind-breeze.mjs';
import {play} from './second-wind-figure.mjs';
import {screens, show} from './second-wind-app.mjs';

export function start() {
  const section = document.querySelector('[data-sw-body]'), device = section.querySelector('.sw-phone');
  const buttons = [...section.querySelectorAll('[data-body-part]')], sun = section.querySelector('.sw-body-sun'), field = section.querySelector('.sw-body-field');
  // The sun waits behind whoever is chosen.
  const follow = () => {
    const person = buttons.find(button => button.getAttribute('aria-pressed') === 'true').querySelector('.sw-figure').getBoundingClientRect(), home = field.getBoundingClientRect();
    sun.style.width = `${Math.round(person.height * .92)}px`;
    sun.style.translate = `${Math.round(person.left - home.left + person.width / 2 - person.height * .46)}px ${Math.round(person.top - home.top + person.height * .02)}px`;
  };
  const choose = button => {
    if (button.getAttribute('aria-pressed') !== 'true') {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      show(device, screens.workout(BASE, {move: button.dataset.bodyPart, done: 1}));
      follow(); gust(.5);
    }
    play(button.querySelector('.sw-figure'), 2);
  };
  for (const [index, button] of buttons.entries()) {
    button.addEventListener('click', () => choose(button));
    button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') play(button.querySelector('.sw-figure'), 1); });
    watch(button, () => setTimeout(() => play(button.querySelector('.sw-figure'), 2), calm() ? 0 : 160 + index * 260), {threshold: .4});
  }
  follow();
  addEventListener('resize', follow, {passive: true});
}
