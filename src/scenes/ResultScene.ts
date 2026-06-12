import Phaser from "phaser";
import { CONFIG } from "../config";
import { GameState, UPGRADE_POOL, type UpgradeDefinition } from "../state/GameState";

interface ResultData {
  cleared: boolean;
}

export class ResultScene extends Phaser.Scene {
  private selected = false;

  constructor() {
    super("ResultScene");
  }

  create(data: ResultData): void {
    this.selected = false;
    this.cameras.main.setBackgroundColor(data.cleared ? "#071b22" : "#1d0911");
    this.add.text(CONFIG.width / 2, 180, data.cleared ? "STAGE CLEAR!" : "GAME OVER", {
      fontFamily: "Arial Black, Arial",
      fontSize: "52px",
      fontStyle: "bold",
      color: data.cleared ? "#41f5c0" : "#ff627d",
      stroke: "#061018",
      strokeThickness: 8,
    }).setOrigin(0.5);
    this.add.text(CONFIG.width / 2, 245, `STAGE ${GameState.stage}  •  COIN ${GameState.coins}`, {
      fontFamily: "Arial",
      fontSize: "21px",
      color: "#c8d6e5",
    }).setOrigin(0.5);

    if (data.cleared) {
      this.add.text(CONFIG.width / 2, 305, "永久アップグレードを1つ選択", {
        fontFamily: "Arial Black, Arial",
        fontSize: "20px",
        color: "#ffffff",
      }).setOrigin(0.5);
      const choices = Phaser.Utils.Array.Shuffle([...UPGRADE_POOL]).slice(0, 3);
      choices.forEach((choice, index) => this.createUpgradeCard(choice, 385 + index * 120));
    } else {
      this.makeButton(520, "RESTART", 0xff355d, () => this.scene.start("GameScene"));
      this.makeButton(610, "TITLE", 0x26364d, () => this.scene.start("TitleScene"));
    }
  }

  private createUpgradeCard(choice: UpgradeDefinition, y: number): void {
    const panel = this.add.rectangle(0, 0, 440, 94, 0x173354, 1)
      .setStrokeStyle(3, 0x2f80ed, 0.9);
    const title = this.add.text(-195, -22, choice.title, {
      fontFamily: "Arial Black, Arial",
      fontSize: "22px",
      color: "#ffffff",
    }).setOrigin(0, 0.5);
    const description = this.add.text(-195, 16, choice.description, {
      fontFamily: "Arial",
      fontSize: "16px",
      color: "#a9bfd6",
    }).setOrigin(0, 0.5);
    const card = this.add.container(CONFIG.width / 2, y, [panel, title, description])
      .setSize(440, 94)
      .setInteractive({ useHandCursor: true });

    card.on("pointerdown", () => {
      if (this.selected) return;
      this.selected = true;
      GameState.applyUpgrade(choice.id);
      GameState.advanceStage();
      card.setScale(1.04);
      panel.setFillStyle(0x1f806a, 1).setStrokeStyle(4, 0x41f5c0);
      this.children.list
        .filter((child): child is Phaser.GameObjects.Container => child instanceof Phaser.GameObjects.Container)
        .forEach((container) => container.disableInteractive());
      this.time.delayedCall(250, () => {
        this.makeButton(790, "NEXT STAGE", 0x18a77f, () => this.scene.start("GameScene"));
        this.makeButton(865, "TITLE", 0x26364d, () => this.scene.start("TitleScene"));
      });
    });
  }

  private makeButton(y: number, label: string, color: number, action: () => void): void {
    const panel = this.add.rectangle(0, 0, 330, 58, color).setStrokeStyle(2, 0xffffff, 0.4);
    const text = this.add.text(0, 0, label, {
      fontFamily: "Arial Black, Arial",
      fontSize: "23px",
      color: "#ffffff",
    }).setOrigin(0.5);
    this.add.container(CONFIG.width / 2, y, [panel, text])
      .setSize(330, 58)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", action);
  }
}
