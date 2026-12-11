import { ALL_CARDS, CARD_MAP, CLUB_MAP, FICTIONAL_CLUBS, RARITY_COLOR, STRIKER_AVATARS } from './data/cards.js';
import { getAllPrompts } from './engine/prompt_gen.js?v=5';
import { ACHIEVEMENTS, SEASON_PASS_TIERS } from './data/achievements.js';
import {
  FINISH_TIERS,
  TIER_MAP,
  evaluateAnswer,
  generateFriendChallengeCode,
  getDailyMatchNumber,
  getTodayDateKey,
  parseFriendChallengeCode,
  pickSeededPrompts,
} from './engine/fuzzy.js?v=5';
import { arcadeAudio } from './engine/audio.js?v=3';
import { createInitialSave, loadSaveState, persistSaveState } from './engine/storage.js';
import { StadiumCanvasEngine } from './canvas/stadium.js?v=3';

const PACK_DEFS = {
  bronze: { id: 'bronze', name: 'BRONZE PACK', cost: 250, count: 3, bg: '#fff3de', odds: '70% Bronze · 25% Silver · 5% Gold', weights: { bronze: 70, silver: 25, gold: 5, legend: 0 } },
  silver: { id: 'silver', name: 'SILVER PACK', cost: 600, count: 3, bg: '#e6f4fb', odds: '25% Bronze · 55% Silver · 17% Gold · 3% Legend', weights: { bronze: 25, silver: 55, gold: 17, legend: 3 } },
  gold: { id: 'gold', name: 'GOLD PACK', cost: 1200, count: 3, bg: '#e3f7b0', odds: '35% Silver · 52% Gold · 13% Legend', weights: { bronze: 0, silver: 35, gold: 52, legend: 13 } },
  legend: { id: 'legend', name: 'LEGEND PACK', cost: 3500, count: 3, bg: '#ffd2f4', odds: '1 Guaranteed Legend + 2 Gold/Legend Cards', weights: { bronze: 0, silver: 0, gold: 65, legend: 35 }, guaranteedLegend: true },
};

const WHEEL_SEGMENTS = [
  { label: '+100 C', coins: 100, color: '#C5E86C' },
  { label: '+250 C', coins: 250, color: '#87CEEB' },
  { label: 'BRONZE', pack: 'bronze', color: '#FFCC80' },
  { label: '+150 C', coins: 150, color: '#A98DF2' },
  { label: '+500 C', coins: 500, color: '#FF9EE5' },
  { label: 'SILVER', pack: 'silver', color: '#F77F5B' },
];

const state = {
  save: loadSaveState(),
  tab: 'play',
  difficulty: 'normal',
  shopSubtab: 'free',
  cardsSubtab: 'strikers',
  clubFilter: 'all',
  modalTab: 'pass',
  wheelRotation: 0,
  wheelSpinning: false,
  match: null,
  timerInterval: null,
};

const els = {
  canvas: document.getElementById('stadium-canvas'),
  pitchStageWrap: document.getElementById('pitch-stage-wrap'),
  pitchStrikerLabel: document.getElementById('pitch-striker-label'),
  main: document.getElementById('main-content'),
  dailyBadgeText: document.getElementById('daily-badge-text'),
  coinsCount: document.getElementById('coins-count'),
  soundToggle: document.getElementById('sound-toggle'),
  soundIcon: document.getElementById('sound-icon'),
  soundLabel: document.getElementById('sound-label'),
  menuBtn: document.getElementById('menu-btn'),
  brandBtn: document.getElementById('brand-btn'),
  coinsPill: document.getElementById('coins-pill'),
  navTabs: Array.from(document.querySelectorAll('.dock-tab')),
  toastStack: document.getElementById('toast-stack'),
  dialog: document.getElementById('modal-dialog'),
  dialogTitle: document.getElementById('dialog-title'),
  dialogBody: document.getElementById('dialog-body'),
  dialogClose: document.getElementById('dialog-close'),
};

const stadium = new StadiumCanvasEngine(els.canvas);

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function showToast(title, message) {
  const node = document.createElement('div');
  node.className = 'toast';
  node.innerHTML = `<span class="toast-title">${escapeHtml(title)}</span><span>${escapeHtml(message)}</span>`;
  els.toastStack.appendChild(node);
  setTimeout(() => {
    node.remove();
  }, 3400);
}

function syncVisualPreferences() {
  const s = state.save.settings;
  const striker = CARD_MAP[state.save.activeStrikerId] || ALL_CARDS[0];
  const club = CLUB_MAP[striker.clubId];

  arcadeAudio.enabled = Boolean(s.soundEnabled);
  document.documentElement.classList.toggle('low-power', Boolean(s.lowPowerMode));
  document.documentElement.classList.toggle('colorblind', Boolean(s.colorblindMode));
  stadium.setLowPower(Boolean(s.lowPowerMode));
  stadium.setStriker(striker);

  if (els.pitchStrikerLabel) {
    els.pitchStrikerLabel.textContent = `${striker.name} #${striker.number} · ${club.name}`;
  }
  if (els.soundIcon) {
    els.soundIcon.textContent = s.soundEnabled ? 'volume_up' : 'volume_off';
  }
  if (els.soundLabel) {
    els.soundLabel.textContent = s.soundEnabled ? 'SFX' : 'MUTE';
  }
  els.soundToggle.setAttribute('aria-pressed', String(Boolean(s.soundEnabled)));
}

function saveAndSync() {
  checkAchievements();
  persistSaveState(state.save);
  els.coinsCount.textContent = String(state.save.coins);
  const streak = state.save.stats.currentDailyStreak;
  els.dailyBadgeText.textContent = streak > 0 ? `${streak} Day Streak · #${getDailyMatchNumber()}` : `MATCH #${getDailyMatchNumber()}`;
  syncVisualPreferences();
}

function checkAchievements() {
  for (const ach of ACHIEVEMENTS) {
    if (state.save.unlockedAchievements.includes(ach.id)) continue;
    if (ach.check(state.save)) {
      state.save.unlockedAchievements.push(ach.id);
      state.save.coins += ach.rewardCoins;
      showToast(`BADGE UNLOCKED: ${ach.title}`, `+${ach.rewardCoins} Coins`);
    }
  }
}

function stopMatchTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function setTab(tab) {
  arcadeAudio.click();
  if (state.match && tab !== 'play') {
    stopMatchTimer();
    state.match = null;
  }
  state.tab = tab;
  stadium.setScene(tab);
  els.pitchStageWrap.classList.toggle('is-compact', tab !== 'play');
  els.navTabs.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tab === tab);
  });
  requestAnimationFrame(() => stadium.handleResize());
  render();
}

function startMatch(mode, difficulty, challengeCode = null) {
  arcadeAudio.whistle();
  stopMatchTimer();
  const dateKey = getTodayDateKey();
  const seedKey = mode === 'daily' ? `daily:${dateKey}` : mode === 'friend' ? `friend:${challengeCode}` : `unlimited:${Date.now()}`;
  const prompts = mode === 'unlimited'
    ? pickSeededPrompts(seedKey, difficulty, 120, state.save.seenPromptIds)
    : mode === 'friend'
    ? pickSeededPrompts(seedKey, difficulty, 7)
    : pickSeededPrompts(seedKey, difficulty, 7);

  state.tab = 'play';
  stadium.setScene('play');
  els.pitchStageWrap.classList.remove('is-compact');
  els.navTabs.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.tab === 'play'));
  requestAnimationFrame(() => stadium.handleResize());

  state.match = {
    mode,
    difficulty,
    challengeCode,
    dateKey,
    prompts,
    index: 0,
    score: 0,
    goals: 0,
    coinsEarned: 0,
    xpEarned: 0,
    streak: 0,
    outcomes: [],
    timeLeft: 30,
    showTip: false,
    lastFeedback: null,
    finished: false,
  };

  startPromptTimer();
  render();
}

