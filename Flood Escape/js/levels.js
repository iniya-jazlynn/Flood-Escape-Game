// js/levels.js — Two Hand-Crafted Vertical Building Levels & Industrial Renderer
window.FloodEscape = window.FloodEscape || {};

(function (FE) {
  const { MovingPlatform, TimedBarrier, RotatingHazard, MovingHazardBlock } = FE.Hazards;

  const LEVEL_DEFINITIONS = {
    1: {
      id: 1,
      name: 'L1: FLOOD WARNING',
      subtitle: 'Outclimb the rising flood and activate the Stairwell Override.',
      worldWidth: 1280,
      worldHeight: 2500,
      parTimeSec: 65,
      playerSpawn: { x: 110, y: 2376 },
      water: {
        startY: 2495,
        minY: 80,
        baseSpeed: 21,
        maxSpeed: 32,
        accelPerSec: 0.15,
        graceDuration: 1.5
      },
      floors: [
        { y: 2420, label: 'B1 — PUMP ROOM' },
        { y: 2110, label: '1F — LOWER CORRIDOR' },
        { y: 1785, label: '2F — MAINTENANCE' },
        { y: 1480, label: '3F — CONTROL DECK' },
        { y: 1255, label: '4F — OVERRIDE WING' },
        { y: 1025, label: '5F — BULKHEAD' },
        { y: 830, label: '6F — STORAGE SHAFT' },
        { y: 530, label: '7F — UPPER STAIRWELL' },
        { y: 225, label: 'ROOF — ESCAPE HATCH' }
      ],
      windows: [
        { x: 180, y: 2220, w: 140, h: 120 },
        { x: 960, y: 2220, w: 140, h: 120 },
        { x: 180, y: 1840, w: 140, h: 110 },
        { x: 960, y: 1580, w: 140, h: 110 },
        { x: 180, y: 1320, w: 140, h: 110 },
        { x: 560, y: 870, w: 160, h: 110 },
        { x: 180, y: 310, w: 160, h: 110 },
        { x: 920, y: 310, w: 160, h: 110 }
      ],
      signs: [
        { x: 260, y: 2370, text: 'ASCEND ->' },
        { x: 135, y: 1920, text: 'CLIMB ^' },
        { x: 230, y: 1210, text: 'OVERRIDE CONSOLE' },
        { x: 1120, y: 985, text: 'STAIRWELL ^' },
        { x: 1030, y: 185, text: 'ROOFTOP EXIT ->' }
      ],
      solids: [
        // Outer shaft walls & basement floor
        { x: 0, y: 0, w: 40, h: 2500 },
        { x: 1240, y: 0, w: 40, h: 2500 },
        { x: 40, y: 2420, w: 1200, h: 80 },
        // Static obstacle: fallen pipe & concrete barriers
        { x: 350, y: 2382, w: 36, h: 38, style: 'barrier' },
        { x: 895, y: 2050, w: 28, h: 140, style: 'wall' },
        { x: 495, y: 1685, w: 26, h: 100, style: 'wall' },
        { x: 960, y: 800, w: 28, h: 95, style: 'wall' },
        { x: 990, y: 792, w: 34, h: 38, style: 'barrier' }
      ],
      platforms: [
        // B1 -> 1F
        { x: 450, y: 2340, w: 190 },
        { x: 710, y: 2265, w: 180 },
        { x: 950, y: 2190, w: 240 },
        { x: 720, y: 2110, w: 165 },
        { x: 470, y: 2035, w: 185 },
        { x: 80, y: 1960, w: 320 },
        // 2F -> 3F
        { x: 70, y: 1785, w: 270 },
        { x: 385, y: 1705, w: 95 },
        { x: 545, y: 1630, w: 185 },
        { x: 800, y: 1555, w: 175 },
        { x: 1025, y: 1480, w: 190 },
        // 3F -> 4F (Step 1 Override Wing)
        { x: 780, y: 1400, w: 175 },
        { x: 520, y: 1325, w: 185 },
        { x: 90, y: 1255, w: 350 },
        // 4F -> 5F (Bulkhead)
        { x: 470, y: 1175, w: 155 },
        { x: 690, y: 1100, w: 155 },
        { x: 910, y: 1025, w: 310 },
        // 6F -> Roof
        { x: 940, y: 830, w: 280 },
        { x: 735, y: 755, w: 120 },
        { x: 525, y: 680, w: 120 },
        { x: 315, y: 605, w: 125 },
        { x: 110, y: 530, w: 185 },
        { x: 350, y: 450, w: 155 },
        { x: 580, y: 375, w: 155 },
        { x: 810, y: 300, w: 155 },
        { x: 980, y: 225, w: 260 }
      ],
      ladders: [
        { x: 95, y: 1785, w: 36, h: 175 },
        { x: 1135, y: 830, w: 36, h: 195 }
      ],
      checkpoints: [
        { id: 'l1_cp1', x: 295, y: 1785, spawnX: 250, spawnY: 1741, label: '2F REACHED +150' },
        { id: 'l1_cp2', x: 1040, y: 1025, spawnX: 1000, spawnY: 981, label: '5F BULKHEAD +150' }
      ],
      objectives: [
        {
          id: 'l1_override',
          kind: 'console',
          x: 145,
          y: 1205,
          w: 42,
          h: 50,
          label: 'Stairwell Override',
          hudLabel: 'Activate Stairwell Override (4F)',
          shortTag: 'OVERRIDE',
          bannerText: 'BULKHEAD UNLOCKED!',
          color: '#f59e0b'
        }
      ],
      lockedBarriers: [
        { x: 960, y: 895, w: 28, h: 130, unlockBy: 'l1_override' }
      ],
      escapeZone: {
        x: 1125,
        y: 155,
        w: 60,
        h: 70,
        label: 'Roof Emergency Hatch'
      },
      movingPlatforms: [],
      timedBarriers: [],
      rotatingHazards: [],
      movingHazardBlocks: []
    },

    2: {
      id: 2,
      name: 'L2: FLOOD CRISIS',
      subtitle: 'Avoid dynamic hazards. Activate BOTH West Relay and East Valve to unseal the Roof.',
      worldWidth: 1280,
      worldHeight: 3100,
      parTimeSec: 90,
      playerSpawn: { x: 620, y: 2966 },
      water: {
        startY: 3090,
        minY: 80,
        baseSpeed: 23,
        maxSpeed: 37,
        accelPerSec: 0.17,
        graceDuration: 1.5
      },
      floors: [
        { y: 3010, label: 'B2 — FLOODED ATRIUM' },
        { y: 2660, label: '1F — TURBINE HALL' },
        { y: 2345, label: '2F — SECURITY DECK' },
        { y: 2025, label: '3F — CENTRAL JUNCTION' },
        { y: 1710, label: '4F — SPLIT WINGS' },
        { y: 1460, label: '5F — DUAL SYSTEMS' },
        { y: 1200, label: '6F — AIRLOCK SEAL' },
        { y: 865, label: '7F — REACTOR SHAFT' },
        { y: 485, label: '8F — HIGH CONDUIT' },
        { y: 195, label: 'ROOF — HELIPAD' }
      ],
      windows: [
        { x: 140, y: 2800, w: 140, h: 120 },
        { x: 1000, y: 2800, w: 140, h: 120 },
        { x: 560, y: 2140, w: 160, h: 110 },
        { x: 140, y: 1520, w: 140, h: 110 },
        { x: 1000, y: 1520, w: 140, h: 110 },
        { x: 560, y: 920, w: 160, h: 110 },
        { x: 180, y: 280, w: 160, h: 110 },
        { x: 940, y: 280, w: 160, h: 110 }
      ],
      signs: [
        { x: 470, y: 1985, text: '<- WEST RELAY' },
        { x: 810, y: 1985, text: 'EAST VALVE ->' },
        { x: 640, y: 1315, text: 'AIRLOCK ABOVE ^' },
        { x: 300, y: 155, text: '<- HELIPAD EXIT' }
      ],
      solids: [
        { x: 0, y: 0, w: 40, h: 3100 },
        { x: 1240, y: 0, w: 40, h: 3100 },
        { x: 40, y: 3010, w: 1200, h: 90 },
        // Airlock ceiling framing central blast hatch at y=1200
        { x: 40, y: 1200, w: 520, h: 34, style: 'wall' },
        { x: 720, y: 1200, w: 520, h: 34, style: 'wall' }
      ],
      platforms: [
        // Lower Atrium
        { x: 160, y: 2930, w: 160 },
        { x: 960, y: 2930, w: 160 },
        { x: 780, y: 2850, w: 200 },
        { x: 940, y: 2765, w: 170 },
        { x: 430, y: 2675, w: 460 },
        // 1F -> 2F
        { x: 150, y: 2595, w: 195 },
        { x: 935, y: 2595, w: 195 },
        { x: 390, y: 2510, w: 165 },
        { x: 725, y: 2510, w: 165 },
        { x: 330, y: 2345, w: 620 },
        // 2F -> 3F Central Junction
        { x: 150, y: 2265, w: 170 },
        { x: 390, y: 2185, w: 170 },
        { x: 640, y: 2105, w: 170 },
        { x: 455, y: 2025, w: 370 },

        // WEST WING (3F -> 5F)
        { x: 245, y: 1945, w: 145 },
        { x: 75, y: 1865, w: 140 },
        { x: 255, y: 1790, w: 135 },
        { x: 85, y: 1710, w: 145 },
        { x: 245, y: 1630, w: 145 },
        { x: 65, y: 1545, w: 135 },
        { x: 65, y: 1460, w: 210 },

        // EAST WING (3F -> 5F)
        { x: 890, y: 1945, w: 145 },
        { x: 1065, y: 1865, w: 140 },
        { x: 875, y: 1785, w: 155 },
        { x: 1065, y: 1705, w: 145 },
        { x: 880, y: 1545, w: 135 },
        { x: 1005, y: 1460, w: 210 },

        // Mid-wing & High Cross-Span Bridges
        { x: 480, y: 1710, w: 320 },
        { x: 335, y: 1460, w: 140 },
        { x: 565, y: 1445, w: 150 },
        { x: 805, y: 1460, w: 140 },

        // Central Airlock Platform
        { x: 360, y: 1400, w: 110 },
        { x: 810, y: 1400, w: 110 },
        { x: 515, y: 1355, w: 250 },

        // 6F -> Roof Final Gauntlet
        { x: 500, y: 1105, w: 280 },
        { x: 300, y: 1025, w: 130 },
        { x: 95, y: 945, w: 135 },
        { x: 285, y: 865, w: 135 },
        { x: 475, y: 785, w: 190 },
        { x: 885, y: 565, w: 150 },
        { x: 1075, y: 485, w: 135 },
        { x: 855, y: 405, w: 130 },
        { x: 645, y: 325, w: 130 },
        { x: 420, y: 255, w: 140 },
        { x: 115, y: 195, w: 250 }
      ],
      ladders: [
        { x: 622, y: 1105, w: 36, h: 250 }
      ],
      checkpoints: [
        { id: 'l2_cp1', x: 350, y: 2345, spawnX: 358, spawnY: 2301, label: '2F SECURITY DECK +150' },
        { id: 'l2_cp2', x: 540, y: 1355, spawnX: 555, spawnY: 1311, label: 'AIRLOCK LEVEL +150' }
      ],
      objectives: [
        {
          id: 'l2_west_relay',
          kind: 'relay',
          x: 90,
          y: 1410,
          w: 42,
          h: 50,
          label: 'West Power Relay',
          hudLabel: 'Activate West Power Relay (5F-W)',
          shortTag: 'WEST RELAY',
          bannerText: 'WEST RELAY ONLINE!',
          color: '#38bdf8'
        },
        {
          id: 'l2_east_valve',
          kind: 'valve',
          x: 1148,
          y: 1410,
          w: 42,
          h: 50,
          label: 'East Hydraulic Valve',
          hudLabel: 'Activate East Flood Valve (5F-E)',
          shortTag: 'EAST VALVE',
          bannerText: 'EAST VALVE SEALED!',
          color: '#f59e0b'
        }
      ],
      lockedBarriers: [
        { x: 560, y: 1200, w: 160, h: 34, unlockBy: 'ALL' }
      ],
      escapeZone: {
        x: 150,
        y: 125,
        w: 64,
        h: 70,
        label: 'Rooftop Helipad'
      },
      movingPlatforms: [
        { x: 480, y: 2925, endX: 680, endY: 2925, w: 125, speed: 1.4 },
        { x: 230, y: 2850, endX: 230, endY: 2725, w: 115, speed: 1.35 },
        { x: 530, y: 2425, endX: 635, endY: 2425, w: 125, speed: 1.5 },
        { x: 855, y: 1625, endX: 985, endY: 1625, w: 115, speed: 1.45 },
        { x: 705, y: 745, endX: 705, endY: 605, w: 120, speed: 1.45 }
      ],
      timedBarriers: [
        { x: 840, y: 2765, w: 18, h: 85, offDuration: 1.6, warnDuration: 0.85, onDuration: 1.35, offset: 0.4 },
        { x: 290, y: 1545, w: 18, h: 85, offDuration: 1.7, warnDuration: 0.85, onDuration: 1.35, offset: 0 },
        { x: 631, y: 1360, w: 18, h: 85, offDuration: 1.6, warnDuration: 0.85, onDuration: 1.3, offset: 0.8 },
        { x: 1055, y: 405, w: 18, h: 80, offDuration: 1.5, warnDuration: 0.85, onDuration: 1.35, offset: 0.2 }
      ],
      rotatingHazards: [
        { cx: 640, cy: 2623, radius: 28, speed: 2.9, type: 'saw' },
        { cx: 952, cy: 1732, radius: 26, speed: -3.1, type: 'saw' },
        { cx: 570, cy: 735, radius: 26, speed: 3.3, type: 'saw' }
      ],
      movingHazardBlocks: [
        { x: 430, y: 2303, endX: 810, endY: 2303, w: 40, h: 42, speed: 1.85 },
        { x: 145, y: 815, endX: 255, endY: 815, w: 36, h: 38, speed: 2.1 }
      ]
    }
  };

  class LevelInstance {
    constructor(levelId) {
      const def = LEVEL_DEFINITIONS[levelId];
      if (!def) throw new Error(`Unknown level ${levelId}`);
      this.def = def;
      this.id = def.id;
      this.name = def.name;
      this.worldWidth = def.worldWidth;
      this.worldHeight = def.worldHeight;
      this.leftWall = 40;
      this.rightWall = def.worldWidth - 40;
      this.parTimeSec = def.parTimeSec;
      this.playerSpawn = { ...def.playerSpawn };

      this.baseSolids = def.solids.map((s) => ({ ...s }));
      this.platforms = def.platforms.map((p) => ({ ...p }));
      this.ladders = def.ladders.map((l) => ({ ...l }));
      this.checkpoints = def.checkpoints.map((c) => ({ ...c, reached: false }));

      this.movingPlatforms = def.movingPlatforms.map((cfg) => new MovingPlatform(cfg));
      this.timedBarriers = def.timedBarriers.map((cfg) => new TimedBarrier(cfg));
      this.rotatingHazards = def.rotatingHazards.map((cfg) => new RotatingHazard(cfg));
      this.movingHazardBlocks = def.movingHazardBlocks.map((cfg) => new MovingHazardBlock(cfg));

      this.lightTime = 0;
    }

    getAllSolids(objectiveSystem) {
      return this.baseSolids.concat(objectiveSystem.getSolidBarriers());
    }

    update(dt) {
      this.lightTime += dt;
      for (const mp of this.movingPlatforms) mp.update(dt);
      for (const tb of this.timedBarriers) tb.update(dt);
      for (const rh of this.rotatingHazards) rh.update(dt);
      for (const mb of this.movingHazardBlocks) mb.update(dt);
    }

    checkHazards(playerRect) {
      for (const tb of this.timedBarriers) {
        if (tb.checkCollision(playerRect)) return 'Electrocuted by a plasma arc barrier.';
      }
      for (const rh of this.rotatingHazards) {
        if (rh.checkCollision(playerRect)) return 'Hit by a high-speed turbine blade.';
      }
      for (const mb of this.movingHazardBlocks) {
        if (mb.checkCollision(playerRect)) return 'Crushed by a moving security hazard.';
      }
      return null;
    }

    getUpcomingHazardAlerts(cameraY) {
      const alerts = [];
      const minY = cameraY - 240;
      const maxY = cameraY + 18;

      for (const tb of this.timedBarriers) {
        if (tb.state === 'off') continue;
        const cy = tb.y + tb.h * 0.5;
        if (cy >= minY && cy <= maxY) {
          alerts.push({
            x: tb.x + tb.w * 0.5,
            label: tb.state === 'on' ? 'ARC ON' : 'ARC WARN',
            color: tb.state === 'on' ? '#ef4444' : '#f59e0b',
            urgent: tb.state === 'on'
          });
        }
      }

      for (const rh of this.rotatingHazards) {
        if (rh.cy >= minY && rh.cy <= maxY) {
          alerts.push({
            x: rh.cx,
            label: 'TURBINE',
            color: '#ef4444',
            urgent: true
          });
        }
      }

      for (const mb of this.movingHazardBlocks) {
        const cy = mb.y + mb.h * 0.5;
        if (cy >= minY && cy <= maxY) {
          alerts.push({
            x: mb.x + mb.w * 0.5,
            label: 'BLOCK',
            color: '#f87171',
            urgent: false
          });
        }
      }

      return alerts;
    }

    renderBackground(ctx, cameraY, viewWidth, viewHeight) {
      // Deep interior shaft gradient
      const bg = ctx.createLinearGradient(0, cameraY, 0, cameraY + viewHeight);
      bg.addColorStop(0, '#091220');
      bg.addColorStop(1, '#0d192b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, cameraY, viewWidth, viewHeight);

      // Subtle architectural concrete grid & vertical girders
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
      ctx.lineWidth = 1;
      for (let x = 140; x < this.worldWidth - 100; x += 200) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.fillRect(x, cameraY, 16, viewHeight);
        ctx.strokeRect(x, cameraY, 16, viewHeight);
      }

      // Vertical industrial pipes
      ctx.fillStyle = 'rgba(51, 65, 85, 0.35)';
      ctx.fillRect(72, cameraY, 8, viewHeight);
      ctx.fillRect(this.worldWidth - 82, cameraY, 8, viewHeight);

      // Stormy exterior windows
      for (const win of this.def.windows) {
        if (win.y + win.h < cameraY - 40 || win.y > cameraY + viewHeight + 40) continue;
        ctx.fillStyle = '#07111f';
        ctx.fillRect(win.x, win.y, win.w, win.h);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.strokeRect(win.x, win.y, win.w, win.h);

        // Diagonal rain streaks inside window
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.16)';
        ctx.lineWidth = 1.2;
        const offset = (this.lightTime * 180) % 40;
        ctx.beginPath();
        for (let rx = win.x + 12; rx < win.x + win.w - 10; rx += 22) {
          ctx.moveTo(rx, win.y + 8 + offset * 0.4);
          ctx.lineTo(rx - 10, win.y + 34 + offset * 0.4);
        }
        ctx.stroke();

        // Window crossbars
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(win.x + win.w * 0.5, win.y);
        ctx.lineTo(win.x + win.w * 0.5, win.y + win.h);
        ctx.moveTo(win.x, win.y + win.h * 0.5);
        ctx.lineTo(win.x + win.w, win.y + win.h * 0.5);
        ctx.stroke();
      }

      // Floor markers & flickering emergency ceiling lights
      for (const fl of this.def.floors) {
        if (fl.y < cameraY - 120 || fl.y > cameraY + viewHeight + 120) continue;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(40, fl.y);
        ctx.lineTo(this.worldWidth - 40, fl.y);
        ctx.stroke();

        ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.font = 'bold 12px "Cascadia Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(fl.label, 54, fl.y - 8);

        // Emergency beacon light
        const blink = 0.4 + 0.6 * Math.abs(Math.sin(this.lightTime * 3.5 + fl.y * 0.01));
        ctx.fillStyle = this.id === 2
          ? `rgba(239, 68, 68, ${blink * 0.55})`
          : `rgba(245, 158, 11, ${blink * 0.45})`;
        ctx.beginPath();
        ctx.arc(this.worldWidth - 58, fl.y - 16, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Directional safety signs
      for (const sign of this.def.signs) {
        if (sign.y < cameraY - 60 || sign.y > cameraY + viewHeight + 60) continue;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        const tw = ctx.measureText(sign.text).width + 18;
        ctx.fillRect(sign.x - tw * 0.5, sign.y - 14, tw, 20);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(sign.x - tw * 0.5, sign.y - 14, tw, 20);

        ctx.fillStyle = '#bae6fd';
        ctx.font = 'bold 10.5px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(sign.text, sign.x, sign.y);
      }

      ctx.restore();
    }

    renderGeometry(ctx, cameraY = 0, viewHeight = this.worldHeight) {
      const visTop = cameraY - 80;
      const visBottom = cameraY + viewHeight + 80;
      ctx.save();

      // Ladders
      for (const l of this.ladders) {
        if (l.y + l.h < visTop || l.y > visBottom) continue;
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(l.x + 5, l.y);
        ctx.lineTo(l.x + 5, l.y + l.h);
        ctx.moveTo(l.x + l.w - 5, l.y);
        ctx.lineTo(l.x + l.w - 5, l.y + l.h);
        ctx.stroke();

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.5;
        for (let ry = l.y + 12; ry < l.y + l.h - 4; ry += 18) {
          ctx.beginPath();
          ctx.moveTo(l.x + 5, ry);
          ctx.lineTo(l.x + l.w - 5, ry);
          ctx.stroke();
        }
      }

      // One-way steel catwalk platforms (culled & zero per-platform gradient allocations)
      for (const p of this.platforms) {
        if (p.y + 14 < visTop || p.y > visBottom) continue;
        ctx.fillStyle = '#334459';
        ctx.fillRect(p.x, p.y, p.w, 8);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(p.x, p.y + 8, p.w, 6);

        // Top grip safety rim
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(p.x, p.y, p.w, 2.5);

        // Underside trusses
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(p.x, p.y, p.w, 14);
      }

      // Solid concrete walls & static barriers
      for (const s of this.baseSolids) {
        if (s.y + s.h < visTop || s.y > visBottom) continue;
        const drawY = Math.max(s.y, visTop);
        const drawH = Math.min(s.y + s.h, visBottom) - drawY;
        if (s.style === 'barrier') {
          ctx.fillStyle = '#475569';
          ctx.fillRect(s.x, s.y, s.w, s.h);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(s.x, s.y, s.w, 6);
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.strokeRect(s.x, s.y, s.w, s.h);
        } else {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(s.x, drawY, s.w, drawH);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 2;
          ctx.strokeRect(s.x, drawY, s.w, drawH);
        }
      }

      // Checkpoint beacons
      for (const cp of this.checkpoints) {
        if (cp.x === undefined || cp.y < visTop || cp.y - 44 > visBottom) continue;
        ctx.save();
        ctx.fillStyle = '#475569';
        ctx.fillRect(cp.x - 2, cp.y - 36, 4, 36);
        ctx.fillStyle = cp.reached ? '#22d3ee' : '#64748b';
        ctx.beginPath();
        ctx.moveTo(cp.x + 2, cp.y - 36);
        ctx.lineTo(cp.x + 22, cp.y - 29);
        ctx.lineTo(cp.x + 2, cp.y - 22);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cp.x, cp.y - 38, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = cp.reached ? '#67e8f9' : '#f59e0b';
        ctx.fill();
        ctx.restore();
      }

      // Dynamic objects culled to visible viewport
      for (const mp of this.movingPlatforms) {
        const minY = Math.min(mp.startY, mp.endY);
        const maxY = Math.max(mp.startY, mp.endY) + mp.h;
        if (maxY < visTop || minY > visBottom) continue;
        mp.render(ctx);
      }
      for (const tb of this.timedBarriers) {
        if (tb.y + tb.h < visTop || tb.y > visBottom) continue;
        tb.render(ctx, this.lightTime);
      }
      for (const rh of this.rotatingHazards) {
        if (rh.cy + rh.radius < visTop || rh.cy - rh.radius > visBottom) continue;
        rh.render(ctx);
      }
      for (const mb of this.movingHazardBlocks) {
        const minY = Math.min(mb.startY, mb.endY);
        const maxY = Math.max(mb.startY, mb.endY) + mb.h;
        if (maxY < visTop || minY > visBottom) continue;
        mb.render(ctx);
      }

      ctx.restore();
    }
  }

  FE.LEVEL_DEFINITIONS = LEVEL_DEFINITIONS;
  FE.LevelInstance = LevelInstance;
})(window.FloodEscape);
