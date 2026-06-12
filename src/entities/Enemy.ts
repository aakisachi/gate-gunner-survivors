import Phaser from "phaser";

export type EnemyVariant = "normal" | "runner" | "tank";

interface EnemySpawnOptions {
  variant: EnemyVariant;
  hp: number;
  speed: number;
  contactDamage: number;
  coinMultiplier: number;
  sizeMultiplier: number;
  boss?: boolean;
}

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  public hp = 1;
  public maxHp = 1;
  public contactDamage = 1;
  public coinMultiplier = 1;
  public isBoss = false;
  public variant: EnemyVariant = "normal";
  public moveSpeed = 1;
  public enraged = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, "enemy-normal");
  }

  spawn(x: number, y: number, options: EnemySpawnOptions): void {
    this.scene.tweens.killTweensOf(this);
    this.enableBody(true, x, y, true, true);
    this.hp = options.hp;
    this.maxHp = options.hp;
    this.contactDamage = options.contactDamage;
    this.coinMultiplier = options.coinMultiplier;
    this.isBoss = options.boss ?? false;
    this.variant = options.variant;
    this.moveSpeed = options.speed;
    this.enraged = false;
    this.setTexture(this.isBoss ? "boss" : `enemy-${this.variant}`);
    this.setScale(options.sizeMultiplier);
    this.setAngle(0);
    this.setAlpha(1);
    this.setDepth(10);
    this.clearTint();

    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.isBoss) {
      body.setSize(136, 150, true);
    } else {
      body.setSize(42, 48, true);
    }

    this.scene.tweens.add({
      targets: this,
      angle: this.isBoss ? 4 : 7,
      duration: this.isBoss ? 680 : Phaser.Math.Between(380, 620),
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    // physics groupへ追加された後に呼ばれるため、速度設定は必ず最後に行います。
    this.setVelocity(0, options.speed);
  }

  takeDamage(amount: number): boolean {
    this.hp -= amount;
    return this.hp <= 0;
  }

  deactivate(): void {
    this.scene.tweens.killTweensOf(this);
    this.setAngle(0);
    this.clearTint();
    this.disableBody(true, true);
  }
}
