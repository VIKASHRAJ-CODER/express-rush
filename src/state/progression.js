import { dayKey, weekKey } from "./save.js";

export const ENVIRONMENTS = [
  { id: "city", name: "Futuristic City", unlockLevel: 1, colors: ["#142b3b", "#32d6c3"] },
  { id: "desert", name: "Desert Highway", unlockLevel: 11, colors: ["#493126", "#ffb45c"] },
  { id: "snow", name: "Snow Valley", unlockLevel: 21, colors: ["#1c344c", "#a9eaff"] },
  { id: "neon", name: "Neon City", unlockLevel: 31, colors: ["#351d49", "#f06cff"] },
  { id: "space", name: "Space Highway", unlockLevel: 51, colors: ["#151a3c", "#91a0ff"] }
];

export const CHARACTERS = [
  { id: "runner", name: "Rookie", role: "The original", price: 0, color: "#b8ff65", unlockLevel: 1 },
  { id: "pixel", name: "Pixel", role: "Arcade ace", price: 180, color: "#62d8ff", unlockLevel: 1 },
  { id: "blaze", name: "Blaze", role: "Street racer", price: 420, color: "#ff785e", unlockLevel: 3 },
  { id: "luna", name: "Luna", role: "Night rider", price: 700, color: "#ba9cff", unlockLevel: 5 },
  { id: "volt", name: "Volt", role: "Quick spark", price: 1050, color: "#ffe46c", unlockLevel: 7 },
  { id: "moss", name: "Moss", role: "Trail scout", price: 1450, color: "#75e69a", unlockLevel: 9 },
  { id: "frost", name: "Frost", role: "Cold front", price: 1950, color: "#90d8ff", unlockLevel: 12 },
  { id: "nova", name: "Nova", role: "Star runner", price: 2550, color: "#ff8ed2", unlockLevel: 16 },
  { id: "echo", name: "Echo", role: "Soundwave", price: 3300, color: "#92a7ff", unlockLevel: 21 },
  { id: "comet", name: "Comet", role: "Cosmic legend", price: 4400, color: "#ffc978", unlockLevel: 30 }
];

export const UPGRADES = [
  { id: "magnet", name: "Coin Magnet", description: "Pull coins from farther away.", basePrice: 220, max: 5 },
  { id: "shield", name: "Shield Cell", description: "Extend each shield power-up.", basePrice: 260, max: 5 },
  { id: "coinBonus", name: "Lucky Laces", description: "Earn bonus coins on every run.", basePrice: 320, max: 5 }
];

export const DAILY_MISSIONS = [
  { id: "daily-distance", label: "City miles", detail: "Run 900 metres", metric: "distance", goal: 900, coins: 70, xp: 90 },
  { id: "daily-coins", label: "Pocket change", detail: "Collect 20 coins", metric: "coins", goal: 20, coins: 60, xp: 70 },
  { id: "daily-powerups", label: "Power hour", detail: "Collect 2 power-ups", metric: "powerups", goal: 2, coins: 85, xp: 100 }
];

export const WEEKLY_MISSIONS = [
  { id: "weekly-runs", label: "Regular route", detail: "Finish 8 runs", metric: "runs", goal: 8, coins: 350, xp: 500 },
  { id: "weekly-distance", label: "Long haul", detail: "Run 6,000 metres", metric: "distance", goal: 6000, coins: 400, xp: 600 },
  { id: "weekly-coins", label: "Coin collector", detail: "Collect 160 coins", metric: "coins", goal: 160, coins: 375, xp: 550 }
];

export const ACHIEVEMENTS = [
  { id: "first-run", label: "First Steps", detail: "Finish your first run", test: save => save.runs >= 1, coins: 50, xp: 50 },
  { id: "distance-1000", label: "One K Down", detail: "Reach 1,000 metres in a run", test: stats => stats.distance >= 1000, coins: 100, xp: 120 },
  { id: "distance-5000", label: "Road Trip", detail: "Reach 5,000 metres in a run", test: stats => stats.distance >= 5000, coins: 300, xp: 350 },
  { id: "coins-100", label: "Shiny Things", detail: "Collect 100 coins across runs", test: save => save.lifetimeCoins >= 100, coins: 120, xp: 150 },
  { id: "runs-10", label: "Route Regular", detail: "Finish 10 runs", test: save => save.runs >= 10, coins: 250, xp: 300 },
  { id: "level-10", label: "Rising Star", detail: "Reach level 10", test: save => save.level >= 10, coins: 500, xp: 500 }
];

