export const WEAPON_CLASSES = ['Light', 'Medium', 'Heavy'];

// Fire-mode badge styling.
export const FIRE_MODE_META = {
  auto: { label: 'Auto', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  burst: { label: 'Burst', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  semi: { label: 'Semi', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
};

// Per-bullet colour: 1st shot cyan -> last shot red, conveying spray order.
export function shotColor(frac) {
  const hue = 190 * (1 - frac); // 190 (cyan) -> 0 (red)
  return `hsl(${hue.toFixed(0)}, 85%, 60%)`;
}

// Don't magnify patterns smaller than this (data units) to fill the box —
// keeps near-zero-recoil single-shot weapons from blowing up tracking jitter.
export const MIN_RECOIL_UNITS = 25;

// Largest bullet-impact distance from the first shot. Used to tell whether a
// weapon actually has a recoil pattern worth practising (auto/burst) vs a
// single-shot/bolt weapon (Revolver, BFR TITAN, CB-01) with effectively none.
export const RECOIL_THRESHOLD_PX = 15;
export function patternExtent(weapon) {
  let m = 0;
  for (const [x, y] of weapon.pattern) {
    const r = Math.hypot(x, y);
    if (r > m) m = r;
  }
  return m;
}
export function hasRecoil(weapon) {
  return patternExtent(weapon) >= RECOIL_THRESHOLD_PX;
}

// Path to a gameplay clip for a weapon.
export function weaponVideoSrc(weapon) {
  return `/videos/recoil/${weapon.key.toUpperCase()}-web.mp4`;
}

// Accent colour per weapon class, reused by the selector and the viewer.
// Class strings are written out in full so Tailwind's JIT keeps them.
export const CLASS_ACCENT = {
  Light: {
    text: 'text-sky-400', rule: 'border-sky-400', btn: 'bg-sky-600 hover:bg-sky-500', stroke: '#38bdf8', dot: '#7dd3fc',
    pill: 'bg-sky-400/15 text-sky-200 border-sky-400/60 shadow-[0_0_10px_rgba(56,189,248,0.12)]',
  },
  Medium: {
    text: 'text-emerald-400', rule: 'border-emerald-400', btn: 'bg-emerald-600 hover:bg-emerald-500', stroke: '#34d399', dot: '#6ee7b7',
    pill: 'bg-emerald-400/15 text-emerald-200 border-emerald-400/60 shadow-[0_0_10px_rgba(52,211,153,0.12)]',
  },
  Heavy: {
    text: 'text-rose-400', rule: 'border-rose-400', btn: 'bg-rose-600 hover:bg-rose-500', stroke: '#fb7185', dot: '#fda4af',
    pill: 'bg-rose-400/15 text-rose-200 border-rose-400/60 shadow-[0_0_10px_rgba(251,113,133,0.12)]',
  },
};

// Vault weapon render reused as an identity thumb next to the weapon title.
// Recoil keys match the vault slugs (public/vault/weapons/<slug>.webp) except H+ Infuser
export function weaponIconSrc(weapon) {
  const slug = weapon.key === 'h-plus-infuser' ? 'h-infuser' : weapon.key;
  return `/vault/weapons/${slug}.webp`;
}

// Largest absolute X/Y across every weapon, used to derive a single shared
// scale so low-recoil and high-recoil weapons stay visually proportional.
export function getGlobalBounds(weapons) {
  let maxX = 1;
  let maxY = 1;
  for (const w of weapons) {
    for (const [x, y] of w.pattern) {
      if (Math.abs(x) > maxX) maxX = Math.abs(x);
      if (Math.abs(y) > maxY) maxY = Math.abs(y);
    }
    for (const [x, y] of w.trajectory) {
      if (Math.abs(x) > maxX) maxX = Math.abs(x);
      if (Math.abs(y) > maxY) maxY = Math.abs(y);
    }
  }
  return { maxX, maxY };
}

// Largest absolute X/Y across every weapon's bullet pattern only (no trajectory).
// Used by the spray trainer to scale every weapon against one shared recoil extent,
// so a small-recoil gun draws a small path and a big one draws a big path.
export function getGlobalPatternBounds(weapons) {
  let maxX = 1;
  let maxY = 1;
  for (const w of weapons) {
    for (const [x, y] of w.pattern) {
      if (Math.abs(x) > maxX) maxX = Math.abs(x);
      if (Math.abs(y) > maxY) maxY = Math.abs(y);
    }
  }
  return { maxX, maxY };
}

export function getWeaponBounds(weapon) {
  let maxX = 1;
  let maxY = 1;
  for (const [x, y] of weapon.trajectory) {
    if (Math.abs(x) > maxX) maxX = Math.abs(x);
    if (Math.abs(y) > maxY) maxY = Math.abs(y);
  }
  return { maxX, maxY };
}

export const PATTERN_NOTE = 'Pixels in 1440p footage, aimed down sights. Data from May 2026.';

const SIDE_PX = 10;

// One pattern in recording pixels, up and right positive.
export function patternStats(weapon) {
  const ys = weapon.pattern.map((p) => -p[1]);
  const xs = weapon.pattern.map((p) => p[0]);
  const shots = ys.length;
  const third = Math.max(1, Math.floor((shots - 1) / 3));
  const steps = ys.slice(1).map((y, i) => y - ys[i]);
  const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
  const perShot = (from, to) => (ys[to] - ys[from]) / (to - from);

  // Sideways reversals of SIDE_PX or more, then the last extreme.
  const turns = [];
  let dir = 0;
  let far = 0;
  for (let i = 1; i < shots; i++) {
    if (!dir) {
      if (Math.abs(xs[i] - xs[0]) >= SIDE_PX) { dir = Math.sign(xs[i] - xs[0]); far = i; }
    } else if ((xs[i] - xs[far]) * dir > 0) {
      far = i;
    } else if (Math.abs(xs[i] - xs[far]) >= SIDE_PX) {
      turns.push(far);
      dir = -dir;
      far = i;
    }
  }
  if (dir) turns.push(far);

  // A burst weapon pauses after every `burst` shots and nowhere else.
  const gaps = weapon.pattern.slice(1).map((p, i) => p[2] - weapon.pattern[i][2]);
  const pause = [...gaps].sort((a, b) => a - b)[gaps.length >> 1] * 1.8;
  const size = gaps.findIndex((gap) => gap > pause) + 1;
  const burst = weapon.fireMode === 'burst' && size > 1 && shots % size === 0
    && gaps.every((gap, i) => (gap > pause) === ((i + 1) % size === 0)) ? size : 0;

  const climb = Math.max(...ys, 0);
  return {
    shots, third, steps, climb,
    turns: turns.map((i) => ({ shot: i + 1, x: xs[i] })),
    left: -Math.min(...xs, 0),
    right: Math.max(...xs, 0),
    endX: xs[shots - 1] ?? 0,
    early: shots > 3 ? perShot(0, third) : 0,
    middle: shots > 3 ? perShot(third, shots - 1 - third) : 0,
    late: shots > 3 ? perShot(shots - 1 - third, shots - 1) : 0,
    shot90: ys.findIndex((y) => y >= climb * 0.9) + 1,
    burst,
    inBurst: burst ? mean(steps.filter((_, i) => (i + 1) % burst)) : 0,
    betweenBursts: burst ? mean(steps.filter((_, i) => (i + 1) % burst === 0)) : 0,
    kick: Math.max(...weapon.trajectory.map((p) => -p[1]), 0),
    kickSide: Math.max(...weapon.trajectory.map((p) => Math.abs(p[0])), 0),
  };
}

// Index drawing: 1 unit per recorded px, first shot on the bottom edge.
export function skylineShape(weapon) {
  const pad = 6;
  const at = (n) => Math.round(n * 10) / 10;
  const xs = weapon.pattern.map((p) => p[0]);
  const left = at(Math.min(...xs, 0) - pad);
  const top = at(Math.min(...weapon.pattern.map((p) => p[1]), 0) - pad);
  const width = at(Math.max(...xs, 0) + pad - left);
  const last = weapon.pattern.length - 1;
  return {
    width,
    height: -top,
    viewBox: `${left} ${top} ${width} ${-top}`,
    line: weapon.pattern.map(([x, y]) => `${at(x)},${at(y)}`).join(' '),
    dots: weapon.pattern.map(([x, y], i) => [at(x), at(y), shotColor(last ? i / last : 0)]),
  };
}

// Index order: by class, lowest climb first.
export function skylineGroups(weapons) {
  const climb = (w) => Math.max(...w.pattern.map((p) => -p[1]), 0);
  return WEAPON_CLASSES.map((cls) => ({ cls, list: weapons.filter((w) => w.class === cls).sort((a, b) => climb(a) - climb(b)) }));
}

const nth = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

// Sentences about one pattern, every figure from patternStats.
export function patternFacts(weapon, weapons) {
  const s = patternStats(weapon);
  const px = Math.round;
  if (s.shots < 2) return [];
  if (!hasRecoil(weapon)) {
    return [
      `All ${s.shots} recorded shots land within ${Math.max(1, Math.ceil(patternExtent(weapon)))} px of the first.`,
      `The visual recoil overlay peaks about ${px(s.kick)} px above the aim point and up to ${px(s.kickSide)} px to the side.`,
    ];
  }

  // Stable per weapon, so adding one does not reword the others.
  const variant = [...weapon.key].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const at = (x) => (px(x) === 0 ? 'the centre line' : `${px(Math.abs(x))} px ${x < 0 ? 'left' : 'right'}`);
  const by = (shot) => (shot === s.shots ? 'the last shot' : `shot ${shot}`);

  const byClimb = (list) => list.map((w) => patternStats(w).climb).filter((climb) => climb > s.climb).length + 1;
  const inClass = weapons.filter((w) => w.class === weapon.class);
  const classRank = byClimb(inClass);
  const overall = byClimb(weapons);
  const rankWord = classRank === 1 ? 'highest' : classRank === inClass.length ? 'lowest' : `${nth(classRank)} highest`;
  const rank = overall === 1
    ? `Its total climb is the highest of all ${weapons.length} weapons recorded here.`
    : variant % 2
      ? `Among the ${inClass.length} ${weapon.class} weapons recorded here it has the ${rankWord} total climb, ${nth(overall)} of all ${weapons.length}.`
      : `Its total climb is the ${rankWord} of the ${inClass.length} ${weapon.class} weapons recorded here and ${nth(overall)} of all ${weapons.length}.`;

  const facts = [];
  if (s.shots >= 7) {
    const average = s.climb / (s.shots - 1);
    const rates = [s.early, s.middle, s.late];
    const lastGain = px(s.late * s.third);
    if (s.late < average * 0.3) {
      facts.push(`It first reaches 90% of its climb at shot ${s.shot90} of ${s.shots}; from shot ${s.shots - s.third} to the last it gains ${lastGain <= 0 ? 'nothing' : `only ${lastGain} px`}.`);
    } else if (Math.min(...rates) > 0 && Math.max(...rates) / Math.min(...rates) <= 1.25) {
      facts.push(`The climb is even from start to finish, about ${px(average)} px per shot.`);
    } else if (s.early > 0 && px(s.early) !== px(s.late)) {
      facts.push(s.late > s.early
        ? `It climbs faster late: about ${px(s.early)} px per shot in the first third of the magazine, ${px(s.late)} in the last.`
        : s.early / s.late <= 2
          ? `It climbs a little faster early: about ${px(s.early)} px per shot in the first third of the magazine against ${px(s.late)} in the last.`
          : variant % 5 < 2
            ? `The first third of the magazine climbs about ${px(s.early)} px per shot, the last third about ${px(s.late)}.`
            : `It climbs fastest early: about ${px(s.early)} px per shot in the first third of the magazine, down to ${px(s.late)} in the last third.`);
    }
  }

  const [a, b, c] = s.turns;
  const final = s.turns[s.turns.length - 1];
  const ends = final && Math.abs(final.x - s.endX) >= 3 ? ` It ends ${at(s.endX)}.` : '';
  if (!a) {
    facts.push(`Sideways it stays within ${px(Math.max(s.left, s.right))} px of the centre line.`);
  } else if (s.turns.length === 1) {
    const all = px(a.x < 0 ? s.right : s.left) >= 3 ? 'almost all' : 'all';
    facts.push(`The sideways drift is ${all} to the ${a.x < 0 ? 'left' : 'right'}, ${px(Math.abs(a.x))} px by ${by(a.shot)}.${ends}`);
  } else if (s.turns.length === 2) {
    facts.push(`It drifts ${a.x < 0 ? 'left' : 'right'} to ${px(Math.abs(a.x))} px by shot ${a.shot}, then moves back to ${at(b.x)} by ${by(b.shot)}.${ends}`);
  } else if (s.turns.length === 3) {
    facts.push(variant % 3
      ? `Sideways it goes ${at(a.x)} by shot ${a.shot}, ${at(b.x)} by shot ${b.shot} and ${at(c.x)} by ${by(c.shot)}.${ends}`
      : `It moves to ${at(a.x)} by shot ${a.shot}, across to ${at(b.x)} by shot ${b.shot}, then to ${at(c.x)} by ${by(c.shot)}.${ends}`);
  } else if (s.turns.filter((turn) => Math.abs(turn.x) >= SIDE_PX / 2).filter((turn, i, wide) => i && turn.x * wide[i - 1].x < 0).length < 3) {
    const range = px(s.left) && px(s.right) ? `ranges between ${px(s.left)} px left and ${px(s.right)} px right` : `never crosses the centre line`;
    facts.push(`Sideways it goes ${at(a.x)} by shot ${a.shot}, ${range}, and ends ${at(s.endX)}.`);
  } else {
    facts.push([
      `It weaves from side to side, first to ${at(a.x)} by shot ${a.shot}, reaching at most ${px(s.left)} px left and ${px(s.right)} px right and ending ${at(s.endX)}.`,
      `Sideways it keeps switching sides, starting with ${at(a.x)} by shot ${a.shot}. It reaches at most ${px(s.left)} px left and ${px(s.right)} px right and ends ${at(s.endX)}.`,
      `It swings both ways: ${at(a.x)} by shot ${a.shot}, as far as ${px(s.left)} px left and ${px(s.right)} px right, and ${at(s.endX)} at the end.`,
    ][variant % 3]);
  }

  const jump = Math.max(...s.steps);
  if (s.burst) {
    const next = s.betweenBursts < 0 ? `${px(-s.betweenBursts)} px lower` : `${px(s.betweenBursts)} px higher`;
    facts.push(`On average a shot lands ${px(s.inBurst)} px above the previous one inside a burst, and the first shot of the next burst lands ${next} than the last shot of the one before.`);
  } else if (weapon.fireMode === 'semi' && jump >= 2 * (s.climb / (s.shots - 1))) {
    facts.push(`Its biggest jump between two shots is ${px(jump)} px, from shot ${s.steps.indexOf(jump) + 1} to shot ${s.steps.indexOf(jump) + 2}.`);
  }
  return variant % 2 ? [...facts, rank] : [rank, ...facts];
}