function startPromptTimer() {
  stopMatchTimer();
  if (!state.match || state.match.finished || state.match.lastFeedback) return;
  state.timerInterval = setInterval(() => {
    if (!state.match || state.match.finished || state.match.lastFeedback) {
      stopMatchTimer();
      return;
    }
    state.match.timeLeft = Math.max(0, state.match.timeLeft - 1);
    const fill = document.getElementById('timer-fill');
    const lbl = document.getElementById('timer-label');
    if (fill) {
      const pct = (state.match.timeLeft / 30) * 100;
      fill.style.width = `${pct}%`;
      fill.classList.toggle('is-warn', state.match.timeLeft <= 12 && state.match.timeLeft > 6);
      fill.classList.toggle('is-danger', state.match.timeLeft <= 6);
    }
    if (lbl) lbl.textContent = `${state.match.timeLeft}s`;
    if (state.match.timeLeft <= 0) {
      submitPromptAnswer('', true);
    }
  }, 1000);
}

function submitPromptAnswer(rawInput, skipped = false) {
  const m = state.match;
  if (!m || m.finished || m.lastFeedback || m.shotInFlight) return;
  stopMatchTimer();

  const prompt = m.prompts[m.index];
  const evalRes = skipped
    ? { matched: null, tier: TIER_MAP.miss, rarityOneIn: null }
    : evaluateAnswer(prompt, rawInput, state.save.settings.typoTolerance);

  const tier = evalRes.tier;
  const isGoal = tier.id !== 'miss';
  const timeBonus = isGoal ? Math.min(30, m.timeLeft) : 0;
  const roundPoints = isGoal ? tier.points + timeBonus : 0;

  stadium.triggerShot(tier.id);
  arcadeAudio.shotOutcome(tier.id);

  // Hold the result banner until the slow-mo ball reaches the goal for maximum suspense!
  m.shotInFlight = true;
  render();

  const revealMs =
    tier.id === 'rabona'
      ? 2200
      : tier.id === 'upper90'
      ? 1900
      : tier.id === 'lowdrive'
      ? 1550
      : 1750;

  setTimeout(() => {
    if (!state.match || state.match !== m || m.finished) return;
    m.shotInFlight = false;

    if (!state.save.seenPromptIds.includes(prompt.id)) {
      state.save.seenPromptIds.push(prompt.id);
    }

    if (isGoal) {
      m.goals += 1;
      m.score += roundPoints;
      m.coinsEarned += tier.coins;
      m.xpEarned += tier.xp;
      m.streak += 1;
      state.save.coins += tier.coins;
      state.save.xp += tier.xp;
      state.save.stats.totalGoals += 1;
      if (tier.id === 'upper90') state.save.stats.totalUpper90 += 1;
      if (tier.id === 'rabona') state.save.stats.totalRabona += 1;
      if (m.mode === 'unlimited' && m.streak > state.save.stats.bestUnlimitedStreak) {
        state.save.stats.bestUnlimitedStreak = m.streak;
      }
    } else {
      m.xpEarned += tier.xp;
      state.save.xp += tier.xp;
      if (m.mode === 'unlimited') {
        m.streak = 0;
      }
    }

    const outcome = {
      promptId: prompt.id,
      question: prompt.question,
      userInput: rawInput.trim(),
      matchedAnswer: evalRes.matched ? evalRes.matched.canonical : null,
      tier: tier.id,
      points: roundPoints,
      coins: isGoal ? tier.coins : 0,
      rarityOneIn: evalRes.rarityOneIn,
      timeLeft: m.timeLeft,
    };
    m.outcomes.push(outcome);

    m.lastFeedback = {
      outcome,
      tier,
      totalValid: prompt.answers.length,
      skipped,
    };

    saveAndSync();
    render();
  }, revealMs);
}

function advanceMatchRound() {
  const m = state.match;
  if (!m) return;
  arcadeAudio.click();

  if (m.mode === 'unlimited') {
    m.index = (m.index + 1) % m.prompts.length;
    m.timeLeft = 30;
    m.showTip = false;
    m.lastFeedback = null;
    startPromptTimer();
    render();
    return;
  }

  if (m.index + 1 >= m.prompts.length) {
    finishMatch();
    return;
  }

  m.index += 1;
  m.timeLeft = 30;
  m.showTip = false;
  m.lastFeedback = null;
  startPromptTimer();
  render();
}

function finishMatch() {
  const m = state.match;
  if (!m) return;
  stopMatchTimer();
  m.finished = true;
  m.lastFeedback = null;

  const record = {
    id: `${m.mode}-${Date.now()}`,
    dateKey: m.dateKey,
    mode: m.mode,
    difficulty: m.difficulty,
    challengeCode: m.challengeCode || undefined,
    score: m.score,
    goals: m.goals,
    totalPrompts: m.prompts.length,
    tiers: m.outcomes.map((o) => o.tier),
    completedAt: Date.now(),
  };

  state.save.stats.totalMatches += 1;
  state.save.history.unshift(record);
  if (state.save.history.length > 30) state.save.history.length = 30;

  if (m.mode === 'daily') {
    const key = `${m.dateKey}:${m.difficulty}`;
    state.save.dailyCompletedDates[key] = record;

    const prevDate = state.save.stats.lastDailyDate;
    if (prevDate !== m.dateKey) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      state.save.stats.currentDailyStreak = prevDate === yesterday ? state.save.stats.currentDailyStreak + 1 : 1;
      state.save.stats.lastDailyDate = m.dateKey;
    }
  }

  saveAndSync();
  render();
}

function buildShareText(record) {
  const header =
    record.mode === 'friend' && record.challengeCode
      ? `GOAL RUSH · FRIEND CODE ${record.challengeCode}`
      : `GOAL RUSH · MATCH #${getDailyMatchNumber(record.dateKey)} (${record.difficulty.toUpperCase()})`;
  const grid = record.tiers.map((t) => TIER_MAP[t].emoji).join('');
  return `${header}\n${grid}\nGoals: ${record.goals}/${record.totalPrompts} · Score: ${record.score}\nManager: ${state.save.settings.managerName}`;
}

function copyText(text, successMsg) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showToast('COPIED', successMsg),
      () => showToast('COPY READY', text)
    );
  } else {
    showToast('COPY READY', text);
  }
}

/* ==================== PACK OPENING ==================== */
function rollCardForPack(packDef, forceLegend = false) {
  let rarity = 'bronze';
  if (forceLegend) {
    rarity = 'legend';
  } else {
    const r = Math.random() * 100;
    const w = packDef.weights;
    if (r < w.legend) rarity = 'legend';
    else if (r < w.legend + w.gold) rarity = 'gold';
    else if (r < w.legend + w.gold + w.silver) rarity = 'silver';
    else rarity = 'bronze';
  }

  const pool = ALL_CARDS.filter((c) => c.id !== 'rookie-9' && c.rarity === rarity);
  return pool[Math.floor(Math.random() * pool.length)] || ALL_CARDS[1];
}