export function xpToNextLevel(level) {
  return Math.floor(120 + level * 65 + Math.pow(level, 1.22) * 11);
}

function refreshMissions(save) {
  const today = dayKey();
  const thisWeek = weekKey();
  if (save.missions.dailyKey !== today) {
    save.missions.dailyKey = today;
    save.missions.dailyProgress = { distance: 0, coins: 0, powerups: 0 };
    save.missions.dailyClaimed = [];
  }
  if (save.missions.weeklyKey !== thisWeek) {
    save.missions.weeklyKey = thisWeek;
    save.missions.weeklyProgress = { runs: 0, distance: 0, coins: 0 };
    save.missions.weeklyClaimed = [];
  }
}

function advanceLevels(save) {
  const levelUps = [];
  while (save.xp >= xpToNextLevel(save.level)) {
    save.xp -= xpToNextLevel(save.level);
    save.level += 1;
    const levelBonus = 90 + save.level * 15;
    save.coins += levelBonus;
    levelUps.push({ level: save.level, coins: levelBonus });
    for (const environment of ENVIRONMENTS) {
      if (environment.unlockLevel === save.level && !save.unlockedEnvironments.includes(environment.id)) {
        save.unlockedEnvironments.push(environment.id);
      }
    }
  }
  return levelUps;
}

export function recordRun(save, result) {
  refreshMissions(save);
  const distance = Math.floor(Math.max(0, result.distance));
  const runCoins = Math.floor(Math.max(0, result.coins));
  const powerups = Math.floor(Math.max(0, result.powerups));
  save.runs += 1;
  save.totalDistance += distance;
  save.bestDistance = Math.max(save.bestDistance, distance);
  save.coins += runCoins;
  save.lifetimeCoins += runCoins;
  save.missions.dailyProgress.distance += distance;
  save.missions.dailyProgress.coins += runCoins;
  save.missions.dailyProgress.powerups += powerups;
  save.missions.weeklyProgress.runs += 1;
  save.missions.weeklyProgress.distance += distance;
  save.missions.weeklyProgress.coins += runCoins;
  save.leaderboard.push({ distance, date: dayKey(), character: save.selectedCharacter });
  save.leaderboard.sort((a, b) => b.distance - a.distance);
  save.leaderboard = save.leaderboard.slice(0, 10);

  const earnedXp = Math.floor(distance * 0.12 + runCoins * 2 + 25);
  save.xp += earnedXp;
  const levelUps = advanceLevels(save);

  const newAchievements = [];
  for (const achievement of ACHIEVEMENTS) {
    const qualifies = achievement.id.startsWith("distance-")
      ? achievement.test({ distance })
      : achievement.test(save);
    if (qualifies && !save.achievements.includes(achievement.id)) {
      save.achievements.push(achievement.id);
      save.coins += achievement.coins;
      save.xp += achievement.xp;
      newAchievements.push(achievement);
    }
  }
  levelUps.push(...advanceLevels(save));
  return { earnedXp, levelUps, newAchievements };
}

export function claimDailyReward(save) {
  const today = dayKey();
  if (save.daily.lastClaimed === today) return null;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  save.daily.streak = save.daily.lastClaimed === yesterday ? save.daily.streak + 1 : 1;
  save.daily.lastClaimed = today;
  const coins = 70 + Math.min(save.daily.streak - 1, 6) * 25;
  save.coins += coins;
  return { coins, streak: save.daily.streak };
}

export function claimMission(save, mission) {
  refreshMissions(save);
  const weekly = mission.id.startsWith("weekly-");
  const progress = weekly ? save.missions.weeklyProgress : save.missions.dailyProgress;
  const claimed = weekly ? save.missions.weeklyClaimed : save.missions.dailyClaimed;
  if (claimed.includes(mission.id) || progress[mission.metric] < mission.goal) return false;
  claimed.push(mission.id);
  save.coins += mission.coins;
  save.xp += mission.xp;
  advanceLevels(save);
  return true;
}

export function unlockPrestige(save) {
  if (save.level < 100) return false;
  save.prestige += 1;
  save.level = 1;
  save.xp = 0;
  save.coins += 2000;
  return true;
}
