// tests/runTests.js — Zero-dependency Node.js automated test suite for Flood Escape
const assert = require('assert');
const path = require('path');

function setupEnv() {
  const localStore = {};
  const mkParam = () => ({
    value: 0,
    setTargetAtTime: () => {},
    setValueAtTime: () => {},
    linearRampToValueAtTime: () => {},
    exponentialRampToValueAtTime: () => {}
  });
  global.window = {
    FloodEscape: {},
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(localStore, k) ? localStore[k] : null),
      setItem: (k, v) => {
        localStore[k] = String(v);
      }
    },
    AudioContext: function () {
      return {
        state: 'running',
        currentTime: 0,
        sampleRate: 44100,
        destination: {},
        createGain: () => ({ gain: mkParam(), connect: () => {} }),
        createBiquadFilter: () => ({ type: '', frequency: mkParam(), Q: mkParam(), connect: () => {} }),
        createBuffer: (c, l) => ({ getChannelData: () => new Float32Array(l) }),
        createOscillator: () => ({ type: '', frequency: mkParam(), connect: () => {}, start: () => {}, stop: () => {} }),
        createBufferSource: () => ({ buffer: null, connect: () => {}, start: () => {}, stop: () => {} }),
        resume: async () => {}
      };
    },
    setInterval: () => 1,
    clearInterval: () => {}
  };

  const jsDir = path.resolve(__dirname, '..', 'js');
  const modules = [
    'storage.js',
    'audioManager.js',
    'physics.js',
    'waterSystem.js',
    'hazards.js',
    'objectiveSystem.js',
    'scoreSystem.js',
    'player.js',
    'levels.js'
  ];
  for (const mod of modules) {
    require(path.join(jsDir, mod));
  }
  return window.FloodEscape;
}

function makeInput(overrides = {}) {
  return {
    isRight: () => Boolean(overrides.right),
    isLeft: () => Boolean(overrides.left),
    isUp: () => Boolean(overrides.up),
    isDownDir: () => Boolean(overrides.down),
    isJumpHeld: () => Boolean(overrides.jumpHeld),
    wasJumpPressed: () => Boolean(overrides.jumpPressed)
  };
}

function makeMockCtx() {
  const noop = () => {};
  return {
    gradCount: 0,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    setLineDash: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    closePath: noop,
    arc: noop,
    rect: noop,
    roundRect: noop,
    clip: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    measureText: (t) => ({ width: String(t).length * 7 }),
    createLinearGradient() {
      this.gradCount++;
      return { addColorStop: noop };
    }
  };
}

const FE = setupEnv();
const results = [];

function test(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
  } catch (err) {
    results.push({ name, ok: false, err });
  }
}

test('Physics helpers: clamp, lerp, AABB, circleRect, capsuleRect', () => {
  const P = FE.Physics;
  assert.strictEqual(P.clamp(15, 0, 10), 10);
  assert.strictEqual(P.lerp(10, 20, 0.25), 12.5);
  assert.strictEqual(P.aabbOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 9, y: 9, w: 10, h: 10 }), true);
  assert.strictEqual(P.aabbOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 }), false);
  assert.strictEqual(P.circleRectOverlap(5, 5, 3, { x: 7, y: 4, w: 5, h: 5 }), true);
  assert.strictEqual(P.capsuleRectOverlap(0, 0, 100, 0, 5, { x: 48, y: 4, w: 4, h: 10 }), true);
  assert.strictEqual(P.capsuleRectOverlap(0, 0, 100, 0, 5, { x: 48, y: 8, w: 4, h: 10 }), false);
});

test('ScoreSystem: anti-farm altitude, checkpoints, objective & clear bonus', () => {
  const ss = new FE.ScoreSystem();
  ss.reset(1000);
  ss.update(0.1, 960, true);
  const climbedScore = ss.score;
  assert.ok(climbedScore > 0, 'Climbing should award altitude score');
  ss.update(0.1, 1000, true);
  ss.update(0.1, 960, true);
  assert.strictEqual(ss.score, climbedScore, 'Re-climbing same altitude must not farm points');
  assert.strictEqual(ss.awardCheckpoint('cp1', 150), true);
  assert.strictEqual(ss.awardCheckpoint('cp1', 150), false);
  ss.awardObjective(350);
  const bonus = ss.awardLevelComplete(1, 200, 65);
  assert.ok(bonus.totalBonus >= 1000);
  assert.strictEqual(FE.ScoreSystem.formatTime(65.4), '01:05.4');
});

