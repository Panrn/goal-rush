import { DEFAULT_STRIKER } from '../data/cards.js';

const STORAGE_KEY = 'upper90_save_v1';

export function createInitialSave() {
  return {
    coins: 300,
    xp: 0,
    claimedSeasonLevels: [],
    ownedCardIds: [DEFAULT_STRIKER.id],
    activeStrikerId: DEFAULT_STRIKER.id,
    squadIds: [DEFAULT_STRIKER.id],
    dailyCompletedDates: {},
    history: [],
    seenPromptIds: [],
    unlockedAchievements: [],
    freeStarterClaimed: false,
    lastSpinDate: null,
    pityCounter: 0,
    stats: {
      totalMatches: 0,
      totalGoals: 0,
      totalUpper90: 0,
      totalRabona: 0,
      bestUnlimitedStreak: 0,
      currentDailyStreak: 0,
      lastDailyDate: null,
      packsOpened: 0,
      spinsUsed: 0,
    },
    settings: {
      managerName: 'GAFFER',
      soundEnabled: true,
      typoTolerance: true,
      lowPowerMode: false,
      colorblindMode: false,
    },
  };
}

export function loadSaveState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw);
    const base = createInitialSave();
    return {
      ...base,
      ...parsed,
      stats: { ...base.stats, ...(parsed.stats || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return createInitialSave();
  }
}

export function persistSaveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}
