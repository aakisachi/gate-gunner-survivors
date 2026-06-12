/**
 * ゲーム内の調整値をすべてまとめた設定です。
 * 数字を変えたら `npm run build` でエラーがないか確認してください。
 */
export const CONFIG = {
  // 画面サイズ。縦長 9:16 の比率です。
  width: 540,
  height: 960,

  player: {
    // プレイヤーが立つ高さ。画面下からの距離です。
    y: 855,
    // 左右移動の速さです。キーボード操作に使います。
    moveSpeed: 390,
    // 1ステージ開始時の基本HPです。
    maxHp: 100,
    // 敵に触れた後、連続ダメージを防ぐ時間（ミリ秒）です。
    hitInvulnerabilityMs: 450,
  },

  bullets: {
    // 1発の基本ダメージです。
    baseDamage: 8,
    // 1秒に撃つ回数です。
    baseFireRate: 3.2,
    // 弾が上へ進む速さです。
    speed: 720,
    // 同時に画面へ出せる弾の上限です。
    poolSize: 420,
    // 複数弾の横方向の広がりです。
    spreadVelocity: 90,
    // ゲートによる連射速度の最大倍率です。
    maxFireRateMultiplier: 3.5,
    // 味方1人の弾が与えるダメージ倍率です。
    allyDamageMultiplier: 0.65,
  },

  allies: {
    // 同時に連れて歩ける味方の最大人数です。
    max: 8,
    // プレイヤーの位置へ追いつく滑らかさです。大きいほど速く追従します。
    followSpeed: 7,
    // 味方同士の横間隔と縦間隔です。
    horizontalSpacing: 48,
    verticalSpacing: 42,
  },

  enemies: {
    // 通常敵の基本HP、移動速度、接触ダメージです。
    baseHp: 20,
    baseSpeed: 62,
    contactDamage: 12,
    // ステージ序盤と終盤の出現間隔（ミリ秒）です。進行に合わせて短くなります。
    spawnIntervalStartMs: 1000,
    spawnIntervalEndMs: 450,
    // ステージ序盤と終盤の1集団あたりの最小・最大数です。
    groupSizeStart: { min: 2, max: 3 },
    groupSizeEnd: { min: 6, max: 9 },
    // ステージが進むごとのHP倍率、追加人数、速度倍率です。
    stageHpMultiplier: 1.45,
    stageCountAdd: 1,
    stageCountAddCap: 4,
    stageSpeedMultiplier: 1.06,
    stageSpeedMultiplierCap: 1.6,
    // 敵を同時に保持するプール（再利用枠）の上限です。
    poolSize: 150,
    // 通常敵を倒した時の基本コイン数です。
    coinDrop: 1,
    // 敵の種類ごとの能力と、出現し始める時期です。
    variants: {
      normal: {
        hpMultiplier: 1,
        speedMultiplier: 1,
        sizeMultiplier: 1,
        damageMultiplier: 1,
        coinMultiplier: 1,
        baseWeight: 100,
      },
      runner: {
        hpMultiplier: 0.6,
        speedMultiplier: 1.7,
        sizeMultiplier: 0.78,
        damageMultiplier: 0.8,
        coinMultiplier: 1,
        // ステージ1の中盤から出現し、終盤ほど比率が上がります。
        startStage: 1,
        startProgress: 0.42,
        maxWeight: 58,
      },
      tank: {
        hpMultiplier: 2.8,
        speedMultiplier: 0.55,
        sizeMultiplier: 1.6,
        damageMultiplier: 2,
        coinMultiplier: 3,
        // ステージ2から出現します。
        startStage: 2,
        startProgress: 0,
        maxWeight: 34,
      },
    },
    rush: {
      // ラッシュの間隔、出現数、警告表示時間です。
      intervalMs: 30000,
      minCount: 8,
      maxCount: 12,
      warningMs: 650,
    },
  },

  waves: {
    // HUD表示用のウェーブ時間（秒）です。
    secondsPerWave: 20,
  },

  gates: {
    // ゲートの最初の出現時間と、その後の出現間隔（秒）です。
    firstSpawnSeconds: 10,
    intervalSeconds: 16,
    // ゲートが下へ流れる速さです。
    speed: 118,
    // 2つとも良いゲートになる確率です。0.25 は25%です。
    doubleGoodChance: 0.25,
    // 各効果の固定値です。
    allyGain: 3,
    allyLoss: 2,
    damageGain: 5,
    healAmount: 20,
    shieldSeconds: 5,
    fireRateMultiplier: 2,
    slowFireMultiplier: 0.65,
  },

  pickups: {
    // ドロップ品が出る確率です。0.2 は20%です。
    dropChance: 0.2,
    // 画面下へ流れる速さです。
    fallSpeed: 92,
    // 一時強化の継続時間（秒）です。
    rapidFireSeconds: 5,
    damageBoostSeconds: 5,
    magnetSeconds: 5,
    // 一時強化の倍率です。
    rapidFireMultiplier: 1.8,
    damageBoostMultiplier: 1.8,
    // 磁石がアイテムを引き寄せる距離と速さです。
    magnetRadius: 250,
    magnetSpeed: 520,
    healAmount: 15,
    // 種類ごとの抽選比率です。数字が大きいほど出やすくなります。
    weights: {
      coin: 34,
      ally: 14,
      rapidFire: 14,
      damageBoost: 12,
      magnet: 12,
      heal: 14,
    },
  },

  boss: {
    // ボスの基本HPです。ステージ数に応じて敵と同様に増加します。
    baseHp: 1500,
    // ボスが下がれる限界の高さです。ここで止まって暴れ続けます。
    maxY: 770,
    // ボスが限界の高さへ下降する速さです。
    descentSpeed: 26,
    // プレイヤーの横位置へ寄る速さです。
    horizontalSpeed: 70,
    // 接触時の大ダメージです。
    contactDamage: 65,
    // HPがこの割合を下回ると激怒し、下降速度が上がります。
    enrageHpRatio: 0.3,
    enrageSpeedMultiplier: 1.5,
    // 通常敵を呼ぶ間隔と、1回に呼ぶ数の範囲です。
    summonIntervalMs: 4000,
    summonCount: { min: 2, max: 3 },
    // 登場警告を表示する時間です。
    warningDurationMs: 1200,
    // 撃破時にもらえるコインです。
    coinReward: 50,
  },

  gearTiers: {
    // damage + fireRate×4 + bulletCount×6 で見た目の段階を決めます。
    thresholds: [0, 32, 45, 62, 85],
    damageWeight: 1,
    fireRateWeight: 4,
    bulletCountWeight: 6,
    // 味方の弾をプレイヤー弾より少し小さくする倍率です。
    allyBulletScale: 0.82,
    // 段階ごとの弾の大きさ、残像数、マズルフラッシュの大きさです。
    bulletScales: [0.8, 0.9, 1, 1.12, 1.25],
    trailCounts: [0, 1, 2, 3, 4],
    muzzleFlashScales: [0.7, 0.85, 1, 1.2, 1.45],
  },

  stage: {
    // 通常ウェーブを続ける時間（秒）です。この時間後にボスが出ます。
    durationSeconds: 105,
  },

  upgrades: {
    // ステージクリア時に選べる永続強化の量です。
    damageAdd: 2,
    fireRatePercent: 10,
    maxHpAdd: 10,
    startAlliesAdd: 1,
    bulletSpeedPercent: 15,
    coinGainPercent: 20,
  },
} as const;

export type Config = typeof CONFIG;
