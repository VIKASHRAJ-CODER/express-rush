import { loadSave, saveProgress, resetProgress, dayKey } from "./state/save.js";
import {
  ACHIEVEMENTS,
  CHARACTERS,
  DAILY_MISSIONS,
  ENVIRONMENTS,
  UPGRADES,
  WEEKLY_MISSIONS,
  claimDailyReward,
  claimMission,
  recordRun,
  unlockPrestige,
  xpToNextLevel
} from "./state/progression.js";
import {
  autoConfigureAdMobBridge,
  getAdsStatus,
  showInterstitialAd,
  showRewardedAd
} from "./services/ads.js";
import { initializeAdSense } from "./services/adsense.js";
import { createSound } from "./services/sound.js";
import "./styles.css";

const app = document.querySelector("#app");
const overlay = document.querySelector("#runner-overlay");
const save = loadSave();
const sound = createSound(save.settings);
autoConfigureAdMobBridge();
let currentPage = "home";
let runResult = null;
let modal = "";
let toastTimer = 0;
let hasClaimedToday = save.daily.lastClaimed === dayKey();
let game = null;
let gameLoading = null;

function fmt(value) {
  return Math.floor(value).toLocaleString();
}

function escapeText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function persist() {
  if (game) game.registry.set("playerLevel", save.level);
  const saved = saveProgress(save);
  if (!saved) notify("Progress could not be saved. Check your browser storage settings.");
  return saved;
}

