import Phaser from "phaser";
import { CONFIG } from "../config";
import { GameState } from "../state/GameState";

export interface HudData {
  hp: number;
  maxHp: number;
  elapsed: number;
  bossActive: boolean;
  bossHp: number;
  bossMaxHp: number;
  allies: number;
  damage: number;
  fireRate: number;
  buffs: string[];
}

export class UIScene extends Phaser.Scene {
  private hpFill!: Phaser.GameObjects.Rectangle;
  private bossBar!: Phaser.GameObjects.Container;
  private bossFill!: Phaser.GameObjects.Rectangle;
  private stageText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private coinText!: Phaser.GameObjects.Text;
  private statsText!: Phaser.GameObjects.Text;
  private buffsText!: Phaser.GameObjects.Text;

  constructor() {
    super("UIScene");
  }

  create(): void {
    const hpBg = this.add.rectangle(22, 26, 210, 22, 0x142238, 0.95).setOrigin(0, 0.5);
    hpBg.setStrokeStyle(2, 0xffffff, 0.35);
    this.hpFill = this.add.rectangle(25, 26, 204, 16, 0x42e695).setOrigin(0, 0.5);
    this.add.text(24, 11, "HP", { fontFamily: "Arial Black, Arial", fontSize: "12px", color: "#ffffff" });

    this.stageText = this.add.text(CONFIG.width / 2, 16, "", {
      fontFamily: "Arial Black, Arial",
      fontSize: "20px",
      color: "#ffffff",
    }).setOrigin(0.5, 0);
    this.timerText = this.add.text(CONFIG.width / 2, 44, "", {
      fontFamily: "Arial",
      fontSize: "16px",
      color: "#b9c9dd",
    }).setOrigin(0.5, 0);
    this.coinText = this.add.text(CONFIG.width - 22, 17, "", {
      fontFamily: "Arial Black, Arial",
      fontSize: "18px",
      color: "#ffd166",
    }).setOrigin(1, 0);
    this.statsText = this.add.text(18, 70, "", {
      fontFamily: "Arial",
      fontSize: "15px",
      color: "#d6e5f5",
      lineSpacing: 5,
    });
    this.buffsText = this.add.text(CONFIG.width - 18, 70, "", {
      fontFamily: "Arial Black, Arial",
      fontSize: "14px",
      color: "#41f5c0",
      align: "right",
      lineSpacing: 5,
    }).setOrigin(1, 0);

    const bossBg = this.add.rectangle(0, 0, 420, 22, 0x26080f).setOrigin(0.5);
    bossBg.setStrokeStyle(3, 0xff627d);
    this.bossFill = this.add.rectangle(-207, 0, 414, 14, 0xff355d).setOrigin(0, 0.5);
    const bossLabel = this.add.text(0, -24, "BOSS", {
      fontFamily: "Arial Black, Arial",
      fontSize: "16px",
      color: "#ff8da1",
    }).setOrigin(0.5);
    this.bossBar = this.add.container(CONFIG.width / 2, 120, [bossBg, this.bossFill, bossLabel]).setVisible(false);

    this.game.events.on("hud-update", this.updateHud, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off("hud-update", this.updateHud, this);
    });
  }

  private updateHud(data: HudData): void {
    const hpRatio = Phaser.Math.Clamp(data.hp / data.maxHp, 0, 1);
    this.hpFill.width = 204 * hpRatio;
    this.hpFill.fillColor = hpRatio < 0.3 ? 0xff4f67 : 0x42e695;
    this.stageText.setText(`STAGE ${GameState.stage}`);

    const remaining = Math.max(0, Math.ceil(CONFIG.stage.durationSeconds - data.elapsed));
    const wave = Math.min(
      Math.ceil(CONFIG.stage.durationSeconds / CONFIG.waves.secondsPerWave),
      Math.floor(data.elapsed / CONFIG.waves.secondsPerWave) + 1,
    );
    this.timerText.setText(data.bossActive ? "FINAL BOSS" : `WAVE ${wave}  •  ${remaining}s`);
    this.coinText.setText(`● ${GameState.coins}`);
    this.statsText.setText(
      `ALLIES  ${data.allies}\nDAMAGE  ${data.damage.toFixed(0)}\nFIRE RATE  ${data.fireRate.toFixed(1)}/s`,
    );
    this.buffsText.setText(data.buffs.join("\n"));

    this.bossBar.setVisible(data.bossActive);
    if (data.bossActive) {
      this.bossFill.width = 414 * Phaser.Math.Clamp(data.bossHp / data.bossMaxHp, 0, 1);
    }
  }
}
