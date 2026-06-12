import Phaser from "phaser";
import { CONFIG } from "../config";
import { Ally } from "../entities/Ally";
import { Bullet } from "../entities/Bullet";
import { Enemy, type EnemyVariant } from "../entities/Enemy";
import { Gate, type GateDefinition, type GateEffect } from "../entities/Gate";
import { Pickup, type PickupType } from "../entities/Pickup";
import { Player } from "../entities/Player";
import { GameState } from "../state/GameState";
import type { HudData } from "./UIScene";

const GOOD_GATES: GateDefinition[] = [
  { effect: "allies", label: "+3\nALLIES", good: true },
  { effect: "fireRate", label: "x2\nFIRE RATE", good: true },
  { effect: "damage", label: "+5\nDAMAGE", good: true },
  { effect: "tripleShot", label: "TRIPLE\nSHOT", good: true },
  { effect: "heal", label: "HEAL\n+20", good: true },
  { effect: "shield", label: "SHIELD\n5 sec", good: true },
];

const BAD_GATES: GateDefinition[] = [
  { effect: "loseAllies", label: "-2\nALLIES", good: false },
  { effect: "slowFire", label: "SLOW\nFIRE", good: false },
];

interface TemporaryBuffs {
  rapidFireUntil: number;
  damageUntil: number;
  magnetUntil: number;
}

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private allies: Ally[] = [];
  private bullets!: Phaser.Physics.Arcade.Group;
  private enemies!: Phaser.Physics.Arcade.Group;
  private pickups!: Phaser.Physics.Arcade.Group;
  private gates!: Phaser.Physics.Arcade.Group;
  private allyColliders: Phaser.Physics.Arcade.Collider[] = [];
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;

  private targetX = CONFIG.width / 2;
  private dragPreviousX: number | null = null;
  private hp = 1;
  private maxHp = 1;
  private damage = 1;
  private fireRate = 1;
  private fireRateMultiplier = 1;
  private bulletCount = 1;
  private shieldUntil = 0;
  private temporaryBuffs: TemporaryBuffs = {
    rapidFireUntil: 0,
    damageUntil: 0,
    magnetUntil: 0,
  };

  private stageStartedAt = 0;
  private nextEnemySpawnAt = 0;
  private nextGateSpawnAt = 0;
  private nextRushAt = 0;
  private nextBossSummonAt = 0;
  private nextFireAt = 0;
  private currentUpdateTime = 0;
  private timersInitialized = false;
  private lastPlayerHitAt = -Infinity;
  private pairCounter = 0;
  private boss: Enemy | null = null;
  private bossSpawned = false;
  private runEnded = false;

  constructor() {
    super("GameScene");
  }

  create(): void {
    this.createRuntimeTextures();
    this.createBackground();
    this.resetRunStats();
    this.createPools();

    this.player = new Player(this, CONFIG.width / 2, CONFIG.player.y);
    this.targetX = this.player.x;
    this.createAllies(GameState.getStartAllies());
    this.configureInput();
    this.configureCollisions();

    this.scene.launch("UIScene");
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scene.stop("UIScene");
    });

    this.popup(CONFIG.width / 2, 390, `STAGE ${GameState.stage}`, "#ffffff", 32);
  }

  update(time: number, delta: number): void {
    if (this.runEnded) return;
    this.currentUpdateTime = time;

    if (!this.timersInitialized) {
      this.timersInitialized = true;
      this.stageStartedAt = time;
      this.nextEnemySpawnAt = time + 700;
      this.nextGateSpawnAt = time + CONFIG.gates.firstSpawnSeconds * 1000;
      this.nextRushAt = time + CONFIG.enemies.rush.intervalMs;
      this.nextFireAt = time + 250;
    }

    const elapsedSeconds = (time - this.stageStartedAt) / 1000;
    this.updateMovement(delta);
    this.updateAllies(delta);
    this.updateEnemies(time);
    this.updatePickups(time);
    this.cleanupOffscreenObjects();

    if (!this.bossSpawned) {
      if (time >= this.nextEnemySpawnAt) {
        this.spawnEnemyGroup(elapsedSeconds);
        const progress = Phaser.Math.Clamp(elapsedSeconds / CONFIG.stage.durationSeconds, 0, 1);
        this.nextEnemySpawnAt = time + Phaser.Math.Linear(
          CONFIG.enemies.spawnIntervalStartMs,
          CONFIG.enemies.spawnIntervalEndMs,
          progress,
        );
      }
      if (time >= this.nextGateSpawnAt) {
        this.spawnGatePair();
        this.nextGateSpawnAt = time + CONFIG.gates.intervalSeconds * 1000;
      }
      if (elapsedSeconds >= CONFIG.stage.durationSeconds) {
        this.spawnBoss(time);
      } else if (time >= this.nextRushAt) {
        this.spawnRush();
        this.nextRushAt = time + CONFIG.enemies.rush.intervalMs;
      }
    } else if (this.boss?.active && time >= this.nextBossSummonAt) {
      this.summonBossMinions();
      this.nextBossSummonAt = time + CONFIG.boss.summonIntervalMs;
    }

    if (time >= this.nextFireAt) {
      this.fireVolley(time);
    }

    this.emitHud(time, elapsedSeconds);
  }

  private resetRunStats(): void {
    this.allies = [];
    this.maxHp = GameState.getMaxHp();
    this.hp = this.maxHp;
    this.damage = GameState.getBaseDamage();
    this.fireRate = GameState.getBaseFireRate();
    this.fireRateMultiplier = 1;
    this.bulletCount = 1;
    this.shieldUntil = 0;
    this.temporaryBuffs = { rapidFireUntil: 0, damageUntil: 0, magnetUntil: 0 };
    this.boss = null;
    this.bossSpawned = false;
    this.runEnded = false;
    this.timersInitialized = false;
    this.lastPlayerHitAt = -Infinity;
    this.currentUpdateTime = 0;
  }

  private createPools(): void {
    this.bullets = this.physics.add.group({
      classType: Bullet,
      maxSize: CONFIG.bullets.poolSize,
      runChildUpdate: false,
    });
    this.enemies = this.physics.add.group({
      classType: Enemy,
      maxSize: CONFIG.enemies.poolSize,
      runChildUpdate: false,
    });
    this.pickups = this.physics.add.group({
      classType: Pickup,
      maxSize: CONFIG.enemies.poolSize * 2,
      runChildUpdate: false,
    });
    this.gates = this.physics.add.group();
  }

  private configureInput(): void {
    if (!this.input.keyboard) {
      throw new Error("Keyboard input is unavailable.");
    }
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);

    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      this.dragPreviousX = pointer.x;
    });
    this.input.on("pointerup", () => {
      this.dragPreviousX = null;
    });
    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (pointer.isDown) {
        if (this.dragPreviousX !== null) {
          this.targetX += pointer.x - this.dragPreviousX;
        }
        this.dragPreviousX = pointer.x;
      } else {
        this.targetX = pointer.x;
      }
      this.targetX = Phaser.Math.Clamp(this.targetX, 32, CONFIG.width - 32);
    });
  }

  private configureCollisions(): void {
    this.physics.add.overlap(this.bullets, this.enemies, (bulletObject, enemyObject) => {
      const bullet = bulletObject as Bullet;
      const enemy = enemyObject as Enemy;
      if (!bullet.active || !enemy.active) return;
      bullet.deactivate();
      this.hitEnemy(enemy, bullet.damage);
    });

    this.physics.add.overlap(this.player, this.enemies, (_playerObject, enemyObject) => {
      this.enemyContact(enemyObject as Enemy);
    });
    this.physics.add.overlap(this.player, this.pickups, (_playerObject, pickupObject) => {
      this.collectPickup(pickupObject as Pickup);
    });
    this.physics.add.overlap(this.player, this.gates, (_playerObject, gateObject) => {
      this.chooseGate(gateObject as Gate);
    });
  }

  private rebuildAllyCollision(): void {
    this.allyColliders.forEach((collider) => collider.destroy());
    this.allyColliders = [];
    this.allies.forEach((ally) => {
      const collider = this.physics.add.overlap(ally, this.enemies, (_allyObject, enemyObject) => {
        if (!(enemyObject instanceof Enemy)) return;
        this.enemyContact(enemyObject);
      });
      this.allyColliders.push(collider);
    });
  }

  private updateMovement(delta: number): void {
    const keyboardDirection =
      (this.cursors.left.isDown || this.keyA.isDown ? -1 : 0) +
      (this.cursors.right.isDown || this.keyD.isDown ? 1 : 0);
    if (keyboardDirection !== 0) {
      this.targetX += keyboardDirection * CONFIG.player.moveSpeed * (delta / 1000);
    }
    this.targetX = Phaser.Math.Clamp(this.targetX, 34, CONFIG.width - 34);
    this.player.x = Phaser.Math.Linear(this.player.x, this.targetX, Math.min(1, delta * 0.018));
    this.player.y = CONFIG.player.y;
    this.player.body?.updateFromGameObject();
    this.player.syncAura();
  }

  private updateAllies(delta: number): void {
    this.allies.forEach((ally, index) => {
      const side = index % 2 === 0 ? -1 : 1;
      const row = Math.floor(index / 2) + 1;
      const desiredX = Phaser.Math.Clamp(
        this.player.x + side * CONFIG.allies.horizontalSpacing * Math.ceil(row / 2),
        24,
        CONFIG.width - 24,
      );
      const desiredY = this.player.y - row * CONFIG.allies.verticalSpacing;
      const blend = Math.min(1, (CONFIG.allies.followSpeed * delta) / 1000);
      ally.x = Phaser.Math.Linear(ally.x, desiredX, blend);
      ally.y = Phaser.Math.Linear(ally.y, desiredY, blend);
      ally.body?.updateFromGameObject();
    });
  }

  private updateEnemies(time: number): void {
    this.enemies.getChildren().forEach((child) => {
      const enemy = child as Enemy;
      if (!enemy.active) return;
      const body = enemy.body as Phaser.Physics.Arcade.Body;

      if (enemy.isBoss) {
        const hpRatio = enemy.hp / enemy.maxHp;
        enemy.enraged = hpRatio <= CONFIG.boss.enrageHpRatio;
        const descentMultiplier = enemy.enraged ? CONFIG.boss.enrageSpeedMultiplier : 1;
        const horizontalDifference = this.player.x - enemy.x;
        const reachedBattleLine = enemy.y >= CONFIG.boss.maxY;
        if (reachedBattleLine) {
          enemy.y = CONFIG.boss.maxY;
          body.updateFromGameObject();
        }
        body.setVelocity(
          Phaser.Math.Clamp(horizontalDifference * 0.45, -CONFIG.boss.horizontalSpeed, CONFIG.boss.horizontalSpeed),
          reachedBattleLine ? 0 : CONFIG.boss.descentSpeed * descentMultiplier,
        );
        if (enemy.enraged) {
          const pulse = (Math.sin(time * 0.018) + 1) / 2;
          enemy.setTint(0xffffff, 0xff4a4a, 0xff4a4a, pulse > 0.45 ? 0xff3030 : 0xff7272);
        } else {
          enemy.clearTint();
        }
      } else {
        const difference = this.player.x - enemy.x;
        body.setVelocityX(Phaser.Math.Clamp(difference * 0.08, -42, 42));
        body.setVelocityY(enemy.moveSpeed);
      }
    });
  }

  private updatePickups(time: number): void {
    if (time < this.temporaryBuffs.magnetUntil) {
      this.pickups.getChildren().forEach((child) => {
        const pickup = child as Pickup;
        if (!pickup.active) return;
        const distance = Phaser.Math.Distance.Between(pickup.x, pickup.y, this.player.x, this.player.y);
        if (distance <= CONFIG.pickups.magnetRadius) {
          this.physics.moveToObject(pickup, this.player, CONFIG.pickups.magnetSpeed);
        }
      });
    }
  }

  private cleanupOffscreenObjects(): void {
    this.bullets.getChildren().forEach((child) => {
      const bullet = child as Bullet;
      if (bullet.active && bullet.y < -30) bullet.deactivate();
    });
    this.enemies.getChildren().forEach((child) => {
      const enemy = child as Enemy;
      if (!enemy.active || enemy.isBoss) return;
      if (enemy.y > CONFIG.height + 45) {
        enemy.deactivate();
        this.damagePlayer(enemy.contactDamage);
      }
    });
    this.pickups.getChildren().forEach((child) => {
      const pickup = child as Pickup;
      if (pickup.active && pickup.y > CONFIG.height + 30) pickup.deactivate();
    });
    this.gates.getChildren().forEach((child) => {
      const gate = child as Gate;
      if (gate.active && gate.y > CONFIG.height + 90) {
        this.gates.remove(gate, true, true);
      }
    });
  }

  private fireVolley(time: number): void {
    const rapidMultiplier =
      time < this.temporaryBuffs.rapidFireUntil ? CONFIG.pickups.rapidFireMultiplier : 1;
    const effectiveRate = this.fireRate * this.fireRateMultiplier * rapidMultiplier;
    this.nextFireAt = time + 1000 / effectiveRate;

    const damageMultiplier =
      time < this.temporaryBuffs.damageUntil ? CONFIG.pickups.damageBoostMultiplier : 1;
    const tier = this.getWeaponTier();
    this.player.setAuraVisible(tier >= 4);
    this.fireFrom(this.player.x + 8, this.player.y - 31, this.damage * damageMultiplier, tier, false);
    this.showMuzzleFlash(this.player.x + 8, this.player.y - 34, tier, false);
    this.allies.forEach((ally) => {
      this.fireFrom(
        ally.x + 6,
        ally.y - 23,
        this.damage * damageMultiplier * CONFIG.bullets.allyDamageMultiplier,
        tier,
        true,
      );
      this.showMuzzleFlash(ally.x + 6, ally.y - 25, tier, true);
    });
  }

  private fireFrom(x: number, y: number, damage: number, tier: number, ally: boolean): void {
    const speed = GameState.getBulletSpeed();
    const velocities =
      this.bulletCount >= 3
        ? [-CONFIG.bullets.spreadVelocity, 0, CONFIG.bullets.spreadVelocity]
        : [0];
    velocities.forEach((velocityX) => {
      const bullet = this.bullets.get(x, y, "bullet-tier-1") as Bullet | null;
      if (!bullet) return;
      const baseScale = CONFIG.gearTiers.bulletScales[tier - 1];
      const scale = baseScale * (ally ? CONFIG.gearTiers.allyBulletScale : 1);
      bullet.fire(x, y, velocityX, speed, damage, tier, scale);
      this.createBulletTrail(x, y, tier, scale);
    });
  }

  private spawnEnemyGroup(elapsedSeconds: number): void {
    const progress = Phaser.Math.Clamp(elapsedSeconds / CONFIG.stage.durationSeconds, 0, 1);
    const stageCountAdd = Math.min(
      CONFIG.enemies.stageCountAddCap,
      (GameState.stage - 1) * CONFIG.enemies.stageCountAdd,
    );
    const minimum = Math.round(Phaser.Math.Linear(
      CONFIG.enemies.groupSizeStart.min,
      CONFIG.enemies.groupSizeEnd.min,
      progress,
    )) + stageCountAdd;
    const maximum = Math.round(Phaser.Math.Linear(
      CONFIG.enemies.groupSizeStart.max,
      CONFIG.enemies.groupSizeEnd.max,
      progress,
    )) + stageCountAdd;
    const groupSize = Phaser.Math.Between(
      minimum,
      Math.max(minimum, maximum),
    );

    for (let index = 0; index < groupSize; index += 1) {
      const x = Phaser.Math.Between(35, CONFIG.width - 35);
      const y = -40 - index * Phaser.Math.Between(30, 65);
      this.spawnEnemy(x, y, this.pickEnemyVariant(progress));
    }
  }

  private spawnBoss(time: number): void {
    this.bossSpawned = true;
    this.gates.getChildren().forEach((child) => {
      this.gates.remove(child, true, true);
    });
    const boss = this.enemies.get(CONFIG.width / 2, -110, "boss") as Enemy | null;
    if (!boss) return;
    const hp = CONFIG.boss.baseHp * CONFIG.enemies.stageHpMultiplier ** (GameState.stage - 1);
    boss.spawn(CONFIG.width / 2, -110, {
      variant: "normal",
      hp,
      speed: CONFIG.boss.descentSpeed,
      contactDamage: CONFIG.boss.contactDamage,
      coinMultiplier: 1,
      sizeMultiplier: 1.08,
      boss: true,
    });
    this.boss = boss;
    this.nextBossSummonAt = time + CONFIG.boss.summonIntervalMs;
    this.showBossWarning();
  }

  private spawnEnemy(x: number, y: number, variant: EnemyVariant): Enemy | null {
    const enemy = this.enemies.get(x, y, `enemy-${variant}`) as Enemy | null;
    if (!enemy) return null;

    const definition = CONFIG.enemies.variants[variant];
    const stageHpScale = CONFIG.enemies.stageHpMultiplier ** (GameState.stage - 1);
    const stageSpeedScale = Math.min(
      CONFIG.enemies.stageSpeedMultiplierCap,
      CONFIG.enemies.stageSpeedMultiplier ** (GameState.stage - 1),
    );
    const speedJitter = Phaser.Math.FloatBetween(0.9, 1.1);
    enemy.spawn(x, y, {
      variant,
      hp: CONFIG.enemies.baseHp * stageHpScale * definition.hpMultiplier,
      speed: CONFIG.enemies.baseSpeed * stageSpeedScale * definition.speedMultiplier * speedJitter,
      contactDamage: CONFIG.enemies.contactDamage * definition.damageMultiplier,
      coinMultiplier: definition.coinMultiplier,
      sizeMultiplier: definition.sizeMultiplier,
    });
    return enemy;
  }

  private pickEnemyVariant(progress: number): EnemyVariant {
    const runner = CONFIG.enemies.variants.runner;
    const tank = CONFIG.enemies.variants.tank;
    const runnerAvailable =
      GameState.stage > runner.startStage ||
      (GameState.stage === runner.startStage && progress >= runner.startProgress);
    const tankAvailable =
      GameState.stage > tank.startStage ||
      (GameState.stage === tank.startStage && progress >= tank.startProgress);

    const runnerProgress = runnerAvailable
      ? Phaser.Math.Clamp((progress - runner.startProgress) / (1 - runner.startProgress), 0.2, 1)
      : 0;
    const normalWeight = CONFIG.enemies.variants.normal.baseWeight;
    const runnerWeight = runner.maxWeight * runnerProgress;
    const tankWeight = tankAvailable ? tank.maxWeight * (0.55 + progress * 0.45) : 0;
    const roll = Math.random() * (normalWeight + runnerWeight + tankWeight);
    if (roll < runnerWeight) return "runner";
    if (roll < runnerWeight + tankWeight) return "tank";
    return "normal";
  }

  private spawnRush(): void {
    const count = Phaser.Math.Between(CONFIG.enemies.rush.minCount, CONFIG.enemies.rush.maxCount);
    const fromLeft = Math.random() < 0.5;
    const centerX = fromLeft ? 85 : CONFIG.width - 85;
    for (let index = 0; index < count; index += 1) {
      const x = Phaser.Math.Clamp(centerX + Phaser.Math.Between(-55, 55), 28, CONFIG.width - 28);
      const y = -45 - index * Phaser.Math.Between(23, 42);
      this.spawnEnemy(x, y, "runner");
    }
    const sideLabel = fromLeft ? "LEFT" : "RIGHT";
    this.popup(CONFIG.width / 2, 315, `RUSH!  ${sideLabel}`, "#ff8c42", 38);
    this.cameras.main.shake(CONFIG.enemies.rush.warningMs, 0.003);
  }

  private summonBossMinions(): void {
    if (!this.boss?.active) return;
    const count = Phaser.Math.Between(CONFIG.boss.summonCount.min, CONFIG.boss.summonCount.max);
    for (let index = 0; index < count; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      const x = Phaser.Math.Clamp(this.boss.x + side * Phaser.Math.Between(85, 125), 30, CONFIG.width - 30);
      const y = this.boss.y + Phaser.Math.Between(-20, 45);
      this.spawnEnemy(x, y, "normal");
    }
    this.popup(this.boss.x, this.boss.y + 80, "SUMMON!", "#ff9cad", 19);
  }

  private showBossWarning(): void {
    const overlay = this.add.rectangle(
      CONFIG.width / 2,
      CONFIG.height / 2,
      CONFIG.width,
      CONFIG.height,
      0xff163d,
      0.28,
    ).setDepth(80);
    const banner = this.add.text(CONFIG.width / 2, CONFIG.height / 2, "⚠ BOSS ⚠", {
      fontFamily: "Arial Black, Arial",
      fontSize: "58px",
      color: "#ffffff",
      stroke: "#8b001b",
      strokeThickness: 10,
    }).setOrigin(0.5).setDepth(81);
    this.cameras.main.flash(380, 255, 20, 55);
    this.cameras.main.shake(CONFIG.boss.warningDurationMs, 0.012);
    this.tweens.add({
      targets: [overlay, banner],
      alpha: 0.15,
      yoyo: true,
      repeat: 5,
      duration: CONFIG.boss.warningDurationMs / 12,
      onComplete: () => {
        overlay.destroy();
        banner.destroy();
      },
    });
  }

  private hitEnemy(enemy: Enemy, amount: number): void {
    const killed = enemy.takeDamage(amount);
    this.floatingDamage(enemy.x, enemy.y - 20, amount);
    enemy.setTintFill(0xffffff);
    this.time.delayedCall(55, () => {
      if (enemy.active && !enemy.enraged) enemy.clearTint();
    });
    this.tweens.add({
      targets: enemy,
      scaleX: enemy.scaleX * 1.08,
      scaleY: enemy.scaleY * 0.92,
      duration: 55,
      yoyo: true,
    });

    if (enemy.isBoss) {
      this.cameras.main.shake(35, 0.0014);
    }
    if (killed) {
      this.killEnemy(enemy);
    }
  }

  private killEnemy(enemy: Enemy): void {
    const x = enemy.x;
    const y = enemy.y;
    const wasBoss = enemy.isBoss;
    const texture = enemy.texture.key;
    const scaleX = enemy.scaleX;
    const scaleY = enemy.scaleY;
    const burstColor = wasBoss
      ? 0xd58cff
      : enemy.variant === "tank"
        ? 0x761f3d
        : enemy.variant === "runner"
          ? 0xff6b35
          : 0xd93654;
    this.createDeathSquash(x, y, texture, scaleX, scaleY);
    enemy.deactivate();
    this.createBurst(x, y, burstColor, wasBoss ? 18 : Phaser.Math.Between(6, 10));

    if (wasBoss) {
      GameState.addCoins(CONFIG.boss.coinReward);
      this.boss = null;
      this.endRun(true);
      return;
    }

    const coinCount = Math.max(1, Math.round(enemy.coinMultiplier));
    for (let index = 0; index < coinCount; index += 1) {
      this.spawnPickup(x + Phaser.Math.Between(-14, 14), y + Phaser.Math.Between(-8, 8), "coin");
    }
    if (Math.random() < CONFIG.pickups.dropChance) {
      this.spawnPickup(x + Phaser.Math.Between(-18, 18), y, this.pickWeightedPickup());
    }
  }

  private enemyContact(enemy: Enemy): void {
    if (!enemy.active || this.runEnded) return;
    if (enemy.isBoss) {
      this.damagePlayer(enemy.contactDamage);
      return;
    }
    const damage = enemy.contactDamage;
    const x = enemy.x;
    const y = enemy.y;
    enemy.deactivate();
    this.createBurst(x, y, 0xff627d, 5);
    this.damagePlayer(damage);
  }

  private damagePlayer(amount: number): void {
    const now = this.currentUpdateTime;
    if (now < this.shieldUntil || now - this.lastPlayerHitAt < CONFIG.player.hitInvulnerabilityMs) {
      return;
    }
    this.lastPlayerHitAt = now;
    this.hp = Math.max(0, this.hp - amount);
    this.player.setTintFill(0xff5570);
    this.time.delayedCall(100, () => this.player.clearTint());
    this.cameras.main.shake(120, 0.008);
    this.popup(this.player.x, this.player.y - 65, `-${amount}`, "#ff627d", 24);
    if (this.hp <= 0) this.endRun(false);
  }

  private spawnGatePair(): void {
    const pairId = ++this.pairCounter;
    const left = Phaser.Utils.Array.GetRandom(GOOD_GATES);
    const right =
      Math.random() < CONFIG.gates.doubleGoodChance
        ? Phaser.Utils.Array.GetRandom(GOOD_GATES.filter((gate) => gate.effect !== left.effect))
        : Phaser.Utils.Array.GetRandom(BAD_GATES);
    const definitions = Math.random() < 0.5 ? [left, right] : [right, left];
    const gateWidth = CONFIG.width / 2 - 14;

    definitions.forEach((definition, index) => {
      const x = index === 0 ? CONFIG.width * 0.25 : CONFIG.width * 0.75;
      const gate = new Gate(this, x, -70, gateWidth, definition, pairId);
      this.gates.add(gate);
      gate.setGateVelocity(CONFIG.gates.speed);
    });
  }

  private chooseGate(gate: Gate): void {
    if (!gate.active) return;
    this.applyGateEffect(gate.definition.effect);
    this.popup(
      this.player.x,
      this.player.y - 100,
      gate.definition.label.replace("\n", " "),
      gate.definition.good ? "#41f5c0" : "#ff627d",
      23,
    );
    const pair = this.gates.getChildren().filter((child) => (child as Gate).pairId === gate.pairId);
    pair.forEach((child) => this.gates.remove(child, true, true));
  }

  private applyGateEffect(effect: GateEffect): void {
    switch (effect) {
      case "allies":
        this.createAllies(CONFIG.gates.allyGain);
        break;
      case "fireRate":
        this.fireRateMultiplier = Math.min(
          CONFIG.bullets.maxFireRateMultiplier,
          this.fireRateMultiplier * CONFIG.gates.fireRateMultiplier,
        );
        break;
      case "damage":
        this.damage += CONFIG.gates.damageGain;
        break;
      case "tripleShot":
        this.bulletCount = 3;
        break;
      case "heal":
        this.hp = Math.min(this.maxHp, this.hp + CONFIG.gates.healAmount);
        break;
      case "shield":
        this.shieldUntil = this.currentUpdateTime + CONFIG.gates.shieldSeconds * 1000;
        this.player.setTint(0x66e7ff);
        this.time.delayedCall(CONFIG.gates.shieldSeconds * 1000, () => this.player.clearTint());
        break;
      case "loseAllies":
        this.removeAllies(CONFIG.gates.allyLoss);
        break;
      case "slowFire":
        this.fireRateMultiplier = Math.max(0.5, this.fireRateMultiplier * CONFIG.gates.slowFireMultiplier);
        break;
    }
  }

  private createAllies(amount: number): void {
    const count = Math.min(amount, CONFIG.allies.max - this.allies.length);
    for (let index = 0; index < count; index += 1) {
      const ally = new Ally(this, this.player?.x ?? CONFIG.width / 2, CONFIG.player.y);
      ally.formationIndex = this.allies.length;
      this.allies.push(ally);
    }
    this.rebuildAllyCollision();
  }

  private removeAllies(amount: number): void {
    for (let index = 0; index < amount; index += 1) {
      const ally = this.allies.pop();
      ally?.destroy();
    }
    this.rebuildAllyCollision();
  }

  private spawnPickup(x: number, y: number, type: PickupType): void {
    const pickup = this.pickups.get(x, y, "pickup-coin") as Pickup | null;
    pickup?.spawn(x, y, type, CONFIG.pickups.fallSpeed);
  }

  private pickWeightedPickup(): PickupType {
    const entries = Object.entries(CONFIG.pickups.weights) as Array<[PickupType, number]>;
    const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = Math.random() * total;
    for (const [type, weight] of entries) {
      roll -= weight;
      if (roll <= 0) return type;
    }
    return "coin";
  }

  private collectPickup(pickup: Pickup): void {
    if (!pickup.active) return;
    const type = pickup.pickupType;
    pickup.deactivate();
    let label = "";
    let color = "#ffd166";

    switch (type) {
      case "coin": {
        const gained = GameState.addCoins(CONFIG.enemies.coinDrop);
        label = `COIN +${gained}`;
        break;
      }
      case "ally":
        this.createAllies(1);
        label = "ALLY +1";
        color = "#41f5c0";
        break;
      case "rapidFire":
        this.temporaryBuffs.rapidFireUntil =
          this.currentUpdateTime + CONFIG.pickups.rapidFireSeconds * 1000;
        label = "RAPID FIRE!";
        color = "#56cfe1";
        break;
      case "damageBoost":
        this.temporaryBuffs.damageUntil =
          this.currentUpdateTime + CONFIG.pickups.damageBoostSeconds * 1000;
        label = "DAMAGE UP!";
        color = "#ff8c42";
        break;
      case "magnet":
        this.temporaryBuffs.magnetUntil =
          this.currentUpdateTime + CONFIG.pickups.magnetSeconds * 1000;
        label = "MAGNET!";
        color = "#c77dff";
        break;
      case "heal":
        this.hp = Math.min(this.maxHp, this.hp + CONFIG.pickups.healAmount);
        label = `HEAL +${CONFIG.pickups.healAmount}`;
        color = "#42e695";
        break;
    }
    this.popup(this.player.x, this.player.y - 90, label, color, 21);
  }

  private emitHud(time: number, elapsed: number): void {
    const rapidMultiplier =
      time < this.temporaryBuffs.rapidFireUntil ? CONFIG.pickups.rapidFireMultiplier : 1;
    const damageMultiplier =
      time < this.temporaryBuffs.damageUntil ? CONFIG.pickups.damageBoostMultiplier : 1;
    const buffs: string[] = [];
    this.addBuffLabel(buffs, "RAPID", this.temporaryBuffs.rapidFireUntil, time);
    this.addBuffLabel(buffs, "POWER", this.temporaryBuffs.damageUntil, time);
    this.addBuffLabel(buffs, "MAGNET", this.temporaryBuffs.magnetUntil, time);
    this.addBuffLabel(buffs, "SHIELD", this.shieldUntil, time);

    const data: HudData = {
      hp: this.hp,
      maxHp: this.maxHp,
      elapsed,
      bossActive: this.boss?.active ?? false,
      bossHp: this.boss?.hp ?? 0,
      bossMaxHp: this.boss?.maxHp ?? 1,
      allies: this.allies.length,
      damage: this.damage * damageMultiplier,
      fireRate: this.fireRate * this.fireRateMultiplier * rapidMultiplier,
      buffs,
    };
    this.game.events.emit("hud-update", data);
  }

  private addBuffLabel(list: string[], label: string, until: number, now: number): void {
    if (until > now) {
      list.push(`${label} ${((until - now) / 1000).toFixed(1)}s`);
    }
  }

  private getWeaponTier(): number {
    const score =
      this.damage * CONFIG.gearTiers.damageWeight +
      this.fireRate * this.fireRateMultiplier * CONFIG.gearTiers.fireRateWeight +
      this.bulletCount * CONFIG.gearTiers.bulletCountWeight;
    let tier = 1;
    CONFIG.gearTiers.thresholds.forEach((threshold, index) => {
      if (score >= threshold) tier = index + 1;
    });
    return Phaser.Math.Clamp(tier, 1, 5);
  }

  private createBulletTrail(x: number, y: number, tier: number, scale: number): void {
    const count = CONFIG.gearTiers.trailCounts[tier - 1];
    if (count === 0) return;
    const colors = [0xffe66d, 0xff9f43, 0x55e8ff, 0xff55df, 0x7db7ff];
    for (let index = 0; index < count; index += 1) {
      const trail = this.add.circle(
        x,
        y + 5 + index * 5,
        Math.max(2, (tier + 1) * 0.7 * scale),
        colors[tier - 1],
        0.5 - index * 0.07,
      ).setDepth(11);
      trail.setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({
        targets: trail,
        y: trail.y + 13,
        alpha: 0,
        scale: 0.25,
        duration: 110 + index * 25,
        onComplete: () => trail.destroy(),
      });
    }
  }

  private showMuzzleFlash(x: number, y: number, tier: number, ally: boolean): void {
    const size = 10 * CONFIG.gearTiers.muzzleFlashScales[tier - 1] * (ally ? 0.78 : 1);
    const color = tier >= 4 ? 0xffffff : tier >= 3 ? 0x71efff : 0xffd166;
    const flash = this.add.triangle(x, y, 0, size, size / 2, 0, size, size, color, 0.95)
      .setOrigin(0.5, 1)
      .setDepth(24)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({
      targets: flash,
      alpha: 0,
      scaleX: 0.35,
      scaleY: 1.5,
      duration: 75,
      onComplete: () => flash.destroy(),
    });
  }

  private createDeathSquash(
    x: number,
    y: number,
    texture: string,
    scaleX: number,
    scaleY: number,
  ): void {
    const squash = this.add.sprite(x, y, texture)
      .setScale(scaleX, scaleY)
      .setDepth(10)
      .setTint(0xffffff);
    this.tweens.add({
      targets: squash,
      scaleX: scaleX * 1.35,
      scaleY: scaleY * 0.12,
      y: y + 12,
      alpha: 0,
      duration: 150,
      ease: "Quad.easeIn",
      onComplete: () => squash.destroy(),
    });
  }

  private floatingDamage(x: number, y: number, amount: number): void {
    const text = this.add.text(x, y, Math.round(amount).toString(), {
      fontFamily: "Arial Black, Arial",
      fontSize: "17px",
      color: "#ffffff",
      stroke: "#10243c",
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(40);
    this.tweens.add({
      targets: text,
      y: y - 35,
      alpha: 0,
      duration: 480,
      onComplete: () => text.destroy(),
    });
  }

  private popup(x: number, y: number, label: string, color: string, fontSize: number): void {
    const text = this.add.text(x, y, label, {
      fontFamily: "Arial Black, Arial",
      fontSize: `${fontSize}px`,
      color,
      align: "center",
      stroke: "#061018",
      strokeThickness: 6,
    }).setOrigin(0.5).setDepth(50);
    this.tweens.add({
      targets: text,
      y: y - 45,
      alpha: 0,
      scaleX: 1.08,
      scaleY: 1.08,
      duration: 900,
      ease: "Cubic.easeOut",
      onComplete: () => text.destroy(),
    });
  }

  private createBurst(x: number, y: number, color: number, count: number): void {
    for (let index = 0; index < count; index += 1) {
      const particle = this.add.circle(x, y, Phaser.Math.Between(2, 6), color, 0.95).setDepth(30);
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const distance = Phaser.Math.Between(25, count > 10 ? 105 : 65);
      this.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        alpha: 0,
        scale: 0.2,
        duration: Phaser.Math.Between(260, 520),
        ease: "Quad.easeOut",
        onComplete: () => particle.destroy(),
      });
    }
  }

  private endRun(cleared: boolean): void {
    if (this.runEnded) return;
    this.runEnded = true;
    this.physics.pause();
    this.time.delayedCall(cleared ? 900 : 650, () => {
      this.scene.stop("UIScene");
      this.scene.start("ResultScene", { cleared });
    });
  }

  private createBackground(): void {
    this.cameras.main.setBackgroundColor("#08111f");
    this.add.grid(
      CONFIG.width / 2,
      CONFIG.height / 2,
      CONFIG.width,
      CONFIG.height,
      54,
      54,
      0x08111f,
      1,
      0x16314e,
      0.28,
    ).setDepth(-10);
    this.add.rectangle(7, CONFIG.height / 2, 8, CONFIG.height, 0x2f80ed, 0.38);
    this.add.rectangle(CONFIG.width - 7, CONFIG.height / 2, 8, CONFIG.height, 0x2f80ed, 0.38);
  }

  private createRuntimeTextures(): void {
    if (this.textures.exists("player")) return;
    const graphics = this.make.graphics({ x: 0, y: 0 });

    // プレイヤー: 後ろ上方から見た青い兵士です。
    graphics.lineStyle(3, 0x081a31);
    graphics.fillStyle(0x172b4d);
    graphics.fillRoundedRect(12, 27, 32, 25, 10);
    graphics.strokeRoundedRect(12, 27, 32, 25, 10);
    graphics.fillStyle(0x254d80);
    graphics.fillCircle(13, 35, 8);
    graphics.fillCircle(43, 35, 8);
    graphics.strokeCircle(13, 35, 8);
    graphics.strokeCircle(43, 35, 8);
    graphics.fillStyle(0xf0b78d);
    graphics.fillRoundedRect(21, 21, 14, 12, 5);
    graphics.fillStyle(0x2376d8);
    graphics.fillCircle(28, 20, 17);
    graphics.strokeCircle(28, 20, 17);
    graphics.fillStyle(0x6db8ff, 0.85);
    graphics.fillEllipse(23, 14, 13, 7);
    graphics.fillStyle(0x17212e);
    graphics.fillRoundedRect(34, 4, 7, 35, 3);
    graphics.lineStyle(2, 0x5f7188);
    graphics.strokeRoundedRect(34, 4, 7, 35, 3);
    graphics.generateTexture("player", 56, 56);
    graphics.clear();

    // 味方: プレイヤーより小さく、明るい青の兵士です。
    graphics.lineStyle(3, 0x0b2440);
    graphics.fillStyle(0x315e82);
    graphics.fillRoundedRect(10, 23, 28, 21, 9);
    graphics.strokeRoundedRect(10, 23, 28, 21, 9);
    graphics.fillStyle(0x5aa7d8);
    graphics.fillCircle(11, 30, 7);
    graphics.fillCircle(37, 30, 7);
    graphics.fillStyle(0xf0b78d);
    graphics.fillRoundedRect(18, 18, 12, 10, 4);
    graphics.fillStyle(0x69bfff);
    graphics.fillCircle(24, 17, 14);
    graphics.strokeCircle(24, 17, 14);
    graphics.fillStyle(0xbbe5ff, 0.9);
    graphics.fillEllipse(20, 12, 10, 5);
    graphics.fillStyle(0x1a2633);
    graphics.fillRoundedRect(29, 3, 6, 30, 3);
    graphics.generateTexture("ally", 48, 48);
    graphics.clear();

    graphics.fillStyle(0xffe66d);
    graphics.fillRoundedRect(5, 2, 6, 15, 3);
    graphics.generateTexture("bullet-tier-1", 16, 20);
    graphics.clear();

    graphics.fillStyle(0xff8c32, 0.35);
    graphics.fillRoundedRect(3, 0, 12, 29, 6);
    graphics.fillStyle(0xff9f43);
    graphics.fillRoundedRect(6, 1, 6, 27, 3);
    graphics.generateTexture("bullet-tier-2", 18, 30);
    graphics.clear();

    graphics.fillStyle(0x3eeaff, 0.25);
    graphics.fillRoundedRect(1, 0, 18, 34, 9);
    graphics.fillStyle(0x78f4ff, 0.75);
    graphics.fillRoundedRect(5, 1, 10, 32, 5);
    graphics.fillStyle(0xe8ffff);
    graphics.fillRoundedRect(8, 2, 4, 30, 2);
    graphics.generateTexture("bullet-tier-3", 20, 36);
    graphics.clear();

    graphics.fillStyle(0xff33d4, 0.24);
    graphics.fillCircle(14, 19, 14);
    graphics.fillStyle(0xff5ce1, 0.65);
    graphics.fillRoundedRect(5, 1, 18, 37, 9);
    graphics.fillStyle(0xffffff);
    graphics.fillRoundedRect(10, 2, 8, 35, 4);
    graphics.generateTexture("bullet-tier-4", 28, 40);
    graphics.clear();

    graphics.fillStyle(0x3a7bff, 0.22);
    graphics.fillCircle(18, 18, 18);
    graphics.fillStyle(0x75b8ff, 0.55);
    graphics.fillCircle(18, 18, 13);
    graphics.fillStyle(0xffffff);
    graphics.fillCircle(18, 18, 7);
    graphics.generateTexture("bullet-tier-5", 36, 36);
    graphics.clear();

    this.generateEnemyTexture(graphics, "enemy-normal", 0xd93654, 0x75172b, 1, false);
    this.generateEnemyTexture(graphics, "enemy-runner", 0xff5b35, 0x8f241c, 0.86, true);
    this.generateEnemyTexture(graphics, "enemy-tank", 0x671c38, 0x2d0a1a, 1.08, false);

    // ボス: 通常敵の約3.5倍の、幅広い腕を持つ巨大シルエットです。
    graphics.fillStyle(0x3b102f);
    graphics.lineStyle(8, 0x240819);
    graphics.fillRoundedRect(28, 75, 150, 116, 46);
    graphics.strokeRoundedRect(28, 75, 150, 116, 46);
    graphics.fillRoundedRect(4, 76, 48, 108, 22);
    graphics.strokeRoundedRect(4, 76, 48, 108, 22);
    graphics.fillRoundedRect(154, 76, 48, 108, 22);
    graphics.strokeRoundedRect(154, 76, 48, 108, 22);
    graphics.fillStyle(0xb85c9f);
    graphics.fillCircle(103, 65, 58);
    graphics.strokeCircle(103, 65, 58);
    graphics.fillStyle(0x6e244f);
    graphics.fillRoundedRect(62, 112, 82, 62, 25);
    graphics.fillStyle(0xf6deff);
    graphics.fillCircle(78, 58, 11);
    graphics.fillCircle(128, 58, 11);
    graphics.fillStyle(0xffffff);
    graphics.fillCircle(80, 56, 4);
    graphics.fillCircle(130, 56, 4);
    graphics.generateTexture("boss", 206, 210);
    graphics.clear();

    this.generatePickupTexture(graphics, "pickup-coin", 0xffd166, "circle");
    this.generatePickupTexture(graphics, "pickup-ally", 0x41f5c0, "triangle");
    this.generatePickupTexture(graphics, "pickup-rapid", 0x56cfe1, "bolt");
    this.generatePickupTexture(graphics, "pickup-damage", 0xff8c42, "diamond");
    this.generatePickupTexture(graphics, "pickup-magnet", 0xc77dff, "ring");
    this.generatePickupTexture(graphics, "pickup-heal", 0x42e695, "cross");
    graphics.destroy();
  }

  private generateEnemyTexture(
    graphics: Phaser.GameObjects.Graphics,
    key: string,
    bodyColor: number,
    outlineColor: number,
    bodyScale: number,
    leaning: boolean,
  ): void {
    graphics.clear();
    const centerX = leaning ? 34 : 32;
    graphics.lineStyle(4, outlineColor);
    graphics.fillStyle(bodyColor);
    graphics.fillRoundedRect(
      centerX - 20 * bodyScale,
      18,
      40 * bodyScale,
      42,
      17,
    );
    graphics.strokeRoundedRect(
      centerX - 20 * bodyScale,
      18,
      40 * bodyScale,
      42,
      17,
    );
    // 前方へ伸ばした短い腕は、画面下のプレイヤー方向を向いています。
    graphics.fillRoundedRect(centerX - 29, 34, 13, 28, 6);
    graphics.fillRoundedRect(centerX + 16, 34, 13, 28, 6);
    graphics.strokeRoundedRect(centerX - 29, 34, 13, 28, 6);
    graphics.strokeRoundedRect(centerX + 16, 34, 13, 28, 6);
    graphics.fillCircle(centerX, leaning ? 18 : 16, 17 * bodyScale);
    graphics.strokeCircle(centerX, leaning ? 18 : 16, 17 * bodyScale);
    graphics.fillStyle(0xfff2c4);
    graphics.fillCircle(centerX - 7, leaning ? 16 : 14, 4);
    graphics.fillCircle(centerX + 7, leaning ? 16 : 14, 4);
    graphics.fillStyle(0xffffff);
    graphics.fillCircle(centerX - 7, leaning ? 15 : 13, 1.5);
    graphics.fillCircle(centerX + 7, leaning ? 15 : 13, 1.5);
    graphics.generateTexture(key, 64, 66);
    graphics.clear();
  }

  private generatePickupTexture(
    graphics: Phaser.GameObjects.Graphics,
    key: string,
    color: number,
    symbol: "circle" | "triangle" | "bolt" | "diamond" | "ring" | "cross",
  ): void {
    graphics.clear();
    graphics.fillStyle(0x0c1c2f, 0.95);
    graphics.fillCircle(22, 22, 20);
    graphics.lineStyle(3, color);
    graphics.strokeCircle(22, 22, 19);
    graphics.fillStyle(color);

    switch (symbol) {
      case "circle":
        graphics.fillCircle(22, 22, 10);
        break;
      case "triangle":
        graphics.fillTriangle(22, 9, 34, 32, 10, 32);
        break;
      case "bolt":
        graphics.fillTriangle(23, 7, 12, 25, 23, 23);
        graphics.fillTriangle(21, 21, 32, 19, 19, 37);
        break;
      case "diamond":
        graphics.fillPoints([
          new Phaser.Math.Vector2(22, 7),
          new Phaser.Math.Vector2(36, 22),
          new Phaser.Math.Vector2(22, 37),
          new Phaser.Math.Vector2(8, 22),
        ], true);
        break;
      case "ring":
        graphics.lineStyle(7, color);
        graphics.strokeCircle(22, 22, 10);
        break;
      case "cross":
        graphics.fillRect(17, 8, 10, 28);
        graphics.fillRect(8, 17, 28, 10);
        break;
    }
    graphics.generateTexture(key, 44, 44);
  }
}
