// Generates assets/header.svg: a hex-editor view of a "save file" about the profile owner.
// Edit `rows` (16 bytes max each: strings, or numbers for raw bytes) and `sels`,
// then run: node assets/make-header.js
const fs = require('fs');
const path = require('path');
const out = process.argv[2] || path.join(__dirname, 'header.svg');

const rows = [
  ['HELLO WORLD!!!\r\n'],
  ['main: Long Sword'],
  ['fave: Bloodborne'],
  ['cam: Nikon Z'],
  ['deaths: ', 0xFF, 0xFF, 0xFF, 0xFF],
  ['status: connlost'],
  ['save: modified'],
].map(parts => {
  const b = parts.flatMap(p => typeof p === 'number' ? [p] : [...Buffer.from(p, 'latin1')]);
  if (b.length > 16) throw new Error('row longer than 16 bytes: ' + parts.join(''));
  while (b.length < 16) b.push(0);
  return b;
});

// selections the editor cycles through: [row, startCol, len, optional note]
const sels = [[1, 6, 10], [2, 6, 10], [4, 8, 4, 'overflowed'], [5, 8, 8]];

const CW = 9;            // monospace char width at 15px
const RH = 28;           // row height
const X0 = 28;           // offset column
const XH = X0 + 8 * CW + 28;   // hex column start
const BW = 3 * CW;       // byte pitch
const hexX = c => XH + c * BW + (c >= 8 ? CW : 0);
const XA = hexX(15) + 2 * CW + 30; // ascii column start
const ascX = c => XA + c * CW;
const PX = ascX(16) + 30;          // inspector panel x
const W = PX + 250, TOP = 58, H = TOP + rows.length * RH + 46;

const hx = n => n.toString(16).toUpperCase().padStart(2, '0');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const printable = b => b >= 0x20 && b < 0x7f;

let body = '';
rows.forEach((r, i) => {
  const y = TOP + i * RH + 19;
  let g = `<g class="row" style="animation-delay:${(0.15 + i * 0.12).toFixed(2)}s">`;
  g += `<text x="${X0}" y="${y}" class="off">${(i * 16).toString(16).padStart(8, '0')}</text>`;
  r.forEach((b, c) => {
    const cls = b === 0 ? 'z' : printable(b) ? 'h' : 'n';
    g += `<text x="${hexX(c) + CW}" y="${y}" class="${cls}" text-anchor="middle">${hx(b)}</text>`;
  });
  // one element per char so columns stay aligned whatever monospace font the viewer has
  r.forEach((b, c) => {
    if (b === 0x20) return;
    const ch = printable(b) ? String.fromCharCode(b) : '.';
    g += `<text x="${ascX(c) + CW / 2}" y="${y}" class="${printable(b) ? 'a' : 'z'}" text-anchor="middle">${esc(ch)}</text>`;
  });
  g += '</g>';
  body += g;
});

// selection highlights + inspector text, one group per selection
const u32 = b => (b[0] | b[1] << 8 | b[2] << 16 | b[3] << 24) >>> 0;
const u16 = b => b[0] | b[1] << 8;
let selG = '';
const utf8 = b => { try { return `"${new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(b))}"`; } catch { return '(invalid)'; } };
sels.forEach(([r, s, n, note], k) => {
  const bytes = rows[r].slice(s, s + n);
  const y = TOP + r * RH + 4;
  const x1 = hexX(s) - 5, x2 = hexX(s + n - 1) + 2 * CW + 5;
  const lines = [
    ['offset', '0x' + (r * 16 + s).toString(16).toUpperCase().padStart(2, '0')],
    ['length', `${n} bytes`],
    ['utf-8', utf8(bytes)],
    ['u16 le', String(u16(bytes))],
    ['u32 le', String(u32(bytes))],
  ];
  if (note) lines.push(['note', note]);
  let t = `<g class="sel s${k}">`;
  t += `<rect x="${x1}" y="${y}" width="${x2 - x1}" height="${RH - 6}" rx="4" class="hl"/>`;
  t += `<rect x="${ascX(s) - 2}" y="${y}" width="${n * CW + 4}" height="${RH - 6}" rx="3" class="hl"/>`;
  lines.forEach(([k2, v], j) => {
    const yy = TOP + 50 + j * 25;
    t += `<text x="${PX + 20}" y="${yy}" class="k">${k2}</text>`;
    t += `<text x="${PX + 92}" y="${yy}" class="${j === 2 || k2 === 'note' ? 'v hv' : 'v'}">${esc(v)}</text>`;
  });
  t += '</g>';
  selG += t;
});

