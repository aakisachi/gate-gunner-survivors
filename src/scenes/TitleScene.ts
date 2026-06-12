import Phaser from "phaser";
import { CONFIG } from "../config";
import { GameState } from "../state/GameState";

export class TitleScene extends Phaser.Scene {
  constructor() {
    super("TitleScene");
  }

  create(): void {
    GameState.load();
    this.cameras.main.setBackgroundColor("#08111f");
    this.add.grid(CONFIG.width / 2, CONFIG.height / 2, CONFIG.width, CONFIG.height, 54, 54, 0x0d1b2f, 1, 0x173354, 0.35);

    this.add.text(CONFIG.width / 2, 205, "GATE GUNNER", {
      fontFamily: "Arial Black, Arial",
      fontSize: "54px",
      fontStyle: "bold",
      color: "#ffffff",
      stroke: "#1098f7",
      strokeThickness: 8,
    }).setOrigin(0.5);
    this.add.text(CONFIG.width / 2, 270, "SURVIVORS", {
      fontFamily: "Arial Black, Arial",
      fontSize: "58px",
      fontStyle: "bold",
      color: "#41f5c0",
      stroke: "#063f4d",
      strokeThickness: 8,
    }).setOrigin(0.5);

    this.add.circle(CONFIG.width / 2, 400, 48, 0x2f80ed)
      .setStrokeStyle(7, 0xffffff);
    this.add.triangle(CONFIG.width / 2, 346, 0, 40, 22, 0, 44, 40, 0xffd166)
      .setOrigin(0.5);

    const summary = GameState.getUpgradeSummary();
    this.add.text(CONFIG.width / 2, 505, `STAGE ${GameState.stage}   COIN ${GameState.coins}\n${summary}`, {
      fontFamily: "Arial",
      fontSize: "19px",
      color: "#b9c9dd",
      align: "center",
      wordWrap: { width: 470 },
      lineSpacing: 8,
    }).setOrigin(0.5);

    if (GameState.hasSave()) {
      this.makeButton(650, "CONTINUE", 0x2f80ed, () => this.scene.start("GameScene"));
      this.makeButton(735, "NEW GAME", 0x26364d, () => {
        GameState.newGame();
        this.scene.start("GameScene");
      });
    } else {
      const tap = this.makeButton(680, "TAP TO START", 0x2f80ed, () => {
        GameState.newGame();
        this.scene.start("GameScene");
      });
      this.tweens.add({ targets: tap, scaleX: 1.04, scaleY: 1.04, yoyo: true, repeat: -1, duration: 650 });
    }

    this.add.text(CONFIG.width / 2, 885, "MOVE • CHOOSE • SURVIVE", {
      fontFamily: "Arial",
      fontSize: "17px",
      color: "#5f7692",
      letterSpacing: 4,
    }).setOrigin(0.5);
  }

  private makeButton(y: number, label: string, color: number, action: () => void): Phaser.GameObjects.Container {
    const background = this.add.rectangle(0, 0, 340, 64, color, 1)
      .setStrokeStyle(3, 0xffffff, 0.45);
    const text = this.add.text(0, 0, label, {
      fontFamily: "Arial Black, Arial",
      fontSize: "25px",
      fontStyle: "bold",
      color: "#ffffff",
    }).setOrigin(0.5);
    const button = this.add.container(CONFIG.width / 2, y, [background, text])
      .setSize(340, 64)
      .setInteractive({ useHandCursor: true });
    button.on("pointerdown", action);
    return button;
  }
}
