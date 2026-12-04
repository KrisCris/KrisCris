// Builds assets/header.svg: a moonlit gothic skyline, a long sword in the ground,
// and a "CONNECTION LOST" death screen that fades in. Run: node assets/make-header.js
// Fonts (Cinzel, Cormorant Garamond; SIL OFL 1.1) are embedded because GitHub
// won't load web fonts inside an <img>.
const fs = require('fs');
const path = require('path');
const dir = __dirname;
const out = process.argv[2] || path.join(dir, 'header.svg');

// ---- text you might want to change ----
const TITLE = 'CONNECTION LOST';
const EQUIPPED = 'Long Sword · Nikon Z';

const W = 1000, H = 300, GROUND = 262;
const font = f => fs.readFileSync(path.join(dir, 'fonts', f)).toString('base64');

// seeded random so the skyline is the same on every build
let seed = 7;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const r = (a, b) => a + rnd() * (b - a);
const f1 = n => Math.round(n * 10) / 10;

// one gothic building: a block, then a narrow tower with a needle spire,
// a steep gable, or crenellations; thin pinnacles on the corners
function building(x, w, h, lit) {
  const top = GROUND - h;
  let d = `M${f1(x)} ${GROUND}V${f1(top)}H${f1(x + w)}V${GROUND}Z`;
  const kind = rnd();
  if (kind < 0.5) {
    const tw = w * r(0.3, 0.45), tx = x + (w - tw) / 2, th = r(12, 42), sp = tw * r(1.8, 3.2);
    d += `M${f1(tx)} ${f1(top)}V${f1(top - th)}L${f1(tx + tw / 2)} ${f1(top - th - sp)}L${f1(tx + tw)} ${f1(top - th)}V${f1(top)}Z`;
    for (const px of [x, x + w - 4]) { const ph = f1(r(9, 16)); d += `M${f1(px)} ${f1(top)}l2 -${ph}l2 ${ph}Z`; }
  } else if (kind < 0.8) {
    d += `M${f1(x)} ${f1(top)}L${f1(x + w / 2)} ${f1(top - w * r(0.8, 1.2))}L${f1(x + w)} ${f1(top)}Z`;
  } else {
    const n = Math.max(2, Math.round(w / 8)), s = w / (2 * n - 1);
    for (let i = 0; i < n; i++) d += `M${f1(x + i * 2 * s)} ${f1(top)}v-5h${f1(s)}v5Z`;
  }
  let win = '';
  if (lit && h > 34) {
    const k = Math.floor(r(1, 3));
    for (let i = 0; i < k; i++) {
      const wx = x + r(0.2, 0.75) * w, wy = top + r(8, h - 22);
      win += `<rect x="${f1(wx)}" y="${f1(wy)}" width="2.6" height="5" rx="1.3" class="win" style="animation-delay:${f1(r(0, 6))}s"/>`;
    }
  }
  return { d, win };
}

function skyline(x0, x1, hMin, hMax, wMin, wMax, litChance) {
  let x = x0, d = '', win = '';
  while (x < x1) {
    const w = r(wMin, wMax), h = r(hMin, hMax);
    const b = building(x, w, h, rnd() < litChance);
    d += b.d; win += b.win;
    x += w * r(0.75, 1.05);
  }
  return { d, win };
}

// a large cathedral on the left: nave, two towers, tall central spire
function cathedral(cx) {
  const g = GROUND;
  return [
    `M${cx - 95} ${g}V${g - 62}L${cx - 70} ${g - 86}L${cx - 45} ${g - 62}V${g}Z`,
    `M${cx - 58} ${g}V${g - 78}H${cx + 58}V${g}Z`,
    `M${cx - 40} ${g}V${g - 120}L${cx - 30} ${g - 150}L${cx - 20} ${g - 120}V${g}Z`,
    `M${cx + 20} ${g}V${g - 120}L${cx + 30} ${g - 150}L${cx + 40} ${g - 120}V${g}Z`,
    `M${cx - 14} ${g}V${g - 140}L${cx} ${g - 205}L${cx + 14} ${g - 140}V${g}Z`,
    `M${cx + 45} ${g}V${g - 62}L${cx + 70} ${g - 90}L${cx + 95} ${g - 62}V${g}Z`,
  ].join('');
}