function openPack(packId, isFree = false) {
  const packDef = PACK_DEFS[packId];
  if (!packDef) return;
  if (!isFree && state.save.coins < packDef.cost) {
    showToast('NOT ENOUGH COINS', `You need ${packDef.cost} Coins for this pack.`);
    return;
  }

  if (!isFree) state.save.coins -= packDef.cost;
  state.save.stats.packsOpened += 1;
  state.save.pityCounter += 1;

  const pulled = [];
  const hitPity = state.save.pityCounter >= 5;
  if (hitPity) state.save.pityCounter = 0;

  for (let i = 0; i < packDef.count; i++) {
    const forceLegend = Boolean(packDef.guaranteedLegend && i === 0);
    let card = rollCardForPack(packDef, forceLegend);
    if (hitPity && i === 0 && card.rarity !== 'gold' && card.rarity !== 'legend') {
      const goldPool = ALL_CARDS.filter((c) => c.rarity === 'gold' || c.rarity === 'legend');
      card = goldPool[Math.floor(Math.random() * goldPool.length)];
    }

    const isDup = state.save.ownedCardIds.includes(card.id);
    let refund = 0;
    if (isDup) {
      refund = card.rarity === 'legend' ? 500 : card.rarity === 'gold' ? 200 : card.rarity === 'silver' ? 90 : 40;
      state.save.coins += refund;
    } else {
      state.save.ownedCardIds.push(card.id);
    }
    pulled.push({ card, isDup, refund });
  }

  const hasLegend = pulled.some((p) => p.card.rarity === 'legend');
  arcadeAudio.packOpen(hasLegend);
  saveAndSync();
  openPackRevealDialog(packDef.name, pulled);
  render();
}

function openPackRevealDialog(packName, pulled) {
  els.dialogTitle.textContent = `${packName} OPENED`;
  const cardsHtml = pulled
    .map(({ card, isDup, refund }) => {
      const club = CLUB_MAP[card.clubId];
      const color = RARITY_COLOR[card.rarity];
      return `
        <div class="player-card" style="--rarity-color:${color}">
          <div class="player-card-top">
            <span>${card.position}</span>
            <span class="player-rating">${card.rating}</span>
          </div>
          <div class="kit-badge" style="background:${club.primaryColor};color:${club.secondaryColor}">
            #${card.number} ${club.shortName}
          </div>
          <div class="player-name">${escapeHtml(card.name)}</div>
          <div class="player-club">${escapeHtml(club.name)}</div>
          <span class="pixel-chip" style="background:${isDup ? 'var(--soft-peach)' : 'var(--lime-green)'}">
            ${isDup ? `DUPLICATE +${refund} C` : `NEW ${card.rarity.toUpperCase()}!`}
          </span>
          ${
            card.isStrikerAvatar
              ? `<button class="btn btn-lime" type="button" data-equip-striker="${card.id}">EQUIP STRIKER</button>`
              : ''
          }
        </div>
      `;
    })
    .join('');

  els.dialogBody.innerHTML = `
    <div class="card-grid">${cardsHtml}</div>
    <button class="btn btn-primary" type="button" id="pack-done-btn">COLLECT ALL</button>
  `;

  els.dialogBody.querySelectorAll('[data-equip-striker]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.save.activeStrikerId = btn.dataset.equipStriker;
      saveAndSync();
      showToast('STRIKER EQUIPPED', `${CARD_MAP[btn.dataset.equipStriker].name} is now taking penalties!`);
      render();
    });
  });

  document.getElementById('pack-done-btn')?.addEventListener('click', () => els.dialog.close());
  els.dialog.showModal();
}

/* ==================== RENDERING VIEWS ==================== */
function renderPlayHome() {
  const todayKey = getTodayDateKey();
  const dailyDone = state.save.dailyCompletedDates[`${todayKey}:${state.difficulty}`];
  const totalPrompts = getAllPrompts().length;
  const unseen = Math.max(0, totalPrompts - state.save.seenPromptIds.length);
  const canSpin = state.save.lastSpinDate !== todayKey;

  els.main.innerHTML = `
    <section class="panel" aria-labelledby="hero-heading">
      <div class="hero-top-row">
        <div>
          <h1 id="hero-heading" class="hero-title">YOUR MATCHDAY</h1>
          <p class="hero-subtitle">Pick rarer football answers to bend penalties into the top corner or chip a Panenka.</p>
        </div>
        <span class="pixel-chip" style="background:var(--sky-blue)">${unseen}/${totalPrompts} PROMPTS FRESH</span>
      </div>

      <div class="tier-strip" aria-label="Finish rarity tiers">
        ${FINISH_TIERS.map(
          (t) => `
          <div class="tier-cell" style="--tier-color:${t.colorVar}">
            <span class="tier-name">${t.label}</span>
            <span class="tier-pts">${t.points}</span>
          </div>`
        ).join('')}
      </div>

      ${
        dailyDone
          ? `<button id="view-daily-btn" class="btn btn-lime" style="width:100%;min-height:54px;font-family:var(--font-display);font-size:15px" type="button">
              <span class="material-symbols-outlined" aria-hidden="true">replay</span>
              TODAY'S ${state.difficulty.toUpperCase()} DONE (${dailyDone.goals}/7 · ${dailyDone.score} PTS) · REPLAY
            </button>`
          : `<button id="play-daily-btn" class="btn btn-primary" type="button">
              <span class="material-symbols-outlined" aria-hidden="true">play_arrow</span>
              PLAY TODAY'S MATCH (7 PROMPTS)
            </button>`
      }

      <div class="diff-grid" role="radiogroup" aria-label="Select match difficulty">
        <button class="diff-card ${state.difficulty === 'normal' ? 'is-selected' : ''}" data-diff="normal" type="button" role="radio" aria-checked="${state.difficulty === 'normal'}">
          <span class="diff-title">NORMAL</span>
          <span class="diff-desc">World Cup, Champions League and top-5 league trivia.</span>
        </button>
        <button class="diff-card ${state.difficulty === 'hardcore' ? 'is-selected' : ''}" data-diff="hardcore" type="button" role="radio" aria-checked="${state.difficulty === 'hardcore'}">
          <span class="diff-title">HARDCORE</span>
          <span class="diff-desc">Invincibles, Trebles, Libertadores and deep football lore.</span>
        </button>
      </div>
    </section>

    <div class="bento-2">
      <button id="play-unlimited-btn" class="mode-card panel-lavender" type="button">
        <span class="mode-kicker">
          <span class="material-symbols-outlined" aria-hidden="true">all_inclusive</span>
          ENDLESS SOLO
        </span>
        <div>
          <div class="mode-name">UNLIMITED RUN</div>
          <div class="mode-copy">Keep scoring to build your best streak. Current best: ${state.save.stats.bestUnlimitedStreak}.</div>
        </div>
      </button>

      <button id="create-friend-btn" class="mode-card panel-sky" type="button">
        <span class="mode-kicker">
          <span class="material-symbols-outlined" aria-hidden="true">share</span>
          PRIVATE SEED
        </span>
        <div>
          <div class="mode-name">FRIEND CHALLENGE</div>
          <div class="mode-copy">Create a shared 7-prompt code so you and a friend play the exact same match.</div>
        </div>
      </button>
    </div>

    <section class="panel" aria-labelledby="join-heading">
      <div class="section-head">
        <h2 id="join-heading" class="section-title">JOIN FRIEND CHALLENGE CODE</h2>
        <span class="section-meta">Format: U9N-XXXX or U9H-XXXX</span>
      </div>
      <form id="join-code-form" class="code-row">
        <label for="friend-code-input" style="position:absolute;left:-9999px">Challenge code</label>
        <input id="friend-code-input" class="neo-input" type="text" maxlength="9" placeholder="Enter code (e.g. U9N-4K2X)" autocomplete="off" />
        <button class="btn btn-lime" type="submit">PLAY CODE</button>
      </form>
    </section>

    <section class="panel" aria-labelledby="club-heading">
      <div class="section-head">
        <h2 id="club-heading" class="section-title">YOUR CLUBHOUSE</h2>
        <span class="section-meta">Manager: ${escapeHtml(state.save.settings.managerName)}</span>
      </div>

      <div class="stat-strip">
        <div class="stat-box"><span class="stat-val">${state.save.stats.totalGoals}</span><span class="stat-lbl">GOALS</span></div>
        <div class="stat-box"><span class="stat-val">${state.save.stats.totalUpper90}</span><span class="stat-lbl">UPPER 90s</span></div>
        <div class="stat-box"><span class="stat-val">${state.save.ownedCardIds.length}/${ALL_CARDS.length}</span><span class="stat-lbl">CARDS</span></div>
        <div class="stat-box"><span class="stat-val">${state.save.stats.currentDailyStreak}d</span><span class="stat-lbl">STREAK</span></div>
      </div>

      <div class="action-strip" style="margin-top:14px">
        <button id="quick-spin-btn" class="btn ${canSpin ? 'btn-coral' : ''}" type="button">
          <span class="material-symbols-outlined" aria-hidden="true">casino</span>
          ${canSpin ? 'DAILY FREE SPIN' : 'SPIN USED TODAY'}
        </button>
        <button id="quick-pass-btn" class="btn btn-lavender" type="button">
          <span class="material-symbols-outlined" aria-hidden="true">military_tech</span>
          PASS & BADGES
        </button>
        <button id="quick-howto-btn" class="btn btn-sky" type="button">
          <span class="material-symbols-outlined" aria-hidden="true">help</span>
          HOW TO PLAY
        </button>
      </div>
    </section>

    <p class="muted-note">
      Original parody clubs and fictional penalty takers · Local save for private play with friends.
    </p>
  `;

  document.getElementById('play-daily-btn')?.addEventListener('click', () => startMatch('daily', state.difficulty));
  document.getElementById('view-daily-btn')?.addEventListener('click', () => startMatch('daily', state.difficulty));
  document.getElementById('play-unlimited-btn')?.addEventListener('click', () => startMatch('unlimited', state.difficulty));

  document.getElementById('create-friend-btn')?.addEventListener('click', () => {
    const code = generateFriendChallengeCode(state.difficulty);
    copyText(code, `Challenge code ${code} copied! Send it to your friend.`);
    startMatch('friend', state.difficulty, code);
  });

  els.main.querySelectorAll('[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      arcadeAudio.click();
      state.difficulty = btn.dataset.diff;
      render();
    });
  });

  document.getElementById('join-code-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('friend-code-input');
    const parsed = parseFriendChallengeCode(input.value);
    if (!parsed.valid) {
      showToast('INVALID CODE', 'Use format U9N-XXXX (Normal) or U9H-XXXX (Hardcore).');
      return;
    }
    startMatch('friend', parsed.difficulty, parsed.normalized);
  });

  document.getElementById('quick-spin-btn')?.addEventListener('click', () => {
    state.shopSubtab = 'free';
    setTab('shop');
  });
  document.getElementById('quick-pass-btn')?.addEventListener('click', () => openMenuDialog('pass'));
  document.getElementById('quick-howto-btn')?.addEventListener('click', () => openMenuDialog('howto'));
}

