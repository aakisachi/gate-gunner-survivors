import Phaser from "phaser";

export class Ally extends Phaser.Physics.Arcade.Sprite {
  public formationIndex = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, "ally");
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(18);
    (this.body as Phaser.Physics.Arcade.Body).setSize(26, 34, true);
    scene.tweens.add({
      targets: this,
      scaleY: 0.97,
      yoyo: true,
      repeat: -1,
      duration: Phaser.Math.Between(270, 360),
      ease: "Sine.easeInOut",
    });
  }
}
