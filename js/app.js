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
  bronze: { id: 'bronze', name: 'BRONZE PACK', cost: 250, count: 3, odds: '70% Bronze · 25% Silver · 5% Gold', weights: { bronze: 70, silver: 25, gold: 5, legend: 0 } },
  silver: { id: 'silver', name: 'SILVER PACK', cost: 600, count: 3, odds: '25% Bronze · 55% Silver · 17% Gold · 3% Legend', weights: { bronze: 25, silver: 55, gold: 17, legend: 3 } },
  gold: { id: 'gold', name: 'GOLD PACK', cost: 1200, count: 3, odds: '35% Silver · 52% Gold · 13% Legend', weights: { bronze: 0, silver: 35, gold: 52, legend: 13 } },
  legend: { id: 'legend', name: 'LEGEND PACK', cost: 3500, count: 3, odds: '1 Guaranteed Legend + 2 Gold/Legend Cards', weights: { bronze: 0, silver: 0, gold: 65, legend: 35 }, guaranteedLegend: true },
};

const WHEEL_SEGMENTS = [
  { label: '+100 C', coins: 100, color: '#2EE59D' },
  { label: '+250 C', coins: 250, color: '#6B7BFF' },
  { label: 'BRONZE', pack: 'bronze', color: '#FFE600' },
  { label: '+150 C', coins: 150, color: '#FFB3D9' },
  { label: '+500 C', coins: 500, color: '#FF3399' },
  { label: 'SILVER', pack: 'silver', color: '#87CEEB' },
];

const state = {
  save: loadSaveState(),
  tab: 'play',
  difficulty: 'normal',
  shopSubtab: 'free',
  cardsSubtab: 'strikers',
  clubFilter: 'all',
  modalTab: 'pass',
  marqueePaused: false,
  wheelRotation: 0,
  wheelSpinning: false,
  match: null,
  timerInterval: null,
};

const els = {
  canvas: document.getElementById('stadium-canvas'),
  canvasPool: document.getElementById('canvas-pool'),
  main: document.getElementById('main-content'),
  hudXpText: document.getElementById('hud-xp-text'),
  hudXpFill: document.getElementById('hud-xp-fill'),
  hudPlayerName: document.getElementById('hud-player-name'),
  dailyBadge: document.getElementById('daily-badge'),
  coinsCount: document.getElementById('coins-count'),
  soundToggle: document.getElementById('sound-toggle'),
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
  setTimeout(() => node.remove(), 3400);
}

function mountCanvasIntoSlot() {
  const slot = document.getElementById('ds-canvas-slot');
  if (slot) {
    slot.appendChild(els.canvas);
    requestAnimationFrame(() => stadium.handleResize());
  } else {
    els.canvasPool.appendChild(els.canvas);
  }
}

function renderDSConsole(touchHtml, compact = false) {
  return `
    <div class="ds-console" aria-label="Retro handheld penalty screen">
      <div class="ds-top-lid">
        <div id="ds-canvas-slot" class="ds-screen-bezel ${compact ? 'is-compact' : ''}"></div>
      </div>
      <div class="ds-hinge" aria-hidden="true">
        <span class="ds-led"></span>
        <span class="ds-led" style="background:var(--arcade-yellow)"></span>
      </div>
      <div class="ds-bottom-deck">
        <div class="ds-dpad" aria-hidden="true"></div>
        <div class="ds-touchscreen">${touchHtml}</div>
        <div class="ds-abxy" aria-hidden="true">
          <span>X</span><span>Y</span><span>A</span><span>B</span>
        </div>
      </div>
    </div>
  `;
}

function renderWin95Window(title, bodyHtml, extraClass = '') {
  return `
    <section class="win95-window ${extraClass}">
      <div class="win95-titlebar">
        <h2 class="win95-title">${escapeHtml(title)}</h2>
        <div class="win95-controls" aria-hidden="true">
          <span class="win95-ctrl">_</span>
          <span class="win95-ctrl">□</span>
          <span class="win95-ctrl">X</span>
        </div>
      </div>
      <div class="win95-body">${bodyHtml}</div>
    </section>
  `;
}

function renderMarquee(text) {
  const chunk = Array.from({ length: 8 }, () => `<span>${escapeHtml(text)}</span><span aria-hidden="true">★</span>`).join('');
  return `
    <div class="marquee-divider">
      <div class="marquee-track-wrap">
        <div class="marquee-track ${state.marqueePaused ? 'is-paused' : ''}">
          ${chunk}${chunk}
        </div>
      </div>
      <button class="marquee-pause-btn" data-toggle-marquee type="button" aria-pressed="${state.marqueePaused}">
        ${state.marqueePaused ? 'PLAY' : 'PAUSE'}
      </button>
    </div>
  `;
}

