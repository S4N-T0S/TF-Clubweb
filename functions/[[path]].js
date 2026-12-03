/* global HTMLRewriter */
import WEAPON_NAMES from '../src/data/recoil/weaponNames.js';

/**
 * Cloudflare Pages Function for Edge SEO (Dynamic Rendering)
 * Intercepts crawler requests and injects the correct metadata using HTMLRewriter.
 */

// urlHandler.js
const URL_HASH_REPLACEMENT = '+';
const COMPARE_SEPARATOR = '&';
const BASE_URL = 'https://thefinals.s4nt0s.eu';
const SITE_NAME = 'THE FINALS Tracker';

// Temporary: hand-off from the old address. Remove with its uses in onRequest.
const OLD_HOST = 'ogclub.s4nt0s.eu';
const NEW_HOST = new URL(BASE_URL).hostname;
const HANDOFF_CAP = 60000;
const HANDOFF_KEYS = JSON.stringify(['playerFavourites', 'theme', 'dashboard_tab', 'recentPlayerSearches', 'aimSettings',
  'spraySettings', 'graphModalSettings', 'eventsModalSettings', 'searchModalSettings', 'globalViewSettings', 'eventsLastSeenTs']);

// Old address, in the browser: forward with the saved settings in the URL fragment.
const HANDOFF_SEND = `(function () {
  var KEYS = ${HANDOFF_KEYS}, data = '', i, value;
  for (i = 0; i < KEYS.length; i++) {
    try {
      value = localStorage.getItem(KEYS[i]);
      if (value === null) continue;
      value = '&' + KEYS[i] + '=' + encodeURIComponent(value);
      if (data.length + value.length <= ${HANDOFF_CAP}) data += value;
    } catch (e) {}
  }
  location.replace('https://${NEW_HOST}' + location.pathname + location.search + (data ? '#handoff' + data : ''));
})();`;

// New address, in the browser: store them once and drop the fragment. Accepted from the old origin only.
const HANDOFF_RECEIVE = `(function () {
  try {
    if (location.hash.indexOf('#handoff&') !== 0) return;
    var KEYS = ${HANDOFF_KEYS}, i, key, value, current;
    var params = new URLSearchParams(location.hash.slice(1));
    history.replaceState(history.state, '', location.href.split('#')[0]);
    if (document.referrer.indexOf('https://${OLD_HOST}/') !== 0 || localStorage.getItem('handoffDone')) return;
    for (i = 0; i < KEYS.length; i++) {
      key = KEYS[i];
      value = params.get(key);
      current = localStorage.getItem(key);
      if (value === null || value.length > ${HANDOFF_CAP}) continue;
      if (current === null || current === '[]' || (key === 'theme' && current === 'default')) localStorage.setItem(key, value);
    }
    localStorage.setItem('handoffDone', '1');
  } catch (e) {}
})();`;

