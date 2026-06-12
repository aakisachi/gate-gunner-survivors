import Phaser from "phaser";

export type GateEffect =
  | "allies"
  | "fireRate"
  | "damage"
  | "tripleShot"
  | "heal"
  | "shield"
  | "loseAllies"
  | "slowFire";

export interface GateDefinition {
  effect: GateEffect;
  label: string;
  good: boolean;
}

export class Gate extends Phaser.GameObjects.Container {
  public readonly definition: GateDefinition;
  public readonly pairId: number;
  private readonly panel: Phaser.GameObjects.Rectangle;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    definition: GateDefinition,
    pairId: number,
  ) {
    super(scene, x, y);
    this.definition = definition;
    this.pairId = pairId;

    const color = definition.good ? 0x24d4b0 : 0xff4f67;
    this.panel = scene.add.rectangle(0, 0, width, 105, color, 0.25)
      .setStrokeStyle(5, color, 0.95);
    const label = scene.add.text(0, 0, definition.label, {
      fontFamily: "Arial Black, Arial",
      fontSize: "27px",
      fontStyle: "bold",
      color: "#ffffff",
      align: "center",
      stroke: "#07111f",
      strokeThickness: 6,
    }).setOrigin(0.5);

    this.add([this.panel, label]);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(width, 105);
    body.setOffset(-width / 2, -52.5);
    this.setDepth(8);
  }

  setGateVelocity(speed: number): void {
    (this.body as Phaser.Physics.Arcade.Body).setVelocityY(speed);
  }
}
