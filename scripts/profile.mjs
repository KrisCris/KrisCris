// Builds profile/profile.svg: one window holding the hex-editor header, the
// contribution snake, stats and top languages, all in the same style.
//
//   GITHUB_TOKEN=... node scripts/profile.mjs   real data (what the workflow runs)
//   node scripts/profile.mjs --sample           sample numbers, for previewing the layout
//
// The snake comes from profile/snake.svg (Platane/snk); this script recolours it.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const USER = process.env.GITHUB_USER || 'KrisCris';
const OUT = path.join(ROOT, 'profile', 'profile.svg');

// ---- hex view: up to 16 bytes per row (strings, or numbers for raw bytes) ----
const ROWS = [
  ['HELLO WORLD!!!\r\n'],
  ['SWE, WashU alum'],
  ['builds: anything'],
  ['shoots: Nikon Z'],
  ['watches: anime'],
  ['status: connlost'],
];
// selections the inspector cycles through: [row, startCol, len, optional note]
const SELS = [[1, 0, 15], [2, 8, 8, 'apps/cli/web/games'], [3, 8, 7, 'landscapes'], [4, 9, 5]];

// ---- languages: same weighting and hidden list as the old top-languages card ----
const HIDE = ['rich text format', 'shaderlab', 'html', 'css', 'jupyter notebook', 'ruby', 'hlsl', 'asl'];
const SIZE_W = 0.5, COUNT_W = 0.5, LANGS = 12;
// Forks and mirrors never count. List other repos here whose code isn't yours
// (imported copies, course starter code). profile/languages.json shows what each repo adds.
const EXCLUDE_REPOS = [
  'the-dragon-lord-nx-mirror', // imported copy of another project
  'CSE412-Intro2AI-Pacman',    // mostly course starter code
];

// ---- colours: pick a theme here, or preview one with --theme=name ----
const THEME = 'pastel';
const BASE = {
  bg: '#151515', bar: '#1d1d1f', line: '#2a2a2d', dim: '#6f6f73', mid: '#9f9f9f', ink: '#f2f2f2', hexInk: '#c4c4c8',
  val: '#e8e8ea', dot: '#333336', zero: '#3a3a3e', track: '#222226',
  accent: '#bc7af5', off: '#8f7aa8', statVal: '#e8e8ea', snake: '#f1e4ff',
  grid: ['#222226', '#3b2d57', '#5e4290', '#8b5fd0', '#bc7af5'],
  langs: 'accent', // 'accent' = every bar in the accent colour, 'linguist' = GitHub's colour per language
  soften: 0,       // 0..1, mixes language colours toward white
};
const THEMES = {
  violet: BASE,
  langs: { ...BASE, langs: 'linguist' },
  github: {
    ...BASE, bg: '#0d1117', bar: '#161b22', line: '#30363d', dim: '#7d8590', mid: '#9198a1', ink: '#f0f6fc', hexInk: '#c9d1d9',
    val: '#e6edf3', dot: '#30363d', zero: '#30363d', track: '#21262d',
    accent: '#d2a8ff', off: '#58a6ff', statVal: '#79c0ff', snake: '#d2a8ff',
    grid: ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'], langs: 'linguist',
  },
  pastel: {
    ...BASE, bg: '#1e1e2e', bar: '#181825', line: '#313244', dim: '#7f849c', mid: '#a6adc8', ink: '#cdd6f4', hexInk: '#bac2de',
    val: '#cdd6f4', dot: '#45475a', zero: '#45475a', track: '#313244',
    accent: '#f5c2e7', off: '#89b4fa', statVal: '#fab387', snake: '#f9e2af',
    grid: ['#313244', '#2f5546', '#4f8a68', '#7fbf8c', '#a6e3a1'], langs: 'linguist', soften: 0.25,
  },
};
const themeArg = process.argv.find(a => a.startsWith('--theme='));
const C = THEMES[themeArg ? themeArg.slice(8) : process.env.PROFILE_THEME || THEME];
if (!C) throw new Error('unknown theme; pick one of ' + Object.keys(THEMES).join(', '));

