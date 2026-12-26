import { escapeHtml as escape } from '../../src/shell.mjs';
import { secureLink } from '../browser/library/schema.mjs';

const html = new Set('p h2 h3 h4 ul ol li strong em blockquote a figure figcaption code table thead tbody tr th td dl dt dd'.split(' '));
const svg = new Set('svg title desc g path rect circle ellipse line polyline polygon'.split(' '));
const geometry = new Set('x y x1 x2 y1 y2 cx cy rx ry r width height stroke-width points viewBox'.split(' '));
const identifier = /^[A-Za-z][\w-]{0,79}$/;
function requireSafe(ok) {
  if (!ok) throw new Error('Unsafe library markup');
}

// Rebuild a small, balanced grammar from scratch. Never copy an input tag or
// recover from ambiguous markup: a rejected fragment stops publication.
function rebuild(input, tags, attribute, renderText) {
  const stack = [];
  const output = [];
  const token = /([^<]+)|<(\/?)([a-z0-9]+)((?:\s+[\w-]+="[^"<>]*")*)\s*(\/?)>/y;
  let at = 0;
  while (at < input.length) {
    token.lastIndex = at;
    const match = token.exec(input);
    requireSafe(match);
    at = token.lastIndex;
    const [, plain, closing, name, attrs, self] = match;
    if (plain) {
      output.push(renderText(plain, stack));
    } else if (closing) {
      requireSafe(!attrs && !self && stack.pop() === name);
      output.push(`</${name}>`);
    } else {
      requireSafe(tags.has(name) && stack.length < 32 && (!self || tags === svg));
      if (tags === svg) requireSafe(stack.length ? name !== 'svg' : !output.length && name === 'svg' && !self);
      if (name === 'a') requireSafe(!stack.includes('a'));
      const seen = new Set();
      const clean = [];
      for (const [, key, value] of attrs.matchAll(/([\w-]+)="([^"]*)"/g)) {
        requireSafe(!seen.has(key));
        seen.add(key);
        clean.push(` ${key}="${escape(attribute(name, key, value))}"`);
      }
      if (name === 'svg') requireSafe(seen.has('xmlns') && seen.has('viewBox'));
      output.push(`<${name}${clean.join('')}${self}>`);
      if (!self) stack.push(name);
    }
  }
  requireSafe(!stack.length && output.length);
  return output.join('');
}

export function sanitizeBody(input, slugs, renderText = escape) {
  const ids = new Set(), links = [];
  const result = rebuild(input, html, (tag, key, value) => {
    if (key === 'id') {
      requireSafe(identifier.test(value) && !ids.has(value));
      ids.add(value);
      return 'body-' + value;
    }
    if (key === 'class' && ['note', 'caption', 'example'].includes(value)) return 'library-' + value;
    requireSafe(tag === 'a' && key === 'href');
    if (value.startsWith('#')) {
      links.push(value.slice(1));
      return '#body-' + value.slice(1);
    }
    if (value.startsWith('article:')) {
      const target = value.slice(8);
      requireSafe(slugs.has(target));
      return '/library/' + target + '/';
    }
    requireSafe(/^https:\/\/[^/]/.test(value) && !/[\s\\\x00-\x1f]/.test(value) && secureLink(value));
    return value.replaceAll('&amp;', '&');
  }, (plain, stack) => {
    const decoded = plain.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
    return stack.includes('a') || stack.includes('code') ? escape(decoded) : renderText(decoded);
  });
  requireSafe(links.every(id => ids.has(id)));
  return result;
}

export function sanitizeFigure(input) {
  let label;
  const body = rebuild(input.trim(), svg, (name, key, value) => {
    requireSafe((name === 'svg' && key === 'xmlns' && value === 'http://www.w3.org/2000/svg') ||
      (geometry.has(key) && /^[-+0-9., eE]+$/.test(value)) ||
      (key === 'd' && name === 'path' && /^[MmLlHhVvCcSsQqTtAaZz0-9., eE+-]+$/.test(value)) ||
      (['fill', 'stroke'].includes(key) && /^(?:none|#[a-fA-F0-9]{3,8}|[a-z]+)$/.test(value)));
    return value;
  }, (plain, stack) => {
    requireSafe(!plain.trim() || ['title', 'desc'].includes(stack.at(-1)));
    if (stack.at(-1) === 'title') label = plain.trim();
    return escape(plain);
  });
  requireSafe(label && label.length <= 240);
  return { body, label };
}