function notify(message) {
  const toast = document.querySelector("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2800);
}

function xpProgress() {
  const required = xpToNextLevel(save.level);
  return { required, percent: Math.min(100, Math.round(save.xp / required * 100)) };
}

function missionCard(mission, weekly = false) {
  const progress = weekly ? save.missions.weeklyProgress : save.missions.dailyProgress;
  const claimed = weekly ? save.missions.weeklyClaimed : save.missions.dailyClaimed;
  const current = Math.min(mission.goal, progress[mission.metric] || 0);
  const percent = Math.min(100, Math.round(current / mission.goal * 100));
  const isClaimed = claimed.includes(mission.id);
  const complete = current >= mission.goal;
  return `<article class="mission-card ${complete ? "complete" : ""}">
    <div class="mission-symbol">${complete ? "✓" : "✦"}</div>
    <div class="mission-copy"><strong>${mission.label}</strong><span>${mission.detail}</span>
      <div class="meter"><i style="width:${percent}%"></i></div>
      <small>${fmt(current)} / ${fmt(mission.goal)}</small>
    </div>
    <button class="mini-button" data-action="claim-mission" data-id="${mission.id}" ${!complete || isClaimed ? "disabled" : ""}>
      ${isClaimed ? "Claimed" : `+${mission.coins} ◈`}
    </button>
  </article>`;
}

function characterCard(character) {
  const owned = save.unlockedCharacters.includes(character.id);
  const selected = save.selectedCharacter === character.id;
  const eligible = save.level >= character.unlockLevel;
  const label = selected ? "Selected" : owned ? "Select" :
    !eligible ? `Level ${character.unlockLevel}` : `Unlock · ${fmt(character.price)} ◈`;
  return `<article class="character-card ${owned ? "owned" : "locked"}" style="--character:${character.color}">
    <div class="character-portrait"><span class="runner-icon">●</span><i></i></div>
    <strong>${character.name}</strong><small>${character.role}</small>
    <button class="mini-button" data-action="${owned ? "select-character" : "buy-character"}" data-id="${character.id}"
      ${selected || (!owned && (!eligible || save.coins < character.price)) ? "disabled" : ""}>${label}</button>
  </article>`;
}

function environmentCard(environment) {
  const owned = save.unlockedEnvironments.includes(environment.id);
  const selected = save.selectedEnvironment === environment.id;
  return `<button class="environment-card ${selected ? "selected" : ""} ${owned ? "" : "locked"}"
    style="--environment:${environment.colors[1]}" data-action="select-environment" data-id="${environment.id}"
    ${!owned || selected ? "disabled" : ""}>
    <i></i><strong>${environment.name}</strong>
    <small>${owned ? selected ? "Current route" : "Unlocked" : `Unlock at level ${environment.unlockLevel}`}</small>
  </button>`;
}

function renderHome() {
  const xp = xpProgress();
  const dailyMission = DAILY_MISSIONS[0];
  const progress = Math.min(save.missions.dailyProgress.distance, dailyMission.goal);
  const dailyReady = !hasClaimedToday;
  const nextUnlock = ENVIRONMENTS.find(environment => environment.unlockLevel > save.level);
  return `<section class="hero-card">
    <div class="hero-copy"><span class="eyebrow"><i></i> Endless adventure</span>
      <h1>One more run.<br><em>One more mile.</em></h1>
      <p>Dash through the city, dodge the rush, and build your legend one run at a time.</p>
      <button class="primary-button" data-action="play">Start a run <span>→</span></button>
      <div class="hero-hints"><span>← → lanes</span><span>↑ jump</span><span>↓ slide</span></div>
    </div>
    <div class="hero-art" aria-hidden="true"><div class="sun"></div><div class="road"><i></i><i></i><i></i></div><div class="hero-runner">●</div><div class="art-streak streak-a"></div><div class="art-streak streak-b"></div></div>
  </section>

  <section class="stats-row">
    <article class="stat-card"><span>RUNNER LEVEL</span><strong>${save.level}<small>LV</small></strong><div class="meter"><i style="width:${xp.percent}%"></i></div><small>${fmt(save.xp)} / ${fmt(xp.required)} XP</small></article>
    <article class="stat-card"><span>WALLET</span><strong>${fmt(save.coins)} <small>◈</small></strong><small>Coins ready to spend</small></article>
    <article class="stat-card"><span>PERSONAL BEST</span><strong>${fmt(save.bestDistance)} <small>m</small></strong><small>${fmt(save.runs)} runs finished</small></article>
    <article class="stat-card streak-card"><span>DAILY STREAK</span><strong>${save.daily.streak} <small>days</small></strong><small>Come back tomorrow for more</small></article>
  </section>

  <section class="home-grid">
    <article class="panel daily-panel">
      <div class="panel-heading"><div><span class="eyebrow">Daily drop</span><h2>Your next reward</h2></div><span class="badge">${dailyReady ? "READY" : "CLAIMED"}</span></div>
      <div class="daily-reward"><div class="reward-box">◈</div><div><strong>${dailyReady ? `${70 + Math.min(save.daily.streak, 6) * 25} coins` : "Back tomorrow"}</strong><span>${dailyReady ? `Day ${save.daily.streak + 1} streak reward` : "Your streak is saved"}</span></div></div>
      <button class="secondary-button full-button" data-action="claim-daily" ${dailyReady ? "" : "disabled"}>${dailyReady ? "Claim daily reward" : "Come back tomorrow"}</button>
    </article>
    <article class="panel mission-preview">
      <div class="panel-heading"><div><span class="eyebrow">Daily mission</span><h2>${dailyMission.label}</h2></div><button class="text-button" data-page="missions">All missions →</button></div>
      <p>${dailyMission.detail} and earn <b>${dailyMission.coins} coins</b> + ${dailyMission.xp} XP.</p>
      <div class="mission-preview-meter"><div class="meter"><i style="width:${Math.round(progress / dailyMission.goal * 100)}%"></i></div><small>${fmt(progress)} / ${fmt(dailyMission.goal)} m</small></div>
    </article>
    <article class="panel route-panel">
      <div class="panel-heading"><div><span class="eyebrow">Your route</span><h2>${ENVIRONMENTS.find(env => env.id === save.selectedEnvironment)?.name || "Futuristic City"}</h2></div><span class="route-mark">↗</span></div>
      <p>${nextUnlock ? `${fmt(nextUnlock.unlockLevel - save.level)} levels until ${nextUnlock.name}.` : "All routes unlocked. Keep going!"}</p>
      <button class="text-button" data-page="progress">View progression →</button>
    </article>
    <article class="panel character-preview">
      <div class="panel-heading"><div><span class="eyebrow">Current runner</span><h2>${CHARACTERS.find(item => item.id === save.selectedCharacter)?.name || "Rookie"}</h2></div><button class="text-button" data-page="shop">Customize →</button></div>
      <div class="current-character"><span style="--character:${CHARACTERS.find(item => item.id === save.selectedCharacter)?.color || "#b8ff65"}">●</span><div><strong>${CHARACTERS.find(item => item.id === save.selectedCharacter)?.role || "The original"}</strong><small>Level ${save.level} · ${save.prestige} prestige</small></div></div>
    </article>
  </section>
  <div class="ad-slot" id="adsense-slot" aria-label="Advertisement slot">
    <ins class="adsbygoogle"
      style="display:block"
      data-ad-client="ca-pub-1336910750426185"
      data-ad-slot="9577394330"
      data-ad-format="auto"
      data-full-width-responsive="true"></ins>
  </div>`;
}

function renderShop() {
  return `<section class="page-heading"><div><span class="eyebrow">Loadout</span><h1>Runner garage</h1><p>Pick your look, then tune up for the route ahead.</p></div><span class="wallet-chip">◈ ${fmt(save.coins)}</span></section>
  <div class="section-title"><h2>Characters <small>${save.unlockedCharacters.length} / ${CHARACTERS.length} unlocked</small></h2></div>
  <section class="character-grid">${CHARACTERS.map(characterCard).join("")}</section>
  <div class="section-title"><h2>Permanent upgrades <small>Spend coins to improve every run</small></h2></div>
  <section class="upgrade-grid">${UPGRADES.map(upgrade => {
    const level = save.upgrades[upgrade.id];
    const price = upgrade.basePrice * (level + 1);
    return `<article class="upgrade-card"><span class="upgrade-icon">${upgrade.id === "magnet" ? "⌁" : upgrade.id === "shield" ? "◇" : "✦"}</span>
      <div><strong>${upgrade.name}</strong><p>${upgrade.description}</p><div class="upgrade-level">${Array.from({ length: upgrade.max }, (_, i) => `<i class="${i < level ? "filled" : ""}"></i>`).join("")} <small>Lv ${level} / ${upgrade.max}</small></div></div>
      <button class="mini-button" data-action="buy-upgrade" data-id="${upgrade.id}" ${level >= upgrade.max || save.coins < price ? "disabled" : ""}>${level >= upgrade.max ? "Maxed" : `${fmt(price)} ◈`}</button>
    </article>`;
  }).join("")}</section>
  <div class="section-title"><h2>Routes <small>Reach new levels to unlock fresh scenery</small></h2></div>
  <section class="environment-grid">${ENVIRONMENTS.map(environmentCard).join("")}</section>`;
}

function renderMissions() {
  return `<section class="page-heading"><div><span class="eyebrow">Keep your momentum</span><h1>Missions & milestones</h1><p>Every route has a reason to run.</p></div></section>
  <div class="mission-columns"><section><div class="section-title"><h2>Today's missions</h2><span class="badge">RESETS DAILY</span></div>${DAILY_MISSIONS.map(mission => missionCard(mission)).join("")}</section>
  <section><div class="section-title"><h2>This week's challenge</h2><span class="badge purple-badge">RESETS WEEKLY</span></div>${WEEKLY_MISSIONS.map(mission => missionCard(mission, true)).join("")}</section></div>
  <div class="section-title"><h2>Achievements <small>${save.achievements.length} / ${ACHIEVEMENTS.length} complete</small></h2></div>
  <section class="achievement-grid">${ACHIEVEMENTS.map(item => {
    const earned = save.achievements.includes(item.id);
    return `<article class="achievement-card ${earned ? "earned" : ""}"><span>${earned ? "✓" : "✦"}</span><div><strong>${item.label}</strong><small>${item.detail}</small></div><b>${earned ? "Earned" : `+${item.coins} ◈`}</b></article>`;
  }).join("")}</section>`;
}

function renderProgress() {
  const xp = xpProgress();
  const milestones = [1, 5, 10, 11, 20, 21, 30, 31, 50, 51, 75, 100];
  return `<section class="page-heading"><div><span class="eyebrow">Long game</span><h1>Your progression</h1><p>Stack XP, unlock new routes, and keep climbing.</p></div></section>
  <section class="progression-card"><div class="level-orbit"><div><span>LEVEL</span><strong>${save.level}</strong><small>${save.prestige} prestige</small></div></div>
    <div class="progression-copy"><span class="eyebrow">Next level</span><h2>${fmt(save.xp)} <small>/ ${fmt(xp.required)} XP</small></h2><div class="meter large-meter"><i style="width:${xp.percent}%"></i></div>
    <p>Earn XP from distance, coins, missions, and achievements. Every level adds challenge and brings new rewards.</p>
    <div class="progression-stats"><span><b>${fmt(save.totalDistance)} m</b><small>Total distance</small></span><span><b>${fmt(save.lifetimeCoins)}</b><small>Lifetime coins</small></span><span><b>${save.runs}</b><small>Runs complete</small></span></div>
    ${save.level >= 100 ? `<button class="primary-button" data-action="prestige">Prestige for 2,000 coins</button>` : ""}</div></section>
  <div class="section-title"><h2>Unlock road map</h2><small>Prestige keeps levels going past 100</small></div>
  <section class="milestone-list">${milestones.map(level => {
    const unlocked = save.level >= level;
    const env = ENVIRONMENTS.find(item => item.unlockLevel === level);
    const character = CHARACTERS.find(item => item.unlockLevel === level && level > 1);
    const reward = env?.name || character?.name || (level === 5 ? "Extra missions" : level === 100 ? "Prestige unlocked" : "Runner reward");
    return `<article class="milestone-row ${unlocked ? "unlocked" : ""}"><span class="milestone-level">${unlocked ? "✓" : level}</span><div><strong>Level ${level}</strong><small>${reward}</small></div><span class="milestone-state">${unlocked ? "Unlocked" : `${fmt(Math.max(0, xpToNextLevel(level) - save.xp))} XP+`}</span></article>`;
  }).join("")}</section>`;
}

function renderLeaderboard() {
  return `<section class="page-heading"><div><span class="eyebrow">Personal records</span><h1>Local leaderboard</h1><p>Best runs saved on this device. No online scores are fabricated.</p></div></section>
  <section class="leaderboard-card"><div class="leaderboard-head"><span>RANK</span><span>RUNNER</span><span>DISTANCE</span><span>DATE</span></div>
    ${save.leaderboard.length ? save.leaderboard.map((entry, index) => {
      const character = CHARACTERS.find(item => item.id === entry.character)?.name || "Rookie";
      return `<div class="leaderboard-row"><span class="rank">${String(index + 1).padStart(2, "0")}</span><span>${character}</span><strong>${fmt(entry.distance)} m</strong><small>${escapeText(entry.date || "—")}</small></div>`;
    }).join("") : `<div class="empty-state"><span>↗</span><strong>Your first record is waiting.</strong><p>Finish a run and your best distance will show up here.</p><button class="secondary-button" data-action="play">Start a run</button></div>`}
  </section><p class="fine-print">Scores are stored locally in this browser. Online leaderboards require a secure server and are not enabled.</p>`;
}

function renderSettings() {
  return `<section class="page-heading"><div><span class="eyebrow">Make it yours</span><h1>Settings</h1><p>Your progress stays on this device, with a rolling backup.</p></div></section>
  <section class="settings-card">
    <label class="setting-row"><span><strong>Sound effects</strong><small>Short arcade tones for jumps, coins, and power-ups.</small></span><input type="checkbox" data-setting="sound" ${save.settings.sound ? "checked" : ""}><i class="toggle"></i></label>
    <label class="setting-row"><span><strong>Reduced motion</strong><small>Reduce non-essential menu movement.</small></span><input type="checkbox" data-setting="reducedMotion" ${save.settings.reducedMotion ? "checked" : ""}><i class="toggle"></i></label>
    <div class="setting-row"><span><strong>Local save backup</strong><small>Each save preserves the previous version in browser storage.</small></span><span class="badge">ON DEVICE</span></div>
    <div class="setting-row danger-row"><span><strong>Reset all progress</strong><small>Keep a backup, then start over from level one.</small></span><button class="danger-button" data-action="reset">Reset save</button></div>
  </section><div class="settings-note"><strong>Privacy first.</strong> The game has no account, tracking, online leaderboard, or live ad provider configured.</div>`;
}

const PAGES = {
  home: renderHome,
  shop: renderShop,
  missions: renderMissions,
  progress: renderProgress,
  leaderboard: renderLeaderboard,
  settings: renderSettings
};

function render() {
  const title = currentPage === "home" ? "Home" :
    currentPage === "shop" ? "Runner garage" :
    currentPage === "missions" ? "Missions" :
    currentPage === "progress" ? "Progression" :
    currentPage === "leaderboard" ? "Records" : "Settings";
  app.innerHTML = `<div class="site-shell">
    <header class="topbar"><a class="brand" href="#" data-page="home" aria-label="Express Rush home"><span class="brand-icon">E<span>R</span></span><span class="brand-text"><b>EXPRESS</b><small>RUSH</small></span></a>
      <nav class="desktop-nav">${Object.entries({ home: "Home", shop: "Garage", missions: "Missions", progress: "Progress", leaderboard: "Records" }).map(([page, label]) => `<button data-page="${page}" class="${currentPage === page ? "active" : ""}">${label}</button>`).join("")}</nav>
      <div class="top-actions"><button class="wallet-chip" data-page="shop" aria-label="Coins">${fmt(save.coins)} <b>◈</b></button><button class="icon-button" data-page="settings" aria-label="Settings">⚙</button></div>
    </header>
    <main class="content" aria-label="${title}">${(PAGES[currentPage] || renderHome)()}</main>
    <nav class="mobile-nav" aria-label="Main navigation">${Object.entries({ home: "Home", shop: "Garage", missions: "Missions", progress: "Progress", leaderboard: "Records" }).map(([page, label]) => `<button data-page="${page}" class="${currentPage === page ? "active" : ""}"><span>${({ home: "⌂", shop: "◈", missions: "☷", progress: "↗", leaderboard: "≡" })[page]}</span>${label}</button>`).join("")}</nav>
    <footer class="footer"><span>EXPRESS RUSH</span><span>Run your own route.</span></footer>
  </div>`;
  initializeAdSense();
  bindSettings();
}

function bindSettings() {
  app.querySelectorAll("input[data-setting]").forEach(input => {
    input.addEventListener("change", () => {
      save.settings[input.dataset.setting] = input.checked;
      document.documentElement.classList.toggle("reduced-motion", save.settings.reducedMotion);
      persist();
      sound.play("click");
    });
  });
}

function openPage(page) {
  currentPage = PAGES[page] ? page : "home";
  modal = "";
  render();
  window.scrollTo({ top: 0, behavior: save.settings.reducedMotion ? "auto" : "smooth" });
}

async function startRun() {
  runResult = null;
  modal = "";
  overlay.classList.add("active");
  overlay.setAttribute("aria-hidden", "false");
  app.inert = true;
  document.body.classList.add("playing");
  document.querySelector('[data-control="pause"]').focus({ preventScroll: true });
  document.querySelector("#pause-screen").classList.remove("visible");
  document.querySelector("#over-screen").classList.remove("visible");
  document.querySelector("#game-loading").classList.remove("hidden");
  try {
    const runnerGame = await ensureGame();
    const scene = runnerGame.scene.getScene("RunnerScene");
    if (scene?.sys.isActive()) runnerGame.scene.stop("RunnerScene");
    runnerGame.scene.start("RunnerScene", {
      characterId: save.selectedCharacter,
      environmentId: save.selectedEnvironment,
      upgrades: save.upgrades
    });
  } catch (error) {
    console.error("Could not start Express Rush.", error);
    overlay.classList.remove("active");
    overlay.setAttribute("aria-hidden", "true");
    app.inert = false;
    document.body.classList.remove("playing");
    document.querySelector("#game-loading").classList.add("hidden");
    notify("The game could not start. Check the browser console and try again.");
  }
}

function closeRunner() {
  if (overlay.contains(document.activeElement)) document.activeElement.blur();
  overlay.classList.remove("active");
  overlay.setAttribute("aria-hidden", "true");
  app.inert = false;
  document.body.classList.remove("playing");
  if (game?.scene.isActive("RunnerScene")) game.scene.stop("RunnerScene");
  modal = "";
  render();
}

function handleRunOver(result) {
  const bonusCoins = Math.floor(result.coins * save.upgrades.coinBonus * 0.1);
  runResult = { ...result, coins: result.coins + bonusCoins, bonusCoins };
  const rewards = recordRun(save, runResult);
  persist();
  modal = "over";
  renderRunModal();
  if (save.runs > 0 && save.runs % 3 === 0) {
    showInterstitialAd("run-over");
  }
  const summary = [
    runResult.distance >= 1000 ? `${fmt(runResult.distance)}m` : `${fmt(runResult.distance)}m`,
    `${fmt(runResult.coins)} coins`,
    `+${fmt(rewards.earnedXp)} XP`
  ].join(" · ");
  notify(`Run saved: ${summary}`);
}

function renderRunModal() {
  const pause = document.querySelector("#pause-screen");
  const over = document.querySelector("#over-screen");
  pause.classList.toggle("visible", modal === "pause");
  over.classList.toggle("visible", modal === "over");
  if (modal === "over" && runResult) {
    const runXp = Math.floor(runResult.distance * 0.12 + runResult.coins * 2 + 25);
    over.querySelector("#result-distance").textContent = `${fmt(runResult.distance)} m`;
    over.querySelector("#result-coins").textContent = `+${fmt(runResult.coins)}`;
    over.querySelector("#result-xp").textContent = `+${fmt(runXp)} XP`;
    over.querySelector("#result-best").textContent = `${fmt(save.bestDistance)} m`;
    const rewardedEnabled = getAdsStatus().rewarded;
    over.querySelectorAll("[data-action^='rewarded-']").forEach(button => {
      button.disabled = !rewardedEnabled;
      button.querySelector("small").textContent = rewardedEnabled ? "Watch ad" : "Ads not configured";
      button.classList.toggle("reward-locked", !rewardedEnabled);
    });
  }
}

function attachGameEvents(runnerGame) {
  runnerGame.events.on("run:started", () => {
    document.querySelector("#game-loading").classList.add("hidden");
    document.querySelector("#pause-screen").classList.remove("visible");
    document.querySelector("#over-screen").classList.remove("visible");
    modal = "";
  });
  runnerGame.events.on("run:update", stats => {
    document.querySelector("#run-distance").textContent = `${fmt(stats.distance)} m`;
    document.querySelector("#run-coins").textContent = fmt(stats.coins);
    document.querySelector("#run-level").textContent = `LV ${save.level}`;
    const active = Object.entries(stats.powerups).filter(([, seconds]) => seconds > 0.1).map(([name]) => name);
    document.querySelector("#power-status").textContent = active.length ? active.map(name => ({
      magnet: "MAGNET", shield: "SHIELD", speed: "BOOST", double: "2× COINS", revive: "REVIVE"
    })[name]).join(" · ") : "";
  });
  runnerGame.events.on("run:over", handleRunOver);
  runnerGame.events.on("run:pause", () => { modal = "pause"; renderRunModal(); });
  runnerGame.events.on("run:resume", () => { modal = ""; renderRunModal(); });
  runnerGame.events.on("run:sound", name => sound.play(name));
  runnerGame.events.on("run:powerup", ({ power }) => notify(`${power.charAt(0).toUpperCase() + power.slice(1)} activated`));
  runnerGame.events.on("run:shield", () => notify("Shield blocked an obstacle."));
  runnerGame.events.on("run:revive", () => notify("Revive saved your run."));
}

function ensureGame() {
  if (game) return Promise.resolve(game);
  if (gameLoading) return gameLoading;
  gameLoading = Promise.all([
    import("phaser"),
    import("./game/RunnerScene.js")
  ]).then(async ([phaserModule, sceneModule]) => {
    const Phaser = phaserModule.default;
    const runnerGame = new Phaser.Game({
      type: Phaser.AUTO,
      parent: "game-root",
      width: 480,
      height: 800,
      backgroundColor: "#0a1018",
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      render: { antialias: true, pixelArt: false, powerPreference: "high-performance" },
      fps: { target: 60 },
      scene: []
    });
    await new Promise(resolve => runnerGame.events.once(Phaser.Core.Events.READY, resolve));
    runnerGame.scene.add("RunnerScene", sceneModule.default, false);
    runnerGame.registry.set("playerLevel", save.level);
    attachGameEvents(runnerGame);
    game = runnerGame;
    if (runnerGame.canvas) {
      runnerGame.canvas.setAttribute("role", "img");
      runnerGame.canvas.setAttribute("aria-label", "Express Rush runner. Dodge obstacles, collect coins, and use the on-screen controls.");
    }
    return runnerGame;
  }).catch(error => {
    gameLoading = null;
    throw error;
  });
  return gameLoading;
}

app.addEventListener("click", async event => {
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) {
    event.preventDefault();
    openPage(pageButton.dataset.page);
    return;
  }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { action, id } = button.dataset;
  sound.play("click");

  if (action === "play") {
    startRun();
  } else if (action === "claim-daily") {
    const reward = claimDailyReward(save);
    if (!reward) return;
    hasClaimedToday = true;
    persist();
    render();
    notify(`Daily reward: ${reward.coins} coins · day ${reward.streak} streak`);
  } else if (action === "claim-mission") {
    const mission = [...DAILY_MISSIONS, ...WEEKLY_MISSIONS].find(item => item.id === id);
    if (mission && claimMission(save, mission)) {
      persist();
      render();
      notify(`Mission claimed: +${mission.coins} coins and ${mission.xp} XP`);
    }
  } else if (action === "buy-character") {
    const character = CHARACTERS.find(item => item.id === id);
    if (character && save.level >= character.unlockLevel && save.coins >= character.price) {
      save.coins -= character.price;
      save.unlockedCharacters.push(character.id);
      save.selectedCharacter = character.id;
      persist();
      render();
      notify(`${character.name} joined your crew.`);
    }
  } else if (action === "select-character") {
    if (save.unlockedCharacters.includes(id)) {
      save.selectedCharacter = id;
      persist();
      render();
    }
  } else if (action === "select-environment") {
    if (save.unlockedEnvironments.includes(id)) {
      save.selectedEnvironment = id;
      persist();
      render();
    }
  } else if (action === "buy-upgrade") {
    const upgrade = UPGRADES.find(item => item.id === id);
    if (upgrade) {
      const level = save.upgrades[id];
      const price = upgrade.basePrice * (level + 1);
      if (level < upgrade.max && save.coins >= price) {
        save.coins -= price;
        save.upgrades[id] += 1;
        persist();
        render();
        notify(`${upgrade.name} upgraded to level ${level + 1}.`);
      }
    }
  } else if (action === "prestige") {
    if (unlockPrestige(save)) {
      persist();
      render();
      notify("Prestige unlocked. Your next climb begins.");
    }
  } else if (action === "resume") {
    modal = "";
    renderRunModal();
    game?.scene.getScene("RunnerScene")?.togglePause();
  } else if (action === "forfeit") {
    if (window.confirm("End this run and save the distance and coins you have collected so far?")) {
      const scene = game?.scene.getScene("RunnerScene");
      if (scene && !scene.finished) scene.finishRun();
    }
  } else if (action === "play-again") {
    startRun();
  } else if (action === "return-home") {
    closeRunner();
  } else if (action === "rewarded-revive" || action === "rewarded-double" || action === "rewarded-bonus") {
    const placement = action === "rewarded-revive" ? "revive" :
      action === "rewarded-double" ? "double-coins" : "bonus-reward";
    const result = await showRewardedAd(placement);
    if (!result.completed) {
      notify("The rewarded ad was not completed. No reward was granted.");
      return;
    }
    if (placement === "revive") {
      const scene = game?.scene.getScene("RunnerScene");
      if (scene?.reviveRun()) {
        modal = "";
        renderRunModal();
      }
    } else if (placement === "double-coins") {
      const doubledCoins = runResult?.coins || 0;
      save.coins += doubledCoins;
      persist();
      render();
      notify(`Reward granted: doubled ${doubledCoins} run coins.`);
    } else {
      save.coins += 100;
      persist();
      render();
      notify("Reward granted: 100 coins.");
    }
  } else if (action === "reset") {
    if (!window.confirm("Reset all Express Rush progress? A backup will be kept in this browser.")) return;
    const fresh = resetProgress();
    Object.keys(save).forEach(key => delete save[key]);
    Object.assign(save, fresh);
    hasClaimedToday = false;
    persist();
    render();
    notify("Progress reset. Your previous save is backed up.");
  }
});

