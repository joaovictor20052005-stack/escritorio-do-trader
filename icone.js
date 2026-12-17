// Ícone em pixel art do Escritório do Trader (monitor com gráfico subindo e moeda), gerado sem imagens externas.
const zlib = require('zlib');
const ART = [
  '................................',
  '................................',
  '..############################..',
  '.#ssssssssssssssssssssssssssss#.',
  '.#sddddddddddddddddddddddddds#.',
  '.#sdddddddddddddddddddddgddds#.',
  '.#sddddddddddddddddddddggddds#.',
  '.#sdddddddddddddddddddgdgddds#.',
  '.#sddddddddddddddddddgddddddds#.',
  '.#sdddddddddddddddddgdddddddds#.',
  '.#sddddddddddddddddgddddddddds#.',
  '.#sdddddddddgdddddgdddddddddds#.',
  '.#sddddddddgdgdddgddddddddddds#.',
  '.#sdddddddgdddgdgdddddddddddds#.',
  '.#sddgddddgddddgddddddddddddds#.',
  '.#sdgdgddgdddddddddddddddddds#.',
  '.#sgdddggddddddddddddddddddds#.',
  '.#sddddddddddddddddddddddddds#.',
  '.#sddddddddddddddddddddddddds#.',
  '.#ssssssssssssssssssssssssssss#.',
  '..############################..',
  '.............####...............',
  '.............####.......oooo....',
  '..........##########...oyyyyo...',
  '..........##########..oyyoyyyo..',
  '......................oyoooyyo..',
  '......................oyyoyyyo..',
  '.......................oyyyyo...',
  '........................oooo....',
  '................................',
  '................................',
  '................................',
];
const PAL = { '.': [0, 0, 0, 0], '#': [29, 32, 54, 255], s: [60, 66, 104, 255], d: [8, 12, 26, 255],
  g: [61, 220, 132, 255], o: [176, 120, 20, 255], y: [255, 204, 77, 255] };
const pixel = (x, y) => PAL[(ART[y] || '')[x] || '.'] || PAL['.'];
function png(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const p = pixel(Math.floor(x * 32 / size), Math.floor(y * 32 / size));
      p.forEach((v, k) => raw[y * (size * 4 + 1) + 1 + x * 4 + k] = v);
    }
  }
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function ico() {
const sizes = [256, 64, 48, 32, 16], imgs = sizes.map(png);
const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let off = head.length;
sizes.forEach((s, i) => { const e = 6 + i * 16; head[e] = s % 256; head[e + 1] = s % 256; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(imgs[i].length, e + 8); head.writeUInt32LE(off, e + 12); off += imgs[i].length; });
return Buffer.concat([head, ...imgs]);
}
module.exports = { png, ico };
