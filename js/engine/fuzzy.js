import { getAllPrompts } from './prompt_gen.js';

export const FINISH_TIERS = [
  { id: 'sidefoot', label: 'SIDE-FOOT', shortLabel: 'SF', points: 100, coins: 20, xp: 20, emoji: '🟦', colorVar: 'var(--tier-sidefoot)', minRarity: 0 },
  { id: 'lowdrive', label: 'LOW DRIVE', shortLabel: 'LD', points: 200, coins: 35, xp: 35, emoji: '🟩', colorVar: 'var(--tier-lowdrive)', minRarity: 28 },
  { id: 'volley', label: 'VOLLEY', shortLabel: 'VL', points: 350, coins: 55, xp: 55, emoji: '🟨', colorVar: 'var(--tier-volley)', minRarity: 52 },
  { id: 'rabona', label: 'RABONA', shortLabel: 'RB', points: 550, coins: 85, xp: 80, emoji: '🟪', colorVar: 'var(--tier-rabona)', minRarity: 74 },
  { id: 'upper90', label: 'UPPER 90!', shortLabel: '90', points: 850, coins: 130, xp: 120, emoji: '🟥', colorVar: 'var(--tier-upper90)', minRarity: 88 },
];

export const TIER_MAP = {
  sidefoot: FINISH_TIERS[0],
  lowdrive: FINISH_TIERS[1],
  volley: FINISH_TIERS[2],
  rabona: FINISH_TIERS[3],
  upper90: FINISH_TIERS[4],
  miss: {
    id: 'miss',
    label: 'SAVED / MISS',
    shortLabel: 'XX',
    points: 0,
    coins: 0,
    xp: 5,
    emoji: '⬛',
    colorVar: 'var(--mute)',
    minRarity: -1,
  },
};

export function normalizeText(raw) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array(b.length + 1);
  const curr = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function rarityToTier(rarity) {
  if (rarity >= 88) return FINISH_TIERS[4];
  if (rarity >= 74) return FINISH_TIERS[3];
  if (rarity >= 52) return FINISH_TIERS[2];
  if (rarity >= 28) return FINISH_TIERS[1];
  return FINISH_TIERS[0];
}

export function rarityToOneIn(rarity) {
  const clamped = Math.max(5, Math.min(99, rarity));
  return Math.max(2, Math.round(Math.pow(1.075, clamped) * 0.9));
}

export function evaluateAnswer(prompt, rawInput, typoTolerance) {
  const input = normalizeText(rawInput);
  if (input.length < 2) {
    return { matched: null, tier: TIER_MAP.miss, rarityOneIn: null };
  }

  let bestMatch = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const ans of prompt.answers) {
    const candidates = [ans.canonical, ...(ans.aliases || [])].map(normalizeText);
    for (const cand of candidates) {
      if (input === cand) {
        return {
          matched: ans,
          tier: rarityToTier(ans.rarity),
          rarityOneIn: rarityToOneIn(ans.rarity),
        };
      }
      if (!typoTolerance) continue;

      const maxAllowed = cand.length <= 4 ? 0 : cand.length <= 7 ? 1 : 2;
      if (maxAllowed === 0) continue;

      const dist = levenshtein(input, cand);
      if (dist <= maxAllowed && dist < bestDistance) {
        bestDistance = dist;
        bestMatch = ans;
      }
    }
  }

  if (bestMatch) {
    return {
      matched: bestMatch,
      tier: rarityToTier(bestMatch.rarity),
      rarityOneIn: rarityToOneIn(bestMatch.rarity),
    };
  }

  return { matched: null, tier: TIER_MAP.miss, rarityOneIn: null };
}

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTodayDateKey() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyMatchNumber(dateKey = getTodayDateKey()) {
  const epoch = Date.UTC(2026, 0, 1);
  const [y, m, d] = dateKey.split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  return Math.max(1, Math.floor((target - epoch) / 86400000) + 1);
}

export function pickSeededPrompts(seedKey, difficulty, count = 7, seenIds = []) {
  const all = getAllPrompts();
  const pool = all.filter((p) => p.difficulty === difficulty);
  const rng = mulberry32(hashString(`${seedKey}:${difficulty}`));

  const shuffle = (arr) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  if (seenIds && seenIds.length > 0) {
    const seenSet = new Set(seenIds);
    const unseen = shuffle(pool.filter((p) => !seenSet.has(p.id)));
    const seen = shuffle(pool.filter((p) => seenSet.has(p.id)));
    return [...unseen, ...seen].slice(0, Math.min(count, pool.length));
  }

  return shuffle(pool).slice(0, Math.min(count, pool.length));
}

export function generateFriendChallengeCode(difficulty) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let body = '';
  for (let i = 0; i < 4; i++) {
    body += chars[Math.floor(Math.random() * chars.length)];
  }
  const prefix = difficulty === 'hardcore' ? 'U9H' : 'U9N';
  return `${prefix}-${body}`;
}

export function parseFriendChallengeCode(raw) {
  const clean = String(raw || '').trim().toUpperCase();
  if (/^U9[NH]-[A-Z0-9]{4}$/.test(clean)) {
    return {
      valid: true,
      normalized: clean,
      difficulty: clean.startsWith('U9H') ? 'hardcore' : 'normal',
    };
  }
  return { valid: false, normalized: clean, difficulty: 'normal' };
}