test('StorageManager: progression unlock, records, settings & reset', () => {
  const sm = new FE.StorageManager();
  assert.strictEqual(sm.isLevelUnlocked(1), true);
  assert.strictEqual(sm.isLevelUnlocked(2), false);
  assert.strictEqual(sm.getSettings().reducedMotion, false);
  sm.updateSettings({ reducedMotion: true, muted: true });
  const isRec = sm.recordLevelClear(1, 2400, 48.2);
  assert.strictEqual(isRec, true);
  assert.strictEqual(sm.isLevelUnlocked(2), true);
  sm.resetProgress();
  assert.strictEqual(sm.isLevelUnlocked(2), false);
  assert.strictEqual(sm.getSettings().reducedMotion, true);
});

test('Player physics: snappy turnaround and variable jump height', () => {
  const p = new FE.Player();
  const world = {
    leftWall: 40,
    rightWall: 1240,
    solids: [{ x: 40, y: 500, w: 1200, h: 50 }],
    platforms: [],
    movingPlatforms: [],
    ladders: []
  };
  p.spawn(200, 456);
  p.onGround = true;
  p.vx = 295;
  for (let i = 0; i < 5; i++) {
    p.update(1 / 60, makeInput({ left: true }), world, null);
  }
  assert.ok(p.vx < 0, 'Should reverse velocity within 5 ground frames');

  function measureJump(holdFrames) {
    const jp = new FE.Player();
    jp.spawn(200, 456);
    jp.onGround = true;
    let minY = 456;
    for (let f = 0; f < 50; f++) {
      jp.update(1 / 60, makeInput({ jumpPressed: f === 0, jumpHeld: f < holdFrames }), world, null);
      minY = Math.min(minY, jp.y);
    }
    return 456 - minY;
  }
  const tapH = measureJump(2);
  const holdH = measureJump(35);
  assert.ok(tapH < holdH * 0.6 && holdH > 110, `Expected tap (${tapH}) < hold (${holdH})`);
});

test('Player physics: ladder top entry, anti-barrier teleport, moving drop-through', () => {
  const mp = new FE.Hazards.MovingPlatform({ x: 300, y: 400, endX: 350, endY: 400, w: 120 });
  const world = {
    leftWall: 40,
    rightWall: 1240,
    solids: [{ x: 600, y: 200, w: 160, h: 34 }],
    platforms: [{ x: 80, y: 300, w: 150 }, { x: 260, y: 460, w: 200 }],
    movingPlatforms: [mp],
    ladders: [{ x: 110, y: 300, w: 36, h: 160 }, { x: 660, y: 150, w: 36, h: 180 }]
  };

  // Top-ledge ladder downward entry
  const p = new FE.Player();
  p.spawn(114, 300 - 44);
  p.onGround = true;
  p.update(1 / 60, makeInput({ down: true }), world, null);
  assert.strictEqual(p.onLadder, true, 'Should grab ladder from top ledge when pressing down');

  // Locked barrier anti-teleport on ladder
  p.spawn(664, 236);
  p.onLadder = true;
  for (let i = 0; i < 10; i++) {
    p.update(1 / 60, makeInput({ up: true }), world, null);
  }
  p.update(1 / 60, makeInput({}), world, null);
  assert.ok(p.y >= 234, 'Player must not teleport above solid barrier on ladder');

  // Drop through moving platform onto static platform below
  p.spawn(320, 400 - 44);
  p.update(1 / 60, makeInput({}), world, null);
  assert.strictEqual(p.ridingPlatform, mp);
  p.update(1 / 60, makeInput({ down: true }), world, null);
  for (let i = 0; i < 20; i++) {
    p.update(1 / 60, makeInput({}), world, null);
  }
  assert.strictEqual(p.onGround, true);
  assert.ok(Math.abs(p.y + p.h - 460) < 0.5, 'Should land on static catwalk below moving lift');
});

