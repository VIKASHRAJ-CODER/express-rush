import Phaser from "phaser";
import { ENVIRONMENTS } from "../state/progression.js";

const WIDTH = 480;
const HEIGHT = 800;
const LANE_X = [116, 240, 364];
const PLAYER_Y = 636;
const POWERUPS = ["magnet", "shield", "speed", "double", "revive"];

const CHARACTER_COLORS = {
  runner: 0xb8ff65,
  pixel: 0x62d8ff,
  blaze: 0xff785e,
  luna: 0xba9cff,
  volt: 0xffe46c,
  moss: 0x75e69a,
  frost: 0x90d8ff,
  nova: 0xff8ed2,
  echo: 0x92a7ff,
  comet: 0xffc978
};

const POWERUP_COLORS = {
  magnet: 0xff78d3,
  shield: 0x72e7ff,
  speed: 0xffbb60,
  double: 0xaaff71,
  revive: 0xff8d75
};

const HAZARD_COLORS = {
  city: 0xff607d,
  desert: 0xffa45f,
  snow: 0x7adff0,
  neon: 0xff63cf,
  space: 0xa39aff
};

export default class RunnerScene extends Phaser.Scene {
  constructor() {
    super("RunnerScene");
    this.onSwipeStart = pointer => { this.swipeStart = { x: pointer.x, y: pointer.y }; };
    this.onSwipeEnd = pointer => this.handleSwipe(pointer);
    this.onWindowKeyDown = event => this.handleKeyDown(event);
  }

  init(data) {
    this.characterId = data.characterId || "runner";
    this.environmentId = data.environmentId || "city";
    this.upgrades = data.upgrades || { magnet: 0, shield: 0, coinBonus: 0 };
  }

