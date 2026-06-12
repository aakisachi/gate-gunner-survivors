import Phaser from "phaser";

export class Player extends Phaser.Physics.Arcade.Sprite {
  public readonly aura: Phaser.GameObjects.Arc;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, "player");
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.aura = scene.add.circle(x, y + 2, 31, 0x54c7ff, 0)
      .setStrokeStyle(3, 0x54c7ff, 0.45)
      .setDepth(17)
      .setVisible(false);
    this.setDepth(20);
    this.setCollideWorldBounds(true);
    this.setImmovable(true);
    (this.body as Phaser.Physics.Arcade.Body).setSize(30, 38, true);
    scene.tweens.add({
      targets: this,
      scaleY: 0.96,
      yoyo: true,
      repeat: -1,
      duration: 260,
      ease: "Sine.easeInOut",
    });
    scene.tweens.add({
      targets: this.aura,
      scale: 1.14,
      alpha: 0.2,
      yoyo: true,
      repeat: -1,
      duration: 620,
      ease: "Sine.easeInOut",
    });
  }

  setAuraVisible(visible: boolean): void {
    this.aura.setVisible(visible);
  }

  syncAura(): void {
    this.aura.setPosition(this.x, this.y + 2);
  }
}
