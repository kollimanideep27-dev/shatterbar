// SHATTERBAR // Protocol Bounce — Core Engine, Combat, Base Defense, Meta-UI Shatter & Motion Graphics
(() => {
  "use strict";

  const WIDTH = 1120;
  const HEIGHT = 660;
  const WALL = 28;
  const CORE_X = WIDTH / 2;
  const CORE_Y = HEIGHT / 2;
  const CORE_RADIUS = 30;
  const STORAGE_KEY = "shatterbar_best_v1";

  const { STRUCT_DEFS, createPads, spawnEnemy, spawnBoss } = window.GameEntities;

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

  // DOM Elements
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hudTop = document.getElementById("hud-top");
  const hudBottom = document.getElementById("hud-bottom");
  const panelKernel = document.getElementById("panel-kernel");
  const uiKernelHp = document.getElementById("ui-kernel-hp");
  const barKernelHp = document.getElementById("bar-kernel-hp");
  const shardStatusKernel = document.getElementById("shard-status-kernel");
  const uiCoreHp = document.getElementById("ui-core-hp");
  const barCoreHp = document.getElementById("bar-core-hp");
  const uiWeaponTier = document.getElementById("ui-weapon-tier");
  const uiOverdriveTimer = document.getElementById("ui-overdrive-timer");

  const uiActLabel = document.getElementById("ui-act-label");
  const uiWaveNum = document.getElementById("ui-wave-num");
  const uiScrap = document.getElementById("ui-scrap");
  const uiFlux = document.getElementById("ui-flux");
  const uiCombo = document.getElementById("ui-combo");
  const uiScore = document.getElementById("ui-score");
  const uiRank = document.getElementById("ui-rank");

  const bossHud = document.getElementById("boss-hud");
  const uiBossName = document.getElementById("ui-boss-name");
  const uiBossHpText = document.getElementById("ui-boss-hp-text");
  const barBossHp = document.getElementById("bar-boss-hp");

  const kineticBanner = document.getElementById("kinetic-banner");
  const barDash = document.getElementById("bar-dash");
  const barParry = document.getElementById("bar-parry");

  const buildButtons = {
    cultivator: document.getElementById("btn-build-cultivator"),
    turret: document.getElementById("btn-build-turret"),
    fence: document.getElementById("btn-build-fence"),
  };
  const btnRepairAll = document.getElementById("btn-repair-all");

  const padInspector = document.getElementById("pad-inspector");
  const padInspectorTitle = document.getElementById("pad-inspector-title");
  const padInspectorSub = document.getElementById("pad-inspector-sub");
  const padActions = document.getElementById("pad-actions");
  const btnPadUpgrade = document.getElementById("btn-pad-upgrade");
  const btnPadSalvage = document.getElementById("btn-pad-salvage");

  const screenTitle = document.getElementById("screen-title");
  const screenOptions = document.getElementById("screen-options");
  const screenEnd = document.getElementById("screen-end");

  const uiBestScore = document.getElementById("ui-best-score");
  const uiBestRank = document.getElementById("ui-best-rank");

  const btnStart = document.getElementById("btn-start");
  const btnTitleOptions = document.getElementById("btn-title-options");
  const btnMute = document.getElementById("btn-mute");
  const btnPause = document.getElementById("btn-pause");
  const btnOptionsResume = document.getElementById("btn-options-resume");
  const btnOptionsRestart = document.getElementById("btn-options-restart");
  const btnEndless = document.getElementById("btn-endless");
  const btnRestart = document.getElementById("btn-restart");
  const btnEndTitle = document.getElementById("btn-end-title");

  const optVolume = document.getElementById("opt-volume");
  const optVolumeVal = document.getElementById("opt-volume-val");
  const optMute = document.getElementById("opt-mute");
  const optReducedShake = document.getElementById("opt-reduced-shake");
  const optReducedFlash = document.getElementById("opt-reduced-flash");
  const optColorblind = document.getElementById("opt-colorblind");

  const endBadge = document.getElementById("end-badge");
  const endTitle = document.getElementById("end-title");
  const endSubtitle = document.getElementById("end-subtitle");
  const endRank = document.getElementById("end-rank");
  const statScore = document.getElementById("stat-score");
  const statWave = document.getElementById("stat-wave");
  const statShards = document.getElementById("stat-shards");
  const statParries = document.getElementById("stat-parries");

  const audio = new window.ShatterAudio();
  const fx = new window.FxSystem(320);

  const options = {
    volume: 0.75,
    muted: false,
    reducedShake: false,
    reducedFlash: false,
    colorblind: true,
  };

  // Persistent High Score
  let bestRecord = { score: 0, rank: "D" };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) bestRecord = JSON.parse(raw);
  } catch (_) {}
  uiBestScore.textContent = String(bestRecord.score || 0);
  uiBestRank.textContent = bestRecord.rank || "D";

  // Game State
  const state = {
    mode: "title", // title | playing | paused | ended
    endless: false,
    wave: 1,
    act: 1,
    waveToSpawn: 0,
    waveSpawnTimer: 0,
    waveIntermission: 0,
    introTimer: 0,
    bannerTimer: 0,
    score: 0,
    combo: 1.0,
    comboTimer: 0,
    scrap: 55,
    flux: 25,
    coreHp: 100,
    coreMaxHp: 100,
    shardsReclaimed: 0,
    parriesLanded: 0,
    kills: 0,
    cacheTimer: 16,
    hitStop: 0,
    shake: 0,
    flashAlpha: 0,
    flashColor: "#ffffff",
    camX: 0,
    camY: 0,
    camZoom: 1,
    selectedBuild: null, // 'cultivator' | 'turret' | 'fence' | null
    selectedPadId: null,
    hoveredPadId: null,
    shatterCooldown: 0,
  };

  const player = {
    x: CORE_X,
    y: CORE_Y + 76,
    vx: 0,
    vy: 0,
    radius: 15,
    hp: 100,
    maxHp: 100,
    angle: -Math.PI / 2,
    fireTimer: 0,
    weaponTier: 1,
    overdriveTimer: 0,
    dashCooldown: 0,
    dashTimer: 0,
    dashVx: 0,
    dashVy: 0,
    parryCooldown: 0,
    parryTimer: 0,
    invulnTimer: 0,
    afterimages: [],
  };

  const input = {
    mx: WIDTH / 2,
    my: HEIGHT / 2,
    firing: false,
    keys: new Set(),
  };

  let pads = createPads(CORE_X, CORE_Y);
  let enemies = [];
  let bullets = [];
  let enemyBullets = [];
  let pickups = [];
  let shards = [];

  function computeRank(score, combo) {
    const metric = score + (combo - 1) * 600;
    if (metric >= 18000) return "SSS";
    if (metric >= 11000) return "SS";
    if (metric >= 6500) return "S";
    if (metric >= 3500) return "A";
    if (metric >= 1700) return "B";
    if (metric >= 700) return "C";
    return "D";
  }

  function showBanner(text, variant = "normal", duration = 2.2) {
    kineticBanner.textContent = text;
    kineticBanner.className = "kinetic-banner";
    if (variant === "alert") kineticBanner.classList.add("alert");
    if (variant === "surge") kineticBanner.classList.add("surge");
    kineticBanner.classList.remove("hidden");
    state.bannerTimer = duration;
  }

  function addShake(amount) {
    if (options.reducedShake) return;
    state.shake = Math.min(20, Math.max(state.shake, amount));
  }

  function addFlash(color, alpha) {
    if (options.reducedFlash) return;
    state.flashColor = color;
    state.flashAlpha = Math.max(state.flashAlpha, alpha);
  }

  function addScore(basePoints) {
    const gained = Math.round(basePoints * state.combo);
    state.score += gained;
    state.combo = Math.min(8.0, Number((state.combo + 0.15).toFixed(2)));
    state.comboTimer = 4.5;
    return gained;
  }

  function resetRun() {
    fx.clear();
    pads = createPads(CORE_X, CORE_Y);
    enemies = [];
    bullets = [];
    enemyBullets = [];
    pickups = [];
    shards = [];

    state.mode = "playing";
    state.endless = false;
    state.wave = 1;
    state.act = 1;
    state.score = 0;
    state.combo = 1.0;
    state.comboTimer = 0;
    state.scrap = 70;
    state.flux = 35;
    state.coreHp = 100;
    state.coreMaxHp = 100;
    state.shardsReclaimed = 0;
    state.parriesLanded = 0;
    state.kills = 0;
    state.cacheTimer = 15;
    state.hitStop = 0;
    state.shake = 0;
    state.flashAlpha = 0;
    state.camX = 0;
    state.camY = 0;
    state.camZoom = 1.05;
    state.introTimer = 1.8;
    state.selectedBuild = null;
    state.selectedPadId = null;
    state.shatterCooldown = 2.0;

    player.x = CORE_X;
    player.y = CORE_Y + 76;
    player.vx = 0;
    player.vy = 0;
    player.hp = 100;
    player.maxHp = 100;
    player.weaponTier = 1;
    player.overdriveTimer = 0;
    player.dashCooldown = 0;
    player.dashTimer = 0;
    player.parryCooldown = 0;
    player.parryTimer = 0;
    player.invulnTimer = 0;
    player.afterimages = [];

    // Start with 1 helpful Cultivator already planted on Pad 0 so the player immediately sees cultivation!
    pads[0].struct = {
      type: "cultivator",
      level: 1,
      hp: STRUCT_DEFS.cultivator.maxHp(1),
      maxHp: STRUCT_DEFS.cultivator.maxHp(1),
      timer: 2.0,
      angle: 0,
      hitFlash: 0,
    };

    setupWave(1);
    showBanner("ACT I // FRAGMENTATION", "normal", 2.3);

    hudTop.classList.remove("hidden");
    hudBottom.classList.remove("hidden");
    bossHud.classList.add("hidden");
    padInspector.classList.add("hidden");
    screenTitle.classList.add("hidden");
    screenOptions.classList.add("hidden");
    screenEnd.classList.add("hidden");

    audio.unlock();
    audio.startMusic();
    syncHud();
  }

  function setupWave(waveNum) {
    state.wave = waveNum;
    state.act = waveNum <= 3 ? 1 : waveNum <= 6 ? 2 : 3;
    state.waveIntermission = 0;

    const isBossWave = waveNum % 3 === 0;
    // A gentler opening leaves time to learn movement, building and parries.
    state.waveToSpawn = isBossWave ? 2 + waveNum : 4 + waveNum;
    state.waveSpawnTimer = 0.4;

    if (isBossWave) {
      const actNum = Math.min(3, Math.floor(waveNum / 3));
      const endlessScale = waveNum > 9 ? 1 + (waveNum - 9) * 0.28 : 1;
      const boss = spawnBoss(actNum, WIDTH / 2, -40, endlessScale);
      enemies.push(boss);
      audio.playBossAlarm();
      addShake(11);
      fx.emitGlitch(WIDTH, HEIGHT, 6);
      showBanner(`WARNING // ${boss.name}`, "alert", 2.6);
    } else if (waveNum === 4) {
      showBanner("ACT II // SYSTEM COLLAPSE", "alert", 2.4);
    } else if (waveNum === 7) {
      showBanner("ACT III // TOTAL OVERRIDE", "alert", 2.4);
    } else if (waveNum > 1) {
      showBanner(`WAVE ${waveNum} // INCOMING`, "normal", 1.8);
    }
  }

  function recalcPlayerWeaponTier() {
    let foundryPower = 0;
    for (const p of pads) {
      if (p.struct && p.struct.type === "turret") {
        foundryPower += p.struct.level;
      }
    }
    if (foundryPower >= 5) player.weaponTier = 4;
    else if (foundryPower >= 3) player.weaponTier = 3;
    else if (foundryPower >= 1) player.weaponTier = 2;
    else player.weaponTier = 1;
  }

  function selectBuildType(type) {
    state.selectedBuild = state.selectedBuild === type ? null : type;
    state.selectedPadId = null;
    syncBuildButtons();
    if (state.selectedBuild) {
      padInspector.classList.remove("hidden");
      padInspectorTitle.textContent = `Build ${STRUCT_DEFS[type].icon} ${STRUCT_DEFS[type].name}`;
      padInspectorSub.textContent = "Click any glowing Pad around your Core to deploy (Esc to cancel)";
      padActions.classList.add("hidden");
    } else {
      padInspector.classList.add("hidden");
    }
  }

  function syncBuildButtons() {
    for (const [k, btn] of Object.entries(buildButtons)) {
      btn.classList.toggle("active", state.selectedBuild === k);
      const cost = STRUCT_DEFS[k].cost;
      const afford = state.scrap >= cost.scrap && state.flux >= cost.flux;
      btn.classList.toggle("cant-afford", !afford);
    }
    btnRepairAll.classList.toggle("cant-afford", state.scrap < 15);
  }

  function tryBuildOnPad(pad, type) {
    const def = STRUCT_DEFS[type];
    if (state.scrap < def.cost.scrap || state.flux < def.cost.flux) {
      fx.emitText(pad.x, pad.y - 24, "NEED RESOURCES!", "#fda4af", 13);
      return false;
    }
    state.scrap -= def.cost.scrap;
    state.flux -= def.cost.flux;
    pad.struct = {
      type,
      level: 1,
      hp: def.maxHp(1),
      maxHp: def.maxHp(1),
      timer: 0.4,
      angle: 0,
      hitFlash: 0,
    };
    recalcPlayerWeaponTier();
    audio.playBuild();
    fx.emitShockwave(pad.x, pad.y, 58, def.color, 3);
    fx.emitBurst(pad.x, pad.y, 14, { color: def.color });
    fx.emitText(pad.x, pad.y - 26, `${def.name.toUpperCase()} BUILT!`, def.color, 13);
    state.selectedBuild = null;
    padInspector.classList.add("hidden");
    syncBuildButtons();
    return true;
  }

  function upgradeSelectedPad() {
    if (state.selectedPadId === null) return;
    const pad = pads[state.selectedPadId];
    if (!pad || !pad.struct || pad.struct.level >= 3) return;
    const def = STRUCT_DEFS[pad.struct.type];
    const cost = def.upgradeCost(pad.struct.level);
    if (state.scrap < cost.scrap || state.flux < cost.flux) {
      fx.emitText(pad.x, pad.y - 24, `NEED ${cost.scrap}⚙ ${cost.flux}⚡`, "#fda4af", 12);
      return;
    }
    state.scrap -= cost.scrap;
    state.flux -= cost.flux;
    pad.struct.level += 1;
    pad.struct.maxHp = def.maxHp(pad.struct.level);
    pad.struct.hp = pad.struct.maxHp;
    recalcPlayerWeaponTier();
    audio.playBuild();
    fx.emitShockwave(pad.x, pad.y, 68, "#fde68a", 3.5);
    fx.emitText(pad.x, pad.y - 28, `LV.${pad.struct.level} UPGRADE!`, "#fde68a", 14);
    openPadInspector(pad);
  }

  function salvageSelectedPad() {
    if (state.selectedPadId === null) return;
    const pad = pads[state.selectedPadId];
    if (!pad || !pad.struct) return;
    pad.struct = null;
    state.scrap += 12;
    recalcPlayerWeaponTier();
    audio.playRicochet();
    fx.emitBurst(pad.x, pad.y, 10, { color: "#94a3b8" });
    padInspector.classList.add("hidden");
    state.selectedPadId = null;
  }

  function repairAllStructures() {
    const damaged = pads.filter((p) => p.struct && p.struct.hp < p.struct.maxHp);
    if (damaged.length === 0 && state.coreHp >= state.coreMaxHp) {
      fx.emitText(CORE_X, CORE_Y - 40, "BASE AT FULL HP", "#94a3b8", 12);
      return;
    }
    if (state.scrap < 15) {
      fx.emitText(CORE_X, CORE_Y - 40, "NEED 15⚙ TO REPAIR", "#fda4af", 12);
      return;
    }
    state.scrap -= 15;
    for (const p of damaged) {
      p.struct.hp = p.struct.maxHp;
      fx.emitBurst(p.x, p.y, 8, { color: "#4ade80" });
    }
    state.coreHp = Math.min(state.coreMaxHp, state.coreHp + 20);
    audio.playBuild();
    fx.emitShockwave(CORE_X, CORE_Y, 155, "#4ade80", 3);
    fx.emitText(CORE_X, CORE_Y - 42, "BASE REPAIRED!", "#86efac", 14);
  }

  function openPadInspector(pad) {
    state.selectedPadId = pad.id;
    padInspector.classList.remove("hidden");
    if (!pad.struct) {
      padInspectorTitle.textContent = `Empty Pad #${pad.id + 1}`;
      padInspectorSub.textContent = "Press [1] Cultivator, [2] Foundry, or [3] Fence";
      padActions.classList.add("hidden");
    } else {
      const s = pad.struct;
      const def = STRUCT_DEFS[s.type];
      padInspectorTitle.textContent = `${def.icon} ${def.name} Lv.${s.level} (${Math.ceil(s.hp)}/${s.maxHp} HP)`;
      if (s.level < 3) {
        const c = def.upgradeCost(s.level);
        padInspectorSub.textContent = `Upgrade to Lv.${s.level + 1}: ${c.scrap}⚙ + ${c.flux}⚡`;
        btnPadUpgrade.classList.remove("hidden");
      } else {
        padInspectorSub.textContent = "MAX LEVEL REACHED";
        btnPadUpgrade.classList.add("hidden");
      }
      padActions.classList.remove("hidden");
    }
  }

  // Abilities
  function triggerDash() {
    if (state.mode !== "playing" || player.dashCooldown > 0) return;
    let dx = 0;
    let dy = 0;
    if (input.keys.has("KeyW") || input.keys.has("ArrowUp")) dy -= 1;
    if (input.keys.has("KeyS") || input.keys.has("ArrowDown")) dy += 1;
    if (input.keys.has("KeyA") || input.keys.has("ArrowLeft")) dx -= 1;
    if (input.keys.has("KeyD") || input.keys.has("ArrowRight")) dx += 1;
    if (dx === 0 && dy === 0) {
      dx = Math.cos(player.angle);
      dy = Math.sin(player.angle);
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    player.dashTimer = 0.18;
    player.dashCooldown = 1.35;
    player.invulnTimer = Math.max(player.invulnTimer, 0.24);
    player.dashVx = dx * 760;
    player.dashVy = dy * 760;
    audio.playDash();
    fx.emitBurst(player.x, player.y, 12, { color: "#38bdf8", speedMax: 180 });
  }

  function triggerParry() {
    if (state.mode !== "playing" || player.parryCooldown > 0) return;
    player.parryTimer = 0.27;
    player.parryCooldown = 1.45;
    audio.playDash();
    fx.emitShockwave(player.x, player.y, 58, "#fde047", 3.5);
  }

  function firePlayerWeapons() {
    const overdrive = player.overdriveTimer > 0;
    const tier = overdrive ? Math.max(player.weaponTier + 1, 3) : player.weaponTier;
    const baseAngle = player.angle;
    const muzzle = 18;
    const mx = player.x + Math.cos(baseAngle) * muzzle;
    const my = player.y + Math.sin(baseAngle) * muzzle;

    const makeBolt = (ang, offsetPerp = 0, bounces = 1, dmg = 14, piercing = false) => {
      const px = mx + Math.cos(ang + Math.PI / 2) * offsetPerp;
      const py = my + Math.sin(ang + Math.PI / 2) * offsetPerp;
      const speed = overdrive ? 760 : 650;
      bullets.push({
        x: px,
        y: py,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        radius: overdrive ? 6 : 5,
        damage: overdrive ? dmg + 5 : dmg,
        bouncesLeft: overdrive ? bounces + 1 : bounces,
        piercing: piercing || overdrive,
        hitIds: new Set(),
        color: overdrive ? "#fbbf24" : tier >= 3 ? "#38bdf8" : "#5eead4",
        life: 1.6,
      });
    };

    if (tier === 1) {
      makeBolt(baseAngle, 0, 1, 15, false);
    } else if (tier === 2) {
      // Double-Loaded twin barrels!
      makeBolt(baseAngle, -6, 1, 13, false);
      makeBolt(baseAngle, 6, 1, 13, false);
    } else if (tier === 3) {
      makeBolt(baseAngle, 0, 2, 14, false);
      makeBolt(baseAngle - 0.14, -5, 2, 12, false);
      makeBolt(baseAngle + 0.14, 5, 2, 12, false);
    } else {
      // Lv.4 Hyper Rail
      makeBolt(baseAngle, -6, 3, 15, true);
      makeBolt(baseAngle, 6, 3, 15, true);
      makeBolt(baseAngle - 0.16, 0, 2, 12, false);
      makeBolt(baseAngle + 0.16, 0, 2, 12, false);
    }

    audio.playShoot(tier, overdrive);
  }

  function shatterHudShard(kind = "hp") {
    if (shards.length >= 2 || state.shatterCooldown > 0) return;
    state.shatterCooldown = 4.5;
    const labels = {
      hp: { text: "♥ HEALTH SHARD", color: "#4ade80" },
      weapon: { text: "⚡ OVERDRIVE SHARD", color: "#fbbf24" },
      audio: { text: "♫ AUDIO STEM", color: "#c084fc" },
    };
    const info = labels[kind] || labels.hp;
    const ang = Math.random() * Math.PI * 2;
    shards.push({
      kind,
      label: info.text,
      color: info.color,
      x: clamp(player.x + Math.cos(ang) * 40, WALL + 40, WIDTH - WALL - 40),
      y: clamp(player.y + Math.sin(ang) * 40, WALL + 40, HEIGHT - WALL - 40),
      vx: Math.cos(ang) * 260,
      vy: Math.sin(ang) * 260,
      radius: 19,
      bounceMult: 1,
      launched: false,
      grace: 0.45,
      rot: 0,
    });
    audio.playShatter();
    fx.emitGlitch(WIDTH, HEIGHT, 5);
    addShake(10);
    showBanner("HUD SHATTERED — BOUNCE IT BACK!", "alert", 2.0);
  }

  function damagePlayer(amount, causeShatter = false) {
    if (player.invulnTimer > 0 || state.mode !== "playing") return;
    player.hp = Math.max(0, player.hp - amount);
    player.invulnTimer = 0.65;
    state.combo = Math.max(1.0, Number((state.combo - 0.4).toFixed(2)));
    addShake(8);
    addFlash("#fb7185", 0.22);
    fx.emitBurst(player.x, player.y, 14, { color: "#fb7185" });

    if ((causeShatter || amount >= 16) && player.hp > 0) {
      const kinds = ["hp", "weapon", "audio"];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      shatterHudShard(kind);
    }

    if (player.hp <= 0) {
      endRun(false);
    }
  }

  function spawnClutchCache() {
    const corners = [
      { x: 110, y: 110 },
      { x: WIDTH - 110, y: 110 },
      { x: 110, y: HEIGHT - 110 },
      { x: WIDTH - 110, y: HEIGHT - 110 },
    ];
    let best = corners[0];
    let bestD = 0;
    for (const c of corners) {
      const d = dist(player.x, player.y, c.x, c.y);
      if (d > bestD) {
        bestD = d;
        best = c;
      }
    }
    pickups.push({
      kind: "overdrive",
      x: best.x,
      y: best.y,
      vx: 0,
      vy: 0,
      radius: 17,
      life: 16,
      pulse: 0,
    });
    fx.emitShockwave(best.x, best.y, 75, "#fbbf24", 3);
    showBanner("OVERDRIVE CACHE DROPPED — GRAB IT!", "surge", 2.1);
  }

  function spawnLootDrop(enemy) {
    const count = enemy.isBoss ? 8 : enemy.kind === "sapper" ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 90;
      const isFlux = i % 2 === 1;
      pickups.push({
        kind: isFlux ? "flux" : "scrap",
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: 9,
        life: 14,
        pulse: Math.random() * 6,
      });
    }
    if (enemy.isBoss || Math.random() < 0.22) {
      pickups.push({
        kind: "heal",
        x: enemy.x,
        y: enemy.y,
        vx: (Math.random() - 0.5) * 70,
        vy: (Math.random() - 0.5) * 70,
        radius: 10,
        life: 14,
        pulse: 0,
      });
    }
  }

  function handleEnemyKilled(idx) {
    const e = enemies[idx];
    if (!e) return;
    enemies.splice(idx, 1);
    state.kills += 1;
    const pts = addScore(e.scoreValue);
    audio.playKill(e.isBoss);
    addShake(e.isBoss ? 14 : 4);
    fx.emitBurst(e.x, e.y, e.isBoss ? 36 : 12, { color: e.color, speedMax: e.isBoss ? 300 : 190 });
    fx.emitText(e.x, e.y - 16, `+${pts}`, "#fde68a", e.isBoss ? 18 : 13);
    spawnLootDrop(e);

    if (e.isBoss) {
      state.hitStop = 0.065;
      fx.emitShockwave(e.x, e.y, 180, "#fbbf24", 5);
      bossHud.classList.add("hidden");
      if (state.wave === 9 && !state.endless) {
        endRun(true);
      }
    }
  }

  function endRun(won) {
    state.mode = "ended";
    audio.stopMusic();
    if (won) audio.playVictory();
    else audio.playDefeat();

    const rank = computeRank(state.score, state.combo);
    if (state.score > (bestRecord.score || 0)) {
      bestRecord = { score: state.score, rank };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(bestRecord));
      } catch (_) {}
      uiBestScore.textContent = String(bestRecord.score);
      uiBestRank.textContent = bestRecord.rank;
    }

    endRank.textContent = rank;
    endRank.className = `rank-badge rank-${rank.toLowerCase()}`;
    statScore.textContent = String(state.score);
    statWave.textContent = String(state.wave);
    statShards.textContent = String(state.shardsReclaimed);
    statParries.textContent = String(state.parriesLanded);

    if (won) {
      endBadge.textContent = "PROTOCOL COMPLETE";
      endBadge.classList.remove("lose");
      endTitle.textContent = "SYSTEM BOUNCED BACK";
      endSubtitle.textContent = "The Auditor was dismantled. Push into Endless Overdrive for an SSS score!";
      btnEndless.classList.remove("hidden");
    } else {
      endBadge.textContent = "THE SANCTUARY FELL SILENT";
      endBadge.classList.add("lose");
      endTitle.textContent = "THE ARCHIVE REMEMBERS";
      endSubtitle.textContent = "The Core's light faded, but the Archive keeps every brave defense. Rebuild, return their fire with a parry, and help the Sanctuary bounce back.";
      btnEndless.classList.add("hidden");
    }

    screenEnd.classList.remove("hidden");
  }

  // Input listeners
  function canvasCoords(cx, cy) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((cx - r.left) / r.width) * WIDTH,
      y: ((cy - r.top) / r.height) * HEIGHT,
    };
  }

  canvas.addEventListener("pointermove", (e) => {
    const p = canvasCoords(e.clientX, e.clientY);
    input.mx = p.x;
    input.my = p.y;
    state.hoveredPadId = null;
    for (const pad of pads) {
      if (dist(p.x, p.y, pad.x, pad.y) <= pad.radius + 10) {
        state.hoveredPadId = pad.id;
        break;
      }
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (state.mode !== "playing") return;
    audio.unlock();
    const p = canvasCoords(e.clientX, e.clientY);
    input.mx = p.x;
    input.my = p.y;

    if (e.button === 2) {
      triggerParry();
      return;
    }

    // Check if user clicked a Build Pad
    for (const pad of pads) {
      if (dist(p.x, p.y, pad.x, pad.y) <= pad.radius + 10) {
        if (state.selectedBuild && !pad.struct) {
          tryBuildOnPad(pad, state.selectedBuild);
          return;
        }
        if (pad.struct) {
          openPadInspector(pad);
          return;
        }
        if (state.selectedBuild) {
          fx.emitText(pad.x, pad.y - 24, "PAD OCCUPIED", "#94a3b8", 12);
          return;
        }
      }
    }

    if (state.selectedPadId !== null) {
      state.selectedPadId = null;
      padInspector.classList.add("hidden");
    }
    input.firing = true;
  });

  window.addEventListener("pointerup", () => {
    input.firing = false;
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  window.addEventListener("keydown", (e) => {
    if (e.code === "Escape") {
      if (state.selectedBuild || state.selectedPadId !== null) {
        state.selectedBuild = null;
        state.selectedPadId = null;
        padInspector.classList.add("hidden");
        syncBuildButtons();
        return;
      }
      if (state.mode === "playing") openOptions(true);
      else if (state.mode === "paused") closeOptions();
      return;
    }

    if (e.code === "KeyP") {
      if (state.mode === "playing") openOptions(true);
      else if (state.mode === "paused") closeOptions();
      return;
    }

    if (e.code === "KeyM") {
      toggleMute();
      return;
    }

    if (state.mode !== "playing") return;

    if (e.code === "Digit1") selectBuildType("cultivator");
    else if (e.code === "Digit2") selectBuildType("turret");
    else if (e.code === "Digit3") selectBuildType("fence");
    else if (e.code === "KeyF") repairAllStructures();
    else if (e.code === "ShiftLeft" || e.code === "ShiftRight") triggerDash();
    else if (e.code === "Space") {
      e.preventDefault();
      triggerParry();
    }

    input.keys.add(e.code);
  });

  window.addEventListener("keyup", (e) => input.keys.delete(e.code));

  // UI Event Bindings
  Object.entries(buildButtons).forEach(([type, btn]) => {
    btn.addEventListener("click", () => selectBuildType(type));
  });
  btnRepairAll.addEventListener("click", repairAllStructures);
  btnPadUpgrade.addEventListener("click", upgradeSelectedPad);
  btnPadSalvage.addEventListener("click", salvageSelectedPad);

  function openOptions(fromPlaying) {
    if (fromPlaying) {
      state.mode = "paused";
      btnOptionsRestart.classList.remove("hidden");
    } else {
      btnOptionsRestart.classList.add("hidden");
    }
    screenOptions.classList.remove("hidden");
  }

  function closeOptions() {
    screenOptions.classList.add("hidden");
    if (state.mode === "paused") state.mode = "playing";
  }

  function toggleMute() {
    options.muted = !options.muted;
    optMute.checked = options.muted;
    audio.setMuted(options.muted);
    btnMute.textContent = options.muted ? "🔇" : "🔊";
  }

  btnStart.addEventListener("click", resetRun);
  btnRestart.addEventListener("click", resetRun);
  btnOptionsRestart.addEventListener("click", resetRun);
  btnEndless.addEventListener("click", () => {
    state.endless = true;
    state.mode = "playing";
    screenEnd.classList.add("hidden");
    audio.startMusic();
    setupWave(10);
    showBanner("ENDLESS OVERDRIVE // SSS HUNT", "surge", 2.4);
  });

  btnTitleOptions.addEventListener("click", () => openOptions(false));
  btnPause.addEventListener("click", () => {
    if (state.mode === "playing") openOptions(true);
    else if (state.mode === "paused") closeOptions();
  });
  btnOptionsResume.addEventListener("click", closeOptions);
  btnMute.addEventListener("click", toggleMute);

  btnEndTitle.addEventListener("click", () => {
    audio.stopMusic();
    state.mode = "title";
    hudTop.classList.add("hidden");
    hudBottom.classList.add("hidden");
    bossHud.classList.add("hidden");
    screenEnd.classList.add("hidden");
    screenTitle.classList.remove("hidden");
  });

  optVolume.addEventListener("input", () => {
    const v = Number(optVolume.value);
    options.volume = v / 100;
    optVolumeVal.textContent = `${v}%`;
    audio.setVolume(options.volume);
  });
  optMute.addEventListener("change", () => {
    options.muted = optMute.checked;
    audio.setMuted(options.muted);
    btnMute.textContent = options.muted ? "🔇" : "🔊";
  });
  optReducedShake.addEventListener("change", () => (options.reducedShake = optReducedShake.checked));
  optReducedFlash.addEventListener("change", () => (options.reducedFlash = optReducedFlash.checked));
  optColorblind.addEventListener("change", () => (options.colorblind = optColorblind.checked));

  // Main Update
  function update(rawDt) {
    const dtClamped = Math.min(0.05, rawDt);
    if (state.mode !== "playing") return;

    if (state.hitStop > 0) {
      state.hitStop -= dtClamped;
      state.shake = Math.max(0, state.shake - dtClamped * 50);
      return;
    }

    // Gentle tactical slow-mo when placing a structure on a build pad
    const tacticalSlow = state.selectedBuild && state.hoveredPadId !== null ? 0.55 : 1.0;
    const dt = dtClamped * tacticalSlow;

    state.introTimer = Math.max(0, state.introTimer - dtClamped);
    state.shatterCooldown = Math.max(0, state.shatterCooldown - dt);
    state.shake = Math.max(0, state.shake - dtClamped * 46);
    state.flashAlpha = Math.max(0, state.flashAlpha - dtClamped * 2.8);

    if (state.bannerTimer > 0) {
      state.bannerTimer -= dtClamped;
      if (state.bannerTimer <= 0) kineticBanner.classList.add("hidden");
    }

    // Camera zoom & follow offset
    const targetZoom = player.overdriveTimer > 0 ? 1.03 : 1.0;
    state.camZoom = lerp(state.camZoom, targetZoom, dtClamped * 5);
    state.camX = lerp(state.camX, ((WIDTH / 2 - player.x) / WIDTH) * 28, dtClamped * 6);
    state.camY = lerp(state.camY, ((HEIGHT / 2 - player.y) / HEIGHT) * 20, dtClamped * 6);

    // Reactive Music State
    const audioDetached = shards.some((s) => s.kind === "audio");
    audio.setReactiveState({
      audioDetached,
      critical: player.hp < 30 || state.coreHp < 30,
      highEnergy: player.overdriveTimer > 0 || state.combo >= 3 || enemies.some((e) => e.isBoss),
    });

    // Combo decay
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
    } else {
      state.combo = Math.max(1.0, Number((state.combo - dt * 0.45).toFixed(2)));
    }

    // Clutch Overdrive Cache spawner
    state.cacheTimer -= dt;
    const isEmergency = player.hp < 38 || state.coreHp < 38;
    if (state.cacheTimer <= 0 || (isEmergency && state.cacheTimer < 10 && !pickups.some((p) => p.kind === "overdrive"))) {
      spawnClutchCache();
      state.cacheTimer = 24;
    }

    // Wave Spawner
    if (state.waveIntermission > 0) {
      state.waveIntermission -= dt;
      if (state.waveIntermission <= 0) {
        setupWave(state.wave + 1);
      }
    } else if (state.waveToSpawn > 0) {
      state.waveSpawnTimer -= dt;
      if (state.waveSpawnTimer <= 0) {
        const edge = Math.floor(Math.random() * 4);
        const sx = edge === 0 ? -24 : edge === 1 ? WIDTH + 24 : 40 + Math.random() * (WIDTH - 80);
        const sy = edge === 2 ? -24 : edge === 3 ? HEIGHT + 24 : 40 + Math.random() * (HEIGHT - 80);
        const roll = Math.random();
        let kind = "swarmer";
        if (state.wave >= 2 && roll < 0.28) kind = "sapper";
        else if (state.wave >= 3 && roll < 0.5) kind = "artillery";
        enemies.push(spawnEnemy(kind, sx, sy, 1 + (state.wave - 1) * 0.10));
        state.waveToSpawn -= 1;
        state.waveSpawnTimer = Math.max(0.7, 1.75 - state.wave * 0.09);
      }
    } else if (enemies.length === 0) {
      state.waveIntermission = 2.6;
      state.scrap += 15;
      showBanner("WAVE CLEARED! +15⚙ BONUS", "surge", 2.0);
    }

    updatePlayer(dt);
    updateStructures(dt);
    updateBullets(dt);
    updateShards(dt);
    updateEnemies(dt);
    updatePickups(dt);
    fx.update(dt);
    syncHud();
  }

  function updatePlayer(dt) {
    player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    player.parryCooldown = Math.max(0, player.parryCooldown - dt);
    player.parryTimer = Math.max(0, player.parryTimer - dt);
    player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    player.overdriveTimer = Math.max(0, player.overdriveTimer - dt);
    player.fireTimer = Math.max(0, player.fireTimer - dt);

    player.angle = Math.atan2(input.my - player.y, input.mx - player.x);

    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.x += player.dashVx * dt;
      player.y += player.dashVy * dt;
      player.afterimages.push({ x: player.x, y: player.y, life: 0.18 });

      // Dash smashes enemies and launches shards!
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (dist(player.x, player.y, e.x, e.y) < player.radius + e.radius + 8) {
          e.hp -= 24;
          e.hitFlash = 1;
          e.stunTimer = 0.5;
          if (e.hp <= 0) handleEnemyKilled(i);
        }
      }
    } else {
      let mx = 0;
      let my = 0;
      if (input.keys.has("KeyW") || input.keys.has("ArrowUp")) my -= 1;
      if (input.keys.has("KeyS") || input.keys.has("ArrowDown")) my += 1;
      if (input.keys.has("KeyA") || input.keys.has("ArrowLeft")) mx -= 1;
      if (input.keys.has("KeyD") || input.keys.has("ArrowRight")) mx += 1;
      if (mx !== 0 || my !== 0) {
        const l = Math.hypot(mx, my);
        mx /= l;
        my /= l;
      }
      const speed = player.overdriveTimer > 0 ? 320 : 275;
      player.vx = lerp(player.vx, mx * speed, Math.min(1, dt * 16));
      player.vy = lerp(player.vy, my * speed, Math.min(1, dt * 16));
      player.x += player.vx * dt;
      player.y += player.vy * dt;
    }

    player.x = clamp(player.x, WALL + player.radius, WIDTH - WALL - player.radius);
    player.y = clamp(player.y, WALL + player.radius, HEIGHT - WALL - player.radius);

    for (let i = player.afterimages.length - 1; i >= 0; i--) {
      player.afterimages[i].life -= dt;
      if (player.afterimages[i].life <= 0) player.afterimages.splice(i, 1);
    }

    if (input.firing && player.fireTimer <= 0 && !state.selectedBuild) {
      firePlayerWeapons();
      player.fireTimer = player.overdriveTimer > 0 ? 0.12 : 0.21;
    }
  }

  function updateStructures(dt) {
    for (const pad of pads) {
      const s = pad.struct;
      if (!s) continue;
      s.hitFlash = Math.max(0, s.hitFlash - dt * 5);

      if (s.type === "cultivator") {
        s.timer -= dt;
        if (s.timer <= 0) {
          const def = STRUCT_DEFS.cultivator;
          s.timer = def.interval(s.level);
          const yieldAmt = def.fluxYield(s.level);
          state.flux += yieldAmt;
          audio.playHarvest();
          fx.emitBurst(pad.x, pad.y, 8, { color: "#4ade80" });
          fx.emitText(pad.x, pad.y - 22, `+${yieldAmt}⚡`, "#5eead4", 12);

          // Periodically pop a Heal Orb near the cultivator
          if (Math.random() < 0.55) {
            const ang = Math.random() * Math.PI * 2;
            pickups.push({
              kind: "heal",
              x: pad.x + Math.cos(ang) * 28,
              y: pad.y + Math.sin(ang) * 28,
              vx: Math.cos(ang) * 35,
              vy: Math.sin(ang) * 35,
              radius: 9,
              life: 12,
              pulse: 0,
            });
          }
        }
      } else if (s.type === "turret") {
        const def = STRUCT_DEFS.turret;
        const range = def.range(s.level);
        let nearest = null;
        let bestD = range;
        for (const e of enemies) {
          const d = dist(pad.x, pad.y, e.x, e.y);
          if (d < bestD) {
            bestD = d;
            nearest = e;
          }
        }
        if (nearest) {
          s.angle = Math.atan2(nearest.y - pad.y, nearest.x - pad.x);
          s.timer -= dt;
          if (s.timer <= 0) {
            s.timer = def.fireRate(s.level);
            const fireTurretBolt = (angOffset = 0, perp = 0) => {
              const a = s.angle + angOffset;
              const bx = pad.x + Math.cos(a) * 18 + Math.cos(a + Math.PI / 2) * perp;
              const by = pad.y + Math.sin(a) * 18 + Math.sin(a + Math.PI / 2) * perp;
              bullets.push({
                x: bx,
                y: by,
                vx: Math.cos(a) * 620,
                vy: Math.sin(a) * 620,
                radius: 4.5,
                damage: 11 + s.level * 3,
                bouncesLeft: s.level >= 3 ? 2 : 0,
                piercing: false,
                hitIds: new Set(),
                color: "#fbbf24",
                life: 1.3,
              });
            };
            if (s.level === 1) fireTurretBolt();
            else {
              fireTurretBolt(0, -5);
              fireTurretBolt(0, 5);
            }
            audio.playShoot(s.level, false);
          }
        }
      }
    }
  }

  function reflectOffFence(obj) {
    for (const pad of pads) {
      if (!pad.struct || pad.struct.type !== "fence") continue;
      const r = STRUCT_DEFS.fence.radius;
      const dx = obj.x - pad.x;
      const dy = obj.y - pad.y;
      const d = Math.hypot(dx, dy);
      if (d < r + obj.radius && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = obj.vx * nx + obj.vy * ny;
        if (dot < 0) {
          obj.vx -= 2 * dot * nx;
          obj.vy -= 2 * dot * ny;
          obj.x = pad.x + nx * (r + obj.radius + 2);
          obj.y = pad.y + ny * (r + obj.radius + 2);
          return true;
        }
      }
    }
    return false;
  }

  function updateBullets(dt) {
    // Player & Turret bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.life -= dt;
      if (b.life <= 0) {
        bullets.splice(i, 1);
        continue;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      let bounced = false;
      if (b.x - b.radius < WALL) {
        b.x = WALL + b.radius;
        b.vx = Math.abs(b.vx);
        bounced = true;
      } else if (b.x + b.radius > WIDTH - WALL) {
        b.x = WIDTH - WALL - b.radius;
        b.vx = -Math.abs(b.vx);
        bounced = true;
      }
      if (b.y - b.radius < WALL) {
        b.y = WALL + b.radius;
        b.vy = Math.abs(b.vy);
        bounced = true;
      } else if (b.y + b.radius > HEIGHT - WALL) {
        b.y = HEIGHT - WALL - b.radius;
        b.vy = -Math.abs(b.vy);
        bounced = true;
      }

      if (!bounced && reflectOffFence(b)) {
        bounced = true;
        b.damage = Math.round(b.damage * 1.25);
        b.color = "#38bdf8";
      }

      if (bounced) {
        if (b.bouncesLeft > 0) {
          b.bouncesLeft -= 1;
          b.hitIds.clear();
          audio.playRicochet();
        } else {
          bullets.splice(i, 1);
          continue;
        }
      }

      // Launch detached HUD Shards on shot!
      for (const s of shards) {
        if (dist(b.x, b.y, s.x, s.y) < b.radius + s.radius) {
          const sp = Math.hypot(b.vx, b.vy) || 1;
          s.vx = (b.vx / sp) * 620;
          s.vy = (b.vy / sp) * 620;
          s.launched = true;
          s.grace = 0;
          audio.playRicochet();
          fx.emitShockwave(s.x, s.y, 46, s.color, 2.5);
          bullets.splice(i, 1);
          break;
        }
      }
      if (!bullets[i]) continue;

      // Hit enemies
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (b.hitIds.has(e)) continue;
        if (dist(b.x, b.y, e.x, e.y) < b.radius + e.radius) {
          e.hp -= b.damage;
          e.hitFlash = 1;
          b.hitIds.add(e);
          fx.emitBurst(b.x, b.y, 5, { color: b.color, speedMax: 120 });
          if (e.hp <= 0) handleEnemyKilled(j);
          if (!b.piercing) {
            bullets.splice(i, 1);
            break;
          }
        }
      }
    }

    // Enemy bullets (Parryable!)
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
      const eb = enemyBullets[i];
      eb.life -= dt;
      if (eb.life <= 0) {
        enemyBullets.splice(i, 1);
        continue;
      }
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;

      // Kinetic Parry check!
      if (player.parryTimer > 0 && dist(eb.x, eb.y, player.x, player.y) < 58) {
        enemyBullets.splice(i, 1);
        const ang = Math.atan2(input.my - player.y, input.mx - player.x);
        bullets.push({
          x: eb.x,
          y: eb.y,
          vx: Math.cos(ang) * 860,
          vy: Math.sin(ang) * 860,
          radius: 8,
          damage: 68,
          bouncesLeft: 2,
          piercing: true,
          hitIds: new Set(),
          color: "#fde047",
          life: 1.8,
        });
        state.parriesLanded += 1;
        state.hitStop = 0.05;
        addShake(9);
        addFlash("#fef08a", 0.16);
        audio.playParry();
        addScore(220);
        fx.emitShockwave(player.x, player.y, 85, "#fde047", 4);
        fx.emitText(player.x, player.y - 28, "BOUNCE PARRY!", "#fde047", 15);
        continue;
      }

      // Blocked by Fences
      let blocked = false;
      for (const pad of pads) {
        if (!pad.struct || pad.struct.type !== "fence") continue;
        if (dist(eb.x, eb.y, pad.x, pad.y) < STRUCT_DEFS.fence.radius + eb.radius) {
          pad.struct.hp -= eb.damage;
          pad.struct.hitFlash = 1;
          fx.emitBurst(eb.x, eb.y, 6, { color: "#38bdf8" });
          if (pad.struct.hp <= 0) {
            pad.struct = null;
            recalcPlayerWeaponTier();
          }
          enemyBullets.splice(i, 1);
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      if (dist(eb.x, eb.y, player.x, player.y) < eb.radius + player.radius) {
        enemyBullets.splice(i, 1);
        damagePlayer(eb.damage, eb.shatter);
      } else if (dist(eb.x, eb.y, CORE_X, CORE_Y) < eb.radius + CORE_RADIUS) {
        enemyBullets.splice(i, 1);
        state.coreHp = Math.max(0, state.coreHp - eb.damage);
        addShake(7);
        if (state.coreHp <= 0) endRun(false);
      }
    }
  }

  function updateShards(dt) {
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      s.grace = Math.max(0, s.grace - dt);
      s.rot += dt * 3.5;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.exp(-0.7 * dt);
      s.vy *= Math.exp(-0.7 * dt);

      let bounced = false;
      if (s.x - s.radius < WALL) {
        s.x = WALL + s.radius;
        s.vx = Math.abs(s.vx) * 0.96;
        bounced = true;
      } else if (s.x + s.radius > WIDTH - WALL) {
        s.x = WIDTH - WALL - s.radius;
        s.vx = -Math.abs(s.vx) * 0.96;
        bounced = true;
      }
      if (s.y - s.radius < WALL) {
        s.y = WALL + s.radius;
        s.vy = Math.abs(s.vy) * 0.96;
        bounced = true;
      } else if (s.y + s.radius > HEIGHT - WALL) {
        s.y = HEIGHT - WALL - s.radius;
        s.vy = -Math.abs(s.vy) * 0.96;
        bounced = true;
      }
      if (reflectOffFence(s)) bounced = true;

      if (bounced && Math.hypot(s.vx, s.vy) > 130) {
        s.bounceMult = Math.min(4, s.bounceMult + 1);
        audio.playRicochet();
        fx.emitBurst(s.x, s.y, 7, { color: s.bounceMult >= 3 ? "#fde047" : s.color });
      }

      // Launched shards tear through enemies!
      if (Math.hypot(s.vx, s.vy) > 220) {
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (dist(s.x, s.y, e.x, e.y) < s.radius + e.radius) {
            const dmg = 55 * s.bounceMult;
            e.hp -= dmg;
            e.hitFlash = 1;
            e.stunTimer = 0.7;
            fx.emitShockwave(e.x, e.y, 70, "#fde047", 3);
            fx.emitText(e.x, e.y - 20, `SHARD ×${s.bounceMult}!`, "#fde047", 15);
            if (e.hp <= 0) handleEnemyKilled(j);
          }
        }
      }

      // Player touches / dashes into shard
      if (s.grace <= 0 && dist(player.x, player.y, s.x, s.y) < player.radius + s.radius + 8) {
        if (player.dashTimer > 0 && !s.launched) {
          // Dash-bat the shard across the arena!
          const sp = Math.hypot(player.dashVx, player.dashVy) || 1;
          s.vx = (player.dashVx / sp) * 740;
          s.vy = (player.dashVy / sp) * 740;
          s.launched = true;
          s.grace = 0.25;
          audio.playParry();
          fx.emitShockwave(s.x, s.y, 64, "#fde047", 3.5);
          fx.emitText(s.x, s.y - 22, "SHARD BATTED!", "#fde047", 14);
        } else {
          // Reclaim HUD Shard!
          shards.splice(i, 1);
          state.shardsReclaimed += 1;
          const heal = 18 + s.bounceMult * 4;
          player.hp = Math.min(player.maxHp, player.hp + heal);
          state.coreHp = Math.min(state.coreMaxHp, state.coreHp + 10);
          if (s.kind === "weapon" || s.bounceMult >= 3) {
            player.overdriveTimer = Math.max(player.overdriveTimer, 6.5);
          }
          addScore(300 * s.bounceMult);
          audio.playReclaim(s.bounceMult);
          fx.emitShockwave(player.x, player.y, 115, s.color, 4);
          fx.emitText(player.x, player.y - 28, `RECLAIMED! +${heal} HP`, s.color, 15);
        }
      }
    }
  }

  function updateEnemies(dt) {
    let activeBoss = null;

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.isBoss) activeBoss = e;
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5);

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        continue;
      }

      // Target selection
      let tx = CORE_X;
      let ty = CORE_Y;
      let targetPad = null;

      if (e.kind === "sapper") {
        let bestD = Infinity;
        for (const p of pads) {
          if (!p.struct) continue;
          const d = dist(e.x, e.y, p.x, p.y);
          if (d < bestD) {
            bestD = d;
            targetPad = p;
          }
        }
        if (targetPad) {
          tx = targetPad.x;
          ty = targetPad.y;
        }
      } else if (!e.isBoss && dist(e.x, e.y, player.x, player.y) < 230) {
        tx = player.x;
        ty = player.y;
      }

      const ang = Math.atan2(ty - e.y, tx - e.x);
      e.angle = ang;
      const dTarget = dist(e.x, e.y, tx, ty);

      if (e.kind === "artillery" && dTarget < 270) {
        // Hold range & shoot parryable orb
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.fireTimer = 2.1;
          const pAng = Math.atan2(player.y - e.y, player.x - e.x);
          enemyBullets.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(pAng) * 235,
            vy: Math.sin(pAng) * 235,
            radius: 7,
            damage: 14,
            shatter: false,
            color: "#e879f9",
            life: 3.5,
          });
        }
      } else if (e.isBoss) {
        if (dTarget > 175) {
          e.x += Math.cos(ang) * e.speed * dt;
          e.y += Math.sin(ang) * e.speed * dt;
        } else {
          // Orbit Core menacingly
          e.x += Math.cos(ang + Math.PI / 2) * e.speed * 0.75 * dt;
          e.y += Math.sin(ang + Math.PI / 2) * e.speed * 0.75 * dt;
        }

        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.fireTimer = e.fireInterval;
          e.phaseTick += 1;
          const pAng = Math.atan2(player.y - e.y, player.x - e.x);
          const count = e.act >= 3 ? 5 : 3;
          for (let k = 0; k < count; k++) {
            const spread = (k - (count - 1) / 2) * 0.24;
            enemyBullets.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(pAng + spread) * 255,
              vy: Math.sin(pAng + spread) * 255,
              radius: 8,
              damage: 17,
              shatter: e.phaseTick % 3 === 0 && k === Math.floor(count / 2),
              color: e.phaseTick % 3 === 0 ? "#fbbf24" : "#fb7185",
              life: 4.0,
            });
          }
        }
      } else {
        e.x += Math.cos(ang) * e.speed * dt;
        e.y += Math.sin(ang) * e.speed * dt;
      }

      // Collide with Fences & Structures
      for (const pad of pads) {
        if (!pad.struct) continue;
        const s = pad.struct;
        const hitR = s.type === "fence" ? STRUCT_DEFS.fence.radius : 22;
        const dPad = dist(e.x, e.y, pad.x, pad.y);
        if (dPad < hitR + e.radius) {
          const nx = (e.x - pad.x) / Math.max(1, dPad);
          const ny = (e.y - pad.y) / Math.max(1, dPad);
          e.x = pad.x + nx * (hitR + e.radius);
          e.y = pad.y + ny * (hitR + e.radius);
          s.hp -= e.damage * dt * 1.4;
          s.hitFlash = 0.6;
          if (s.type === "fence" && s.level >= 2) {
            e.hp -= (8 + s.level * 5) * dt;
            if (e.hp <= 0) {
              handleEnemyKilled(i);
              break;
            }
          }
          if (s.hp <= 0) {
            pad.struct = null;
            recalcPlayerWeaponTier();
            fx.emitBurst(pad.x, pad.y, 14, { color: "#94a3b8" });
            fx.emitText(pad.x, pad.y - 20, "STRUCTURE LOST!", "#fda4af", 12);
          }
        }
      }
      if (!enemies[i]) continue;

      // Collide with Player
      if (dist(e.x, e.y, player.x, player.y) < e.radius + player.radius) {
        if (player.parryTimer > 0) {
          e.stunTimer = 1.0;
          e.hp -= 38;
          e.x += Math.cos(e.angle + Math.PI) * 55;
          e.y += Math.sin(e.angle + Math.PI) * 55;
          audio.playParry();
          state.parriesLanded += 1;
          fx.emitShockwave(player.x, player.y, 70, "#fde047", 3);
          if (e.hp <= 0) {
            handleEnemyKilled(i);
            continue;
          }
        } else {
          damagePlayer(e.damage, e.isBoss);
        }
      }

      // Collide with Core
      if (dist(e.x, e.y, CORE_X, CORE_Y) < e.radius + CORE_RADIUS) {
        state.coreHp = Math.max(0, state.coreHp - e.damage * dt * 1.5);
        addShake(4);
        if (state.coreHp <= 0) {
          endRun(false);
          return;
        }
      }
    }

    if (activeBoss) {
      bossHud.classList.remove("hidden");
      uiBossName.textContent = activeBoss.name;
      const pct = Math.max(0, Math.ceil((activeBoss.hp / activeBoss.maxHp) * 100));
      uiBossHpText.textContent = `${pct}%`;
      barBossHp.style.width = `${pct}%`;
    } else {
      bossHud.classList.add("hidden");
    }
  }

  function updatePickups(dt) {
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.life -= dt;
      p.pulse += dt * 6;
      if (p.life <= 0) {
        pickups.splice(i, 1);
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;

      const d = dist(player.x, player.y, p.x, p.y);
      const magnetRange = p.kind === "overdrive" ? 110 : 145;
      if (d < magnetRange) {
        p.x = lerp(p.x, player.x, dt * 8);
        p.y = lerp(p.y, player.y, dt * 8);
      }

      if (d < player.radius + p.radius + 6) {
        pickups.splice(i, 1);
        if (p.kind === "scrap") {
          state.scrap += 6;
          addScore(35);
          audio.playPickup("loot");
        } else if (p.kind === "flux") {
          state.flux += 4;
          addScore(35);
          audio.playPickup("loot");
        } else if (p.kind === "heal") {
          player.hp = Math.min(player.maxHp, player.hp + 12);
          state.coreHp = Math.min(state.coreMaxHp, state.coreHp + 6);
          audio.playPickup("heal");
          fx.emitText(player.x, player.y - 20, "+12 HP", "#4ade80", 13);
        } else if (p.kind === "overdrive") {
          player.hp = Math.min(player.maxHp, player.hp + 35);
          state.coreHp = Math.min(state.coreMaxHp, state.coreHp + 25);
          player.dashCooldown = 0;
          player.parryCooldown = 0;
          player.overdriveTimer = 10.0;
          addScore(500);
          audio.playPickup("overdrive");
          addFlash("#fbbf24", 0.22);
          fx.emitShockwave(player.x, player.y, 150, "#fbbf24", 5);
          showBanner("BOUNCE BACK SURGE // DOUBLE-LOADED!", "surge", 2.2);
        }
      }
    }
  }

  function syncHud() {
    uiKernelHp.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
    barKernelHp.style.width = `${clamp((player.hp / player.maxHp) * 100, 0, 100)}%`;
    const hpDetached = shards.some((s) => s.kind === "hp");
    panelKernel.classList.toggle("shattered", hpDetached);
    shardStatusKernel.classList.toggle("hidden", !hpDetached);

    uiCoreHp.textContent = `${Math.ceil(state.coreHp)}%`;
    barCoreHp.style.width = `${clamp((state.coreHp / state.coreMaxHp) * 100, 0, 100)}%`;

    const tierNames = ["", "LV.1 PULSE", "LV.2 DOUBLE-LOADED", "LV.3 TRI-BOUNCE", "LV.4 HYPER RAIL"];
    uiWeaponTier.textContent = tierNames[player.weaponTier];
    if (player.overdriveTimer > 0) {
      uiOverdriveTimer.classList.remove("hidden");
      uiOverdriveTimer.textContent = `OVERDRIVE ${player.overdriveTimer.toFixed(1)}s`;
    } else {
      uiOverdriveTimer.classList.add("hidden");
    }

    uiActLabel.textContent = state.endless ? "ENDLESS" : `ACT ${["", "I", "II", "III"][state.act]}`;
    uiWaveNum.textContent = `WAVE ${state.wave}`;
    uiScrap.textContent = String(state.scrap);
    uiFlux.textContent = String(state.flux);

    uiCombo.textContent = `×${state.combo.toFixed(1)}`;
    uiScore.textContent = String(state.score);
    const rank = computeRank(state.score, state.combo);
    uiRank.textContent = rank;
    uiRank.className = `rank-badge rank-${rank.toLowerCase()}`;

    barDash.style.width = `${clamp((1 - player.dashCooldown / 1.35) * 100, 0, 100)}%`;
    barParry.style.width = `${clamp((1 - player.parryCooldown / 1.45) * 100, 0, 100)}%`;
    syncBuildButtons();
  }

  // Rendering
  function render() {
    ctx.save();
    const beat = audio.getBeatPulse();

    // Camera rig + shake
    ctx.translate(WIDTH / 2 + state.camX, HEIGHT / 2 + state.camY);
    ctx.scale(state.camZoom, state.camZoom);
    if (state.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * state.shake * 1.4, (Math.random() - 0.5) * state.shake * 1.4);
    }
    ctx.translate(-WIDTH / 2, -HEIGHT / 2);

    drawFloorAndGrid(beat);
    drawCoreAndPads(beat);
    drawPickups();
    drawBullets();
    drawShards();
    drawEnemies();
    drawPlayer();
    fx.render(ctx, options.reducedFlash);

    ctx.restore();

    // Screen-space flashes & animated intro scanline
    if (state.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = state.flashAlpha;
      ctx.fillStyle = state.flashColor;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.restore();
    }

    if (state.mode === "playing" && state.introTimer > 0) {
      const p = state.introTimer / 1.8;
      ctx.save();
      ctx.fillStyle = `rgba(7, 10, 16, ${p * 0.65})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT * p * 0.5);
      ctx.fillRect(0, HEIGHT - HEIGHT * p * 0.5, WIDTH, HEIGHT * p * 0.5);
      ctx.restore();
    }
  }

  function drawFloorAndGrid(beat) {
    const audioDetached = shards.some((s) => s.kind === "audio");
    const floor = ctx.createRadialGradient(CORE_X, CORE_Y, 20, CORE_X, CORE_Y, 680);
    floor.addColorStop(0, audioDetached ? "#17202d" : "#16333b");
    floor.addColorStop(0.45, audioDetached ? "#10131a" : "#0b1b2a");
    floor.addColorStop(1, audioDetached ? "#07080c" : "#050914");
    ctx.fillStyle = floor;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const t = performance.now() * 0.00016;
    for (let i = 0; i < 30; i++) {
      const x = ((i * 131 + Math.sin(t * (i + 2)) * 170) % WIDTH + WIDTH) % WIDTH;
      const y = ((i * 83 + Math.cos(t * (i + 3)) * 100) % HEIGHT + HEIGHT) % HEIGHT;
      ctx.fillStyle = `rgba(148, 234, 214, ${0.035 + (i % 4) * 0.012})`;
      ctx.beginPath(); ctx.arc(x, y, 1 + (i % 3) * 0.55, 0, Math.PI * 2); ctx.fill();
    }

    const gridAlpha = audioDetached ? 0.03 : 0.05 + beat * 0.06;
    ctx.strokeStyle = player.overdriveTimer > 0
      ? `rgba(251, 191, 36, ${gridAlpha + 0.04})`
      : `rgba(45, 212, 191, ${gridAlpha})`;
    ctx.lineWidth = 1;
    for (let x = WALL; x <= WIDTH - WALL; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, WALL);
      ctx.lineTo(x, HEIGHT - WALL);
      ctx.stroke();
    }
    for (let y = WALL; y <= HEIGHT - WALL; y += 56) {
      ctx.beginPath();
      ctx.moveTo(WALL, y);
      ctx.lineTo(WIDTH - WALL, y);
      ctx.stroke();
    }

    // Bounce perimeter walls
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, WIDTH, WALL);
    ctx.fillRect(0, HEIGHT - WALL, WIDTH, WALL);
    ctx.fillRect(0, 0, WALL, HEIGHT);
    ctx.fillRect(WIDTH - WALL, 0, WALL, HEIGHT);

    ctx.strokeStyle = player.overdriveTimer > 0 ? "#fbbf24" : "#2dd4bf";
    ctx.lineWidth = 2.5 + beat * 1.5;
    ctx.strokeRect(WALL, WALL, WIDTH - WALL * 2, HEIGHT - WALL * 2);
  }

  function drawCoreAndPads(beat) {
    // Sanctuary Core
    ctx.save();
    ctx.translate(CORE_X, CORE_Y);
    const pulseR = CORE_RADIUS + beat * 6;
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, pulseR * 1.8);
    grad.addColorStop(0, "#ccfbf1");
    grad.addColorStop(0.5, "rgba(45, 212, 191, 0.55)");
    grad.addColorStop(1, "rgba(45, 212, 191, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, pulseR * 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#0f766e";
    ctx.strokeStyle = "#5eead4";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, CORE_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f0fdfa";
    ctx.font = "900 10px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CORE", 0, 4);
    ctx.restore();

    // 6 Build Pads
    for (const pad of pads) {
      const hovered = state.hoveredPadId === pad.id;
      ctx.save();
      ctx.translate(pad.x, pad.y);

      ctx.fillStyle = hovered ? "rgba(45, 212, 191, 0.22)" : "rgba(30, 41, 59, 0.55)";
      ctx.strokeStyle = state.selectedBuild && !pad.struct
        ? "#5eead4"
        : state.selectedPadId === pad.id
        ? "#fbbf24"
        : "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = hovered ? 3 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, pad.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (pad.struct) {
        const s = pad.struct;
        const def = STRUCT_DEFS[s.type];
        if (s.type === "fence") {
          ctx.strokeStyle = s.hitFlash > 0.1 ? "#ffffff" : "#38bdf8";
          ctx.lineWidth = 4 + s.level;
          ctx.beginPath();
          ctx.arc(0, 0, STRUCT_DEFS.fence.radius, 0, Math.PI * 2);
          ctx.stroke();
        } else if (s.type === "turret") {
          ctx.rotate(s.angle);
          ctx.fillStyle = s.hitFlash > 0.1 ? "#ffffff" : def.color;
          ctx.fillRect(-10, -10, 20, 20);
          ctx.fillStyle = "#fef3c7";
          if (s.level === 1) ctx.fillRect(8, -3, 14, 6);
          else {
            ctx.fillRect(8, -7, 15, 4);
            ctx.fillRect(8, 3, 15, 4);
          }
          ctx.rotate(-s.angle);
        } else {
          // Cultivator
          ctx.fillStyle = s.hitFlash > 0.1 ? "#ffffff" : "#15803d";
          ctx.beginPath();
          ctx.arc(0, 0, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#86efac";
          ctx.beginPath();
          ctx.arc(0, 0, 7 + beat * 2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Level & HP indicator
        ctx.fillStyle = "#f8fafc";
        ctx.font = "800 9px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`L${s.level}`, 0, 20);
        if (s.hp < s.maxHp) {
          ctx.fillStyle = "rgba(0,0,0,0.7)";
          ctx.fillRect(-16, -24, 32, 4);
          ctx.fillStyle = "#4ade80";
          ctx.fillRect(-16, -24, 32 * (s.hp / s.maxHp), 4);
        }
      } else if (state.selectedBuild) {
        ctx.fillStyle = "#5eead4";
        ctx.font = "900 14px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("+", 0, 5);
      }
      ctx.restore();
    }
  }

  function drawPickups() {
    for (const p of pickups) {
      const s = 1 + Math.sin(p.pulse) * 0.15;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(s, s);
      if (p.kind === "overdrive") {
        ctx.fillStyle = "rgba(251, 191, 36, 0.28)";
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fbbf24";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.fillRect(-12, -12, 24, 24);
        ctx.strokeRect(-12, -12, 24, 24);
        ctx.fillStyle = "#090d16";
        ctx.font = "900 10px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("2×", 0, 4);
      } else {
        ctx.fillStyle = p.kind === "scrap" ? "#fbbf24" : p.kind === "flux" ? "#2dd4bf" : "#4ade80";
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawShards() {
    for (const s of shards) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = s.bounceMult >= 3 ? "#fde047" : s.color;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.fillRect(-20, -10, 40, 20);
      ctx.strokeRect(-20, -10, 40, 20);
      ctx.rotate(-s.rot);
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 10px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${s.label.split(" ")[0]} ×${s.bounceMult}`, 0, -16);
      ctx.restore();
    }
  }

  function drawBullets() {
    for (const b of bullets) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const eb of enemyBullets) {
      ctx.fillStyle = eb.color;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, eb.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawEnemies() {
    for (const e of enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      const hurt = e.hitFlash > 0.15;
      const pulse = 1 + Math.sin(performance.now() * 0.008 + e.x) * 0.06;
      ctx.scale(pulse, pulse);
      ctx.shadowBlur = e.isBoss ? 22 : 12;
      ctx.shadowColor = e.color;
      ctx.fillStyle = hurt ? "#ffffff" : e.color;
      ctx.strokeStyle = e.isBoss ? "#fde68a" : "#090d16";
      ctx.lineWidth = e.isBoss ? 3 : 2.4;

      if (e.isBoss) {
        const r = e.radius;
        // A halo, serrated armour, and an eye make bosses feel like characters, not boxes.
        ctx.globalAlpha = 0.25;
        ctx.beginPath(); ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const rr = i % 2 ? r * 0.78 : r * 1.06;
          const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#17101d"; ctx.beginPath(); ctx.arc(0, 0, r * 0.47, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = hurt ? "#ffffff" : "#fff1a6"; ctx.beginPath(); ctx.ellipse(r * 0.17, 0, r * 0.22, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#140812"; ctx.beginPath(); ctx.arc(r * 0.22, 0, r * 0.1, 0, Math.PI * 2); ctx.fill();
      } else if (e.kind === "sapper") {
        // Low, six-legged cutter.
        ctx.strokeStyle = hurt ? "#ffffff" : "#7c2d12"; ctx.lineWidth = 3;
        for (const sy of [-9, 0, 9]) { ctx.beginPath(); ctx.moveTo(-8, sy); ctx.lineTo(-22, sy - 8); ctx.lineTo(-27, sy + 2); ctx.stroke(); }
        ctx.beginPath(); ctx.ellipse(0, 0, e.radius, e.radius * 0.72, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff0c2"; ctx.fillRect(4, -5, 10, 10);
      } else if (e.kind === "artillery") {
        // Floating drone with a rotating threat lens.
        ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#211b35"; ctx.fillRect(-e.radius - 4, -5, e.radius * 2 + 12, 10);
        ctx.fillStyle = hurt ? "#ffffff" : "#f5d0fe"; ctx.beginPath(); ctx.arc(e.radius * 0.35, 0, 5, 0, Math.PI * 2); ctx.fill();
      } else {
        // Swarmer: a dart-shaped scout with clear directional fins.
        ctx.beginPath(); ctx.moveTo(e.radius + 4, 0); ctx.lineTo(-e.radius * 0.55, -e.radius); ctx.lineTo(-e.radius, 0); ctx.lineTo(-e.radius * 0.55, e.radius); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = hurt ? "#ffffff" : "#ffe4ed"; ctx.fillRect(2, -4, 8, 8);
      }
      ctx.restore();

      if (!e.isBoss && e.hp < e.maxHp) {
        ctx.fillStyle = "rgba(0,0,0,0.7)";
        ctx.fillRect(e.x - 14, e.y - e.radius - 9, 28, 4);
        ctx.fillStyle = e.color;
        ctx.fillRect(e.x - 14, e.y - e.radius - 9, 28 * (e.hp / e.maxHp), 4);
      }
    }
  }

  function drawPlayer() {
    for (const af of player.afterimages) {
      ctx.save();
      ctx.globalAlpha = (af.life / 0.18) * 0.45;
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(af.x, af.y, player.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(player.x, player.y);

    if (player.parryTimer > 0) {
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.rotate(player.angle);
    const hull = player.invulnTimer > 0 && Math.floor(performance.now() / 60) % 2 === 0 ? "#ffffff" : player.overdriveTimer > 0 ? "#fbbf24" : "#2dd4bf";
    // Expressive guardian craft: canopy, wings, engine glow and a tiny pilot silhouette.
    ctx.shadowBlur = 18; ctx.shadowColor = hull;
    ctx.fillStyle = hull; ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(4, -12); ctx.lineTo(-15, -17); ctx.lineTo(-9, 0); ctx.lineTo(-15, 17); ctx.lineTo(4, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#12304a"; ctx.beginPath(); ctx.ellipse(5, 0, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#d9faff"; ctx.globalAlpha = 0.78; ctx.beginPath(); ctx.ellipse(7, -2, 4, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = player.overdriveTimer > 0 ? "#fff7b2" : "#75f6ff"; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-27, -6); ctx.lineTo(-27, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  let last = performance.now();
  function loop(now) {
    const dt = (now - last) / 1000;
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