function handoffPage(target) {
  const href = escapeHTML(target);
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>${SITE_NAME} has moved</title>
<script>${HANDOFF_SEND}</script>
<noscript><meta http-equiv="refresh" content="0;url=${href}"></noscript>
</head>
<body style="background:#111827;color:#9ca3af;font-family:sans-serif">
<p>${SITE_NAME} has moved to <a style="color:#93c5fd" href="${href}">${NEW_HOST}</a>.</p>
</body>
</html>`;
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      // HANDOFF_RECEIVE checks document.referrer.
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
// src/components/SEOHead.jsx and the static tags in index.html.
const OG_IMAGE_BASE = 'https://thefinals-api.s4nt0s.eu';

// Current/latest season
const CURRENT_SEASON_NUM = 12;
const CURRENT_SEASON_KEY = `S${CURRENT_SEASON_NUM}`;

// Hand-picked allowlist for search text reflected into page metadata: narrower than
// parseSearchQuery accepts, not tied to isValidEmbarkId. Sync with SEOHead.jsx.
const SEARCH_QUERY_PATTERN = /^[\p{L}\p{N} _.#[\]-]{1,50}$/u;

// A searched leaderboard is only worth indexing when the query is a bare club tag.
// handleClubClick and modalHrefs are the only places the site links one, and both emit
// exactly `[TAG]`. Kept in sync with SEOHead.jsx.
const CLUB_TAG_SEARCH = /^\[[A-Za-z0-9]{2,5}\]$/;

const BOT_USER_AGENTS = /bot|crawler|spider|crawling|facebookexternalhit|meta-external|chatgpt|perplexity|anthropic|claude-web|cohere|googleother|google-inspectiontool|slurp|qwantify|whatsapp|skype|slack|line|vkshare|telegram/i;
// Mirrors src/routes.jsx.
function isKnownRoute(parts) {
  const base = parts[0];
  if (!base) return true;
  if (['leaderboard', 'clubs', 'events', 'members', 'info'].includes(base)) return parts.length === 1;
  if (base === 'history' || base === 'spray-patterns') return parts.length <= 2;
  if (base === 'graph') return parts.length === 2 || parts.length === 3;
  return base === 'gdpr-vault' || base === 'overlay';
}

const STATIC_ASSET_REGEX = /\.(js|css|png|jpe?g|gif|svg|ico|webp|woff2?|ttf|eot|mp4|webm|json|md|xml|webmanifest|txt|map)$/i;

/**
 * Sanitise HTML
 */
export function escapeHTML(str) {
  if (!str) return '';
  return String(str).replace(/[&<>"']/g, match => {
    const escapeMap = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };
    return escapeMap[match];
  });
}

/**
 * Validates an Embark ID to prevent nonsensical or malicious inputs.
 * Mirrors the logic from urlHandler.isValidEmbarkId.
 */
function isValidEmbarkId(id) {
  if (!id || typeof id !== 'string') return false;
  
  const parts = id.split('#');
  if (parts.length !== 2) return false;
  
  const [name, discriminator] = parts;
  
  // Must have a strictly 4-digit discriminator
  if (!/^\d{4}$/.test(discriminator)) return false;
  
  // Name validation (alphanumeric, dots, dashes, underscores), max 16 code points.
  if (!/^(?=.*[\p{L}0-9])[\p{L}0-9._-]{1,16}$/u.test(name)) return false;
  
  return true;
}

/**
 * The `/graph/:season/` slug is user-supplied. Mirrors App.jsx (parseInt, current
 * season when that fails) and additionally rejects ids no season has.
 */
function validSeasonId(raw) {
  const n = parseInt(raw, 10);
  return n >= 1 && n <= CURRENT_SEASON_NUM ? n : CURRENT_SEASON_NUM;
}

/**
 * Encodes an Embark ID for use inside an /og/ image path (mirrors id-api.js):
 * percent-encode, then swap the '#' back to the URL-safe '+'.
 */
function encodeForPath(s) {
  return encodeURIComponent(s).replace(/%23/g, URL_HASH_REPLACEMENT);
}

/**
 * Parses a single username, converting the URL-safe format back to the standard format.
 * Includes format validation to prevent rendering invalid or malicious strings.
 */
function parseUsername(urlUsername) {
  if (!urlUsername) return '';
  try {
    const decoded = decodeURIComponent(urlUsername);
    const reconstructed = decoded.split(URL_HASH_REPLACEMENT).join('#');
    return isValidEmbarkId(reconstructed) ? reconstructed : 'Player';
  } catch (_e) {
    const reconstructed = urlUsername.split(URL_HASH_REPLACEMENT).join('#');
    return isValidEmbarkId(reconstructed) ? reconstructed : 'Player';
  }
}

/**
 * Parses a combined URL string into main and comparison usernames.
 */
function parseMultipleUsernames(urlString) {
  if (!urlString) return { main: '', compare:[] };
  const parts = urlString.split(COMPARE_SEPARATOR);
  
  const main = parseUsername(parts[0]);
  
  // Same 5-comparison ceiling as urlHandler.parseMultipleUsernamesFromUrl, so a
  // longer list does not reflect extra names the client would never render.
  const compare = parts.slice(1, 6)
    .map(parseUsername)
    .filter(name => name !== 'Player' && Boolean(name)); // Filter out invalid comparison names
    
  return { main: main !== 'Player' ? main : '', compare };
}

/**
 * Generates the SEO metadata based on the current requested pathname.
 * SEOHead.jsx.
 */
export function generateMetadata(url) {
  const path = url.pathname;
  let canonicalPath = path;
  let canonicalSearch = '';
  
  let meta = {
    title: 'THE FINALS Tracker: Live Leaderboard, Rank History & Clubs',
    description: 'Live THE FINALS ranked leaderboard for the top 10,000 players, with rank score graphs, player history from every season, club rankings, bans and name changes.',
    keywords: 'the finals tracker, the finals leaderboard, the finals stats, ranked leaderboard, rank score, rank history, top clubs, name changes, bans',
    url: '', // Computed at the end, omitted entirely when noindex
    noindex: false,
    image: '', // Dynamic per-page card, defaulted at the end
    imageAlt: ''
  };

  const parts = path.split('/').filter(Boolean);
  const baseRoute = parts.length > 0 ? parts[0] : '';

  if (baseRoute === 'graph') {
    let seasonId = null;
    let graphStr = '';

    if (parts.length >= 3) {
      seasonId = validSeasonId(parts[1]);
      graphStr = parts.slice(2).join('/');
    } else if (parts.length === 2) {
      graphStr = parts[1];
      seasonId = CURRENT_SEASON_NUM;
    }

    const parsed = parseMultipleUsernames(graphStr);
    const seasonText = seasonId ? `(Season ${seasonId})` : '';

    if (parsed.compare.length > 0) {
      const names = [parsed.main || 'Player', ...parsed.compare].join(' vs ');
      meta.title = `Comparison: ${names} ${seasonText} | THE FINALS Tracker`.trim();
      meta.description = `Compare The Finals rank history and stats for ${names} on ${SITE_NAME}.`;
      meta.keywords = `${names}, comparison, rank graph, stats, the finals, rank charts`;
    } else {
      const name = parsed.main || 'Player';
      meta.title = `${name} Graph ${seasonText} | THE FINALS Tracker`.trim();
      meta.description = `View detailed rank progression and score history for ${name} in The Finals.`;
      meta.keywords = `${name}, ${name} stats, rank graph, the finals tracker, rank charts, the finals`;
    }

    // Dynamic rank-score card render
    if (parsed.main) {
      const namesPath = [parsed.main, ...parsed.compare].map(encodeForPath).join(COMPARE_SEPARATOR);
      meta.image = `${OG_IMAGE_BASE}/og/graph/${seasonId}/${namesPath}.png`;
      meta.imageAlt = `Rank score graph for ${[parsed.main, ...parsed.compare].join(' vs ')} in THE FINALS`;
    }

    // SEO Fix: Mirroring SEOHead.jsx legacy graph route to new graph route.
    // Gated on parsed.main because SEOHead only reaches this when the id parses
    // (isGraphOpen), so rewriting an unparseable one would diverge from the client.
    if (parsed.main && seasonId && !canonicalPath.includes(`/${seasonId}/`)) {
       const urlSafeId = parts[parts.length - 1];
       canonicalPath = `/graph/${seasonId}/${urlSafeId}`;
    }

    if (!parsed.main) meta.noindex = true;
  } else if (baseRoute === 'history' && parts.length > 1) {
    const name = parseUsername(parts.slice(1).join('/'));
    meta.title = `${name} History | THE FINALS Tracker`;
    meta.description = `View ${name}'s complete leaderboard history across all seasons of The Finals. Track rank progression, league placement, linked platform accounts, and club affiliations.`;
    meta.keywords = `${name}, ${name} history, ${name} stats, embark id, player search, the finals tracker, rank history, leaderboard history`;

    // Dynamic cross-season card render
    if (name !== 'Player') {
      meta.image = `${OG_IMAGE_BASE}/og/history/${encodeForPath(name)}.png`;
      meta.imageAlt = `${name}'s cross-season rank history in THE FINALS`;
    } else {
      meta.noindex = true;
    }
  } else if (baseRoute === 'members') {
    meta.title = 'Club Members | THE FINALS Tracker';
    meta.description = 'View the list of verified OG Club members, their current ranks, and status.';
    meta.keywords = 'OG members, club roster, verified players, the finals clan';
  } else if (baseRoute === 'events') {
    meta.title = 'THE FINALS Live Events: Bans, Name Changes & Club Moves';
    meta.description = 'Track recent bans, name changes, club changes, and significant rank movements in The Finals.';
    meta.keywords = 'ban waves, name changes, the finals bans, live events, rank updates, the finals name change';
  } else if (baseRoute === 'info') {
    meta.title = 'Information | THE FINALS Tracker';
    meta.description = `About ${SITE_NAME} and the OG Club: methodology, features and how to join.`;
    meta.keywords = 'about og club, faq, methodology, features, api details';
  } else if (baseRoute === 'clubs') {
    const rawSeason = url.searchParams.get('season');
    const rawPage = url.searchParams.get('page');

    // Only canonicalise a real, non-current club season (S5..S9).
    let validSeason = null;
    let seasonText = '';
    const clubNum = rawSeason && /^S[1-9]\d*$/.test(rawSeason) ? parseInt(rawSeason.slice(1), 10) : null;
    if (clubNum !== null && clubNum >= 5 && clubNum <= CURRENT_SEASON_NUM && rawSeason !== CURRENT_SEASON_KEY) {
      validSeason = rawSeason;
      seasonText = ` (Season ${validSeason.substring(1)})`;
    }

    const pageNum = /^\d{1,5}$/.test(rawPage) ? parseInt(rawPage, 10) : NaN;
    let validPage = null;
    let pageText = '';
    if (!isNaN(pageNum) && pageNum > 1) {
      validPage = pageNum;
      pageText = ` - Page ${validPage}`;
    }

    meta.title = `THE FINALS Club Leaderboard: Top Clubs by Rank Score${seasonText}${pageText}`;
    meta.description = `Leaderboard of the top performing clubs in The Finals${seasonText} based on aggregate score${pageText}.`;
    meta.keywords = 'top clubs, clan leaderboard, best clubs, the finals teams';
    if (validSeason) meta.keywords += `, ${validSeason.toLowerCase()} clubs`;

    const canonicalParams = new URLSearchParams();
    if (validSeason) canonicalParams.set('season', validSeason);
    if (validPage) canonicalParams.set('page', validPage.toString());
    const q = canonicalParams.toString();
    if (q) canonicalSearch = `?${q}`;
  } else if (baseRoute === 'spray-patterns') {
    const slug = parts.length > 1 ? parts[1].toLowerCase() : null;
    // hasOwn, or `constructor`/`__proto__` resolve to inherited members.
    const weaponName = slug && Object.hasOwn(WEAPON_NAMES, slug) ? WEAPON_NAMES[slug] : null;
    if (weaponName) {
      meta.title = `THE FINALS ${weaponName} Spray Pattern & Recoil Control Guide`;
      meta.description = `Interactive ${weaponName} spray pattern and recoil control guide for The Finals. See the true-to-scale recoil pattern and practice countering it shot by shot.`;
      meta.keywords = `${weaponName} recoil, ${weaponName} spray pattern, ${weaponName} the finals, recoil control, the finals weapons`;
      meta.jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${BASE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Spray Patterns & Recoil Guide', item: `${BASE_URL}/spray-patterns` },
          { '@type': 'ListItem', position: 3, name: `${weaponName} Spray Pattern & Recoil`, item: `${BASE_URL}/spray-patterns/${slug}` },
        ],
      };
    } else {
      meta.title = 'THE FINALS Spray Patterns & Recoil Control Guide';
      meta.description = 'Interactive THE FINALS spray patterns and recoil control guides, from pistols and SMGs to rifles and LMGs. Compare true-to-scale recoil and practice shot by shot.';
      meta.keywords = 'the finals spray patterns, the finals recoil, recoil control, spray pattern, weapon guide, the finals weapons';
      // Mirror the client redirect: unknown weapon slugs canonicalise to the base page.
      if (slug) canonicalPath = '/spray-patterns';
      meta.jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'THE FINALS Spray Patterns & Recoil Guides',
        itemListElement: Object.entries(WEAPON_NAMES).map(([weaponSlug, name], i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: `${name} Spray Pattern & Recoil`,
          url: `${BASE_URL}/spray-patterns/${weaponSlug}`,
        })),
      };
    }
    meta.image = `${OG_IMAGE_BASE}/og/spray.png`;
    meta.imageAlt = 'THE FINALS spray patterns and recoil control guide — see where each bullet lands, learn the counter-pull';
  } else if (baseRoute === 'leaderboard') {
    const rawSeason = url.searchParams.get('season');
    const rawPage = url.searchParams.get('page');
    const rawSearch = url.searchParams.get('search');

    let seasonText = '';
    let isHistorical = false;
    let validSeason = null;

    // Only canonicalise a real, non-current season.
    if (rawSeason && /^(ALL|OB|S[1-9]\d*)$/.test(rawSeason) && rawSeason !== CURRENT_SEASON_KEY) {
      const num = rawSeason[0] === 'S' ? parseInt(rawSeason.slice(1), 10) : null;
      const seasonExists = rawSeason === 'ALL' || rawSeason === 'OB' || (num >= 1 && num <= CURRENT_SEASON_NUM);
      if (seasonExists) {
        validSeason = rawSeason;
        if (validSeason === 'ALL') {
          seasonText = ' (All Seasons)';
          isHistorical = true;
        } else if (validSeason === 'OB') {
          seasonText = ' (Open Beta)';
          isHistorical = true;
        } else {
          seasonText = ` (Season ${validSeason.substring(1)})`;
          isHistorical = true;
        }
      }
    }

    const pageNum = /^\d{1,5}$/.test(rawPage) ? parseInt(rawPage, 10) : NaN;
    let validPage = null;
    let pageText = '';

    // Ensure page is a valid number > 1
    if (!isNaN(pageNum) && pageNum > 1) {
      validPage = pageNum;
      pageText = ` - Page ${validPage}`;
    }

    let validSearch = null;
    let searchTitlePrefix = '';
    let searchDesc = '';

    const searchQuery = rawSearch ? rawSearch.trim() : '';
    if (SEARCH_QUERY_PATTERN.test(searchQuery)) {
      validSearch = searchQuery;

      if (validSearch.startsWith('[')) {
        // Extract the tag name without brackets
        const cleanTag = validSearch.replace(/[[\]]/g, '');
        searchTitlePrefix = `Club [${cleanTag}] - `;
        searchDesc = `Viewing players in club [${cleanTag}] on the `;
      } else {
        searchTitlePrefix = `Search: ${validSearch} - `;
        searchDesc = `Viewing search results for "${validSearch}" on the `;
      }
    }

    const seasonTitle = validSeason === 'ALL' ? 'All Seasons'
      : validSeason === 'OB' ? 'Open Beta Final Standings'
      : validSeason ? `Season ${validSeason.substring(1)} Final Standings`
      : `Season ${CURRENT_SEASON_NUM} Ranked Top 10,000`;
    meta.title = validSearch
      ? `${searchTitlePrefix}THE FINALS Leaderboard${seasonText}${pageText}`
      : `THE FINALS Leaderboard: ${seasonTitle}${pageText}`;
    
    let descBase = isHistorical ? `historical leaderboard for The Finals${seasonText}` : 'live leaderboard for The Finals';
    
    // Capitalise the first letter if it is the start of the sentence
    if (!validSearch) {
        descBase = descBase.charAt(0).toUpperCase() + descBase.slice(1);
    }
    
    meta.description = `${searchDesc}${descBase}${pageText}. Track top 10000 players, score cutoffs, and rank distribution. Graphing and historical data available.`;
    
    meta.keywords = 'the finals tracker, the finals leaderboard, ranked leaderboard, top players, player stats, historical ranks, seasonal data';
    if (validSeason && validSeason !== 'ALL') {
      meta.keywords += `, ${validSeason.toLowerCase()} leaderboard`;
    }

    if (validSearch) {
      const cleanSearch = validSearch.replace(/[[\]]/g, '');
      if (validSearch.startsWith('[')) {
        meta.keywords += `, ${cleanSearch} club, ${cleanSearch} clan, top ${cleanSearch} players`;
      } else {
        meta.keywords += `, search ${cleanSearch}, ${cleanSearch} players`;
      }
    }

    meta.noindex = searchQuery !== '' && !CLUB_TAG_SEARCH.test(searchQuery);

    const canonicalParams = new URLSearchParams();
    if (validSearch) canonicalParams.set('search', validSearch);
    if (validSeason) canonicalParams.set('season', validSeason);
    if (validPage) canonicalParams.set('page', validPage.toString());
    const q = canonicalParams.toString();
    if (q) canonicalSearch = `?${q}`;
  } else if (baseRoute === 'gdpr-vault') {
    meta.title = 'Your Data Vault — Offline GDPR Explorer | THE FINALS Tracker';
    meta.description = 'Load the GDPR / Subject Access Request data export Embark emailed you and explore it as a private, readable dashboard — match history, weapons, loadouts, career and account status. Fully offline: everything is parsed in your browser and nothing is ever uploaded.';
    meta.keywords = 'the finals gdpr, the finals data request, sar export, embark data export, the finals match history, the finals data vault, offline, privacy, the finals tracker';
    canonicalPath = '/gdpr-vault';
    meta.image = `${OG_IMAGE_BASE}/og/vault.png`;
    meta.imageAlt = 'Your Data Vault — turn your THE FINALS GDPR export into a private, offline dashboard';
  } else if (path === '/') {
    meta.jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      alternateName: ['OG Club Dashboard', 'OG Club'],
      url: `${BASE_URL}/`,
      description: meta.description,
    };
  } else if (baseRoute === 'history') {
    canonicalPath = '/';
  }

  // Construct final canonical URL matching SEOHead.jsx
  const cleanPath = canonicalPath.endsWith('/') && canonicalPath.length > 1
    ? canonicalPath.slice(0, -1)
    : canonicalPath;

  // A noindexed page must not carry a canonical to a different URL: the params here
  // are reordered and re-encoded, so it would rarely be self-referential and Google
  // can pass the noindex on to whatever it points at. Emit no canonical instead.
  meta.url = meta.noindex ? '' : `${BASE_URL}${cleanPath}${canonicalSearch}`;

  // Every page carries a card; routes without a bespoke one use the site card.
  if (!meta.image) {
    meta.image = `${OG_IMAGE_BASE}/og/home.png`;
    meta.imageAlt = meta.title;
  }

  return meta;
}