function syncVisualPreferences() {
  const s = state.save.settings;
  const striker = CARD_MAP[state.save.activeStrikerId] || ALL_CARDS[0];
  arcadeAudio.enabled = Boolean(s.soundEnabled);
  document.documentElement.classList.toggle('low-power', Boolean(s.lowPowerMode));
  document.documentElement.classList.toggle('colorblind', Boolean(s.colorblindMode));
  stadium.setLowPower(Boolean(s.lowPowerMode));
  stadium.setStriker(striker);

  const lvl = Math.min(99, Math.floor(state.save.xp / 250) + 1);
  const lvlPct = Math.min(100, Math.round(((state.save.xp % 250) / 250) * 100));
  els.hudXpText.textContent = `XP: GOAL RUSH LVL ${String(lvl).padStart(2, '0')}`;
  els.hudXpFill.style.width = `${Math.max(10, lvlPct)}%`;
  els.hudPlayerName.textContent = s.managerName || 'PLAYER 01';
  els.soundLabel.textContent = s.soundEnabled ? 'SFX ON' : 'SFX OFF';
  els.soundToggle.setAttribute('aria-pressed', String(Boolean(s.soundEnabled)));
}

function saveAndSync() {
  checkAchievements();
  persistSaveState(state.save);
  els.coinsCount.textContent = String(state.save.coins);
  els.dailyBadge.textContent = `MATCH #${getDailyMatchNumber()}`;
  syncVisualPreferences();
}

function checkAchievements() {
  for (const ach of ACHIEVEMENTS) {
    if (state.save.unlockedAchievements.includes(ach.id)) continue;
    if (ach.check(state.save)) {
      state.save.unlockedAchievements.push(ach.id);
      state.save.coins += ach.rewardCoins;
      showToast(`BADGE: ${ach.title}`, `+${ach.rewardCoins} Coins`);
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
  els.navTabs.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.tab === tab));
  render();
}