document.querySelector("#runner-overlay").addEventListener("click", event => {
  const control = event.target.closest("[data-control]");
  if (control) {
    const scene = game?.scene.getScene("RunnerScene");
    const controls = { left: "moveLeft", right: "moveRight", jump: "jump", slide: "slide", pause: "togglePause" };
    scene?.[controls[control.dataset.control]]?.();
  }
  if (event.target.closest("[data-action='resume']")) {
    modal = "";
    renderRunModal();
    game?.scene.getScene("RunnerScene")?.togglePause();
  } else if (event.target.closest("[data-action='forfeit']")) {
    if (window.confirm("End this run and save the distance and coins you have collected so far?")) {
      game?.scene.getScene("RunnerScene")?.finishRun();
    }
  } else if (event.target.closest("[data-action='play-again']")) {
    startRun();
  } else if (event.target.closest("[data-action='return-home']")) {
    closeRunner();
  } else if (event.target.closest("[data-action='rewarded-revive'], [data-action='rewarded-double'], [data-action='rewarded-bonus']")) {
    notify("The rewarded ad was not completed. No reward was granted.");
  }
});

overlay.innerHTML = `<div class="run-topbar"><div class="run-brand"><span class="brand-icon">E<span>R</span></span><div><b>EXPRESS RUSH</b><small id="run-level">LV ${save.level}</small></div></div>
  <div class="run-stats"><div><small>DISTANCE</small><strong id="run-distance">0 m</strong></div><div><small>COINS</small><strong>◈ <span id="run-coins">0</span></strong></div></div>
  <button class="icon-button pause-button" data-control="pause" aria-label="Pause">Ⅱ</button></div>
  <div id="game-root"></div><div id="game-loading" class="game-loading"><i></i><span>LOADING YOUR ROUTE</span></div><div id="power-status" class="power-status"></div>
  <div class="run-controls"><button data-control="left" aria-label="Move left">←</button><button data-control="jump" aria-label="Jump">↑<small>JUMP</small></button><button data-control="slide" aria-label="Slide">↓<small>SLIDE</small></button><button data-control="right" aria-label="Move right">→</button></div>
  <section id="pause-screen" class="game-modal"><div class="game-modal-card"><span class="eyebrow">Take a breather</span><h2>Run paused</h2><p>Your distance and collected coins are waiting.</p><button class="primary-button full-button" data-action="resume">Back to the run</button><button class="text-button" data-action="forfeit">End this run</button></div></section>
  <section id="over-screen" class="game-modal"><div class="game-modal-card result-card"><span class="eyebrow">End of the line</span><h2>Nice run!</h2><div class="result-grid"><div><small>DISTANCE</small><strong id="result-distance">0 m</strong></div><div><small>COINS EARNED</small><strong id="result-coins">+0</strong></div><div><small>XP EARNED</small><strong id="result-xp">+0 XP</strong></div><div><small>PERSONAL BEST</small><strong id="result-best">0 m</strong></div></div>
  <button class="primary-button full-button" data-action="play-again">Run it back <span>→</span></button>
  <div class="reward-actions"><button class="reward-locked" data-action="rewarded-revive" disabled>▶ Revive with ad <small>Ads not configured</small></button><button class="reward-locked" data-action="rewarded-double" disabled>◈ Double coins <small>Ads not configured</small></button><button class="reward-locked" data-action="rewarded-bonus" disabled>✦ Bonus reward <small>Ads not configured</small></button></div>
  <button class="text-button" data-action="return-home">Return to menu</button></div></section>`;

document.querySelectorAll(".run-controls button").forEach(button => {
  button.addEventListener("pointerdown", event => event.preventDefault());
});
document.documentElement.classList.toggle("reduced-motion", save.settings.reducedMotion);
render();