const far = skyline(-10, W + 10, 34, 96, 16, 40, 0.4);
const near = skyline(-10, W + 10, 10, 40, 22, 52, 0);

// long sword, tip planted at the origin; drawn upward and tilted
const wrap = Array.from({ length: 7 }, (_, i) =>
  `<path d="M0 ${-122 - i * 6.4}l3.2 3.2l-3.2 3.2l-3.2-3.2z" class="wrap"/>`).join('');
const sword = `
<g transform="translate(872 ${GROUND + 4}) rotate(-9)">
  <ellipse cx="34" cy="0" rx="58" ry="5" class="shade"/>
  <path d="M-1.5 0C-3 -40 -4 -80 -3.6 -112H3.6C4.6 -80 4 -40 1.5 0Z" fill="url(#blade)"/>
  <path d="M-1.5 0C-3 -40 -4 -80 -3.6 -112H-2.2C-2.6 -80 -1.8 -40 -0.4 0Z" class="edge"/>
  <rect x="-4.6" y="-117" width="9.2" height="5" rx="1" class="brass"/>
  <ellipse cx="0" cy="-118.5" rx="12" ry="3.2" class="guard"/>
  <rect x="-3.6" y="-166" width="7.2" height="47" rx="2.5" class="grip"/>
  ${wrap}
  <rect x="-4.4" y="-170" width="8.8" height="5" rx="1.5" class="brass"/>
  <path d="M3.2 -150c9 3 15 12 24 14c-8 3-17-2-23-8z" class="tassel"/>
  <ellipse cx="0" cy="1" rx="11" ry="3.2" class="mound"/>
</g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">CONNECTION LOST</title>
<desc id="d">A moonlit gothic skyline with a long sword planted in the ground. The words CONNECTION LOST fade in on a dark band, followed by a retry prompt. Equipped: ${EQUIPPED}.</desc>
<defs>
<style>
@font-face{font-family:"Cinzel";src:url(data:font/woff2;base64,${font('cinzel-500.woff2')}) format("woff2");font-weight:500}
@font-face{font-family:"Cormorant";src:url(data:font/woff2;base64,${font('cormorant-garamond-500.woff2')}) format("woff2");font-weight:500}
.far{fill:#1f1d26}.near{fill:#121117}.ground{fill:#09090c}.win{fill:#eadcb6;opacity:.55;animation:flick 7s ease-in-out infinite}
.shade{fill:#000;opacity:.5}.edge{fill:#e6e8ee;opacity:.75}.guard{fill:#2a2420}.brass{fill:#8a7350}.grip{fill:#1a1416}.wrap{fill:#5a4a3c}
.tassel{fill:#6e1118}.mound{fill:#08080b}
.title{font:500 50px "Cinzel","Trajan Pro","Times New Roman",serif;letter-spacing:7px;fill:url(#red);text-anchor:middle}
.ui{font:500 21px "Cormorant",Georgia,serif;fill:#d8d0bd}.dim{fill:#77727e}.hud{font:500 18px "Cormorant",Georgia,serif;fill:#b9b2a2}
.band{opacity:0;animation:fade 2.4s .3s ease-out forwards}
.tw{opacity:0;transform-box:fill-box;transform-origin:center;animation:fade 2.6s .7s ease-out forwards,zoom 9s .7s cubic-bezier(.2,.6,.3,1) forwards}
.later{opacity:0;animation:fade 1.2s 3.4s ease-out forwards}
.blink{animation:blink 1.1s steps(1) 3.4s infinite}
.mist{animation:drift 38s ease-in-out infinite alternate}.mist2{animation:drift 52s ease-in-out infinite alternate-reverse}
@keyframes fade{to{opacity:1}}
@keyframes zoom{from{transform:scale(.965)}to{transform:scale(1.03)}}
@keyframes blink{50%{opacity:0}}
@keyframes flick{0%,100%{opacity:.55}45%{opacity:.25}55%{opacity:.6}}
@keyframes drift{from{transform:translateX(-40px)}to{transform:translateX(40px)}}
@media (prefers-reduced-motion:reduce){.band,.tw,.later{animation:none;opacity:1}.blink,.mist,.mist2,.win{animation:none}}
</style>
<clipPath id="frame"><rect width="${W}" height="${H}" rx="14"/></clipPath>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040508"/><stop offset=".75" stop-color="#131219"/><stop offset="1" stop-color="#1c1a21"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#efe7d2" stop-opacity=".22"/><stop offset=".45" stop-color="#efe7d2" stop-opacity=".07"/><stop offset="1" stop-color="#efe7d2" stop-opacity="0"/></radialGradient>
<radialGradient id="moon" cx=".42" cy=".4"><stop offset="0" stop-color="#f3eee1"/><stop offset=".8" stop-color="#ddd3bd"/><stop offset="1" stop-color="#c9bda4"/></radialGradient>
<radialGradient id="hush"><stop offset="0" stop-color="#000" stop-opacity=".7"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="fog"><stop offset="0" stop-color="#9a95a6" stop-opacity=".14"/><stop offset="1" stop-color="#9a95a6" stop-opacity="0"/></radialGradient>
<linearGradient id="blade" x1="0" x2="1"><stop offset="0" stop-color="#a7adb9"/><stop offset="1" stop-color="#3b3f49"/></linearGradient>
<linearGradient id="red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cf2a2e"/><stop offset="1" stop-color="#7c0d13"/></linearGradient>
<linearGradient id="bandx"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".14" stop-color="#000" stop-opacity=".8"/><stop offset=".86" stop-color="#000" stop-opacity=".8"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
<linearGradient id="bandy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".28" stop-color="#fff"/><stop offset=".72" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="bandm"><rect y="108" width="${W}" height="90" fill="url(#bandy)"/></mask>
</defs>
<g clip-path="url(#frame)">
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<circle cx="790" cy="58" r="150" fill="url(#glow)"/>
<circle cx="790" cy="58" r="50" fill="url(#moon)"/>
<g fill="#b9ad94" opacity=".35"><circle cx="774" cy="48" r="8"/><circle cx="804" cy="72" r="5.5"/><circle cx="797" cy="40" r="3.5"/><circle cx="773" cy="76" r="3"/></g>
<path class="far" d="${far.d}"/>
<path class="far" d="${cathedral(205)}"/>
${far.win}
<ellipse class="mist" cx="330" cy="236" rx="360" ry="34" fill="url(#fog)"/>
<path class="near" d="${near.d}"/>
${near.win}
<rect class="ground" y="${GROUND}" width="${W}" height="${H - GROUND}"/>
${sword}
<ellipse class="mist2" cx="640" cy="268" rx="420" ry="26" fill="url(#fog)"/>
<g class="band"><rect y="108" width="${W}" height="90" fill="url(#bandx)" mask="url(#bandm)"/><ellipse cx="500" cy="226" rx="150" ry="24" fill="url(#hush)"/></g>
<text x="500" y="168" class="title tw">${TITLE}</text>
<g class="later">
<text x="470" y="232" class="ui" text-anchor="end"><tspan class="blink">›</tspan> Retry</text>
<text x="530" y="232" class="ui dim">Quit</text>
</g>
<text x="28" y="${H - 14}" class="hud later"><tspan class="dim">Equipped </tspan>${EQUIPPED}</text>
</g>
</svg>
`;
fs.writeFileSync(out, svg);
console.log('wrote', out, (svg.length / 1024).toFixed(1) + ' KB');
