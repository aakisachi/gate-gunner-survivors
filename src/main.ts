import Phaser from "phaser";
import { CONFIG } from "./config";
import { GameScene } from "./scenes/GameScene";
import { ResultScene } from "./scenes/ResultScene";
import { TitleScene } from "./scenes/TitleScene";
import { UIScene } from "./scenes/UIScene";
import "./style.css";

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game-container",
  width: CONFIG.width,
  height: CONFIG.height,
  backgroundColor: "#08111f",
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [TitleScene, GameScene, UIScene, ResultScene],
  input: {
    activePointers: 2,
  },
});
