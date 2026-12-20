const SAVE_KEY = "express-rush-save-v1";
const BACKUP_KEY = "express-rush-save-backup-v1";

export function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function weekKey(date = new Date()) {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const weekday = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((utc - yearStart) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function createDefaultSave() {
  return {
    version: 1,
    coins: 0,
    xp: 0,
    level: 1,
    prestige: 0,
    runs: 0,
    totalDistance: 0,
    bestDistance: 0,
    lifetimeCoins: 0,
    unlockedCharacters: ["runner"],
    selectedCharacter: "runner",
    upgrades: { magnet: 0, shield: 0, coinBonus: 0 },
    unlockedEnvironments: ["city"],
    selectedEnvironment: "city",
    achievements: [],
    daily: { lastClaimed: "", streak: 0 },
    missions: {
      dailyKey: dayKey(),
      dailyProgress: { distance: 0, coins: 0, powerups: 0 },
      dailyClaimed: [],
      weeklyKey: weekKey(),
      weeklyProgress: { runs: 0, distance: 0, coins: 0 },
      weeklyClaimed: []
    },
    leaderboard: [],
    settings: { sound: true, reducedMotion: false }
  };
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function normalizeSave(value) {
  const defaults = createDefaultSave();
  if (!isRecord(value)) return defaults;

  const upgrades = isRecord(value.upgrades) ? value.upgrades : {};
  const daily = isRecord(value.daily) ? value.daily : {};
  const missions = isRecord(value.missions) ? value.missions : {};
  const dailyProgress = isRecord(missions.dailyProgress) ? missions.dailyProgress : {};
  const weeklyProgress = isRecord(missions.weeklyProgress) ? missions.weeklyProgress : {};
  const settings = isRecord(value.settings) ? value.settings : {};
  const positiveNumber = (number, fallback = 0) =>
    Number.isFinite(number) && number >= 0 ? number : fallback;
  const stringArray = (items, fallback) =>
    Array.isArray(items) && items.every(item => typeof item === "string") ? items : fallback;

  return {
    ...defaults,
    coins: positiveNumber(value.coins),
    xp: positiveNumber(value.xp),
    level: Math.max(1, Math.floor(positiveNumber(value.level, 1))),
    prestige: Math.floor(positiveNumber(value.prestige)),
    runs: Math.floor(positiveNumber(value.runs)),
    totalDistance: positiveNumber(value.totalDistance),
    bestDistance: positiveNumber(value.bestDistance),
    lifetimeCoins: positiveNumber(value.lifetimeCoins),
    unlockedCharacters: stringArray(value.unlockedCharacters, defaults.unlockedCharacters),
    selectedCharacter: typeof value.selectedCharacter === "string" ? value.selectedCharacter : defaults.selectedCharacter,
    upgrades: {
      magnet: Math.min(5, Math.floor(positiveNumber(upgrades.magnet))),
      shield: Math.min(5, Math.floor(positiveNumber(upgrades.shield))),
      coinBonus: Math.min(5, Math.floor(positiveNumber(upgrades.coinBonus)))
    },
    unlockedEnvironments: stringArray(value.unlockedEnvironments, defaults.unlockedEnvironments),
    selectedEnvironment: typeof value.selectedEnvironment === "string" ? value.selectedEnvironment : defaults.selectedEnvironment,
    achievements: stringArray(value.achievements, defaults.achievements),
    daily: {
      lastClaimed: typeof daily.lastClaimed === "string" ? daily.lastClaimed : "",
      streak: Math.floor(positiveNumber(daily.streak))
    },
    missions: {
      dailyKey: typeof missions.dailyKey === "string" ? missions.dailyKey : defaults.missions.dailyKey,
      dailyProgress: {
        distance: positiveNumber(dailyProgress.distance),
        coins: positiveNumber(dailyProgress.coins),
        powerups: positiveNumber(dailyProgress.powerups)
      },
      dailyClaimed: stringArray(missions.dailyClaimed, []),
      weeklyKey: typeof missions.weeklyKey === "string" ? missions.weeklyKey : defaults.missions.weeklyKey,
      weeklyProgress: {
        runs: positiveNumber(weeklyProgress.runs),
        distance: positiveNumber(weeklyProgress.distance),
        coins: positiveNumber(weeklyProgress.coins)
      },
      weeklyClaimed: stringArray(missions.weeklyClaimed, [])
    },
    leaderboard: Array.isArray(value.leaderboard)
      ? value.leaderboard.filter(entry => isRecord(entry) && Number.isFinite(entry.distance) && entry.distance >= 0)
        .slice(0, 10)
      : [],
    settings: {
      sound: typeof settings.sound === "boolean" ? settings.sound : true,
      reducedMotion: typeof settings.reducedMotion === "boolean" ? settings.reducedMotion : false
    }
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw);
    return normalizeSave(parsed);
  } catch (error) {
    console.error("Could not read the Express Rush save; starting a new game.", error);
    return createDefaultSave();
  }
}

export function saveProgress(save) {
  try {
    const previous = localStorage.getItem(SAVE_KEY);
    if (previous) localStorage.setItem(BACKUP_KEY, previous);
    localStorage.setItem(SAVE_KEY, JSON.stringify(normalizeSave(save)));
    return true;
  } catch (error) {
    console.error("Could not save Express Rush progress.", error);
    return false;
  }
}

export function resetProgress() {
  try {
    const current = localStorage.getItem(SAVE_KEY);
    if (current) localStorage.setItem(BACKUP_KEY, current);
    localStorage.removeItem(SAVE_KEY);
    return createDefaultSave();
  } catch (error) {
    console.error("Could not reset Express Rush progress.", error);
    throw error;
  }
}
