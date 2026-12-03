// Vite plugin: static HTML for the spray-pattern URLs (Cloudflare Pages serves x.html at /x) and an SVG per panel.
// Kept in sync with SprayPatternsView.jsx, RecoilViewer.jsx, AppNavBar, MobileTabBar and Footer.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Crown, House, Globe, Trophy, Zap, Crosshair, UserSearch, Scaling, Eye, Pause, Repeat, Film, PlayCircle, Menu, Heart, Ellipsis, Palette } from 'lucide-react';
import { SiDiscord, SiGithub } from 'react-icons/si';
import {
  WEAPON_CLASSES, CLASS_ACCENT, FIRE_MODE_META, MIN_RECOIL_UNITS, shotColor, hasRecoil, getGlobalBounds,
  weaponIconSrc, weaponVideoSrc, patternFacts, skylineShape, skylineGroups, PATTERN_NOTE,
} from '../src/data/recoil/index.js';
import WEAPON_NAMES from '../src/data/recoil/weaponNames.js';
import { SITE_URL, SITE_NAME, GITHUB_URL, AUTHOR_NAME } from '../src/constants.js';
import { generateMetadata, headTags, escapeHTML, META_FIELDS } from '../functions/[[path]].js';

const file = (path) => fileURLToPath(new URL(path, import.meta.url));
const icon = (Icon, className, props) => renderToStaticMarkup(createElement(Icon, { className, ...props }));

// RecoilViewer.jsx geometry.
const VBW = 300;
const VBH = 420;
const PAD = { top: 26, bottom: 40, x: 24 };
const ORIGIN_X = VBW / 2;
const ORIGIN_Y = VBH - PAD.bottom;
const AVAIL_H = ORIGIN_Y - PAD.top;
const AVAIL_HALF_W = VBW / 2 - PAD.x;

// No background, the <img> class themes it.
const dashed = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#374151" stroke-width="0.5" stroke-dasharray="2 4"/>`;
const panelSvg = (title, marks) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VBW} ${VBH}" width="${VBW}" height="${VBH}"><title>${escapeHTML(title)}</title>`
  + [0, 0.25, 0.5, 0.75, 1].map((f) => dashed(PAD.x, PAD.top + f * AVAIL_H, VBW - PAD.x, PAD.top + f * AVAIL_H)).join('')
  + dashed(ORIGIN_X, PAD.top, ORIGIN_X, ORIGIN_Y)
  + `${marks}</svg>`;

// Both panels with every shot fired, Proportional scale.
function panels(weapon, scale) {
  const at = (x, y) => `${(ORIGIN_X + x * scale).toFixed(1)} ${(ORIGIN_Y + y * scale).toFixed(1)}`;
  const last = weapon.pattern.length - 1;
  const r = Math.max(2.6, Math.min(4.5, 110 / weapon.pattern.length));
  const dots = weapon.pattern.map(([x, y], i) => (
    `<circle cx="${(ORIGIN_X + x * scale).toFixed(1)}" cy="${(ORIGIN_Y + y * scale).toFixed(1)}" r="${r.toFixed(1)}" fill="${shotColor(last ? i / last : 0)}"/>`
  )).join('');
  const pattern = panelSvg(`${weapon.name} spray pattern in THE FINALS`,
    `<path d="M${ORIGIN_X - 6} ${ORIGIN_Y}h12M${ORIGIN_X} ${ORIGIN_Y - 6}v12" stroke="#6b7280"/>`
    + (weapon.trajectory.length ? `<path d="M${weapon.trajectory.map(([x, y]) => at(x, y)).join(' L')}" fill="none" stroke="#9ca3af" stroke-opacity="0.45" stroke-dasharray="3 3"/>` : '')
    + dots);
  const pull = weapon.pattern.map(([x, y]) => `${(ORIGIN_X - x * scale).toFixed(1)} ${(PAD.top - y * scale).toFixed(1)}`).join(' L');
  const guide = panelSvg(`${weapon.name} recoil control guide in THE FINALS`,
    `<path d="M${pull}" fill="none" stroke="${CLASS_ACCENT[weapon.class].stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`);
  return { pattern, guide };
}

