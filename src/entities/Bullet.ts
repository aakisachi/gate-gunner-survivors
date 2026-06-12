import Phaser from "phaser";

export class Bullet extends Phaser.Physics.Arcade.Sprite {
  public damage = 1;
  public tier = 1;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, "bullet-tier-1");
  }

  fire(
    x: number,
    y: number,
    velocityX: number,
    speed: number,
    damage: number,
    tier: number,
    scale: number,
  ): void {
    this.enableBody(true, x, y, true, true);
    this.damage = damage;
    this.tier = tier;
    this.setTexture(`bullet-tier-${tier}`);
    this.setScale(scale);
    this.setBlendMode(tier >= 3 ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    this.clearTint();
    this.setAlpha(1);
    this.setVelocity(velocityX, -speed);
    this.setDepth(12);
  }

  deactivate(): void {
    this.setBlendMode(Phaser.BlendModes.NORMAL);
    this.disableBody(true, true);
  }
}
