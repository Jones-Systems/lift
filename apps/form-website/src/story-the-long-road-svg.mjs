// Records the Canvas 2D calls used by The long road as a compact SVG, so the finished still pictures
// come from exactly the same drawings as the moving story. Only the subset below is supported.
const n = v => { const s = (Math.round(v * 10) / 10).toString(); return s === '-0' ? '0' : s.replace(/^(-?)0\./, '$1.'); };
const join = list => list.map(n).join(' ').replace(/ -/g, '-');
const K = .5522847498;

class Gradient {
  constructor(kind, args) { this.kind = kind; this.args = args; this.stops = []; }
  addColorStop(at, color) { this.stops.push([at, color]); }
}

export class SvgRecorder {
  constructor(width, height, {view = [0, 0, width, height]} = {}) {
    this.width = width; this.height = height; this.view = view; this.defs = []; this.out = []; this.stack = []; this.gradientIds = new Map(); this.ids = 0; this.openGroups = 0;
    Object.assign(this, {m: [1, 0, 0, 1, 0, 0], fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', globalAlpha: 1, globalCompositeOperation: 'source-over', dash: []});
    this.beginPath();
  }
  save() { const {m, fillStyle, strokeStyle, lineWidth, lineCap, lineJoin, globalAlpha, globalCompositeOperation, dash, openGroups} = this; this.stack.push({m, fillStyle, strokeStyle, lineWidth, lineCap, lineJoin, globalAlpha, globalCompositeOperation, dash, openGroups}); }
  restore() { const s = this.stack.pop(); if (!s) return; while (this.openGroups > s.openGroups) { this.closeGroup(); } Object.assign(this, s); }
  closeGroup() { this.openGroups--; if (this.out[this.out.length - 1]?.startsWith('<g')) this.out.pop(); else this.out.push('</g>'); }
  transform(a, b, c, d, e, f) { const [A, B, C, D, E, F] = this.m; this.m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F]; }
  translate(x, y) { this.transform(1, 0, 0, 1, x, y); }
  scale(x, y = x) { this.transform(x, 0, 0, y, 0, 0); }
  rotate(r) { const c = Math.cos(r), s = Math.sin(r); this.transform(c, s, -s, c, 0, 0); }
  setLineDash(d) { this.dash = d; }
  P(x, y) { const [a, b, c, d, e, f] = this.m; const X = a * x + c * y + e, Y = b * x + d * y + f; if (X < this.bx[0]) this.bx[0] = X; if (Y < this.bx[1]) this.bx[1] = Y; if (X > this.bx[2]) this.bx[2] = X; if (Y > this.bx[3]) this.bx[3] = Y; return [X, Y]; }
  beginPath() { this.path = []; this.bx = [1e9, 1e9, -1e9, -1e9]; this.last = null; }
  moveTo(x, y) { this.path.push('M' + join(this.P(x, y))); this.last = [x, y]; }
  lineTo(x, y) { if (!this.last) return this.moveTo(x, y); this.path.push('L' + join(this.P(x, y))); this.last = [x, y]; }
  quadraticCurveTo(x1, y1, x, y) { if (!this.last) this.moveTo(x1, y1); this.path.push('Q' + join([...this.P(x1, y1), ...this.P(x, y)])); this.last = [x, y]; }
  bezierCurveTo(x1, y1, x2, y2, x, y) { if (!this.last) this.moveTo(x1, y1); this.path.push('C' + join([...this.P(x1, y1), ...this.P(x2, y2), ...this.P(x, y)])); this.last = [x, y]; }
  closePath() { if (this.path.length) this.path.push('Z'); }
  rect(x, y, w, h) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); }
  roundRect(x, y, w, h, r = 0) {
    const R = Array.isArray(r) ? (r.length === 4 ? r : [r[0], r[1] ?? r[0], r[0], r[1] ?? r[0]]) : [r, r, r, r], lim = Math.min(w, h) / 2, [a, b, c, d] = R.map(v => Math.min(v, lim)), k = 1 - K;
    this.moveTo(x + a, y); this.lineTo(x + w - b, y); if (b) this.bezierCurveTo(x + w - b * k, y, x + w, y + b * k, x + w, y + b); this.lineTo(x + w, y + h - c); if (c) this.bezierCurveTo(x + w, y + h - c * k, x + w - c * k, y + h, x + w - c, y + h);
    this.lineTo(x + d, y + h); if (d) this.bezierCurveTo(x + d * k, y + h, x, y + h - d * k, x, y + h - d); this.lineTo(x, y + a); if (a) this.bezierCurveTo(x, y + a * k, x + a * k, y, x + a, y); this.closePath();
  }
  arc(x, y, r, a0, a1, ccw = false) { this.ellipse(x, y, r, r, 0, a0, a1, ccw); }
  ellipse(x, y, rx, ry, rot, a0, a1, ccw = false) {
    let sweep = a1 - a0; const T = Math.PI * 2; if (ccw) { if (sweep > 0) sweep -= T * Math.ceil(sweep / T); if (sweep < -T) sweep = -T; } else { if (sweep < 0) sweep += T * Math.ceil(-sweep / T); if (sweep > T) sweep = T; }
    const parts = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-6)), step = sweep / parts, k = 4 / 3 * Math.tan(step / 4), C = Math.cos(rot), S = Math.sin(rot);
    const at = (u, v) => [x + C * rx * u - S * ry * v, y + S * rx * u + C * ry * v];
    let a = a0; const p = at(Math.cos(a), Math.sin(a)); if (this.last) this.lineTo(...p); else this.moveTo(...p);
    for (let i = 0; i < parts; i++) { const b = a + step, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); this.bezierCurveTo(...at(ca - k * sa, sa + k * ca), ...at(cb + k * sb, sb - k * cb), ...at(cb, sb)); a = b; }
  }
  createLinearGradient(...args) { return new Gradient('linear', args); }
  createRadialGradient(...args) { return new Gradient('radial', args); }
  color(value) {
    const m = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.e-]+)\)$/.exec(value);
    return m ? ['#' + [1, 2, 3].map(i => (+m[i]).toString(16).padStart(2, '0')).join(''), +m[4]] : [value, 1];
  }
  paint(style) {
    if (!(style instanceof Gradient)) return this.color(style);
    const stops = style.stops.map(([o, c]) => { const [hex, a] = this.color(c); return `<stop offset="${n(o * 100)}%" stop-color="${hex}"${a < 1 ? ` stop-opacity="${+a.toFixed(3)}"` : ''}/>`; }).join('');
    const matrix = `matrix(${this.m.map(v => +v.toFixed(4)).join(' ')})`, a = style.args.map(v => +v.toFixed(2));
    const attrs = style.kind === 'linear' ? `x1="${a[0]}" y1="${a[1]}" x2="${a[2]}" y2="${a[3]}"` : `fx="${a[0]}" fy="${a[1]}" fr="${a[2]}" cx="${a[3]}" cy="${a[4]}" r="${a[5]}"`;
    const key = style.kind + attrs + matrix + stops; let id = this.gradientIds.get(key);
    if (!id) { id = 'g' + this.ids++; this.gradientIds.set(key, id); this.defs.push(`<${style.kind}Gradient id="${id}" gradientUnits="userSpaceOnUse" ${attrs} gradientTransform="${matrix}">${stops}</${style.kind}Gradient>`); }
    return [`url(#${id})`, 1];
  }
  visible(pad = 0) { const [x, y, w, h] = this.view; return this.path.length && this.bx[2] + pad >= x && this.bx[0] - pad <= x + w && this.bx[3] + pad >= y && this.bx[1] - pad <= y + h; }
  blend() { const o = this.globalCompositeOperation; return o === 'source-over' ? '' : ` style="mix-blend-mode:${o === 'lighter' ? 'plus-lighter' : o}"`; }
  fill(rule) { if (!this.visible() || this.globalAlpha <= .003) return; const [c, a] = this.paint(this.fillStyle), o = a * this.globalAlpha; if (o <= .003) return; this.out.push(`<path fill="${c}"${o < 1 ? ` fill-opacity="${+o.toFixed(3)}"` : ''}${rule === 'evenodd' ? ' fill-rule="evenodd"' : ''}${this.blend()} d="${this.path.join('')}"/>`); }
  stroke() {
    const [a, b, c, d] = this.m, k = Math.sqrt(Math.abs(a * d - b * c)), w = this.lineWidth * k; if (!this.visible(w) || this.globalAlpha <= .003) return;
    const [col, al] = this.paint(this.strokeStyle), o = al * this.globalAlpha; if (o <= .003) return;
    this.out.push(`<path fill="none" stroke="${col}" stroke-width="${+w.toFixed(2)}"${this.lineCap !== 'butt' ? ` stroke-linecap="${this.lineCap}"` : ''}${this.lineJoin !== 'miter' ? ` stroke-linejoin="${this.lineJoin}"` : ''}${this.dash.length ? ` stroke-dasharray="${this.dash.map(v => n(v * k)).join(' ')}"` : ''}${o < 1 ? ` stroke-opacity="${+o.toFixed(3)}"` : ''}${this.blend()} d="${this.path.join('')}"/>`);
  }
  fillRect(x, y, w, h) { const keep = [this.path, this.bx, this.last]; this.beginPath(); this.rect(x, y, w, h); this.fill(); [this.path, this.bx, this.last] = keep; }
  clip(rule) { const id = 'c' + this.ids++; this.defs.push(`<clipPath id="${id}"><path${rule === 'evenodd' ? ' clip-rule="evenodd"' : ''} d="${this.path.join('')}"/></clipPath>`); this.out.push(`<g clip-path="url(#${id})">`); this.openGroups++; }
  toString({background = ''} = {}) {
    while (this.openGroups > 0) this.closeGroup();
    const body = this.out.join(''), used = new Set([...body.matchAll(/url\(#(\w+)\)/g)].map(m => m[1])), defs = this.defs.filter(d => used.has(/id="(\w+)"/.exec(d)[1])).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.width} ${this.height}" width="${this.width}" height="${this.height}">${defs ? `<defs>${defs}</defs>` : ''}${background}${body}</svg>\n`;
  }
}