const bold = (text, tone = 'text-gray-200') => `<span class="${tone} font-medium">${text}</span>`;
const badge = (mode) => {
  const meta = FIRE_MODE_META[mode] || FIRE_MODE_META.auto;
  return `<span class="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-sm border ${meta.cls}">${meta.label}</span>`;
};
const tab = (href, Icon, label, active) => `<a href="${href}"${active ? ' aria-current="page"' : ''} class="relative flex h-full items-center gap-1.5 px-3 text-sm font-medium transition-colors ${active ? 'text-blue-300' : 'text-gray-400 hover:bg-gray-800 hover:text-white'}">`
  + `${icon(Icon, 'w-4 h-4')}${label}${active ? '<span aria-hidden="true" class="absolute inset-x-2.5 bottom-0 h-0.5 rounded-full bg-blue-400"></span>' : ''}</a>`;
const slot = (tag, Icon, label) => `<${tag} aria-label="${label}" class="flex-1 flex flex-col items-center gap-0.5 pt-1.5 pb-2 text-[10px] font-medium text-gray-400"><span class="relative flex h-6 w-11 items-center justify-center rounded-full">${icon(Icon, 'w-5.5 h-5.5')}</span>${label}</${tag.split(' ')[0]}>`;
const stat = (label, value) => `<div class="bg-gray-900/60 rounded-lg px-3 py-2 border border-gray-700"><div class="text-xs text-gray-400 uppercase tracking-wide">${label}</div><div class="text-lg font-bold text-white">${escapeHTML(String(value))}</div></div>`;
// Disabled until the app takes over.
const control = (className, content, label) => `<button type="button" disabled${label ? ` aria-label="${label}"` : ''} class="${className}">${content}</button>`;

