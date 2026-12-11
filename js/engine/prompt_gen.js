import { PLAYERS_DB, POS_LABEL } from '../data/football_db.js';
import { TRIVIA_PROMPTS } from '../data/prompts.js';

const TROPHY_LABEL = {
  'World Cup': "FIFA Men's World Cup",
  Euro: 'UEFA European Championship',
  'Copa America': 'Copa America',
  AFCON: 'Africa Cup of Nations',
  UCL: 'UEFA Champions League',
  'Europa League': 'UEFA Europa League',
  'Premier League': 'Premier League',
  'La Liga': 'La Liga',
  'Serie A': 'Serie A',
  Bundesliga: 'Bundesliga',
  'Ligue 1': 'Ligue 1',
  Eredivisie: 'Eredivisie',
  'Copa Libertadores': 'Copa Libertadores',
  "Ballon d'Or": "Ballon d'Or",
};

function toAnswers(players) {
  // Normalize rarities across the matching set so the rarest valid picks can hit Rabona / Upper 90!
  const sorted = [...players].sort((a, b) => a.r - b.r);
  const count = sorted.length;
  return sorted.map((p, idx) => {
    const spread = count <= 1 ? 85 : Math.round(12 + (idx / (count - 1)) * 84);
    const blended = Math.min(98, Math.max(8, Math.round(p.r * 0.45 + spread * 0.55)));
    return {
      canonical: p.n,
      aliases: p.a || [],
      rarity: blended,
    };
  });
}

