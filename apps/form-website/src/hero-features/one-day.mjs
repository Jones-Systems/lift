import {initial} from '../../public/hf-model.mjs';
import {heroPage, phone} from './page.mjs';
export const oneDay = () => heroPage('hero-one-day', {title: 'form', description: 'form', body: `<h1>form</h1>${phone(initial())}`, ending: '<h2>form</h2>'});