function renderActiveMatch() {
  const m = state.match;
  if (m.finished) {
    renderMatchSummary();
    return;
  }

  const prompt = m.prompts[m.index];
  const roundLabel = m.mode === 'unlimited' ? `STREAK ${m.streak}` : `PROMPT ${m.index + 1} / ${m.prompts.length}`;
  const modeBadge =
    m.mode === 'friend'
      ? `FRIEND CODE: ${m.challengeCode}`
      : m.mode === 'unlimited'
      ? `UNLIMITED · ${m.difficulty.toUpperCase()}`
      : `DAILY MATCH #${getDailyMatchNumber(m.dateKey)} · ${m.difficulty.toUpperCase()}`;

  const dotsHtml =
    m.mode === 'unlimited'
      ? `<span class="pixel-chip" style="background:var(--lavender-purple)">BEST: ${state.save.stats.bestUnlimitedStreak}</span>`
      : `<div class="round-dots" aria-label="Round progress">
          ${m.prompts
            .map((_, idx) => {
              const done = m.outcomes[idx];
              const bg = done ? TIER_MAP[done.tier].colorVar : '';
              const label = done ? TIER_MAP[done.tier].shortLabel : idx + 1;
              return `<span class="round-dot ${idx === m.index ? 'is-current' : ''}" style="${
                done ? `background:${bg};color:var(--solid-black)` : ''
              }">${label}</span>`;
            })
            .join('')}
        </div>`;

  const feedbackHtml = m.lastFeedback
    ? (() => {
        const fb = m.lastFeedback;
        const o = fb.outcome;
        return `
          <div class="feedback-banner" style="--tier-color:${fb.tier.id === 'miss' ? '#f2e6d0' : fb.tier.colorVar}">
            <div class="feedback-tier">${fb.tier.label}</div>
            ${
              o.matchedAnswer
                ? `<div>Matched: <strong>${escapeHtml(o.matchedAnswer)}</strong> · Est. 1 in ${o.rarityOneIn} · +${o.points} pts · +${o.coins} Coins</div>`
                : `<div>${fb.skipped ? 'Skipped or time expired.' : `No match for "${escapeHtml(o.userInput)}".`}</div>`
            }
            <div style="font-size:13px">
              <strong>${fb.totalValid}</strong> valid answers exist in this prompt. Keep hunting rarer picks!
            </div>
            <button id="next-round-btn" class="btn btn-primary" type="button" style="margin-top:6px">
              ${m.mode !== 'unlimited' && m.index + 1 >= m.prompts.length ? 'SEE FINAL SCORE' : 'NEXT PROMPT'}
            </button>
          </div>
        `;
      })()
    : '';

  els.main.innerHTML = `
    <div class="hud-bar">
      <div class="hud-stat">
        <span class="hud-label">GOALS</span>
        <span class="hud-value">${m.goals}</span>
      </div>
      <div class="hud-stat" style="align-items:center;gap:4px">
        <span class="hud-label">${escapeHtml(modeBadge)}</span>
        ${dotsHtml}
      </div>
      <div class="hud-stat" style="align-items:flex-end">
        <span class="hud-label">SCORE</span>
        <span class="hud-value">${m.score}</span>
      </div>
    </div>

    <section class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <span class="prompt-category">${escapeHtml(prompt.category)} · ${roundLabel}</span>
        <span id="timer-label" class="pixel-chip" style="background:var(--lime-green)">${m.timeLeft}s</span>
      </div>

      <h1 class="prompt-question">${escapeHtml(prompt.question)}</h1>
      <p class="prompt-scope">${escapeHtml(prompt.scope)}</p>

      <div class="timer-track" aria-hidden="true">
        <div id="timer-fill" class="timer-fill ${m.timeLeft <= 6 ? 'is-danger' : m.timeLeft <= 12 ? 'is-warn' : ''}" style="width:${(m.timeLeft / 30) * 100}%"></div>
      </div>

      ${m.showTip ? `<div class="tip-box"><strong>TIP:</strong> ${escapeHtml(prompt.tip)}</div>` : ''}

      <form id="answer-form" class="code-row">
        <label for="answer-input" style="position:absolute;left:-9999px">Type your football trivia answer</label>
        <input
          id="answer-input"
          class="neo-input"
          type="text"
          placeholder="${m.shotInFlight ? 'Slow-mo shot in flight... watch the pitch!' : 'Type an answer and shoot...'}"
          autocomplete="off"
          ${m.lastFeedback || m.shotInFlight ? 'disabled' : ''}
        />
        <button class="btn btn-primary" style="width:auto;min-width:138px" type="submit" ${m.lastFeedback || m.shotInFlight ? 'disabled' : ''}>
          <span class="material-symbols-outlined" aria-hidden="true">sports_soccer</span>
          ${m.shotInFlight ? 'SHOOTING...' : 'SHOOT'}
        </button>
      </form>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
        <button id="tip-btn" class="btn" type="button" ${m.lastFeedback || m.shotInFlight ? 'disabled' : ''}>
          ${m.showTip ? 'HIDE TIP' : 'SHOW TIP'}
        </button>
        <button id="skip-btn" class="btn btn-coral" type="button" ${m.lastFeedback || m.shotInFlight ? 'disabled' : ''}>
          SKIP PROMPT
        </button>
        <button id="quit-match-btn" class="btn btn-ghost" type="button" style="margin-left:auto">
          EXIT TO PITCH
        </button>
      </div>

      ${
        m.shotInFlight
          ? `<div class="tip-box" style="margin-top:12px;margin-bottom:0;background:var(--soft-peach)">
              <strong>SLOW-MO SHOT IN PROGRESS...</strong> Watch the goalkeeper and the ball!
            </div>`
          : feedbackHtml
      }
    </section>
  `;

  const answerInput = document.getElementById('answer-input');
  if (answerInput && !m.lastFeedback) answerInput.focus();

  document.getElementById('answer-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!answerInput.value.trim()) {
      showToast('EMPTY SHOT', 'Type a player, club, or nation first.');
      return;
    }
    submitPromptAnswer(answerInput.value, false);
  });

  document.getElementById('tip-btn')?.addEventListener('click', () => {
    arcadeAudio.click();
    m.showTip = !m.showTip;
    render();
  });

  document.getElementById('skip-btn')?.addEventListener('click', () => submitPromptAnswer('', true));
  document.getElementById('next-round-btn')?.addEventListener('click', () => advanceMatchRound());
  document.getElementById('quit-match-btn')?.addEventListener('click', () => {
    stopMatchTimer();
    state.match = null;
    render();
  });
}

function renderMatchSummary() {
  const m = state.match;
  const record = {
    mode: m.mode,
    dateKey: m.dateKey,
    difficulty: m.difficulty,
    challengeCode: m.challengeCode,
    score: m.score,
    goals: m.goals,
    totalPrompts: m.prompts.length,
    tiers: m.outcomes.map((o) => o.tier),
  };

  els.main.innerHTML = `
    <section class="panel panel-lime" style="text-align:center">
      <span class="pixel-chip">${m.mode === 'friend' ? `FRIEND CODE ${m.challengeCode}` : `DAILY MATCH #${getDailyMatchNumber(m.dateKey)}`}</span>
      <h1 class="hero-title" style="margin-top:10px">FULL TIME!</h1>
      <p class="hero-subtitle">Goals: ${m.goals}/${m.prompts.length} · Score: ${m.score} · +${m.coinsEarned} Coins · +${m.xpEarned} XP</p>

      <div style="font-size:28px;letter-spacing:4px;margin:12px 0 18px">
        ${record.tiers.map((t) => TIER_MAP[t].emoji).join('')}
      </div>

      <div class="code-row" style="justify-content:center">
        <button id="copy-result-btn" class="btn btn-primary" style="flex:1 1 220px" type="button">COPY RESULT FOR FRIENDS</button>
        <button id="summary-home-btn" class="btn" type="button">BACK TO PITCH</button>
      </div>
    </section>

    <section class="panel">
      <div class="section-head">
        <h2 class="section-title">MATCH BREAKDOWN</h2>
        <span class="section-meta">${m.difficulty.toUpperCase()}</span>
      </div>
      <div class="summary-list">
        ${m.outcomes
          .map((o, idx) => {
            const t = TIER_MAP[o.tier];
            return `
              <div class="summary-row">
                <div>
                  <div style="font-size:12px;color:var(--muted-ink)">#${idx + 1} ${escapeHtml(o.question)}</div>
                  <div><strong>${o.matchedAnswer ? escapeHtml(o.matchedAnswer) : 'Missed / Skipped'}</strong></div>
                </div>
                <span class="pixel-chip" style="background:${t.id === 'miss' ? '#f2e6d0' : t.colorVar}">
                  ${t.label} ${o.points > 0 ? `+${o.points}` : ''}
                </span>
              </div>
            `;
          })
          .join('')}
      </div>
    </section>
  `;

  document.getElementById('copy-result-btn')?.addEventListener('click', () => {
    copyText(buildShareText(record), 'Match scorecard copied! Paste it in your group chat.');
  });
  document.getElementById('summary-home-btn')?.addEventListener('click', () => {
    state.match = null;
    render();
  });
}

/* ==================== SHOP VIEW ==================== */
function renderShop() {
  const todayKey = getTodayDateKey();
  const canSpin = state.save.lastSpinDate !== todayKey;

  let bodyHtml = '';
  if (state.shopSubtab === 'free') {
    bodyHtml = `
      <div class="bento-2">
        <div class="panel panel-lime">
          <div class="section-head">
            <h2 class="section-title">FREE STARTER PACK</h2>
            <span class="pixel-chip">${state.save.freeStarterClaimed ? 'CLAIMED' : 'FREE'}</span>
          </div>
          <p style="margin:0 0 14px">Kick off your club with 3 free fictional player cards.</p>
          <button id="claim-starter-btn" class="btn btn-primary" type="button" ${state.save.freeStarterClaimed ? 'disabled' : ''}>
            ${state.save.freeStarterClaimed ? 'ALREADY CLAIMED' : 'OPEN FREE STARTER PACK'}
          </button>
        </div>

        <div class="panel">
          <div class="section-head">
            <h2 class="section-title">DAILY FREE SPIN</h2>
            <span class="pixel-chip" style="background:var(--bubblegum-pink)">${canSpin ? 'READY' : 'USED'}</span>
          </div>
          <div class="wheel-wrap">
            <div class="wheel-pointer">▼</div>
            <svg id="prize-wheel" class="wheel-svg" viewBox="0 0 200 200" style="transform:rotate(${state.wheelRotation}deg)" aria-label="Daily prize wheel">
              ${WHEEL_SEGMENTS.map((seg, i) => {
                const startAngle = (i * 60 - 90) * (Math.PI / 180);
                const endAngle = ((i + 1) * 60 - 90) * (Math.PI / 180);
                const x1 = 100 + 94 * Math.cos(startAngle);
                const y1 = 100 + 94 * Math.sin(startAngle);
                const x2 = 100 + 94 * Math.cos(endAngle);
                const y2 = 100 + 94 * Math.sin(endAngle);
                const midAngle = ((i * 60 + 30 - 90) * Math.PI) / 180;
                const tx = 100 + 58 * Math.cos(midAngle);
                const ty = 100 + 58 * Math.sin(midAngle);
                return `
                  <path d="M100,100 L${x1.toFixed(1)},${y1.toFixed(1)} A94,94 0 0,1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${seg.color}" stroke="#1A1A1A" stroke-width="3" />
                  <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="#1A1A1A" font-family="Syne, sans-serif" font-weight="800" font-size="10" text-anchor="middle" dominant-baseline="middle">${seg.label}</text>
                `;
              }).join('')}
              <circle cx="100" cy="100" r="18" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="3" />
            </svg>
            <button id="spin-wheel-btn" class="btn btn-primary" style="max-width:260px" type="button" ${!canSpin || state.wheelSpinning ? 'disabled' : ''}>
              ${state.wheelSpinning ? 'SPINNING...' : canSpin ? 'SPIN DAILY WHEEL' : 'COME BACK TOMORROW'}
            </button>
          </div>
        </div>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="panel">
        <div class="section-head">
          <h2 class="section-title">PLAYER PACKS (COINS ONLY)</h2>
          <span class="pixel-chip" style="background:var(--lime-green)">Pity: ${state.save.pityCounter}/5 to Gold+</span>
        </div>
        <div class="pack-grid">
          ${Object.values(PACK_DEFS)
            .map(
              (p) => `
              <div class="pack-card" style="--pack-bg:${p.bg}">
                <div class="pack-foil">${p.name}</div>
                <div style="font-size:13px;color:var(--muted-ink)">${p.odds}</div>
                <button class="btn btn-primary" data-buy-pack="${p.id}" type="button" ${state.save.coins < p.cost ? 'disabled' : ''}>
                  OPEN · ${p.cost} COINS
                </button>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  els.main.innerHTML = `
    <section class="panel">
      <div class="section-head">
        <h1 class="section-title">PACK SHOP</h1>
        <span class="pixel-chip" style="background:var(--lime-green)">Balance: ${state.save.coins} Coins</span>
      </div>
      <div class="subnav-pills" role="tablist">
        <button class="subnav-pill ${state.shopSubtab === 'free' ? 'is-active' : ''}" data-shop-tab="free" type="button" role="tab">FREE & SPIN</button>
        <button class="subnav-pill ${state.shopSubtab === 'packs' ? 'is-active' : ''}" data-shop-tab="packs" type="button" role="tab">PLAYER PACKS</button>
      </div>
    </section>
    ${bodyHtml}
  `;

  els.main.querySelectorAll('[data-shop-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      arcadeAudio.click();
      state.shopSubtab = btn.dataset.shopTab;
      render();
    });
  });

  document.getElementById('claim-starter-btn')?.addEventListener('click', () => {
    if (state.save.freeStarterClaimed) return;
    state.save.freeStarterClaimed = true;
    openPack('silver', true);
  });

  document.getElementById('spin-wheel-btn')?.addEventListener('click', () => {
    if (state.wheelSpinning || state.save.lastSpinDate === getTodayDateKey()) return;
    state.wheelSpinning = true;
    const winIdx = Math.floor(Math.random() * WHEEL_SEGMENTS.length);
    const segmentAngle = 360 / WHEEL_SEGMENTS.length;
    const targetDeg = 360 * 5 + (360 - (winIdx * segmentAngle + segmentAngle / 2));
    state.wheelRotation += targetDeg;

    const wheel = document.getElementById('prize-wheel');
    if (wheel) wheel.style.transform = `rotate(${state.wheelRotation}deg)`;
    arcadeAudio.spinTick();

    setTimeout(() => {
      const prize = WHEEL_SEGMENTS[winIdx];
      state.save.lastSpinDate = getTodayDateKey();
      state.save.stats.spinsUsed += 1;
      state.wheelSpinning = false;
      if (prize.coins) {
        state.save.coins += prize.coins;
        arcadeAudio.coin();
        showToast('WHEEL PRIZE!', `You won +${prize.coins} Coins!`);
        saveAndSync();
        render();
      } else if (prize.pack) {
        saveAndSync();
        openPack(prize.pack, true);
      }
    }, 3300);
  });

  els.main.querySelectorAll('[data-buy-pack]').forEach((btn) => {
    btn.addEventListener('click', () => openPack(btn.dataset.buyPack, false));
  });
}

/* ==================== SQUAD & CARDS VIEW ==================== */
function renderCards() {
  let contentHtml = '';

  if (state.cardsSubtab === 'strikers') {
    contentHtml = `
      <section class="panel">
        <div class="section-head">
          <h2 class="section-title">CHOOSE YOUR PENALTY TAKER</h2>
          <span class="section-meta">Fictional parody strikers</span>
        </div>
        <div class="card-grid">
          ${STRIKER_AVATARS.map((card) => {
            const owned = state.save.ownedCardIds.includes(card.id);
            const active = state.save.activeStrikerId === card.id;
            const club = CLUB_MAP[card.clubId];
            return `
              <div class="player-card ${owned ? '' : 'is-locked'}" style="--rarity-color:${RARITY_COLOR[card.rarity]}">
                <div class="player-card-top">
                  <span>${card.rarity.toUpperCase()}</span>
                  <span class="player-rating">${card.rating}</span>
                </div>
                <div class="kit-badge" style="background:${club.primaryColor};color:${club.secondaryColor}">
                  #${card.number} ${club.shortName}
                </div>
                <div class="player-name">${escapeHtml(card.name)}</div>
                <div class="player-club">${escapeHtml(club.name)}</div>
                <div style="font-size:12px;color:var(--muted-ink)">Celebration: ${escapeHtml(card.celebration)}</div>
                ${
                  owned
                    ? `<button class="btn ${active ? 'btn-lime' : ''}" data-select-striker="${card.id}" type="button" ${active ? 'disabled' : ''}>
                        ${active ? 'ACTIVE ON PITCH' : 'EQUIP STRIKER'}
                      </button>`
                    : `<span class="pixel-chip" style="justify-content:center">UNLOCK IN PACKS</span>`
                }
              </div>
            `;
          }).join('')}
        </div>
      </section>
    `;
  } else if (state.cardsSubtab === 'squad') {
    const ownedCards = state.save.ownedCardIds.map((id) => CARD_MAP[id]).filter(Boolean);
    contentHtml = `
      <section class="panel">
        <div class="section-head">
          <h2 class="section-title">MY 5-A-SIDE DREAM SQUAD</h2>
          <span class="pixel-chip" style="background:var(--lime-green)">${state.save.squadIds.length}/5 Selected</span>
        </div>
        <div class="squad-slots">
          ${[0, 1, 2, 3, 4]
            .map((slotIdx) => {
              const cardId = state.save.squadIds[slotIdx];
              const card = cardId ? CARD_MAP[cardId] : null;
              if (!card) {
                return `<div class="squad-slot"><span style="color:var(--muted-ink);font-size:12px">EMPTY SLOT ${slotIdx + 1}</span></div>`;
              }
              return `
                <div class="squad-slot is-filled">
                  <span style="font-family:var(--font-display);font-size:18px;font-weight:800">${card.rating}</span>
                  <span style="font-size:12px;font-weight:800">${escapeHtml(card.name)}</span>
                  <button class="btn" style="min-height:32px;padding:2px 10px;font-size:11px" data-remove-squad="${card.id}" type="button">REMOVE</button>
                </div>
              `;
            })
            .join('')}
        </div>

        <div class="card-grid">
          ${ownedCards
            .map((card) => {
              const inSquad = state.save.squadIds.includes(card.id);
              const club = CLUB_MAP[card.clubId];
              return `
                <div class="player-card" style="--rarity-color:${RARITY_COLOR[card.rarity]}">
                  <div class="player-card-top">
                    <span>${card.position}</span>
                    <span class="player-rating">${card.rating}</span>
                  </div>
                  <div class="kit-badge" style="background:${club.primaryColor};color:${club.secondaryColor}">
                    #${card.number} ${club.shortName}
                  </div>
                  <div class="player-name">${escapeHtml(card.name)}</div>
                  <div class="player-club">${escapeHtml(club.name)}</div>
                  <button class="btn ${inSquad ? 'btn-coral' : 'btn-lime'}" data-toggle-squad="${card.id}" type="button">
                    ${inSquad ? 'BENCH' : 'ADD TO XI'}
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>
    `;
  } else {
    const filtered = state.clubFilter === 'all' ? ALL_CARDS : ALL_CARDS.filter((c) => c.clubId === state.clubFilter);
    contentHtml = `
      <section class="panel">
        <div class="section-head">
          <h2 class="section-title">FICTIONAL CLUB BINDER</h2>
          <span class="pixel-chip">${state.save.ownedCardIds.length}/${ALL_CARDS.length} Collected</span>
        </div>
        <div class="subnav-pills" style="margin-bottom:14px">
          <button class="subnav-pill ${state.clubFilter === 'all' ? 'is-active' : ''}" data-club-filter="all" type="button">ALL CLUBS</button>
          ${FICTIONAL_CLUBS.map(
            (cl) => `<button class="subnav-pill ${state.clubFilter === cl.id ? 'is-active' : ''}" data-club-filter="${cl.id}" type="button">${escapeHtml(cl.shortName)} · ${escapeHtml(cl.name)}</button>`
          ).join('')}
        </div>
        <div class="card-grid">
          ${filtered
            .map((card) => {
              const owned = state.save.ownedCardIds.includes(card.id);
              const club = CLUB_MAP[card.clubId];
              return `
                <div class="player-card ${owned ? '' : 'is-locked'}" style="--rarity-color:${RARITY_COLOR[card.rarity]}">
                  <div class="player-card-top">
                    <span>${card.position}</span>
                    <span class="player-rating">${card.rating}</span>
                  </div>
                  <div class="kit-badge" style="background:${club.primaryColor};color:${club.secondaryColor}">
                    #${card.number} ${club.shortName}
                  </div>
                  <div class="player-name">${escapeHtml(card.name)}</div>
                  <div class="player-club">${escapeHtml(club.name)}</div>
                  <span class="pixel-chip" style="justify-content:center;background:${owned ? 'var(--lime-green)' : '#fff9ee'}">${owned ? 'OWNED' : 'LOCKED'}</span>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>
    `;
  }

  els.main.innerHTML = `
    <section class="panel">
      <div class="section-head">
        <h1 class="section-title">DRESSING ROOM & SQUAD</h1>
        <span class="pixel-chip" style="background:var(--sky-blue)">${state.save.ownedCardIds.length} / ${ALL_CARDS.length} Cards</span>
      </div>
      <div class="subnav-pills" role="tablist">
        <button class="subnav-pill ${state.cardsSubtab === 'strikers' ? 'is-active' : ''}" data-cards-tab="strikers" type="button" role="tab">PENALTY TAKER</button>
        <button class="subnav-pill ${state.cardsSubtab === 'squad' ? 'is-active' : ''}" data-cards-tab="squad" type="button" role="tab">MY SQUAD (5)</button>
        <button class="subnav-pill ${state.cardsSubtab === 'binder' ? 'is-active' : ''}" data-cards-tab="binder" type="button" role="tab">CLUB BINDER</button>
      </div>
    </section>
    ${contentHtml}
  `;

  els.main.querySelectorAll('[data-cards-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      arcadeAudio.click();
      state.cardsSubtab = btn.dataset.cardsTab;
      render();
    });
  });

  els.main.querySelectorAll('[data-select-striker]').forEach((btn) => {
    btn.addEventListener('click', () => {
      arcadeAudio.coin();
      state.save.activeStrikerId = btn.dataset.selectStriker;
      saveAndSync();
      showToast('PENALTY TAKER SET', `${CARD_MAP[btn.dataset.selectStriker].name} will take your penalties.`);
      render();
    });
  });

  els.main.querySelectorAll('[data-toggle-squad]').forEach((btn) => {
    btn.addEventListener('click', () => {
      arcadeAudio.click();
      const id = btn.dataset.toggleSquad;
      if (state.save.squadIds.includes(id)) {
        state.save.squadIds = state.save.squadIds.filter((x) => x !== id);
      } else {
        if (state.save.squadIds.length >= 5) {
          showToast('SQUAD FULL', 'Remove a player before adding a new one.');
          return;
        }
        state.save.squadIds.push(id);
      }
      saveAndSync();
      render();
    });
  });

  els.main.querySelectorAll('[data-remove-squad]').forEach((btn) => {
    btn.addEventListener('click', () => {
      arcadeAudio.click();
      state.save.squadIds = state.save.squadIds.filter((x) => x !== btn.dataset.removeSquad);
      saveAndSync();
      render();
    });
  });

  els.main.querySelectorAll('[data-club-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      arcadeAudio.click();
      state.clubFilter = btn.dataset.clubFilter;
      render();
    });
  });
}

/* ==================== MENU & PROFILE MODAL ==================== */
function openMenuDialog(initialTab = 'pass') {
  arcadeAudio.click();
  state.modalTab = initialTab;
  renderMenuDialog();
  if (!els.dialog.open) els.dialog.showModal();
}

function renderMenuDialog() {
  els.dialogTitle.textContent = 'CLUBHOUSE';
  const tabsHtml = `
    <div class="subnav-pills" role="tablist">
      <button class="subnav-pill ${state.modalTab === 'pass' ? 'is-active' : ''}" data-mtab="pass" type="button" role="tab" aria-selected="${state.modalTab === 'pass'}">PASS & BADGES</button>
      <button class="subnav-pill ${state.modalTab === 'history' ? 'is-active' : ''}" data-mtab="history" type="button" role="tab" aria-selected="${state.modalTab === 'history'}">HISTORY</button>
      <button class="subnav-pill ${state.modalTab === 'settings' ? 'is-active' : ''}" data-mtab="settings" type="button" role="tab" aria-selected="${state.modalTab === 'settings'}">SETTINGS</button>
      <button class="subnav-pill ${state.modalTab === 'howto' ? 'is-active' : ''}" data-mtab="howto" type="button" role="tab" aria-selected="${state.modalTab === 'howto'}">HOW TO PLAY</button>
    </div>
  `;

  let innerHtml = '';
  if (state.modalTab === 'pass') {
    innerHtml = `
      <div>
        <div class="section-head">
          <h3 class="section-title">SEASON TICKET · ${state.save.xp} XP</h3>
          <span class="pixel-chip">${state.save.claimedSeasonLevels.length}/${SEASON_PASS_TIERS.length} Claimed</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${SEASON_PASS_TIERS.map((tier) => {
            const reached = state.save.xp >= tier.xpRequired;
            const claimed = state.save.claimedSeasonLevels.includes(tier.level);
            return `
              <div class="ach-row ${claimed ? 'is-done' : ''}">
                <div>
                  <strong>LVL ${tier.level} · ${escapeHtml(tier.label)}</strong>
                  <div style="font-size:12px;color:var(--muted-ink)">Requires ${tier.xpRequired} XP</div>
                </div>
                <button class="btn ${reached && !claimed ? 'btn-lime' : ''}" data-claim-tier="${tier.level}" type="button" ${!reached || claimed ? 'disabled' : ''}>
                  ${claimed ? 'CLAIMED' : reached ? 'CLAIM' : 'LOCKED'}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div>
        <div class="section-head">
          <h3 class="section-title">ACHIEVEMENTS (${state.save.unlockedAchievements.length}/${ACHIEVEMENTS.length})</h3>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${ACHIEVEMENTS.map((ach) => {
            const done = state.save.unlockedAchievements.includes(ach.id);
            return `
              <div class="ach-row ${done ? 'is-done' : ''}">
                <div>
                  <strong>${escapeHtml(ach.title)}</strong>
                  <div style="font-size:12px;color:var(--muted-ink)">${escapeHtml(ach.description)}</div>
                </div>
                <span class="pixel-chip">
                  ${done ? 'UNLOCKED' : `+${ach.rewardCoins} C`}
                </span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  } else if (state.modalTab === 'history') {
    if (!state.save.history.length) {
      innerHtml = `<p class="muted-note">No completed matches yet. Play Today's Match or a Friend Challenge to record your first scorecard!</p>`;
    } else {
      innerHtml = state.save.history
        .map(
          (rec) => `
          <div class="ach-row">
            <div>
              <strong>${rec.mode === 'friend' ? `FRIEND ${rec.challengeCode}` : `DAILY #${getDailyMatchNumber(rec.dateKey)}`} (${rec.difficulty.toUpperCase()})</strong>
              <div style="font-size:14px">${rec.tiers.map((t) => TIER_MAP[t].emoji).join('')} · ${rec.goals}/${rec.totalPrompts} Goals · ${rec.score} pts</div>
            </div>
            <button class="btn" data-copy-history="${rec.id}" type="button">SHARE</button>
          </div>
        `
        )
        .join('');
    }
  } else if (state.modalTab === 'settings') {
    const s = state.save.settings;
    innerHtml = `
      <div class="setting-row">
        <label for="manager-name-input">MANAGER NAME</label>
        <input id="manager-name-input" class="neo-input" style="max-width:220px;min-height:42px" value="${escapeHtml(s.managerName)}" maxlength="16" />
      </div>
      <div class="setting-row">
        <label for="set-sound">ARCADE SOUND EFFECTS</label>
        <input id="set-sound" type="checkbox" ${s.soundEnabled ? 'checked' : ''} />
      </div>
      <div class="setting-row">
        <label for="set-typo">CHECK MY TYPOS (FUZZY MATCH)</label>
        <input id="set-typo" type="checkbox" ${s.typoTolerance ? 'checked' : ''} />
      </div>
      <div class="setting-row">
        <label for="set-lowpower">LOW-POWER MODE (CALMER PITCH)</label>
        <input id="set-lowpower" type="checkbox" ${s.lowPowerMode ? 'checked' : ''} />
      </div>
      <div class="setting-row">
        <label for="set-colorblind">COLORBLIND HIGH-CONTRAST TIERS</label>
        <input id="set-colorblind" type="checkbox" ${s.colorblindMode ? 'checked' : ''} />
      </div>
      <div class="code-row">
        <button id="export-save-btn" class="btn btn-lime" type="button">COPY SAVE BACKUP</button>
        <button id="reset-save-btn" class="btn btn-coral" type="button">RESET LOCAL SAVE</button>
      </div>
    `;
  } else {
    innerHtml = `
      <div class="tip-box">
        <strong>1. Rare answers win big.</strong> Common answers score a SIDE-FOOT (100 pts), while obscure answers chip a PANENKA or bend into the UPPER 90! (850 pts + bonus coins).
      </div>
      <div class="tip-box">
        <strong>2. Play privately with friends.</strong> Today's Daily Match gives everyone the exact same 7 prompts. Or click <strong>Friend Challenge</strong> to generate a private seed code (like U9N-4K2X) and compare scorecards in your group chat.
      </div>
      <div class="tip-box">
        <strong>3. Collect fictional parody strikers.</strong> Earn coins from matches, daily spins, and badges to open packs, unlock parody legends like Leo Messini or Cris Ronaldi, and watch them take your penalties on the pitch.
      </div>
    `;
  }

  els.dialogBody.innerHTML = tabsHtml + innerHtml;

  els.dialogBody.querySelectorAll('[data-mtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      arcadeAudio.click();
      state.modalTab = btn.dataset.mtab;
      renderMenuDialog();
    });
  });

  els.dialogBody.querySelectorAll('[data-claim-tier]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const level = Number(btn.dataset.claimTier);
      const tier = SEASON_PASS_TIERS.find((t) => t.level === level);
      if (!tier || state.save.claimedSeasonLevels.includes(level) || state.save.xp < tier.xpRequired) return;
      state.save.claimedSeasonLevels.push(level);
      if (tier.coins) {
        state.save.coins += tier.coins;
        arcadeAudio.coin();
        showToast('SEASON REWARD', `+${tier.coins} Coins claimed!`);
        saveAndSync();
        renderMenuDialog();
      } else if (tier.freePack) {
        saveAndSync();
        openPack(tier.freePack, true);
      }
    });
  });

  els.dialogBody.querySelectorAll('[data-copy-history]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rec = state.save.history.find((h) => h.id === btn.dataset.copyHistory);
      if (rec) copyText(buildShareText(rec), 'Scorecard copied to clipboard!');
    });
  });

  document.getElementById('manager-name-input')?.addEventListener('input', (e) => {
    state.save.settings.managerName = e.target.value.trim().toUpperCase() || 'GAFFER';
    saveAndSync();
  });
  document.getElementById('set-sound')?.addEventListener('change', (e) => {
    state.save.settings.soundEnabled = e.target.checked;
    saveAndSync();
  });
  document.getElementById('set-typo')?.addEventListener('change', (e) => {
    state.save.settings.typoTolerance = e.target.checked;
    saveAndSync();
  });
  document.getElementById('set-lowpower')?.addEventListener('change', (e) => {
    state.save.settings.lowPowerMode = e.target.checked;
    saveAndSync();
  });
  document.getElementById('set-colorblind')?.addEventListener('change', (e) => {
    state.save.settings.colorblindMode = e.target.checked;
    saveAndSync();
  });
  document.getElementById('export-save-btn')?.addEventListener('click', () => {
    copyText(JSON.stringify(state.save), 'Local save JSON copied to clipboard.');
  });
  document.getElementById('reset-save-btn')?.addEventListener('click', () => {
    state.save = createInitialSave();
    state.match = null;
    saveAndSync();
    showToast('SAVE RESET', 'Your local club progress has been reset.');
    els.dialog.close();
    render();
  });
}

function render() {
  if (state.tab === 'shop') {
    renderShop();
  } else if (state.tab === 'cards') {
    renderCards();
  } else if (state.match) {
    renderActiveMatch();
  } else {
    renderPlayHome();
  }
}

/* ==================== GLOBAL BINDINGS ==================== */
els.navTabs.forEach((btn) => {
  btn.addEventListener('click', () => setTab(btn.dataset.tab));
});

els.brandBtn.addEventListener('click', () => {
  stopMatchTimer();
  state.match = null;
  setTab('play');
});

els.coinsPill.addEventListener('click', () => {
  state.shopSubtab = 'packs';
  setTab('shop');
});

els.soundToggle.addEventListener('click', () => {
  state.save.settings.soundEnabled = !state.save.settings.soundEnabled;
  saveAndSync();
  if (state.save.settings.soundEnabled) arcadeAudio.click();
});

els.menuBtn.addEventListener('click', () => openMenuDialog('pass'));
els.dialogClose.addEventListener('click', () => els.dialog.close());

saveAndSync();
render();
