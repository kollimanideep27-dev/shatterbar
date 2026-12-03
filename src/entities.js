// Structures, Build Pads, Enemies, Bosses, Pickups & Meta-UI Shards for SHATTERBAR
(() => {
  "use strict";

  const STRUCT_DEFS = {
    cultivator: {
      name: "Cultivator",
      icon: "🌱",
      color: "#4ade80",
      cost: { scrap: 25, flux: 0 },
      upgradeCost: (lv) => ({ scrap: 25 + lv * 18, flux: lv * 14 }),
      maxHp: (lv) => 110 + lv * 45,
      interval: (lv) => Math.max(2.6, 5.4 - lv * 0.9),
      fluxYield: (lv) => 5 + lv * 5,
    },
    turret: {
      name: "Turret Foundry",
      icon: "🔫",
      color: "#fbbf24",
      cost: { scrap: 40, flux: 15 },
      upgradeCost: (lv) => ({ scrap: 35 + lv * 22, flux: 15 + lv * 15 }),
      maxHp: (lv) => 140 + lv * 55,
      fireRate: (lv) => Math.max(0.28, 0.72 - lv * 0.14),
      range: (lv) => 280 + lv * 45,
    },
    fence: {
      name: "Kinetic Fence",
      icon: "🛡️",
      color: "#38bdf8",
      cost: { scrap: 20, flux: 0 },
      upgradeCost: (lv) => ({ scrap: 20 + lv * 16, flux: lv * 12 }),
      maxHp: (lv) => 170 + lv * 100,
      radius: 40,
    },
  };

  function createPads(cx, cy) {
    const pads = [];
    const dist = 138;
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6 - Math.PI / 2;
      pads.push({
        id: i,
        x: cx + Math.cos(ang) * dist,
        y: cy + Math.sin(ang) * dist,
        radius: 24,
        struct: null, // { type, level, hp, maxHp, timer, angle, hitFlash }
      });
    }
    return pads;
  }

  function spawnEnemy(kind, x, y, scale = 1) {
    if (kind === "sapper") {
      return {
        kind: "sapper",
        isBoss: false,
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 17,
        hp: Math.round(52 * scale),
        maxHp: Math.round(52 * scale),
        speed: 78 + scale * 8,
        damage: 18,
        color: "#fb923c",
        angle: 0,
        fireTimer: 0,
        hitFlash: 0,
        stunTimer: 0,
        scoreValue: 180,
      };
    }
    if (kind === "artillery") {
      return {
        kind: "artillery",
        isBoss: false,
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 16,
        hp: Math.round(44 * scale),
        maxHp: Math.round(44 * scale),
        speed: 64 + scale * 6,
        damage: 14,
        color: "#c084fc",
        angle: 0,
        fireTimer: 1.6,
        hitFlash: 0,
        stunTimer: 0,
        scoreValue: 200,
      };
    }
    // Default swarmer
    return {
      kind: "swarmer",
      isBoss: false,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 13,
      hp: Math.round(24 * scale),
      maxHp: Math.round(24 * scale),
      speed: 112 + scale * 12,
      damage: 14,
      color: "#fb7185",
      angle: 0,
      fireTimer: 0,
      hitFlash: 0,
      stunTimer: 0,
      scoreValue: 100,
    };
  }

  function spawnBoss(act, x, y, endlessScale = 1) {
    const configs = {
      1: {
        name: "SAWJAW // DELETION UNIT",
        hp: 580,
        speed: 74,
        radius: 34,
        color: "#f43f5e",
        fireInterval: 1.5,
      },
      2: {
        name: "NULL-TWIN // CORRUPTOR",
        hp: 940,
        speed: 86,
        radius: 38,
        color: "#e879f9",
        fireInterval: 1.25,
      },
      3: {
        name: "THE AUDITOR // KERNEL WIPER",
        hp: 1450,
        speed: 94,
        radius: 42,
        color: "#fbbf24",
        fireInterval: 1.0,
      },
    };
    const c = configs[Math.min(3, act)] || configs[3];
    const hpScaled = Math.round(c.hp * endlessScale);
    return {
      kind: "boss",
      isBoss: true,
      act,
      name: endlessScale > 1 ? `${c.name} MK.${Math.round(endlessScale)}` : c.name,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: c.radius,
      hp: hpScaled,
      maxHp: hpScaled,
      speed: c.speed,
      damage: 24,
      color: c.color,
      angle: 0,
      fireTimer: 1.2,
      fireInterval: c.fireInterval,
      shatterTimer: 5.5,
      hitFlash: 0,
      stunTimer: 0,
      phaseTick: 0,
      scoreValue: 1800 * act,
    };
  }

  window.GameEntities = {
    STRUCT_DEFS,
    createPads,
    spawnEnemy,
    spawnBoss,
  };
})();