// keep language colours readable on the background (e.g. PowerShell's navy)
const rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mixW = (c, t) => c.map(v => Math.round(v + (255 - v) * t));
const toHex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
function langFill(color) {
  if (C.langs !== 'linguist' || !color) return C.accent;
  const base = rgb(color), bg = rgb(C.bg);
  let t = C.soften, c = mixW(base, t);
  while (ratio(c, bg) < 3.2 && t < 1) { t += 0.06; c = mixW(base, t); }
  return toHex(c);
}

const SAMPLE = {
  stats: { stars: 647, commits: 761, prs: 141, issues: 156, contributed: 11 },
  langs: [['Python', 23.97, '#3572A5'], ['JavaScript', 15.12, '#f1e05a'], ['Rust', 12.93, '#dea584'], ['TypeScript', 10.89, '#3178c6'],
    ['Java', 9.11, '#b07219'], ['Vue', 7.45, '#41b883'], ['Dart', 5.18, '#00B4AB'], ['PowerShell', 3.88, '#012456'],
    ['Shell', 2.99, '#89e051'], ['C#', 2.98, '#178600'], ['Astro', 2.8, '#ff5a03'], ['PHP', 2.7, '#4F5D95']],
};

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-readme' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GitHub API: ${res.status} ${JSON.stringify(json.errors || json)}`);
  return json.data;
}

