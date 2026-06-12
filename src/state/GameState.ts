import { CONFIG } from "../config";

export type UpgradeId =
  | "damage"
  | "fireRate"
  | "maxHp"
  | "startAllies"
  | "bulletSpeed"
  | "coinGain";

export interface UpgradeDefinition {
  id: UpgradeId;
  title: string;
  description: string;
}

interface SaveData {
  stage: number;
  coins: number;
  upgrades: Record<UpgradeId, number>;
}

const SAVE_KEY = "ggs-save-v1";

const createEmptyUpgrades = (): Record<UpgradeId, number> => ({
  damage: 0,
  fireRate: 0,
  maxHp: 0,
  startAllies: 0,
  bulletSpeed: 0,
  coinGain: 0,
});

const createNewSave = (): SaveData => ({
  stage: 1,
  coins: 0,
  upgrades: createEmptyUpgrades(),
});

export const UPGRADE_POOL: UpgradeDefinition[] = [
  { id: "damage", title: "BASE DAMAGE +2", description: "すべての弾が永久に強くなる" },
  { id: "fireRate", title: "FIRE RATE +10%", description: "永久に連射速度が上がる" },
  { id: "maxHp", title: "MAX HP +10", description: "最大HPが永久に増える" },
  { id: "startAllies", title: "START ALLY +1", description: "味方1人とステージ開始" },
  { id: "bulletSpeed", title: "BULLET SPEED +15%", description: "弾速が永久に上がる" },
  { id: "coinGain", title: "COIN GAIN +20%", description: "獲得コインが永久に増える" },
];

class GameStateStore {
  private data: SaveData = createNewSave();
  private loadedSaveExists = false;

  load(): void {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      this.data = createNewSave();
      this.loadedSaveExists = false;
      return;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      this.data = {
        stage: Math.max(1, Number(parsed.stage) || 1),
        coins: Math.max(0, Number(parsed.coins) || 0),
        upgrades: { ...createEmptyUpgrades(), ...parsed.upgrades },
      };
      this.loadedSaveExists = true;
    } catch {
      this.data = createNewSave();
      this.loadedSaveExists = false;
    }
  }

  hasSave(): boolean {
    return this.loadedSaveExists || localStorage.getItem(SAVE_KEY) !== null;
  }

  newGame(): void {
    this.data = createNewSave();
    this.loadedSaveExists = true;
    this.save();
  }

  save(): void {
    localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    this.loadedSaveExists = true;
  }

  get stage(): number {
    return this.data.stage;
  }

  get coins(): number {
    return this.data.coins;
  }

  addCoins(baseAmount: number): number {
    const multiplier = 1 + (this.data.upgrades.coinGain * CONFIG.upgrades.coinGainPercent) / 100;
    const gained = Math.max(1, Math.round(baseAmount * multiplier));
    this.data.coins += gained;
    this.save();
    return gained;
  }

  getUpgradeLevel(id: UpgradeId): number {
    return this.data.upgrades[id];
  }

  applyUpgrade(id: UpgradeId): void {
    this.data.upgrades[id] += 1;
    this.save();
  }

  advanceStage(): void {
    this.data.stage += 1;
    this.save();
  }

  getMaxHp(): number {
    return CONFIG.player.maxHp + this.data.upgrades.maxHp * CONFIG.upgrades.maxHpAdd;
  }

  getBaseDamage(): number {
    return CONFIG.bullets.baseDamage + this.data.upgrades.damage * CONFIG.upgrades.damageAdd;
  }

  getBaseFireRate(): number {
    return CONFIG.bullets.baseFireRate *
      (1 + (this.data.upgrades.fireRate * CONFIG.upgrades.fireRatePercent) / 100);
  }

  getBulletSpeed(): number {
    return CONFIG.bullets.speed *
      (1 + (this.data.upgrades.bulletSpeed * CONFIG.upgrades.bulletSpeedPercent) / 100);
  }

  getStartAllies(): number {
    return Math.min(CONFIG.allies.max, this.data.upgrades.startAllies);
  }

  getUpgradeSummary(): string {
    const labels: Record<UpgradeId, string> = {
      damage: "Damage",
      fireRate: "Fire Rate",
      maxHp: "Max HP",
      startAllies: "Start Allies",
      bulletSpeed: "Bullet Speed",
      coinGain: "Coin Gain",
    };
    const active = (Object.keys(this.data.upgrades) as UpgradeId[])
      .filter((id) => this.data.upgrades[id] > 0)
      .map((id) => `${labels[id]} Lv.${this.data.upgrades[id]}`);
    return active.length > 0 ? active.join("  /  ") : "永久アップグレード: なし";
  }
}

export const GameState = new GameStateStore();
