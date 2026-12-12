// Small, dependency-free RGBA PNG for the native and web Image fallback. Stored
// DEFLATE blocks keep encoding bounded and avoid relying on a DOM or Node codecs.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const crc32 = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let n = 0; n < 8; n++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
  return i;
});

export function pngUri(rgba: Uint8ClampedArray, w: number, h: number) {
  const stride = 4*w + 1;
  const raw = new Uint8Array(stride*h);
  for (let y = 0; y < h; y++) raw.set(rgba.subarray(y*w*4,(y+1)*w*4),y*stride+1);
  const size = raw.length + Math.ceil(raw.length/65535)*5 + 6;
  const png = new Uint8Array(57+size);
  const view = new DataView(png.buffer);
  png.set([137,80,78,71,13,10,26,10]);
  let pos = 8;
  function word(n: number) {
    view.setUint32(pos,n);
    pos += 4;
  }
  function chunk(type: string, length: number, fill: () => void) {
    word(length);
    const start = pos;
    for (const c of type) png[pos++] = c.charCodeAt(0);
    fill();
    let crc = -1;
    for (let i = start; i < pos; i++) crc = (crc >>> 8) ^ crc32[(crc ^ png[i]) & 255];
    word(~crc);
  }
  chunk('IHDR',13,() => {
    word(w);
    word(h);
    png[pos++] = 8;
    png[pos++] = 6;
    pos += 3;
  });
  chunk('IDAT',size,() => {
    png[pos++] = 120;
    png[pos++] = 1;
    for (let i = 0; i < raw.length; i += 65535) {
      const n = Math.min(raw.length-i,65535);
      png[pos++] = Number(i+n === raw.length);
      view.setUint16(pos,n,true);
      view.setUint16(pos+2,~n,true);
      png.set(raw.subarray(i,i+n),pos+4);
      pos += n+4;
    }
    let a = 1, b = 0;
    for (let i = 0; i < raw.length; i++) {
      a = (a+raw[i]) % 65521;
      b = (b+a) % 65521;
    }
    word((b << 16) | a);
  });
  chunk('IEND',0,() => {});
  let result = 'data:image/png;base64,';
  for (let i = 0; i < png.length; i += 3) {
    const v = (png[i] << 16) | (png[i+1] << 8) | png[i+2];
    result += alphabet[v >> 18] + alphabet[(v >> 12) & 63] +
      (i+1 < png.length ? alphabet[(v >> 6) & 63] : '=') + (i+2 < png.length ? alphabet[v & 63] : '=');
  }
  return result;
}
