import Phaser from "phaser";

export type PickupType = "coin" | "ally" | "rapidFire" | "damageBoost" | "magnet" | "heal";

const TEXTURES: Record<PickupType, string> = {
  coin: "pickup-coin",
  ally: "pickup-ally",
  rapidFire: "pickup-rapid",
  damageBoost: "pickup-damage",
  magnet: "pickup-magnet",
  heal: "pickup-heal",
};

export class Pickup extends Phaser.Physics.Arcade.Sprite {
  public pickupType: PickupType = "coin";

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, "pickup-coin");
  }

  spawn(x: number, y: number, type: PickupType, speed: number): void {
    this.pickupType = type;
    this.setTexture(TEXTURES[type]);
    this.enableBody(true, x, y, true, true);
    this.setVelocity(0, speed);
    this.setDepth(9);
  }

  deactivate(): void {
    this.disableBody(true, true);
  }
}