async function fetchData() {
  const head = await gql(`query($login:String!){user(login:$login){
    contributionsCollection{totalCommitContributions contributionCalendar{totalContributions}}
    repositoriesContributedTo(first:1,contributionTypes:[COMMIT,ISSUE,PULL_REQUEST,REPOSITORY]){totalCount}
    pullRequests(first:1){totalCount} openIssues:issues(states:OPEN){totalCount} closedIssues:issues(states:CLOSED){totalCount}}}`, { login: USER });
  const u = head.user;
  let stars = 0, after = null;
  const langs = new Map(), colors = {}, breakdown = [];
  for (let page = 0; page < 5; page++) {
    const d = await gql(`query($login:String!,$after:String){user(login:$login){repositories(first:100,after:$after,ownerAffiliations:OWNER){
      nodes{name isFork isMirror isArchived isPrivate stargazerCount languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}}
      pageInfo{hasNextPage endCursor}}}}`, { login: USER, after });
    const r = d.user.repositories;
    for (const repo of r.nodes) {
      stars += repo.stargazerCount;
      const skip = repo.isFork ? 'fork' : repo.isMirror ? 'mirror' : EXCLUDE_REPOS.includes(repo.name) ? 'excluded' : null;
      const sizes = {};
      for (const { size, node } of repo.languages.edges) {
        colors[node.name] = node.color;
        if (HIDE.includes(node.name.toLowerCase())) continue;
        sizes[node.name] = size;
        if (skip) continue;
        const l = langs.get(node.name) || { size: 0, count: 0 };
        l.size += size; l.count += 1;
        langs.set(node.name, l);
      }
      // never name private repos in the public breakdown
      if (!repo.isPrivate) breakdown.push({ repo: repo.name, counted: !skip, ...(skip && { skipped: skip }), archived: repo.isArchived, bytes: sizes });
    }
    if (!r.pageInfo.hasNextPage) break;
    after = r.pageInfo.endCursor;
  }
  const weighted = [...langs].map(([n, l]) => [n, l.size ** SIZE_W * l.count ** COUNT_W]).sort((a, b) => b[1] - a[1]).slice(0, LANGS);
  const total = weighted.reduce((s, [, w]) => s + w, 0);
  breakdown.sort((a, b) => Object.values(b.bytes).reduce((x, y) => x + y, 0) - Object.values(a.bytes).reduce((x, y) => x + y, 0));
  return {
    stats: {
      stars,
      commits: u.contributionsCollection.totalCommitContributions, // public commits, as the old stats card counted them
      prs: u.pullRequests.totalCount,
      issues: u.openIssues.totalCount + u.closedIssues.totalCount,
      contributed: u.repositoriesContributedTo.totalCount,
    },
    langs: weighted.map(([n, w]) => [n, (w / total) * 100, colors[n]]),
    contributions: u.contributionsCollection.contributionCalendar.totalContributions,
    breakdown,
  };
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const hx = n => n.toString(16).toUpperCase().padStart(2, '0');
const printable = b => b >= 0x20 && b < 0x7f;
const f1 = n => Math.round(n * 10) / 10;

function render({ stats, langs, contributions }, snakeSvg, updated) {
  // geometry shared by every section, so columns line up top to bottom
  const CW = 9, RH = 28, X0 = 28;
  const XH = X0 + 8 * CW + 28, BW = 3 * CW;
  const hexX = c => XH + c * BW + (c >= 8 ? CW : 0);
  const XA = hexX(15) + 2 * CW + 30, ascX = c => XA + c * CW;
  const PX = ascX(16) + 30;            // right column (inspector, stats)
  const W = PX + 285, KX = PX + 20, VX = PX + 150;
  const rows = ROWS.map(parts => {
    const b = parts.flatMap(p => typeof p === 'number' ? [p] : [...Buffer.from(p, 'latin1')]);
    if (b.length > 16) throw new Error('row longer than 16 bytes: ' + parts.join(''));
    while (b.length < 16) b.push(0);
    return b;
  });

  // section 1: hex view + inspector
  const TOP = 58, S1 = TOP + rows.length * RH + 20;
  let hex = '';
  rows.forEach((r, i) => {
    const y = TOP + i * RH + 19;
    hex += `<g class="k-row" style="animation-delay:${(0.15 + i * 0.12).toFixed(2)}s"><text x="${X0}" y="${y}" class="k-off">${(i * 16).toString(16).padStart(8, '0')}</text>`;
    r.forEach((b, c) => { hex += `<text x="${hexX(c) + CW}" y="${y}" class="${b === 0 ? 'k-z' : printable(b) ? 'k-h' : 'k-n'}" text-anchor="middle">${hx(b)}</text>`; });
    r.forEach((b, c) => {
      if (b === 0x20) return;
      hex += `<text x="${ascX(c) + CW / 2}" y="${y}" class="${printable(b) ? 'k-a' : 'k-z'}" text-anchor="middle">${esc(printable(b) ? String.fromCharCode(b) : '.')}</text>`;
    });
    hex += '</g>';
  });
  const u16 = b => b[0] | b[1] << 8, u32 = b => (b[0] | b[1] << 8 | b[2] << 16 | b[3] << 24) >>> 0;
  const utf8 = b => { try { return `"${new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(b))}"`; } catch { return '(invalid)'; } };
  let sel = '';
  SELS.forEach(([r, s, n, note], k) => {
    const bytes = rows[r].slice(s, s + n), y = TOP + r * RH + 4;
    const x1 = hexX(s) - 5, x2 = hexX(s + n - 1) + 2 * CW + 5;
    const lines = [['offset', '0x' + hx(r * 16 + s)], ['length', `${n} bytes`], ['utf-8', utf8(bytes)], ['u16 le', u16(bytes)], ['u32 le', u32(bytes)]];
    if (note) lines.push(['note', note]);
    sel += `<g class="k-sel k-s${k}"><rect x="${x1}" y="${y}" width="${x2 - x1}" height="${RH - 6}" rx="4" class="k-hl"/><rect x="${ascX(s) - 2}" y="${y}" width="${n * CW + 4}" height="${RH - 6}" rx="3" class="k-hl"/>`;
    lines.forEach(([key, v], j) => {
      const yy = TOP + 50 + j * 25;
      sel += `<text x="${KX}" y="${yy}" class="k-k">${key}</text><text x="${KX + 72}" y="${yy}" class="k-v${j === 2 || key === 'note' ? ' k-acc' : ''}">${esc(v)}</text>`;
    });
    sel += '</g>';
  });

  // section 2: contribution snake (left) + stats (right)
  const S2 = S1 + 188, gridW = PX - 30 - X0, sc = gridW / 848, gy = S1 + 44;
  const sm = snakeSvg.match(/<style>([\s\S]*?)<\/style>([\s\S]*)<\/svg>\s*$/);
  if (!sm) throw new Error('profile/snake.svg is not a snk output');
  const snake = `<svg x="${f1(X0 - 16 * sc)}" y="${f1(gy - 32 * sc)}" width="${f1(880 * sc)}" height="${f1(192 * sc)}" viewBox="-16 -32 880 192" overflow="visible">${sm[2]}</svg>`;
  const statRows = [['stars earned', stats.stars], ['commits (1y)', stats.commits], ['pull requests', stats.prs], ['issues', stats.issues], ['contributed to', stats.contributed]];
  const statsSvg = statRows.map(([k, v], j) => `<text x="${KX}" y="${S1 + 52 + j * 25}" class="k-k">${k}</text><text x="${VX}" y="${S1 + 52 + j * 25}" class="k-sv">${esc(v.toLocaleString('en-US'))}</text>`).join('');
  const lgEnd = PX - 30 - 40; // squares end here; "more" sits after them
  const legend = `<text x="${lgEnd - 5 * 14 - 6}" y="${S1 + 24}" class="k-meta" text-anchor="end">less</text>`
    + C.grid.map((c, i) => `<rect x="${lgEnd - (5 - i) * 14}" y="${S1 + 14}" width="10" height="10" rx="2" fill="${c}"/>`).join('')
    + `<text x="${lgEnd + 2}" y="${S1 + 24}" class="k-meta">more</text>`;

  // section 3: languages, three columns of four
  const H = S2 + 4 * 26 + 50 + 40, max = Math.max(...langs.map(l => l[1]));
  const colW = (W - X0 * 2) / 3, barX = 112, barW = colW - barX - 86;
  const langSvg = langs.map(([n, p, color], i) => {
    const cx = X0 + Math.floor(i / 4) * colW, y = S2 + 52 + (i % 4) * 26;
    const w = Math.max(2, (p / max) * barW);
    return `<text x="${cx}" y="${y}" class="k-v">${esc(n)}</text>`
      + `<rect x="${f1(cx + barX)}" y="${y - 9}" width="${f1(barW)}" height="8" rx="2" fill="${C.track}"/>`
      + `<rect x="${f1(cx + barX)}" y="${y - 9}" width="${f1(w)}" height="8" rx="2" fill="${langFill(color)}" class="k-grow" style="animation-delay:${(0.4 + i * 0.05).toFixed(2)}s"/>`
      + `<text x="${f1(cx + barX + barW + 70)}" y="${y}" class="k-k" text-anchor="end">${p.toFixed(1)}%</text>`;
  }).join('');

  const per = 3, cyc = per * SELS.length, on = 100 / SELS.length;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="k-t k-d">
<title id="k-t">KrisCris.sav</title>
<desc id="k-d">A hex editor window. The file reads: HELLO WORLD, SWE and WashU alum, builds anything, shoots Nikon Z, watches anime, status connlost. Below it a snake eats the GitHub contribution graph. Stats: ${statRows.map(([k, v]) => `${k} ${v}`).join(', ')}. Top languages: ${langs.map(([n, p]) => `${n} ${p.toFixed(1)}%`).join(', ')}.</desc>
<style>
${sm[1]}
:root{--cb:#ffffff06;--cs:${C.snake};--ce:${C.grid[0]};${C.grid.map((c, i) => `--c${i}:${c};`).join('')}}
text{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono","DejaVu Sans Mono",monospace;font-size:15px}
.k-title{fill:${C.ink};font-weight:600}.k-meta{fill:${C.dim};font-size:13px}.k-label{fill:${C.dim};font-size:13px}
.k-off{fill:${C.off}}.k-h{fill:${C.hexInk}}.k-z{fill:${C.zero}}.k-n{fill:${C.mid}}.k-a{fill:${C.ink}}
.k-k{fill:${C.dim};font-size:14px}.k-v{fill:${C.val};font-size:14px}.k-sv{fill:${C.statVal};font-size:14px}.k-acc{fill:${C.accent}}
.k-hl{fill:${C.accent};fill-opacity:.16;stroke:${C.accent};stroke-width:1.5}
.k-row{opacity:0;animation:k-in .35s ease-out forwards}
@keyframes k-in{from{opacity:0;transform:translateX(-6px)}to{opacity:1;transform:none}}
.k-sel{opacity:0;animation:k-cyc ${cyc}s linear infinite}
${SELS.map((_, k) => `.k-s${k}{animation-delay:${(1.2 + k * per).toFixed(1)}s}`).join('')}
@keyframes k-cyc{0%{opacity:0}2%{opacity:1}${(on - 2).toFixed(2)}%{opacity:1}${on.toFixed(2)}%{opacity:0}100%{opacity:0}}
.k-grow{transform-box:fill-box;transform-origin:left;animation:k-grow .9s cubic-bezier(.2,.7,.3,1) backwards}
@keyframes k-grow{from{transform:scaleX(0)}}
.k-cur{animation:k-blink 1s steps(1) infinite}@keyframes k-blink{50%{opacity:0}}
@media (prefers-reduced-motion:reduce){.k-row{animation:none;opacity:1}.k-sel{animation:none}.k-s0{opacity:1}.k-grow,.k-cur{animation:none}}
</style>
<rect width="${W}" height="${H}" rx="12" fill="${C.bg}"/>
<path d="M12 0H${W - 12}a12 12 0 0 1 12 12V40H0V12A12 12 0 0 1 12 0z" fill="${C.bar}"/>
${[24, 42, 60].map(x => `<circle cx="${x}" cy="20" r="5.5" fill="${C.dot}"/>`).join('')}
<text x="84" y="25" class="k-title">KrisCris.sav</text>
<text x="${W - 24}" y="25" class="k-meta" text-anchor="end">${rows.length * 16} bytes · modified</text>
<g stroke="${C.line}"><line x1="${PX}" y1="40" x2="${PX}" y2="${S2}"/><line x1="0" y1="${S1}" x2="${W}" y2="${S1}"/><line x1="0" y1="${S2}" x2="${W}" y2="${S2}"/><line x1="0" y1="${H - 40}" x2="${W}" y2="${H - 40}"/></g>
${Array.from({ length: 16 }, (_, c) => `<text x="${hexX(c) + CW}" y="${TOP - 4}" class="k-meta" text-anchor="middle">${hx(c)}</text>`).join('')}
<text x="${KX}" y="${TOP + 20}" class="k-label">Data inspector</text>
${hex}
${sel}
<text x="${X0}" y="${S1 + 24}" class="k-label">activity · ${contributions ? `${contributions.toLocaleString('en-US')} contributions in the last year` : 'last 12 months'}</text>
${legend}
${snake}
<text x="${KX}" y="${S1 + 24}" class="k-label">GitHub stats</text>
${statsSvg}
<text x="${X0}" y="${S2 + 24}" class="k-label">languages · weighted by size and repo count</text>
${langSvg}
<text x="${X0}" y="${H - 15}" class="k-meta">ready<tspan class="k-cur" fill="${C.accent}"> ▍</tspan></text>
<text x="${W - 24}" y="${H - 15}" class="k-meta" text-anchor="end">updated ${updated} · little-endian · 16 bytes/row</text>
</svg>
`;
}

const sample = process.argv.includes('--sample');
if (!sample && !process.env.GITHUB_TOKEN) {
  console.error('Set GITHUB_TOKEN, or pass --sample to preview with sample numbers.');
  process.exit(1);
}
const data = sample ? SAMPLE : await fetchData();
const snakeSvg = fs.readFileSync(path.join(ROOT, 'profile', 'snake.svg'), 'utf8');
const updated = new Date().toISOString().slice(0, 10);
fs.writeFileSync(OUT, render(data, snakeSvg, updated));
if (data.breakdown) fs.writeFileSync(path.join(ROOT, 'profile', 'languages.json'), JSON.stringify(data.breakdown, null, 1) + '\n');
console.log(`wrote ${path.relative(ROOT, OUT)}${sample ? ' (sample data)' : ''}`, JSON.stringify(data.stats));