const per = 3, cyc = per * sels.length, start = 1.2;
// each selection is shown for `per` seconds of a `cyc`-second loop
const on = (100 / sels.length).toFixed(2);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">KrisCris.sav</title>
<desc id="d">A hex editor showing a small save file: HELLO WORLD, main weapon Long Sword, favourite game Bloodborne, camera Nikon Z, a death counter overflowed at FFFFFFFF, status connlost, save modified.</desc>
<style>
text{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono","DejaVu Sans Mono",monospace;font-size:15px}
.bg{fill:#0f1419}.bar{fill:#171d24}.line{stroke:#232b34}
.dot{fill:#2c3540}.title{fill:#e6edf3;font-weight:600}.meta{fill:#6b7682;font-size:13px}
.off{fill:#4f8fa8}.h{fill:#c9d4de}.z{fill:#38414b}.n{fill:#6b7682}.a{fill:#e6edf3}
.ph{fill:#141a20}.pt{fill:#6b7682;font-size:13px}.k{fill:#6b7682;font-size:14px}.v{fill:#e6edf3;font-size:14px}.hv{fill:#ff5c93}
.hl{fill:#ff2e7e;fill-opacity:.18;stroke:#ff2e7e;stroke-width:1.5}
.row{opacity:0;animation:in .35s ease-out forwards}
@keyframes in{from{opacity:0;transform:translateX(-6px)}to{opacity:1;transform:none}}
.sel{opacity:0;animation:cyc ${cyc}s linear infinite}
${sels.map((_, k) => `.s${k}{animation-delay:${(start + k * per).toFixed(1)}s}`).join('')}
@keyframes cyc{0%{opacity:0}2%{opacity:1}${(+on - 2).toFixed(2)}%{opacity:1}${on}%{opacity:0}100%{opacity:0}}
.cur{animation:blink 1s steps(1) infinite}@keyframes blink{50%{opacity:0}}
@media (prefers-reduced-motion:reduce){.row{animation:none;opacity:1}.sel{animation:none}.s0{opacity:1}.cur{animation:none}}
</style>
<rect class="bg" width="${W}" height="${H}" rx="12"/>
<path class="bar" d="M12 0H${W - 12}a12 12 0 0 1 12 12V40H0V12A12 12 0 0 1 12 0z"/>
<circle class="dot" cx="24" cy="20" r="5.5"/><circle class="dot" cx="42" cy="20" r="5.5"/><circle class="dot" cx="60" cy="20" r="5.5"/>
<text x="84" y="25" class="title">KrisCris.sav</text>
<text x="${W - 24}" y="25" class="meta" text-anchor="end">${rows.length * 16} bytes · modified</text>
${Array.from({ length: 16 }, (_, c) => `<text x="${hexX(c) + CW}" y="${TOP - 4}" class="meta" text-anchor="middle">${hx(c)}</text>`).join('')}
<line class="line" x1="${PX}" y1="40" x2="${PX}" y2="${H}"/>
<text x="${PX + 20}" y="${TOP + 20}" class="pt">Data inspector</text>
${body}
${selG}
<text x="${X0}" y="${H - 16}" class="meta">ready<tspan class="cur" fill="#ff2e7e"> ▍</tspan></text>
<text x="${PX - 30}" y="${H - 16}" class="meta" text-anchor="end">little-endian · 16 bytes/row</text>
</svg>
`;
fs.writeFileSync(out, svg);
console.log('wrote', out, W + 'x' + H);