// Shared with tools/vite-spray-prerender.js.
export function headTags(meta, mark = '') {
  let tags = '';
  if (meta.noindex) {
    tags += `<meta name="robots" content="noindex, nofollow"${mark} />\n`;
  }
  if (meta.url) {
    tags += `<meta property="og:url" content="${escapeHTML(meta.url)}"${mark} />\n`;
    tags += `<link rel="canonical" href="${escapeHTML(meta.url)}"${mark} />\n`;
  }
  tags += `<meta name="twitter:title" content="${escapeHTML(meta.title)}"${mark} />\n`;
  tags += `<meta name="twitter:description" content="${escapeHTML(meta.description)}"${mark} />\n`;
  if (meta.jsonLd) {
    // <-escape so no `</script>` sequence can appear inside the JSON.
    const json = JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c');
    tags += `<script type="application/ld+json"${mark}>${json}</script>\n`;
  }
  return tags;
}

export const META_FIELDS = {
  'description': 'description', 'og:description': 'description', 'og:title': 'title', 'keywords': 'keywords',
  'og:image': 'image', 'twitter:image': 'image', 'og:image:alt': 'imageAlt',
};

// Static spray pages already carry these.
const PRERENDERED_META = ['og:url', 'twitter:title', 'twitter:description'];
const dropElement = { element: (element) => element.remove() };