function startMatch(mode, difficulty, challengeCode = null) {
  arcadeAudio.whistle();
  stopMatchTimer();
  const dateKey = getTodayDateKey();
  const seedKey = mode === 'daily' ? `daily:${dateKey}` : mode === 'friend' ? `friend:${challengeCode}` : `unlimited:${Date.now()}`;
  const prompts = mode === 'unlimited'
    ? pickSeededPrompts(seedKey, difficulty, 120, state.save.seenPromptIds)
    : pickSeededPrompts(seedKey, difficulty, 7);

  state.tab = 'play';
  stadium.setScene('play');
  els.navTabs.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.tab === 'play'));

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
    shotInFlight: false,
    lastFeedback: null,
    finished: false,
  };

  startPromptTimer();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function startPromptTimer() {
  stopMatchTimer();
  if (!state.match || state.match.finished || state.match.lastFeedback || state.match.shotInFlight) return;
  state.timerInterval = setInterval(() => {
    if (!state.match || state.match.finished || state.match.lastFeedback || state.match.shotInFlight) {
      stopMatchTimer();
      return;
    }
    state.match.timeLeft = Math.max(0, state.match.timeLeft - 1);
    const fill = document.getElementById('timer-fill');
    const lbl = document.getElementById('timer-label');
    if (fill) {
      fill.style.width = `${(state.match.timeLeft / 30) * 100}%`;
      fill.classList.toggle('is-warn', state.match.timeLeft <= 12 && state.match.timeLeft > 6);
      fill.classList.toggle('is-danger', state.match.timeLeft <= 6);
    }
    if (lbl) lbl.textContent = `${state.match.timeLeft}s`;
    if (state.match.timeLeft <= 0) submitPromptAnswer('', true);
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

  m.shotInFlight = true;
  render();

  const revealMs =
    tier.id === 'rabona' ? 2200 : tier.id === 'upper90' ? 1900 : tier.id === 'lowdrive' ? 1550 : 1750;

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
      if (m.mode === 'unlimited') m.streak = 0;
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
    state.save.dailyCompletedDates[`${m.dateKey}:${m.difficulty}`] = record;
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
  return `${header}\n${grid}\nGoals: ${record.goals}/${record.totalPrompts} · Score: ${record.score}\nPlayer: ${state.save.settings.managerName}`;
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

  arcadeAudio.packOpen(pulled.some((p) => p.card.rarity === 'legend'));
  saveAndSync();
  openPackRevealDialog(packDef.name, pulled);
  render();
}

function openPackRevealDialog(packName, pulled) {
  els.dialogTitle.textContent = `${packName}.EXE`;
  const cardsHtml = pulled
    .map(({ card, isDup, refund }) => {
      const club = CLUB_MAP[card.clubId];
      return `
        <div class="player-card">
          <div class="player-card-top">
            <span>${card.position}</span>
            <span class="player-rating">${card.rating}</span>
          </div>
          <div class="kit-badge" style="background:${club.primaryColor};color:${club.secondaryColor}">
            #${card.number} ${club.shortName}
          </div>
          <strong>${escapeHtml(card.name)}</strong>
          <span style="font-size:12px">${escapeHtml(club.name)}</span>
          <span class="hello-badge" style="background:${isDup ? 'var(--arcade-yellow)' : 'var(--neon-mint)'}">
            ${isDup ? `DUP +${refund}C` : `NEW ${card.rarity.toUpperCase()}`}
          </span>
          ${
            card.isStrikerAvatar
              ? `<button class="btn btn-mint" type="button" data-equip-striker="${card.id}">EQUIP</button>`
              : ''
          }
        </div>
      `;
    })
    .join('');

  els.dialogBody.innerHTML = `
    <div class="card-grid">${cardsHtml}</div>
    <button class="btn btn-mint" type="button" id="pack-done-btn">COLLECT ALL</button>
  `;

  els.dialogBody.querySelectorAll('[data-equip-striker]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.save.activeStrikerId = btn.dataset.equipStriker;
      saveAndSync();
      showToast('STRIKER SET', `${CARD_MAP[btn.dataset.equipStriker].name} is on the spot!`);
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
  const striker = CARD_MAP[state.save.activeStrikerId] || ALL_CARDS[0];
  const strikerClub = CLUB_MAP[striker.clubId];
  const totalPrompts = getAllPrompts().length;
  const unseen = Math.max(0, totalPrompts - state.save.seenPromptIds.length);
  const canSpin = state.save.lastSpinDate !== todayKey;

  const profileBioHtml = `
    <span class="hello-badge">Hello !!</span>
    <div><strong>Player:</strong> ${escapeHtml(state.save.settings.managerName)}</div>
    <div><strong>Active Striker:</strong> ${escapeHtml(striker.name)} #${striker.number}</div>
    <div><strong>Mission:</strong> Bend rare football trivia answers into the Upper 90!</div>
    <div><strong>Pool Status:</strong> ${unseen}/${totalPrompts} fresh prompts ready.</div>
    <div style="font-family:var(--font-display);font-size:13px">Let's start the game!</div>
  `;

  const unlimitedHtml = `
    <p style="margin:0">Endless solo trivia with zero repeats. Best streak: <strong>${state.save.stats.bestUnlimitedStreak}</strong>.</p>
    <button id="play-unlimited-btn" class="btn btn-mint" type="button">PLAY UNLIMITED</button>
  `;

  const friendHtml = `
    <p style="margin:0">Share a private 7-prompt seed code with friends.</p>
    <button id="create-friend-btn" class="btn btn-pink" type="button">CREATE FRIEND CODE</button>
    <form id="join-code-form" class="code-row">
      <label for="friend-code-input" style="position:absolute;left:-9999px">Challenge code</label>
      <input id="friend-code-input" class="pixel-input" type="text" maxlength="9" placeholder="U9N-4K2X" autocomplete="off" />
      <button class="btn" type="submit">JOIN</button>
    </form>
  `;

  const clubHtml = `
    <div class="stat-mini-grid">
      <div class="stat-mini-box"><span class="stat-mini-val">${state.save.stats.totalGoals}</span><span class="stat-mini-lbl">GOALS</span></div>
      <div class="stat-mini-box"><span class="stat-mini-val">${state.save.stats.totalUpper90}</span><span class="stat-mini-lbl">UPPER 90</span></div>
      <div class="stat-mini-box"><span class="stat-mini-val">${state.save.ownedCardIds.length}/${ALL_CARDS.length}</span><span class="stat-mini-lbl">CARDS</span></div>
      <div class="stat-mini-box"><span class="stat-mini-val">${state.save.stats.currentDailyStreak}d</span><span class="stat-mini-lbl">STREAK</span></div>
    </div>
    <div class="code-row">
      <button id="quick-spin-btn" class="btn ${canSpin ? 'btn-mint' : ''}" style="flex:1" type="button">${canSpin ? 'FREE SPIN' : 'SPIN USED'}</button>
      <button id="quick-pass-btn" class="btn" style="flex:1" type="button">PASS</button>
      <button id="quick-howto-btn" class="btn" style="flex:1" type="button">HELP</button>
    </div>
  `;

  els.main.innerHTML = `
    <!-- 2. HERO SECTION (Arcade Start Screen) -->
    <section class="arcade-hero-frame" aria-labelledby="hero-heading">
      <p class="hero-year">2026 · ${totalPrompts} PROMPTS</p>
      <h1 id="hero-heading" class="hero-arcade-title">GOAL RUSH</h1>
      <p class="hero-sub">Pick rarer football answers to trigger slow-mo Panenkas & top-corner curlers.</p>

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
          ? `<button id="view-daily-btn" class="btn-start-cta" type="button">REPLAY (${dailyDone.goals}/7)</button>`
          : `<button id="play-daily-btn" class="btn-start-cta" type="button">START</button>`
      }

      <div class="diff-row" role="radiogroup" aria-label="Select difficulty">
        <button class="diff-btn ${state.difficulty === 'normal' ? 'is-selected' : ''}" data-diff="normal" type="button" role="radio" aria-checked="${state.difficulty === 'normal'}">
          <span class="diff-title">NORMAL MODE</span>
          <span class="diff-desc">World Cup, UCL & top leagues</span>
        </button>
        <button class="diff-btn ${state.difficulty === 'hardcore' ? 'is-selected' : ''}" data-diff="hardcore" type="button" role="radio" aria-checked="${state.difficulty === 'hardcore'}">
          <span class="diff-title">HARDCORE MODE</span>
          <span class="diff-desc">Triple-lock & deep lore</span>
        </button>
      </div>

      <div class="hero-grass-scene" aria-hidden="true">
        <div class="scene-sprite-group">
          <span class="px-lamp"></span>
          <span class="px-avatar"></span>
        </div>
        <div class="scene-sprite-group">
          <span class="px-cat-white"></span>
          <span class="px-tree"></span>
        </div>
      </div>
    </section>

    <!-- 3. MARQUEE DIVIDER 1 -->
    ${renderMarquee('MATCHDAY · LEVEL 01')}

    <!-- 4. SECTION 2 - LEVEL 01 (Nintendo DS Centerpiece + Win95 Profile) -->
    <section class="level01-grid" aria-label="Level 01 Striker Console">
      <div class="level-intro">
        <h2 class="level-heading">Level 01</h2>
        <p class="level-sub">Meet the striker</p>
        <p class="level-player-name">${escapeHtml(striker.name)}</p>
        <p class="level-club-meta">#${striker.number} · ${escapeHtml(strikerClub.name)} (${striker.rating} OVR)</p>
      </div>

      ${renderDSConsole(
        `<strong style="font-family:var(--font-display);font-size:12px">${escapeHtml(striker.name)} #${striker.number}</strong>
         <span style="font-size:12px">${escapeHtml(strikerClub.name)} · Ready on the spot</span>`
      )}

      ${renderWin95Window('PLAYER_PROFILE.TXT', profileBioHtml)}
    </section>

    <!-- 5. THREE RETRO OS WINDOWS -->
    <section class="os-windows-3" aria-label="Game modes and club log">
      ${renderWin95Window('Unlimited Run', unlimitedHtml)}
      ${renderWin95Window('Friend Challenge', friendHtml)}
      ${renderWin95Window('Clubhouse Log', clubHtml)}
    </section>

    <!-- 6. BOTTOM GAME SCENE & MARQUEE DIVIDER 2 -->
    <div class="bottom-sprite-scene" aria-hidden="true">
      <div class="scene-sprite-group">
        <span class="px-coin"></span>
        <span class="px-coin"></span>
        <span class="px-pipe"></span>
      </div>
      <div class="scene-sprite-group">
        <span class="px-cat-black"></span>
        <span class="px-dungeon-door"></span>
      </div>
    </div>
    ${renderMarquee('MISSIONS · PLAY WITH FRIENDS')}
  `;

  mountCanvasIntoSlot();
  bindMarqueeToggles();

  document.getElementById('play-daily-btn')?.addEventListener('click', () => startMatch('daily', state.difficulty));
  document.getElementById('view-daily-btn')?.addEventListener('click', () => startMatch('daily', state.difficulty));
  document.getElementById('play-unlimited-btn')?.addEventListener('click', () => startMatch('unlimited', state.difficulty));
  document.getElementById('create-friend-btn')?.addEventListener('click', () => {
    const code = generateFriendChallengeCode(state.difficulty);
    copyText(code, `Challenge code ${code} copied! Share it with your friend.`);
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
  const roundLabel = m.mode === 'unlimited' ? `STREAK ${m.streak}` : `PROMPT ${m.index + 1}/${m.prompts.length}`;
  const dotsHtml =
    m.mode === 'unlimited'
      ? `<strong>STREAK: ${m.streak} · BEST: ${state.save.stats.bestUnlimitedStreak}</strong>`
      : `<div class="round-dots">
          ${m.prompts
            .map((_, idx) => {
              const done = m.outcomes[idx];
              const bg = done ? TIER_MAP[done.tier].colorVar : '';
              const label = done ? TIER_MAP[done.tier].shortLabel : idx + 1;
              return `<span class="round-dot ${idx === m.index ? 'is-current' : ''}" style="${done ? `background:${bg}` : ''}">${label}</span>`;
            })
            .join('')}
        </div>`;

  const dsTouchHud = `
    <div style="display:flex;justify-content:space-between;width:100%;font-family:var(--font-display);font-size:12px">
      <span>GOALS: ${m.goals}</span>
      <span>SCORE: ${m.score}</span>
    </div>
    ${dotsHtml}
  `;

  const feedbackHtml = m.lastFeedback
    ? (() => {
        const fb = m.lastFeedback;
        const o = fb.outcome;
        return `
          <div class="feedback-banner" style="--tier-color:${fb.tier.id === 'miss' ? '#ffb3d9' : fb.tier.colorVar}">
            <div class="feedback-tier">${fb.tier.label}</div>
            ${
              o.matchedAnswer
                ? `<div>Matched: <strong>${escapeHtml(o.matchedAnswer)}</strong> · Est. 1 in ${o.rarityOneIn} · +${o.points} pts · +${o.coins} C</div>`
                : `<div>${fb.skipped ? 'Skipped or time expired.' : `No match for "${escapeHtml(o.userInput)}".`}</div>`
            }
            <div style="font-size:13px;color:var(--pastel-pink)">
              ${fb.totalValid} valid answers exist in this prompt. Keep hunting rarer picks!
            </div>
            <button id="next-round-btn" class="btn btn-mint" type="button" style="margin-top:4px">
              ${m.mode !== 'unlimited' && m.index + 1 >= m.prompts.length ? 'SEE FINAL SCORE' : 'NEXT PROMPT'}
            </button>
          </div>
        `;
      })()
    : '';

  const promptBodyHtml = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <span class="hello-badge">${escapeHtml(prompt.category)} · ${roundLabel}</span>
      <span id="timer-label" class="hello-badge" style="background:var(--neon-mint)">${m.timeLeft}s</span>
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
        class="pixel-input"
        type="text"
        placeholder="${m.shotInFlight ? 'Slow-mo shot in flight... watch the DS screen!' : 'Type an answer and shoot...'}"
        autocomplete="off"
        ${m.lastFeedback || m.shotInFlight ? 'disabled' : ''}
      />
      <button class="btn btn-mint" type="submit" ${m.lastFeedback || m.shotInFlight ? 'disabled' : ''}>
        ${m.shotInFlight ? 'SHOOTING...' : 'SHOOT'}
      </button>
    </form>

    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button id="tip-btn" class="btn" type="button" ${m.lastFeedback || m.shotInFlight ? 'disabled' : ''}>
        ${m.showTip ? 'HIDE TIP' : 'SHOW TIP'}
      </button>
      <button id="skip-btn" class="btn btn-pink" type="button" ${m.lastFeedback || m.shotInFlight ? 'disabled' : ''}>
        SKIP
      </button>
      <button id="quit-match-btn" class="btn" type="button" style="margin-left:auto">
        EXIT
      </button>
    </div>

    ${
      m.shotInFlight
        ? `<div class="tip-box" style="background:var(--arcade-yellow)"><strong>SLOW-MO SHOT IN PROGRESS...</strong> Watch the DS screen above!</div>`
        : feedbackHtml
    }
  `;

  els.main.innerHTML = `
    <div class="match-layout">
      ${renderDSConsole(dsTouchHud, false)}
      ${renderWin95Window(m.mode === 'friend' ? `FRIEND_MATCH_${m.challengeCode}.EXE` : 'PENALTY_TRIVIA.EXE', promptBodyHtml)}
    </div>
  `;

  mountCanvasIntoSlot();

  const answerInput = document.getElementById('answer-input');
  if (answerInput && !m.lastFeedback && !m.shotInFlight) answerInput.focus();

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

  const bodyHtml = `
    <div style="text-align:center">
      <span class="hello-badge">${m.mode === 'friend' ? `FRIEND ${m.challengeCode}` : `MATCH #${getDailyMatchNumber(m.dateKey)}`}</span>
      <h1 class="prompt-question" style="margin-top:8px">FULL TIME!</h1>
      <p style="margin:4px 0">Goals: <strong>${m.goals}/${m.prompts.length}</strong> · Score: <strong>${m.score}</strong> · +${m.coinsEarned} C</p>
      <div style="font-size:26px;letter-spacing:4px;margin:8px 0">${record.tiers.map((t) => TIER_MAP[t].emoji).join('')}</div>
      <div class="code-row" style="justify-content:center">
        <button id="copy-result-btn" class="btn btn-mint" type="button">COPY RESULT</button>
        <button id="summary-home-btn" class="btn" type="button">BACK TO START</button>
      </div>
    </div>
    ${m.outcomes
      .map((o, idx) => {
        const t = TIER_MAP[o.tier];
        return `
          <div class="ach-row">
            <div>
              <div style="font-size:12px">#${idx + 1} ${escapeHtml(o.question)}</div>
              <strong>${o.matchedAnswer ? escapeHtml(o.matchedAnswer) : 'Missed / Skipped'}</strong>
            </div>
            <span class="hello-badge" style="background:${t.id === 'miss' ? '#ffffff' : t.colorVar}">${t.label}</span>
          </div>
        `;
      })
      .join('')}
  `;

  els.main.innerHTML = `<div class="match-layout">${renderWin95Window('FULL_TIME_REPORT.EXE', bodyHtml)}</div>`;
  mountCanvasIntoSlot();

  document.getElementById('copy-result-btn')?.addEventListener('click', () => {
    copyText(buildShareText(record), 'Scorecard copied! Paste it in your group chat.');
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
    const starterHtml = `
      <p style="margin:0">Kick off your club with 3 free fictional player cards.</p>
      <button id="claim-starter-btn" class="btn btn-mint" type="button" ${state.save.freeStarterClaimed ? 'disabled' : ''}>
        ${state.save.freeStarterClaimed ? 'ALREADY CLAIMED' : 'OPEN FREE STARTER PACK'}
      </button>
    `;

    const wheelHtml = `
      <div class="wheel-wrap">
        <div style="font-size:20px;line-height:1">▼</div>
        <svg id="prize-wheel" class="wheel-svg" viewBox="0 0 200 200" style="transform:rotate(${state.wheelRotation}deg)" aria-label="Daily prize wheel">
          ${WHEEL_SEGMENTS.map((seg, i) => {
            const a1 = (i * 60 - 90) * (Math.PI / 180);
            const a2 = ((i + 1) * 60 - 90) * (Math.PI / 180);
            const x1 = 100 + 94 * Math.cos(a1);
            const y1 = 100 + 94 * Math.sin(a1);
            const x2 = 100 + 94 * Math.cos(a2);
            const y2 = 100 + 94 * Math.sin(a2);
            const mid = ((i * 60 + 30 - 90) * Math.PI) / 180;
            return `
              <path d="M100,100 L${x1.toFixed(1)},${y1.toFixed(1)} A94,94 0 0,1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${seg.color}" stroke="#111111" stroke-width="3" />
              <text x="${(100 + 58 * Math.cos(mid)).toFixed(1)}" y="${(100 + 58 * Math.sin(mid)).toFixed(1)}" fill="#111111" font-family="Silkscreen, monospace" font-weight="700" font-size="10" text-anchor="middle" dominant-baseline="middle">${seg.label}</text>
            `;
          }).join('')}
          <circle cx="100" cy="100" r="16" fill="#ffffff" stroke="#111111" stroke-width="3" />
        </svg>
        <button id="spin-wheel-btn" class="btn btn-mint" type="button" ${!canSpin || state.wheelSpinning ? 'disabled' : ''}>
          ${state.wheelSpinning ? 'SPINNING...' : canSpin ? 'SPIN DAILY WHEEL' : 'COME BACK TOMORROW'}
        </button>
      </div>
    `;

    bodyHtml = `
      <div class="os-windows-3" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">
        ${renderWin95Window('FREE_STARTER.EXE', starterHtml)}
        ${renderWin95Window('DAILY_SPIN.EXE', wheelHtml)}
      </div>
    `;
  } else {
    const packsHtml = `
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <span>Coins balance: <strong>${state.save.coins} C</strong></span>
        <span>Pity counter: <strong>${state.save.pityCounter}/5</strong> to Gold+</span>
      </div>
      <div class="pack-grid">
        ${Object.values(PACK_DEFS)
          .map(
            (p) => `
            <div class="pack-card">
              <div class="pack-foil">${p.name}</div>
              <div style="font-size:13px">${p.odds}</div>
              <button class="btn btn-mint" data-buy-pack="${p.id}" type="button" ${state.save.coins < p.cost ? 'disabled' : ''}>
                OPEN · ${p.cost} C
              </button>
            </div>
          `
          )
          .join('')}
      </div>
    `;
    bodyHtml = renderWin95Window('PLAYER_PACKS.EXE', packsHtml);
  }

  els.main.innerHTML = `
    ${renderDSConsole(`<strong>PACK SHOP</strong><span>Balance: ${state.save.coins} Coins</span>`, true)}
    <div class="subnav-pills" role="tablist">
      <button class="subnav-pill ${state.shopSubtab === 'free' ? 'is-active' : ''}" data-shop-tab="free" type="button" role="tab">FREE & SPIN</button>
      <button class="subnav-pill ${state.shopSubtab === 'packs' ? 'is-active' : ''}" data-shop-tab="packs" type="button" role="tab">PLAYER PACKS</button>
    </div>
    ${bodyHtml}
  `;

  mountCanvasIntoSlot();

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
    state.wheelRotation += 360 * 5 + (360 - (winIdx * segmentAngle + segmentAngle / 2));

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

/* ==================== SQUAD VIEW ==================== */
function renderCards() {
  let contentHtml = '';

  if (state.cardsSubtab === 'strikers') {
    const grid = STRIKER_AVATARS.map((card) => {
      const owned = state.save.ownedCardIds.includes(card.id);
      const active = state.save.activeStrikerId === card.id;
      const club = CLUB_MAP[card.clubId];
      return `
        <div class="player-card ${owned ? '' : 'is-locked'}">
          <div class="player-card-top">
            <span>${card.rarity.toUpperCase()}</span>
            <span class="player-rating">${card.rating}</span>
          </div>
          <div class="kit-badge" style="background:${club.primaryColor};color:${club.secondaryColor}">
            #${card.number} ${club.shortName}
          </div>
          <strong>${escapeHtml(card.name)}</strong>
          <span style="font-size:12px">${escapeHtml(club.name)}</span>
          ${
            owned
              ? `<button class="btn ${active ? 'btn-mint' : ''}" data-select-striker="${card.id}" type="button" ${active ? 'disabled' : ''}>
                  ${active ? 'ACTIVE' : 'EQUIP'}
                </button>`
              : `<span class="hello-badge" style="background:#ffffff">PACK ONLY</span>`
          }
        </div>
      `;
    }).join('');
    contentHtml = renderWin95Window('PENALTY_TAKERS.EXE', `<div class="card-grid">${grid}</div>`);
  } else if (state.cardsSubtab === 'squad') {
    const ownedCards = state.save.ownedCardIds.map((id) => CARD_MAP[id]).filter(Boolean);
    const slots = [0, 1, 2, 3, 4]
      .map((i) => {
        const card = state.save.squadIds[i] ? CARD_MAP[state.save.squadIds[i]] : null;
        if (!card) return `<div class="squad-slot"><span style="font-size:12px">SLOT ${i + 1}</span></div>`;
        return `
          <div class="squad-slot is-filled">
            <strong>${card.rating}</strong>
            <span style="font-size:12px">${escapeHtml(card.name)}</span>
            <button class="btn" style="min-height:32px;padding:2px 8px;font-size:10px" data-remove-squad="${card.id}" type="button">X</button>
          </div>
        `;
      })
      .join('');

    const cards = ownedCards
      .map((card) => {
        const inSquad = state.save.squadIds.includes(card.id);
        const club = CLUB_MAP[card.clubId];
        return `
          <div class="player-card">
            <div class="player-card-top"><span>${card.position}</span><span class="player-rating">${card.rating}</span></div>
            <div class="kit-badge" style="background:${club.primaryColor};color:${club.secondaryColor}">#${card.number} ${club.shortName}</div>
            <strong>${escapeHtml(card.name)}</strong>
            <button class="btn ${inSquad ? 'btn-pink' : 'btn-mint'}" data-toggle-squad="${card.id}" type="button">${inSquad ? 'BENCH' : 'ADD TO XI'}</button>
          </div>
        `;
      })
      .join('');
    contentHtml = renderWin95Window(`MY_SQUAD_${state.save.squadIds.length}_OF_5.EXE`, `<div class="squad-slots">${slots}</div><div class="card-grid">${cards}</div>`);
  } else {
    const filtered = state.clubFilter === 'all' ? ALL_CARDS : ALL_CARDS.filter((c) => c.clubId === state.clubFilter);
    const pills = `
      <div class="subnav-pills">
        <button class="subnav-pill ${state.clubFilter === 'all' ? 'is-active' : ''}" data-club-filter="all" type="button">ALL</button>
        ${FICTIONAL_CLUBS.map((cl) => `<button class="subnav-pill ${state.clubFilter === cl.id ? 'is-active' : ''}" data-club-filter="${cl.id}" type="button">${cl.shortName}</button>`).join('')}
      </div>
    `;
    const grid = filtered
      .map((card) => {
        const owned = state.save.ownedCardIds.includes(card.id);
        const club = CLUB_MAP[card.clubId];
        return `
          <div class="player-card ${owned ? '' : 'is-locked'}">
            <div class="player-card-top"><span>${card.position}</span><span class="player-rating">${card.rating}</span></div>
            <div class="kit-badge" style="background:${club.primaryColor};color:${club.secondaryColor}">#${card.number} ${club.shortName}</div>
            <strong>${escapeHtml(card.name)}</strong>
            <span style="font-size:12px">${owned ? 'OWNED' : 'LOCKED'}</span>
          </div>
        `;
      })
      .join('');
    contentHtml = renderWin95Window(`CLUB_BINDER_${state.save.ownedCardIds.length}_${ALL_CARDS.length}.EXE`, `${pills}<div class="card-grid">${grid}</div>`);
  }

  els.main.innerHTML = `
    ${renderDSConsole(`<strong>DRESSING ROOM</strong><span>${state.save.ownedCardIds.length}/${ALL_CARDS.length} Fictional Cards</span>`, true)}
    <div class="subnav-pills" role="tablist">
      <button class="subnav-pill ${state.cardsSubtab === 'strikers' ? 'is-active' : ''}" data-cards-tab="strikers" type="button" role="tab">PENALTY TAKER</button>
      <button class="subnav-pill ${state.cardsSubtab === 'squad' ? 'is-active' : ''}" data-cards-tab="squad" type="button" role="tab">MY SQUAD (5)</button>
      <button class="subnav-pill ${state.cardsSubtab === 'binder' ? 'is-active' : ''}" data-cards-tab="binder" type="button" role="tab">CLUB BINDER</button>
    </div>
    ${contentHtml}
  `;

  mountCanvasIntoSlot();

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
      showToast('STRIKER SET', `${CARD_MAP[btn.dataset.selectStriker].name} is now taking penalties.`);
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
          showToast('SQUAD FULL', 'Remove a player first.');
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

/* ==================== CLUBHOUSE MODAL ==================== */
function openMenuDialog(initialTab = 'pass') {
  arcadeAudio.click();
  state.modalTab = initialTab;
  renderMenuDialog();
  if (!els.dialog.open) els.dialog.showModal();
}

function renderMenuDialog() {
  els.dialogTitle.textContent = 'CLUBHOUSE.EXE';
  const tabsHtml = `
    <div class="subnav-pills" role="tablist">
      <button class="subnav-pill ${state.modalTab === 'pass' ? 'is-active' : ''}" data-mtab="pass" type="button" role="tab">PASS & BADGES</button>
      <button class="subnav-pill ${state.modalTab === 'history' ? 'is-active' : ''}" data-mtab="history" type="button" role="tab">HISTORY</button>
      <button class="subnav-pill ${state.modalTab === 'settings' ? 'is-active' : ''}" data-mtab="settings" type="button" role="tab">SETTINGS</button>
      <button class="subnav-pill ${state.modalTab === 'howto' ? 'is-active' : ''}" data-mtab="howto" type="button" role="tab">HOW TO PLAY</button>
    </div>
  `;

  let innerHtml = '';
  if (state.modalTab === 'pass') {
    innerHtml = `
      <div><strong>SEASON TICKET · ${state.save.xp} XP</strong></div>
      ${SEASON_PASS_TIERS.map((tier) => {
        const reached = state.save.xp >= tier.xpRequired;
        const claimed = state.save.claimedSeasonLevels.includes(tier.level);
        return `
          <div class="ach-row ${claimed ? 'is-done' : ''}">
            <div><strong>LVL ${tier.level} · ${escapeHtml(tier.label)}</strong><div style="font-size:12px">${tier.xpRequired} XP</div></div>
            <button class="btn ${reached && !claimed ? 'btn-mint' : ''}" data-claim-tier="${tier.level}" type="button" ${!reached || claimed ? 'disabled' : ''}>
              ${claimed ? 'CLAIMED' : reached ? 'CLAIM' : 'LOCKED'}
            </button>
          </div>
        `;
      }).join('')}
      <div style="margin-top:6px"><strong>ACHIEVEMENTS (${state.save.unlockedAchievements.length}/${ACHIEVEMENTS.length})</strong></div>
      ${ACHIEVEMENTS.map((ach) => {
        const done = state.save.unlockedAchievements.includes(ach.id);
        return `
          <div class="ach-row ${done ? 'is-done' : ''}">
            <div><strong>${escapeHtml(ach.title)}</strong><div style="font-size:12px">${escapeHtml(ach.description)}</div></div>
            <span class="hello-badge">${done ? 'DONE' : `+${ach.rewardCoins}C`}</span>
          </div>
        `;
      }).join('')}
    `;
  } else if (state.modalTab === 'history') {
    innerHtml = state.save.history.length
      ? state.save.history
          .map(
            (rec) => `
          <div class="ach-row">
            <div>
              <strong>${rec.mode === 'friend' ? `FRIEND ${rec.challengeCode}` : `DAILY #${getDailyMatchNumber(rec.dateKey)}`}</strong>
              <div style="font-size:13px">${rec.tiers.map((t) => TIER_MAP[t].emoji).join('')} · ${rec.goals}/${rec.totalPrompts} · ${rec.score} pts</div>
            </div>
            <button class="btn" data-copy-history="${rec.id}" type="button">SHARE</button>
          </div>
        `
          )
          .join('')
      : `<div class="tip-box">No completed matches yet. Hit START to play your first match!</div>`;
  } else if (state.modalTab === 'settings') {
    const s = state.save.settings;
    innerHtml = `
      <div class="setting-row">
        <label for="manager-name-input">PLAYER NAME</label>
        <input id="manager-name-input" class="pixel-input" style="max-width:200px" value="${escapeHtml(s.managerName)}" maxlength="16" />
      </div>
      <div class="setting-row"><label for="set-sound">ARCADE SOUND EFFECTS</label><input id="set-sound" type="checkbox" ${s.soundEnabled ? 'checked' : ''} /></div>
      <div class="setting-row"><label for="set-typo">CHECK MY TYPOS</label><input id="set-typo" type="checkbox" ${s.typoTolerance ? 'checked' : ''} /></div>
      <div class="setting-row"><label for="set-lowpower">LOW-POWER MODE</label><input id="set-lowpower" type="checkbox" ${s.lowPowerMode ? 'checked' : ''} /></div>
      <div class="setting-row"><label for="set-colorblind">COLORBLIND TIERS</label><input id="set-colorblind" type="checkbox" ${s.colorblindMode ? 'checked' : ''} /></div>
      <div class="code-row">
        <button id="export-save-btn" class="btn btn-mint" type="button">COPY SAVE</button>
        <button id="reset-save-btn" class="btn btn-pink" type="button">RESET SAVE</button>
      </div>
    `;
  } else {
    innerHtml = `
      <div class="tip-box"><strong>1. Rare answers win big.</strong> Common answers score SIDE-FOOT (100 pts); obscure answers trigger a slow-mo PANENKA or UPPER 90! curler (850 pts).</div>
      <div class="tip-box"><strong>2. 1,000+ non-repeating prompts.</strong> Unlimited Run and Friend Challenges draw from over 1,000 verified football combinations.</div>
      <div class="tip-box"><strong>3. Collect parody strikers.</strong> Open packs with earned coins to unlock fictional legends and watch them shoot inside the Nintendo DS screen.</div>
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
      if (rec) copyText(buildShareText(rec), 'Scorecard copied!');
    });
  });

  document.getElementById('manager-name-input')?.addEventListener('input', (e) => {
    state.save.settings.managerName = e.target.value.trim().toUpperCase() || 'PLAYER 01';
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
    copyText(JSON.stringify(state.save), 'Save JSON copied to clipboard.');
  });
  document.getElementById('reset-save-btn')?.addEventListener('click', () => {
    state.save = createInitialSave();
    state.match = null;
    saveAndSync();
    showToast('SAVE RESET', 'Local progress cleared.');
    els.dialog.close();
    render();
  });
}

function bindMarqueeToggles() {
  els.main.querySelectorAll('[data-toggle-marquee]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.marqueePaused = !state.marqueePaused;
      els.main.querySelectorAll('.marquee-track').forEach((t) => t.classList.toggle('is-paused', state.marqueePaused));
      els.main.querySelectorAll('[data-toggle-marquee]').forEach((b) => {
        b.textContent = state.marqueePaused ? 'PLAY' : 'PAUSE';
        b.setAttribute('aria-pressed', String(state.marqueePaused));
      });
    });
  });
}

function render() {
  if (state.tab === 'shop') renderShop();
  else if (state.tab === 'cards') renderCards();
  else if (state.match) renderActiveMatch();
  else renderPlayHome();
}

/* ==================== GLOBAL BINDINGS ==================== */
els.navTabs.forEach((btn) => btn.addEventListener('click', () => setTab(btn.dataset.tab)));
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