function weaponMain({ weapons, selected, images, hasClip }) {
  const name = escapeHTML(selected.name);
  const accent = CLASS_ACCENT[selected.class];
  const recoil = hasRecoil(selected);
  const facts = patternFacts(selected, weapons);
  const shots = selected.pattern.length;
  const ownMaxY = Math.max(...selected.pattern.map((p) => Math.abs(p[1])), 0);
  const timeToEmpty = selected.rpm ? (selected.shots / selected.rpm) * 60 : 0;
  const elapsed = (selected.trajectory.length / selected.fps).toFixed(1);
  // min-w: an unloaded image gives the card no width.
  const panelClass = 'w-full h-auto lg:min-w-[302px] rounded-xl bg-gray-900/80 border border-gray-700';

  const picker = WEAPON_CLASSES.map((cls) => `<div class="flex flex-col sm:flex-row sm:items-center gap-2">
<span class="text-xs font-bold uppercase tracking-wider w-16 shrink-0 ${CLASS_ACCENT[cls].text}">${cls}</span>
<div class="flex gap-2 sm:flex-wrap max-sm:overflow-x-auto max-sm:scrollbar-none max-sm:mask-[linear-gradient(90deg,#000_92%,transparent)]">
${weapons.filter((w) => w.class === cls).map((w) => `<a href="/spray-patterns/${w.key}"${w.key === selected.key ? ' aria-current="true"' : ''} class="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border flex items-center gap-1.5 shrink-0 ${
    w.key === selected.key ? CLASS_ACCENT[cls].pill : 'bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700'}">${escapeHTML(w.name)}${badge(w.fireMode)}</a>`).join('\n')}
</div>
</div>`).join('\n');

  const reading = recoil
    ? `The ${bold('Spray Pattern', 'text-gray-100')} panel shows where each bullet actually lands, coloured from${bold(' first shot', 'text-cyan-300')} to${bold(' last', 'text-rose-300')}`
      + `${ownMaxY > 5 ? `, climbing roughly ${Math.round(ownMaxY)} pixels` : ''}${timeToEmpty ? ` over about ${timeToEmpty.toFixed(1)}s` : ''}. The${bold(' Recoil Control Guide', 'text-gray-100')} is its mirror image: `
      + `pull your mouse along that path while firing to cancel the climb and keep every shot on target. Hit ${bold('Practice')} to trace it and get scored.`
    : `The ${name} fires single, accurate shots with no meaningful spray pattern. Each shot lands where you aim, so there is no climb to counter and no drill to practise. `
      + `Toggle ${bold('Visual recoil')} to see the small camera kick it does have.`;

  const transport = 'px-3 py-2 flex items-center';
  const controls = `<div class="flex flex-wrap items-center justify-center gap-2 mt-3 opacity-50">
${recoil ? control(`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white ${accent.btn} transition-colors`, `${icon(Crosshair, 'w-4 h-4')} Practice`) : ''}
<div class="flex items-stretch rounded-lg border border-gray-600 bg-gray-700 divide-x divide-gray-600 overflow-hidden">
${control(`${transport} text-gray-200`, icon(Pause, 'w-4 h-4'), 'Pause')}
${control(`${transport} bg-blue-600/20 text-blue-300`, icon(Repeat, 'w-4 h-4'), 'Loop')}
${[0.25, 0.5, 1].map((s) => control(`px-2.5 py-2 flex items-center text-xs font-medium ${s === 1 ? 'bg-blue-600/20 text-blue-300 max-[1025px]:border-e-0' : 'text-gray-300'}`, `${s}x`)).join('\n')}
${control(`${transport} gap-1.5 text-sm font-medium text-gray-300 max-[1025px]:hidden`, `${icon(Film, 'w-4 h-4')} Sync`)}
</div>
</div>
<input type="range" disabled value="1" min="0" max="1" step="0.001" aria-label="Spray progress" class="spray-scrub w-full max-w-155 mt-3 opacity-50" style="--p:100%;--fill:${accent.stroke}">`;

  return `<div class="mb-5">
<h1 class="text-2xl font-bold text-white flex items-center gap-2">${icon(Crosshair, 'w-6 h-6 text-blue-400 shrink-0')}${name} Spray Pattern &amp; Recoil</h1>
<p class="text-sm text-gray-400 mt-1 max-w-3xl text-pretty">Real spray patterns captured from in-game footage for ${weapons.length} of THE FINALS&#39; guns, from pistols and SMGs to rifles and LMGs. See where each bullet lands, then follow the control guide to learn the exact counter-pull. Hit ${bold('Practice')} to trace the pattern in real time and score yourself.</p>
</div>
<div class="space-y-3 mb-6">
${picker}
</div>
<script>(() => {
  const pill = document.querySelector('#prerender [aria-current="true"]');
  const rail = pill.parentElement;
  rail.scrollLeft += pill.getBoundingClientRect().left - rail.getBoundingClientRect().left - (rail.clientWidth - pill.offsetWidth) / 2;
})();</script>
<div class="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-6 lg:items-start">
<div class="bg-gray-800/60 rounded-2xl border border-gray-700 p-4 flex flex-col items-center">
<div class="w-full flex items-center gap-2 mb-3 max-sm:flex-wrap">
<h2 class="text-xl font-bold ${accent.text} flex items-center gap-2 min-w-0 max-sm:w-full"><span class="w-10 h-10 rounded-lg overflow-hidden bg-linear-to-b from-gray-300 to-gray-400 ring-1 ring-black/25 shrink-0"><img src="${weaponIconSrc(selected)}" alt="${name} weapon render" class="w-full h-full object-cover"></span>${name}</h2>
${badge(selected.fireMode)}
${control('ml-auto shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border bg-blue-600/20 text-blue-300 border-blue-500/40 opacity-50', `${icon(Scaling, 'w-3.5 h-3.5')}Proportional`)}
</div>
<div class="flex flex-col items-center w-full">
<div class="grid grid-cols-1 ${recoil ? 'sm:grid-cols-2' : ''} gap-3 w-full">
<figure class="m-0">
<div class="flex items-center justify-center gap-2 mb-1"><figcaption class="text-xs text-gray-400">Spray Pattern</figcaption>${control('flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border bg-gray-600 text-white border-gray-400 opacity-50', `${icon(Eye, 'w-3 h-3')} Visual recoil`)}</div>
<img src="/${images.pattern}" alt="${name} spray pattern in THE FINALS: where each of its ${shots} shots lands, coloured from the first shot to the last" width="${VBW}" height="${VBH}" class="${panelClass}">
${shots > 1 ? `<div class="flex items-center gap-2 mt-1.5 px-0.5 text-[10px] text-gray-400 tabular-nums"><span>shot 1</span><span class="flex-1 h-1.5 rounded-full" style="background:linear-gradient(90deg, ${shotColor(0)}, ${shotColor(0.5)}, ${shotColor(1)})"></span><span>shot ${shots}</span></div>` : ''}
</figure>
${recoil ? `<figure class="m-0">
<figcaption class="text-xs text-gray-400 text-center mb-1">Recoil Control Guide</figcaption>
<img src="/${images.guide}" alt="${name} recoil control guide for THE FINALS: the mouse path that cancels its spray pattern" width="${VBW}" height="${VBH}" class="${panelClass}">
</figure>` : ''}
</div>
${recoil ? '' : '<p class="text-xs text-gray-500 mt-2 text-center max-w-sm">This weapon has no meaningful recoil pattern, so there&#39;s no control guide or practice drill.</p>'}
<div class="text-sm text-gray-300 mt-3 tabular-nums"><span class="font-semibold text-white">${shots}</span> / ${shots} shots<span class="text-gray-500"> · </span><span>${(selected.rpm / 60).toFixed(1)}/s</span><span class="text-gray-500"> · </span><span class="${accent.text}">${elapsed}s</span></div>
${controls}
</div>
</div>
<div class="flex flex-col gap-4">
<div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-3">
${stat('Fire mode', FIRE_MODE_META[selected.fireMode]?.label || 'Auto')}${stat('Fire rate', `${selected.rpm} RPM`)}${stat('Mag', selected.shots)}${stat('Time to empty', timeToEmpty ? `${timeToEmpty.toFixed(1)}s` : 'N/A')}
</div>
<div class="bg-gray-800/60 rounded-2xl border border-gray-700 p-5 text-sm text-gray-300 leading-relaxed">
<h3 class="text-white font-semibold mb-2">Reading the ${name}</h3>
<p>${reading}</p>
${facts.length ? `<p class="mt-2">${escapeHTML(facts.join(' '))}</p>
<p class="mt-1 text-xs text-gray-500">${PATTERN_NOTE}</p>` : ''}
<p class="mt-2 text-gray-400">${bold('Visual recoil')} overlays the raw camera kick.${bold(' Fit')} zooms this weapon to fill the view, while${bold(' Proportional')} puts every weapon on one shared scale so you can compare true recoil size.</p>
</div>
<div class="bg-gray-800/60 rounded-2xl border border-gray-700 p-3">
<h3 class="text-white font-semibold text-sm mb-2 px-1">${name} in-game clip</h3>
${hasClip
    ? `<div class="relative w-full aspect-video"><a href="${weaponVideoSrc(selected)}" class="absolute inset-0 rounded-xl bg-gray-900 border border-gray-700 flex flex-col items-center justify-center text-gray-400 hover:bg-gray-900/60 hover:text-gray-200 transition-colors">${icon(PlayCircle, 'w-10 h-10 mb-1')}<span class="text-xs">Play gameplay clip</span></a></div>`
    : `<div class="w-full aspect-video rounded-xl bg-gray-900 border border-gray-700 flex items-center justify-center text-gray-500 text-xs text-center px-4">No gameplay clip available yet for ${name}.</div>`}
</div>
</div>
</div>`;
}

// Index: every pattern on one scale.
function indexMain(weapons) {
  const column = (w) => {
    const shape = skylineShape(w);
    return `<li class="flex w-1/4 sm:w-[12.5%] xl:w-min xl:min-w-12"><a href="/spray-patterns/${w.key}" class="group flex w-full flex-col justify-end rounded-lg px-1 pt-2 pb-1 hover:bg-gray-700/40 focus-visible:outline-2 focus-visible:outline-blue-400">`
      + `<span class="flex items-end justify-center border-b border-gray-600 xl:h-[calc(var(--s)*530px)]"><svg viewBox="${shape.viewBox}" style="--w:${shape.width};--h:${shape.height}" aria-hidden="true" class="h-[calc(var(--s)*var(--h)*1px)] w-[calc(var(--s)*var(--w)*1px)] overflow-visible text-gray-400 [&>circle]:[r:calc(var(--r)*1px)]">`
      + `<polyline points="${shape.line}" fill="none" stroke="currentColor" stroke-opacity="0.35" vector-effect="non-scaling-stroke"></polyline>`
      + `${shape.dots.map(([cx, cy, fill]) => `<circle cx="${cx}" cy="${cy}" r="4" fill="${fill}"></circle>`).join('')}</svg></span>`
      + `<span class="flex h-19 flex-col items-center pt-1.5"><img src="${weaponIconSrc(w)}" alt="" width="36" height="36" class="h-9 w-9 rounded-md bg-linear-to-b from-gray-300 to-gray-400">`
      + `<span class="mt-1 text-center text-[11px] font-semibold leading-tight text-gray-200 group-hover:text-white">${w.name.split(' ').map((word) => `<span class="whitespace-nowrap">${escapeHTML(word)}</span>`).join(' ')}</span></span></a></li>`;
  };
  return `<div class="mb-5">
<h1 class="text-2xl font-bold text-white flex items-center gap-2">${icon(Crosshair, 'w-6 h-6 text-blue-400 shrink-0')}THE FINALS Spray Patterns &amp; Recoil Guide</h1>
<p class="text-sm text-gray-400 mt-1 max-w-3xl text-pretty">Real spray patterns captured from in-game footage for ${weapons.length} of THE FINALS&#39; guns, drawn on one scale from the first shot up. Open a weapon to replay its spray, or trace it in ${bold('Practice')} where there is a pattern to control.</p>
</div>
<div class="[--s:0.3] [--r:6] sm:[--s:0.4] sm:[--r:5] xl:[--s:0.58] xl:[--r:4]">
<div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-400">
<span class="inline-flex items-center gap-2"><span class="inline-block h-[calc(var(--s)*100px)] border-l-2 border-gray-300"></span>100 px</span>
<span class="inline-flex items-center gap-1.5"><span class="h-2 w-2 rounded-full" style="background:${shotColor(0)}"></span>first shot<span class="h-px w-6" style="background:linear-gradient(90deg, ${shotColor(0)}, ${shotColor(0.5)}, ${shotColor(1)})"></span><span class="h-2 w-2 rounded-full" style="background:${shotColor(1)}"></span>last</span>
<span class="text-gray-500">${PATTERN_NOTE}</span>
</div>
<div class="relative mt-5 flex flex-wrap xl:flex-nowrap xl:items-end xl:justify-between">
<div aria-hidden="true" class="absolute inset-x-0 bottom-27.5 max-xl:hidden">${[1, 2, 3, 4, 5].map((n) => `<span class="absolute inset-x-0 border-t border-gray-700" style="bottom:calc(var(--s) * ${n * 100}px)"></span>`).join('')}</div>
${skylineGroups(weapons).map(({ cls, list }) => `<section class="relative flex w-full flex-col max-xl:mb-4 xl:w-auto">
<h2 class="mb-2 border-b-2 pb-1 text-xs font-bold uppercase tracking-wider xl:order-2 xl:mb-0 xl:mt-2 xl:h-5.5 xl:border-b-0 xl:border-t-2 xl:pb-0 xl:pt-1 ${CLASS_ACCENT[cls].text} ${CLASS_ACCENT[cls].rule}">${cls}</h2>
<ul class="flex flex-wrap xl:flex-nowrap">
${list.map(column).join('\n')}
</ul>
</section>`).join('\n')}
</div>
</div>`;
}

const ghost = 'flex items-center justify-center rounded-lg p-2 text-gray-400 opacity-50';
const body = (main) => `<div id="prerender" data-prerender class="min-h-screen bg-gray-900">
<header class="sticky top-0 z-40 bg-gray-900/95 backdrop-blur border-b border-gray-700">
<div class="max-w-7xl mx-auto px-4 flex items-center gap-1 h-12 md:h-14">
<a href="/" class="mr-2 flex items-center gap-2 whitespace-nowrap font-bold text-white">${icon(Crown, 'w-5 h-5 text-yellow-400')}${SITE_NAME}</a>
<nav aria-label="Primary" class="flex h-full items-stretch max-[769px]:hidden">
${tab('/', House, 'Hub')}${tab('/leaderboard', Globe, 'Leaderboard')}${tab('/clubs', Trophy, 'Clubs')}${tab('/events', Zap, 'Events')}${tab('/spray-patterns', Crosshair, 'Sprays', true)}
</nav>
<div class="ml-auto flex items-center gap-1 max-[769px]:hidden">
<a href="/history" class="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-gray-400 transition-colors hover:bg-gray-800 hover:text-white">${icon(UserSearch, 'w-4 h-4')}Search players</a>
${control(ghost, icon(Ellipsis, 'w-4 h-4'), 'More options')}<span aria-hidden="true" class="mx-1 h-6 w-px bg-gray-700"></span>${control(ghost, icon(Palette, 'w-4 h-4'), 'Change theme')}
</div>
<a href="/history" aria-label="Search players" class="ml-auto flex h-10 w-10 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-800 hover:text-white min-[769px]:hidden">${icon(UserSearch, 'w-5 h-5')}</a>
</div>
</header>
<nav aria-label="Primary" class="fixed bottom-0 left-0 right-0 z-50 bg-gray-900/95 backdrop-blur border-t border-gray-700 pb-[env(safe-area-inset-bottom)] min-[769px]:hidden">
<div class="flex">${slot('a href="/"', House, 'Hub')}${slot('a href="/leaderboard"', Globe, 'Ranks')}${slot('a href="/clubs"', Trophy, 'Clubs')}${slot('a href="/events"', Zap, 'Events')}${slot('button type="button" disabled', Menu, 'More')}</div>
</nav>
<div class="max-w-7xl mx-auto p-4">
<main class="bg-gray-800 rounded-lg shadow-xl p-6 mb-6">
${main}
</main>
<footer class="border-t border-gray-700/50 pt-5 text-sm text-gray-500 pb-2 max-[769px]:pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
<div class="flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
<p class="flex items-center gap-1.5"><span>Made with</span>${icon(Heart, 'w-3.5 h-3.5 text-red-400 fill-red-400', { role: 'img', 'aria-label': 'love' })}<span>by</span><a href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-gray-400 hover:text-blue-400 focus-visible:text-blue-400 transition-colors">${icon(SiGithub, 'w-4 h-4')}${AUTHOR_NAME}</a></p>
<span class="inline-flex items-center gap-2 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 font-medium text-indigo-300 opacity-50">${icon(SiDiscord, 'w-4 h-4')}Join our Discord</span>
</div>
</footer>
</div>
</div>`;

// Same head the Pages Function gives crawlers.
function page(shell, path, content) {
  const meta = generateMetadata(new URL(SITE_URL + path));
  let filled = 0;
  const html = shell
    .replace(/<title>[^<]*<\/title>/, () => { filled++; return `<title>${escapeHTML(meta.title)}</title>`; })
    .replace(/<meta (name|property)="([^"]+)" content="[^"]*"/g, (tag, attr, key) => {
      if (!Object.hasOwn(META_FIELDS, key)) return tag;
      filled++;
      return `<meta ${attr}="${key}" content="${escapeHTML(meta[META_FIELDS[key]])}"`;
    })
    .replace('</head>', () => { filled++; return `${headTags(meta, ' data-prerender')}</head>`; })
    .replace('<div id="root"></div>', () => { filled++; return `${content}\n<div id="root"></div>`; });
  const expected = Object.keys(META_FIELDS).length + 3;
  if (filled !== expected) throw new Error(`spray-prerender: ${path} filled ${filled} of ${expected} places in index.html`);
  return html;
}

export function sprayPrerenderPlugin() {
  return {
    name: 'spray-prerender',
    apply: 'build',
    generateBundle: {
      // After Vite has emitted index.html.
      order: 'post',
      handler(_options, bundle) {
        const weapons = JSON.parse(fs.readFileSync(file('../src/data/recoil/weapons.json'), 'utf8'));
        if (JSON.stringify(WEAPON_NAMES) !== JSON.stringify(Object.fromEntries(weapons.map((w) => [w.key, w.name])))) {
          throw new Error('spray-prerender: weaponNames.js does not match weapons.json (node src/data/recoil/generate.mjs writes both)');
        }
        const sitemap = fs.readFileSync(file('../public/sitemap.xml'), 'utf8');
        const shell = bundle['index.html']?.source;
        if (typeof shell !== 'string') throw new Error('spray-prerender: no index.html in the bundle');

        const bounds = getGlobalBounds(weapons);
        const scale = Math.min(AVAIL_H / bounds.maxY, AVAIL_HALF_W / bounds.maxX, AVAIL_H / MIN_RECOIL_UNITS);
        const images = {};
        // Hashed names: /assets/* is cached for a year (public/_headers).
        const emit = (name, source) => this.getFileName(this.emitFile({ type: 'asset', name, source }));
        for (const weapon of weapons) {
          if (!fs.existsSync(file(`../public${weaponIconSrc(weapon)}`))) throw new Error(`spray-prerender: no weapon render at public${weaponIconSrc(weapon)}`);
          const svg = panels(weapon, scale);
          images[weapon.key] = {
            pattern: emit(`${weapon.key}-spray-pattern.svg`, svg.pattern),
            guide: hasRecoil(weapon) ? emit(`${weapon.key}-recoil-control-guide.svg`, svg.guide) : null,
          };
        }

        const write = (path, main) => {
          if (!sitemap.includes(`<loc>${SITE_URL}${path}</loc>`)) throw new Error(`spray-prerender: public/sitemap.xml has no entry for ${path}`);
          this.emitFile({ type: 'asset', fileName: `${path.slice(1)}.html`, source: page(shell, path, body(main)) });
        };
        write('/spray-patterns', indexMain(weapons));
        for (const selected of weapons) {
          const hasClip = fs.existsSync(file(`../public${weaponVideoSrc(selected)}`));
          write(`/spray-patterns/${selected.key}`, weaponMain({ weapons, selected, images: images[selected.key], hasClip }));
        }
      },
    },
  };
}