  create() {
    this.g = this.add.graphics();
    this.resetRun();
    window.removeEventListener("keydown", this.onWindowKeyDown);
    window.addEventListener("keydown", this.onWindowKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener("keydown", this.onWindowKeyDown);
    });
    this.input.on("pointerdown", this.onSwipeStart);
    this.input.on("pointerup", this.onSwipeEnd);
    this.scale.off("resize", this.draw, this);
    this.scale.on("resize", this.draw, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", this.draw, this);
    });
    this.game.events.emit("run:started", { scene: this });
    this.draw();
  }

  resetRun() {
    this.running = true;
    this.finished = false;
    this.distance = 0;
    this.coins = 0;
    this.powerupsCollected = 0;
    this.lane = 1;
    this.playerX = LANE_X[this.lane];
    this.jumpTime = 0;
    this.slideTime = 0;
    this.elapsed = 0;
    this.spawned = [];
    this.nextSpawnDistance = 180;
    this.lastHudEmit = 0;
    this.active = { magnet: 0, shield: 0, speed: 0, double: 0 };
    this.flash = 0;
    this.backgroundOffset = 0;
    this.runSpeed = 300;
  }

  moveLeft() {
    if (!this.running || this.finished) return;
    this.lane = Math.max(0, this.lane - 1);
  }

  moveRight() {
    if (!this.running || this.finished) return;
    this.lane = Math.min(2, this.lane + 1);
  }

  jump() {
    if (!this.running || this.finished || this.jumpTime > 0 || this.slideTime > 0) return;
    this.jumpTime = 0.78;
    this.game.events.emit("run:sound", "jump");
  }

  slide() {
    if (!this.running || this.finished || this.slideTime > 0 || this.jumpTime > 0) return;
    this.slideTime = 0.72;
  }

  togglePause() {
    if (this.finished) return;
    this.running = !this.running;
    this.game.events.emit(this.running ? "run:resume" : "run:pause");
  }

  handleKeyDown(event) {
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(key)) event.preventDefault();
    if (event.repeat) return;
    if (key === "arrowleft" || key === "a") this.moveLeft();
    else if (key === "arrowright" || key === "d") this.moveRight();
    else if (key === "arrowup" || key === " " || key === "w") this.jump();
    else if (key === "arrowdown" || key === "s") this.slide();
    else if (key === "escape" || key === "p") this.togglePause();
  }

  handleSwipe(pointer) {
    if (!this.swipeStart || !this.running || this.finished) return;
    const dx = pointer.x - this.swipeStart.x;
    const dy = pointer.y - this.swipeStart.y;
    this.swipeStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) this.moveLeft();
      else this.moveRight();
    } else if (dy < 0) {
      this.jump();
    } else {
      this.slide();
    }
  }

  update(_time, delta) {
    if (!this.running || this.finished) return;
    const dt = Math.min(delta / 1000, 0.04);
    this.elapsed += dt;
    const level = Math.max(1, this.game.registry.get("playerLevel") || 1);
    this.runSpeed = 300 + Math.min(180, level * 4 + this.distance * 0.022);
    if (this.active.speed > 0) this.runSpeed *= 1.28;
    this.distance += this.runSpeed * dt / 10;
    this.backgroundOffset = (this.backgroundOffset + this.runSpeed * dt * 0.38) % 120;
    this.playerX += (LANE_X[this.lane] - this.playerX) * Math.min(1, dt * 15);
    this.jumpTime = Math.max(0, this.jumpTime - dt);
    this.slideTime = Math.max(0, this.slideTime - dt);
    this.flash = Math.max(0, this.flash - dt);
    for (const powerup of POWERUPS) this.active[powerup] = Math.max(0, this.active[powerup] - dt);

    while (this.distance >= this.nextSpawnDistance) {
      this.spawnPattern();
      this.nextSpawnDistance += Math.max(145, 245 - Math.min(75, this.distance * 0.012)) + Math.random() * 65;
    }

    const worldStep = this.runSpeed * dt;
    for (let index = this.spawned.length - 1; index >= 0; index -= 1) {
      const item = this.spawned[index];
      item.y += worldStep;
      const nearPlayer = Math.abs(item.y - PLAYER_Y) < 33;
      const magnetReach = item.kind === "coin" && this.active.magnet > 0 &&
        Math.abs(item.y - PLAYER_Y) < 155 + this.upgrades.magnet * 16;
      const sameLane = Math.abs(this.playerX - LANE_X[item.lane]) < 48;
      if (!item.collected && ((nearPlayer && sameLane) || magnetReach)) {
        this.resolveCollision(item);
      }
      if (item.y > HEIGHT + 70 || item.collected) this.spawned.splice(index, 1);
    }

    if (this.elapsed - this.lastHudEmit > 0.16) {
      this.lastHudEmit = this.elapsed;
      this.game.events.emit("run:update", {
        distance: Math.floor(this.distance),
        coins: this.coins,
        speed: Math.floor(this.runSpeed),
        powerups: this.active
      });
    }
    this.draw();
  }

  spawnPattern() {
    const lane = Phaser.Math.Between(0, 2);
    const canSpawnPowerup = Math.floor(this.distance) > 400 && Math.floor(this.distance) % 950 < 260;
    const roll = Math.random();
    if (canSpawnPowerup && roll < 0.22) {
      this.spawned.push({ kind: "powerup", power: Phaser.Utils.Array.GetRandom(POWERUPS), lane, y: -30, collected: false });
      return;
    }
    if (roll < 0.48) {
      for (let coin = 0; coin < 4; coin += 1) {
        this.spawned.push({ kind: "coin", lane, y: -30 - coin * 48, collected: false });
      }
      return;
    }
    const kind = Phaser.Utils.Array.GetRandom(["low", "high", "barrier"]);
    this.spawned.push({ kind, lane, y: -40, collected: false });
    if (Math.random() < 0.2) {
      const secondLane = (lane + Phaser.Math.Between(1, 2)) % 3;
      const secondKind = Phaser.Utils.Array.GetRandom(["low", "high", "barrier"]);
      this.spawned.push({ kind: secondKind, lane: secondLane, y: -40 - Phaser.Math.Between(25, 65), collected: false });
    }
  }

  resolveCollision(item) {
    if (item.kind === "coin") {
      item.collected = true;
      const amount = this.active.double > 0 ? 2 : 1;
      this.coins += amount;
      this.game.events.emit("run:sound", "coin");
      this.game.events.emit("run:coin", { coins: this.coins });
      return;
    }
    if (item.kind === "powerup") {
      item.collected = true;
      this.activatePowerup(item.power);
      return;
    }

    const safeMove = item.kind === "low" && this.jumpTime > 0.08 ||
      item.kind === "high" && this.slideTime > 0.08;
    if (safeMove) {
      item.collected = true;
      this.game.events.emit("run:dodge");
      return;
    }
    if (this.active.revive > 0) {
      item.collected = true;
      this.active.revive = 0;
      this.lane = (this.lane + 1) % LANE_X.length;
      this.playerX = LANE_X[this.lane];
      this.flash = 0.4;
      this.game.events.emit("run:revive");
      return;
    }
    if (this.active.shield > 0) {
      item.collected = true;
      this.active.shield = 0;
      this.flash = 0.3;
      this.game.events.emit("run:shield");
      return;
    }
    this.finishRun();
  }

  activatePowerup(power) {
    this.powerupsCollected += 1;
    if (power === "shield") {
      this.active.shield = 7 + this.upgrades.shield * 1.1;
    } else {
      const base = { magnet: 8, speed: 5, double: 8, revive: 7 }[power];
      const upgradeBonus = power === "magnet" ? this.upgrades.magnet * 1.2 :
        power === "shield" ? this.upgrades.shield * 1.1 : 0;
      this.active[power] = base + upgradeBonus;
    }
    this.flash = 0.18;
    this.game.events.emit("run:sound", "powerup");
    this.game.events.emit("run:powerup", { power, count: this.powerupsCollected });

    if (power === "magnet") {
      for (const item of this.spawned) {
        if (item.kind === "coin" && item.y > PLAYER_Y - 170 && item.y < PLAYER_Y + 45) {
          item.collected = true;
          this.coins += this.active.double > 0 ? 2 : 1;
        }
      }
    }
  }

  finishRun() {
    if (this.finished) return;
    this.finished = true;
    this.running = false;
    this.game.events.emit("run:sound", "crash");
    this.game.events.emit("run:over", {
      distance: Math.floor(this.distance),
      coins: this.coins,
      powerups: this.powerupsCollected,
      characterId: this.characterId
    });
  }

  reviveRun() {
    if (!this.finished) return false;
    this.finished = false;
    this.running = true;
    this.active.revive = 7;
    this.game.events.emit("run:revive");
    this.game.events.emit("run:started");
    return true;
  }

  activateDoubleCoins() {
    if (this.finished) return false;
    this.active.double = 20;
    return true;
  }

  draw() {
    if (!this.g) return;
    const width = this.scale.width || WIDTH;
    const height = this.scale.height || HEIGHT;
    const env = ENVIRONMENTS.find(item => item.id === this.environmentId) || ENVIRONMENTS[0];
    const [backgroundColor, accentColor] = env.colors;
    const bg = Phaser.Display.Color.HexStringToColor(backgroundColor).color;
    const accent = Phaser.Display.Color.HexStringToColor(accentColor).color;
    this.hazardColor = HAZARD_COLORS[this.environmentId] || HAZARD_COLORS.city;
    this.g.clear();
    this.g.fillStyle(0x0a1018, 1);
    this.g.fillRect(0, 0, width, height);
    this.g.fillStyle(bg, 1);
    this.g.fillRect(width * 0.06, 0, width * 0.88, height);

    for (let index = 0; index < 19; index += 1) {
      const x = ((index * 97 + 31) % width);
      const y = ((index * 143 + this.backgroundOffset * (index % 2 ? 1 : 0.45)) % height);
      this.g.fillStyle(accent, 0.1 + (index % 3) * 0.05);
      this.g.fillCircle(x, y, index % 4 === 0 ? 2 : 1);
    }

    this.g.lineStyle(2, accent, 0.38);
    this.g.lineBetween(width * 0.06, 0, width * 0.06, height);
    this.g.lineBetween(width * 0.94, 0, width * 0.94, height);
    this.g.lineStyle(1, accent, 0.2);
    this.g.lineBetween(width * 0.34, 0, width * 0.34, height);
    this.g.lineBetween(width * 0.66, 0, width * 0.66, height);

    for (let index = 0; index < 10; index += 1) {
      const y = (index * 104 + this.backgroundOffset) % height;
      this.g.lineStyle(index % 3 === 0 ? 2 : 1, accent, 0.08);
      this.g.lineBetween(width * 0.08, y, width * 0.92, y);
    }

    for (const item of this.spawned) this.drawItem(item, width);
    this.drawRunner(width, height, accent);
    this.g.fillStyle(0xffffff, this.flash > 0 ? Math.min(0.13, this.flash * 0.4) : 0);
    this.g.fillRect(0, 0, width, height);
  }

  drawItem(item, width) {
    const x = LANE_X[item.lane] / WIDTH * width;
    if (item.kind === "coin") {
      this.g.fillStyle(0xffdf62, 0.2);
      this.g.fillCircle(x, item.y, 19);
      this.g.fillStyle(0xffdb55, 1);
      this.g.fillCircle(x, item.y, 12);
      this.g.fillStyle(0xfff3b4, 1);
      this.g.fillCircle(x - 3, item.y - 4, 3);
      return;
    }
    if (item.kind === "powerup") {
      const color = POWERUP_COLORS[item.power];
      this.g.fillStyle(color, 0.18);
      this.g.fillCircle(x, item.y, 25);
      this.g.fillStyle(color, 1);
      this.g.fillRoundedRect(x - 14, item.y - 14, 28, 28, 9);
      this.g.fillStyle(0x101820, 1);
      this.g.fillCircle(x, item.y, 5);
      this.g.fillStyle(0xffffff, 0.95);
      this.g.fillCircle(x - 5, item.y - 6, 3);
      return;
    }

    this.g.fillStyle(this.hazardColor, 0.22);
    if (item.kind === "low") {
      this.g.fillRoundedRect(x - 31, item.y - 15, 62, 30, 8);
      this.g.fillStyle(this.hazardColor, 1);
      this.g.fillRoundedRect(x - 27, item.y - 11, 54, 22, 6);
      this.g.fillStyle(0xffcad4, 1);
      this.g.fillRect(x - 17, item.y - 2, 34, 4);
    } else if (item.kind === "high") {
      this.g.fillRoundedRect(x - 33, item.y - 23, 66, 46, 8);
      this.g.fillStyle(this.hazardColor, 1);
      this.g.fillRoundedRect(x - 29, item.y - 19, 58, 38, 6);
      this.g.fillStyle(0xffdfad, 0.9);
      this.g.fillRect(x - 20, item.y - 11, 40, 4);
    } else {
      this.g.fillRoundedRect(x - 32, item.y - 33, 64, 66, 9);
      this.g.fillStyle(this.hazardColor, 1);
      this.g.fillRoundedRect(x - 27, item.y - 29, 54, 58, 7);
      this.g.fillStyle(0xffcad4, 1);
      this.g.fillRect(x - 17, item.y - 17, 34, 4);
      this.g.fillRect(x - 17, item.y - 7, 34, 4);
    }
  }

  drawRunner(width, height, accent) {
    const scaleX = width / WIDTH;
    const scaleY = height / HEIGHT;
    const x = this.playerX * scaleX;
    const lift = this.jumpTime > 0 ? Math.sin((this.jumpTime / 0.78) * Math.PI) * 105 * scaleY : 0;
    const y = PLAYER_Y * scaleY - lift;
    const slide = this.slideTime > 0;
    const color = CHARACTER_COLORS[this.characterId] || CHARACTER_COLORS.runner;
    const bodyWidth = slide ? 62 : 42;
    const bodyHeight = slide ? 23 : 55;
    const bodyY = slide ? y + 9 : y - 15;

    this.g.fillStyle(color, 0.19);
    this.g.fillCircle(x, bodyY, 43);
    if (this.active.shield > 0 || this.active.revive > 0) {
      this.g.lineStyle(3, 0x75eaff, 0.72);
      this.g.strokeCircle(x, bodyY, 35);
    }
    this.g.fillStyle(color, 1);
    this.g.fillRoundedRect(x - bodyWidth / 2, bodyY - bodyHeight / 2, bodyWidth, bodyHeight, slide ? 12 : 17);
    this.g.fillStyle(0x17232c, 1);
    this.g.fillRoundedRect(x - bodyWidth / 2 + 8, bodyY - bodyHeight / 2 + 8, bodyWidth - 16, Math.max(5, bodyHeight * 0.24), 5);
    this.g.fillStyle(0xf6f7e9, 0.92);
    this.g.fillCircle(x + 7, bodyY - bodyHeight / 2 + 8, 3);

    this.g.fillStyle(accent, 0.7);
    this.g.fillRoundedRect(x - 24, y + 31, 16, 5, 3);
    this.g.fillRoundedRect(x + 8, y + 31, 16, 5, 3);
    if (this.active.speed > 0) {
      this.g.fillStyle(0xffbd66, 0.8);
      this.g.fillTriangle(x - 10, y + 35, x, y + 57, x + 8, y + 35);
    }
  }
}