function buildGeneratedPrompts() {
  const generated = [];
  const clubsSet = new Set();
  const nationsSet = new Set();
  const trophiesSet = new Set();
  const positions = ['GK', 'DEF', 'MID', 'FWD'];

  for (const p of PLAYERS_DB) {
    p.c.forEach((c) => clubsSet.add(c));
    nationsSet.add(p.nat);
    p.t.forEach((t) => trophiesSet.add(t));
  }

  const clubs = [...clubsSet];
  const nations = [...nationsSet];
  const trophies = [...trophiesSet];

  // 1. Club x Club (Transfers / Shared History)
  for (let i = 0; i < clubs.length; i++) {
    for (let j = i + 1; j < clubs.length; j++) {
      const c1 = clubs[i];
      const c2 = clubs[j];
      const matches = PLAYERS_DB.filter((p) => p.c.includes(c1) && p.c.includes(c2));
      if (matches.length >= 4) {
        generated.push({
          id: `gen-cc-${i}-${j}`,
          difficulty: matches.length >= 7 ? 'normal' : 'hardcore',
          category: 'Club Crossing',
          question: `Name a player who played for both ${c1} and ${c2}`,
          scope: 'Senior competitive appearances for both clubs',
          tip: `${matches.length} players in this database fit both clubs. Think beyond superstar forwards.`,
          answers: toAnswers(matches),
        });
      }
    }
  }

  // 2. Club x Nationality
  for (let i = 0; i < clubs.length; i++) {
    for (let j = 0; j < nations.length; j++) {
      const club = clubs[i];
      const nat = nations[j];
      const matches = PLAYERS_DB.filter((p) => p.c.includes(club) && p.nat === nat);
      if (matches.length >= 4) {
        generated.push({
          id: `gen-cn-${i}-${j}`,
          difficulty: matches.length >= 6 ? 'normal' : 'hardcore',
          category: 'Club & Country',
          question: `Name a player from ${nat} who played for ${club}`,
          scope: 'Senior career club & international eligibility',
          tip: `${matches.length} players match this combination. Defenders and keepers usually score higher rarity.`,
          answers: toAnswers(matches),
        });
      }
    }
  }

  // 3. Club x Trophy
  for (let i = 0; i < clubs.length; i++) {
    for (let j = 0; j < trophies.length; j++) {
      const club = clubs[i];
      const tr = trophies[j];
      const matches = PLAYERS_DB.filter((p) => p.c.includes(club) && p.t.includes(tr));
      if (matches.length >= 5) {
        generated.push({
          id: `gen-ct-${i}-${j}`,
          difficulty: matches.length >= 9 ? 'normal' : 'hardcore',
          category: 'Trophy & Club',
          question: `Name a player who played for ${club} and won the ${TROPHY_LABEL[tr] || tr}`,
          scope: 'Trophy can have been won at any stage of their career',
          tip: `${matches.length} valid winners played for this club. Think of earlier eras or rotation players.`,
          answers: toAnswers(matches),
        });
      }
    }
  }

  // 4. Nationality x Trophy
  for (let i = 0; i < nations.length; i++) {
    for (let j = 0; j < trophies.length; j++) {
      const nat = nations[i];
      const tr = trophies[j];
      const matches = PLAYERS_DB.filter((p) => p.nat === nat && p.t.includes(tr));
      if (matches.length >= 4) {
        generated.push({
          id: `gen-nt-${i}-${j}`,
          difficulty: matches.length >= 8 ? 'normal' : 'hardcore',
          category: 'Nation & Trophy',
          question: `Name a player from ${nat} who won the ${TROPHY_LABEL[tr] || tr}`,
          scope: 'Senior career honors',
          tip: `${matches.length} winners from this nation are in the pool. Avoid the biggest headline names for higher rarity.`,
          answers: toAnswers(matches),
        });
      }
    }
  }

  // 5. Club x Position
  for (let i = 0; i < clubs.length; i++) {
    for (const pos of positions) {
      const club = clubs[i];
      const matches = PLAYERS_DB.filter((p) => p.c.includes(club) && p.pos === pos);
      if (matches.length >= 4) {
        generated.push({
          id: `gen-cp-${i}-${pos}`,
          difficulty: matches.length >= 7 ? 'normal' : 'hardcore',
          category: 'Position Check',
          question: `Name a ${POS_LABEL[pos]} who played for ${club}`,
          scope: 'Primary career position',
          tip: `${matches.length} matching players for this role. Older-era signings score much higher.`,
          answers: toAnswers(matches),
        });
      }
    }
  }

  // 6. Trophy x Trophy (Double Winners)
  for (let i = 0; i < trophies.length; i++) {
    for (let j = i + 1; j < trophies.length; j++) {
      const t1 = trophies[i];
      const t2 = trophies[j];
      const matches = PLAYERS_DB.filter((p) => p.t.includes(t1) && p.t.includes(t2));
      if (matches.length >= 6) {
        generated.push({
          id: `gen-tt-${i}-${j}`,
          difficulty: matches.length >= 12 ? 'normal' : 'hardcore',
          category: 'Trophy Cabinet',
          question: `Name a player who won both the ${TROPHY_LABEL[t1] || t1} and ${TROPHY_LABEL[t2] || t2}`,
          scope: 'Senior career honors across any clubs',
          tip: `${matches.length} players hold both trophies. Think of journeymen who played in multiple leagues.`,
          answers: toAnswers(matches),
        });
      }
    }
  }

  // 7. Hardcore 3-Way Intersections: Club x Trophy x Position
  for (let i = 0; i < clubs.length; i++) {
    for (let j = 0; j < trophies.length; j++) {
      for (const pos of positions) {
        const club = clubs[i];
        const tr = trophies[j];
        const matches = PLAYERS_DB.filter(
          (p) => p.c.includes(club) && p.t.includes(tr) && p.pos === pos
        );
        if (matches.length >= 3 && matches.length <= 14) {
          generated.push({
            id: `gen-ctp-${i}-${j}-${pos}`,
            difficulty: 'hardcore',
            category: 'Triple Lock',
            question: `Name a ${POS_LABEL[pos]} who played for ${club} and won the ${TROPHY_LABEL[tr] || tr}`,
            scope: 'Must satisfy all three conditions across career',
            tip: `Tight triple-condition prompt with ${matches.length} valid answers in the pool.`,
            answers: toAnswers(matches),
          });
        }
      }
    }
  }

  return generated;
}

let cachedAllPrompts = null;

export function getAllPrompts() {
  if (!cachedAllPrompts) {
    cachedAllPrompts = [...TRIVIA_PROMPTS, ...buildGeneratedPrompts()];
  }
  return cachedAllPrompts;
}