// Appends missing tags dynamically
class HeadHandler {
  constructor(meta) {
    this.meta = meta;
  }
  element(element) {
    element.append(headTags(this.meta), { html: true });
  }
}

class TitleHandler {
  constructor(meta) {
    this.meta = meta;
  }
  element(element) {
    element.setInnerContent(this.meta.title);
  }
}

class MetaHandler {
  constructor(meta) {
    this.meta = meta;
  }
  element(element) {
    const name = element.getAttribute('name') || element.getAttribute('property');
    if (Object.hasOwn(META_FIELDS, name)) {
      element.setAttribute('content', this.meta[META_FIELDS[name]]);
    } else if (PRERENDERED_META.includes(name)) {
      element.remove();
    }
  }
}

export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  const userAgent = request.headers.get('User-Agent') || '';

  // Ignore asset requests or anything with a pre-known static asset
  if (url.pathname.startsWith('/assets') || STATIC_ASSET_REGEX.test(url.pathname)) {
    return next();
  }

  const isBot = BOT_USER_AGENTS.test(userAgent);

  // Old address: forwarding page for browser navigations, 301 for everything else.
  if (url.hostname === OLD_HOST) {
    const target = `${BASE_URL}${url.pathname}${url.search}`;
    const isNavigation = request.headers.get('Sec-Fetch-Mode') === 'navigate';
    return isNavigation && !isBot ? handoffPage(target) : Response.redirect(target, 301);
  }

  const parts = url.pathname.split('/').filter(Boolean);

  // The hub lives at `/`.
  if (parts[0] === 'hub') {
    return Response.redirect(`${url.origin}/${url.search}`, 301);
  }

  // One lower-case page per weapon, any other slug goes to the index.
  if (parts[0] === 'spray-patterns' && parts.length === 2) {
    const slug = parts[1].toLowerCase().replace(/\.html$/, '');
    const known = Object.hasOwn(WEAPON_NAMES, slug);
    if (!known || slug !== parts[1]) {
      return Response.redirect(`${url.origin}/spray-patterns${known ? `/${slug}` : ''}${url.search}`, 301);
    }
  }

  const fromOldHost = (request.headers.get('Referer') || '').startsWith(`https://${OLD_HOST}/`);

  // A 304 would replay a cached page without HANDOFF_RECEIVE.
  let assetRequest = request;
  if (fromOldHost) {
    const headers = new Headers(request.headers);
    headers.delete('If-None-Match');
    headers.delete('If-Modified-Since');
    assetRequest = new Request(request, { headers });
  }

  // Fetch the static file from Clownflare Pages
  const response = await next(assetRequest);

  const contentType = response.headers.get('Content-Type') || '';

  if (response.status !== 200 || !contentType.includes('text/html')) {
    return response;
  }

  // Pages answers every unmatched path with the app shell and a 200.
  const status = isKnownRoute(parts) ? 200 : 404;
  const rewriteMeta = isBot && status === 200;

  if (!rewriteMeta && !fromOldHost) {
    return status === 200 ? response : new Response(response.body, { status, headers: response.headers });
  }

  let rewriter = new HTMLRewriter();

  // Prepended so it runs before the theme script.
  if (fromOldHost) {
    rewriter = rewriter.on('head', {
      element: (head) => head.prepend(`<script>${HANDOFF_RECEIVE}</script>\n`, { html: true }),
    });
  }

  // Stream the HTML through our rewriter to swap the tags for crawlers
  if (rewriteMeta) {
    const meta = generateMetadata(url);
    rewriter = rewriter
      .on('head', new HeadHandler(meta))
      .on('title', new TitleHandler(meta))
      .on('meta', new MetaHandler(meta))
      .on('link[rel="canonical"]', dropElement)
      .on('script[type="application/ld+json"]', dropElement);
  }

  const rewritten = rewriter.transform(response);
  const headers = new Headers(rewritten.headers);
  if (fromOldHost) {
    headers.delete('ETag');
    headers.delete('Last-Modified');
    headers.set('Cache-Control', 'no-store');
  }

  return new Response(rewritten.body, { status, headers });
}