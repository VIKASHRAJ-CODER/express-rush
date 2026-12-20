import test from "node:test";
import assert from "node:assert/strict";
import { createDefaultSave, normalizeSave, resetProgress, saveProgress } from "../src/state/save.js";
import {
  DAILY_MISSIONS,
  claimDailyReward,
  claimMission,
  recordRun,
  unlockPrestige,
  xpToNextLevel
} from "../src/state/progression.js";

test("normalizes malformed save values without trusting invalid progress", () => {
  const save = normalizeSave({
    coins: -12,
    level: "many",
    upgrades: { magnet: 90, shield: -2 },
    leaderboard: [{ distance: -1 }, { distance: 45, date: "2026-01-02", character: "runner" }]
  });

  assert.equal(save.coins, 0);
  assert.equal(save.level, 1);
  assert.equal(save.upgrades.magnet, 5);
  assert.equal(save.upgrades.shield, 0);
  assert.equal(save.leaderboard.length, 1);
});

test("run rewards update XP, distance, coins, missions, and the local record", () => {
  const save = createDefaultSave();
  save.xp = xpToNextLevel(save.level) - 1;
  const result = recordRun(save, { distance: 1250, coins: 24, powerups: 1 });

  assert.equal(save.runs, 1);
  assert.equal(save.bestDistance, 1250);
  assert.equal(save.coins, 24 + 50 + 100 + 120 + 135);
  assert.equal(save.missions.dailyProgress.distance, 1250);
  assert.equal(save.missions.weeklyProgress.runs, 1);
  assert.equal(save.leaderboard[0].distance, 1250);
  assert.equal(save.level, 3);
  assert.equal(result.levelUps[0].level, 2);
  assert.equal(result.levelUps[1].level, 3);
  assert.ok(result.newAchievements.some(achievement => achievement.id === "first-run"));
});

test("daily mission rewards can only be claimed once", () => {
  const save = createDefaultSave();
  const mission = DAILY_MISSIONS.find(item => item.id === "daily-distance");
  save.missions.dailyProgress.distance = mission.goal;
  const before = save.coins;

  assert.equal(claimMission(save, mission), true);
  assert.equal(claimMission(save, mission), false);
  assert.equal(save.coins, before + mission.coins);
});

test("level milestones unlock routes as XP crosses the next level", () => {
  const save = createDefaultSave();
  save.level = 10;
  save.xp = xpToNextLevel(10) - 1;
  recordRun(save, { distance: 0, coins: 0, powerups: 0 });

  assert.equal(save.level, 11);
  assert.ok(save.unlockedEnvironments.includes("desert"));
});

test("prestige resets level XP only after reaching level 100", () => {
  const save = createDefaultSave();
  assert.equal(unlockPrestige(save), false);
  save.level = 100;
  save.xp = 50;

  assert.equal(unlockPrestige(save), true);
  assert.equal(save.level, 1);
  assert.equal(save.xp, 0);
  assert.equal(save.prestige, 1);
  assert.equal(save.coins, 2000);
});

test("daily login reward is single-claim and increases the streak", () => {
  const save = createDefaultSave();
  const first = claimDailyReward(save);

  assert.equal(first.streak, 1);
  assert.equal(claimDailyReward(save), null);
});

test("saving preserves a backup before replacing or resetting progress", () => {
  const entries = new Map();
  const previousDescriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: key => entries.get(key) ?? null,
      setItem: (key, value) => entries.set(key, String(value)),
      removeItem: key => entries.delete(key)
    }
  });

  try {
    const firstSave = createDefaultSave();
    assert.equal(saveProgress(firstSave), true);
    const updatedSave = { ...firstSave, coins: 25 };
    assert.equal(saveProgress(updatedSave), true);
    assert.equal(JSON.parse(entries.get("express-rush-save-backup-v1")).coins, 0);

    resetProgress();
    assert.equal(entries.has("express-rush-save-v1"), false);
    assert.equal(JSON.parse(entries.get("express-rush-save-backup-v1")).coins, 25);
  } finally {
    if (previousDescriptor) Object.defineProperty(globalThis, "localStorage", previousDescriptor);
    else delete globalThis.localStorage;
  }
});