test('WaterSystem: L2 pressure, ripples, breath grace & cached gradient render', () => {
  const l1 = FE.LEVEL_DEFINITIONS[1].water;
  const l2 = FE.LEVEL_DEFINITIONS[2].water;
  assert.ok(l2.baseSpeed > l1.baseSpeed && l2.maxSpeed > l1.maxSpeed);

  const ws = new FE.WaterSystem();
  ws.configure(l2, 1280, 3100);
  ws.waveTime = 0;
  ws.surfaceY = 2400;
  ws.addRipple(640, 12);
  ws.update(0.1, true);
  assert.strictEqual(ws.ripples.length, 1);

  const p = new FE.Player();
  p.spawn(600, 2392);
  let st = ws.evaluatePlayer(p, 0.05);
  assert.strictEqual(st.isDrowning, false, 'Breath grace prevents instant 1-frame drowning');
  for (let i = 0; i < 30; i++) st = ws.evaluatePlayer(p, 0.05);
  assert.strictEqual(st.isDrowning, true, 'Sustained chest/head submersion causes drowning');

  const ctx = makeMockCtx();
  for (let f = 0; f < 6; f++) ws.render(ctx, 1900, 1280, 720);
  assert.strictEqual(ctx.gradCount, 2, 'Water renderer should cache gradients across frames');
});

test('Hazards & Objectives: L1/L2 dual unlock, shutter animation & sweep collision', () => {
  const rh = new FE.Hazards.RotatingHazard({ cx: 200, cy: 200, radius: 100, angle: 0, type: 'sweep' });
  assert.strictEqual(rh.checkCollision({ x: 245, y: 192, w: 10, h: 16 }), true);

  const os = new FE.ObjectiveSystem();
  os.configure(FE.LEVEL_DEFINITIONS[2]);
  os.update(1 / 60, { x: 90, y: 1410, w: 28, h: 44 });
  assert.strictEqual(os.getSolidBarriers().length, 1, 'Airlock stays sealed at 1/2');
  assert.ok(os.getHudList()[2].label.includes('1/2 SYSTEMS'));
  os.update(1 / 60, { x: 1148, y: 1410, w: 28, h: 44 });
  assert.strictEqual(os.getSolidBarriers().length, 0, 'Airlock opens at 2/2');
  for (let i = 0; i < 30; i++) os.update(1 / 60, { x: 0, y: 0, w: 10, h: 10 });
  assert.ok(os.escapeOpenProgress > 0.95);
});

test('Level sanity: spawns, checkpoints & culled rendering for L1 and L2', () => {
  const ctx = makeMockCtx();
  for (const id of [1, 2]) {
    const lvl = new FE.LevelInstance(id);
    assert.strictEqual(
      lvl.checkHazards({ x: lvl.playerSpawn.x, y: lvl.playerSpawn.y, w: 28, h: 44 }),
      null,
      `Spawn in L${id} should be hazard-free`
    );
    for (const cp of lvl.checkpoints) {
      const onPlat = lvl.platforms.some(
        (p) => cp.spawnX >= p.x && cp.spawnX + 28 <= p.x + p.w && cp.spawnY + 44 === p.y
      );
      assert.ok(onPlat, `Checkpoint ${cp.id} respawn must sit cleanly on a platform`);
      assert.strictEqual(
        lvl.checkHazards({ x: cp.spawnX, y: cp.spawnY, w: 28, h: 44 }),
        null,
        `Checkpoint ${cp.id} respawn must be hazard-free`
      );
    }
    lvl.renderBackground(ctx, 1800, 1280, 720);
    lvl.renderGeometry(ctx, 1800, 720);
  }
});

let passed = 0;
for (const r of results) {
  if (r.ok) {
    passed++;
    console.log(`PASS: ${r.name}`);
  } else {
    console.error(`FAIL: ${r.name}`);
    console.error(r.err);
  }
}
console.log(`\nSummary: ${passed}/${results.length} tests passed.`);
if (passed !== results.length) {
  process.exit(1);
}
