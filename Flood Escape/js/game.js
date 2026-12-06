// js/game.js — Main Game Loop, Finite State Machine, Camera & World Rendering
window.FloodEscape = window.FloodEscape || {};

(function (FE) {
  const { clamp, lerp } = FE.Physics;

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      if (!this.ctx) {
        throw new Error('2D Canvas rendering context is unavailable.');
      }
      this.viewWidth = 1280;
      this.viewHeight = 720;

      this.storage = new FE.StorageManager();
      this.audio = new FE.AudioManager(this.storage);
      this.input = new FE.InputManager();
      this.ui = new FE.UIManager(this.storage, this.audio);

      this.player = new FE.Player();
      this.water = new FE.WaterSystem();
      this.objectives = new FE.ObjectiveSystem();
      this.score = new FE.ScoreSystem();

      this.level = null;
      this.currentLevelId = 1;
      this.state = 'MAIN_MENU';
      this.settingsReturnState = 'MAIN_MENU';

      this.cameraY = 0;
      this.shakeTimer = 0;
      this.shakeMagnitude = 0;
      this.terminalTimer = 0;
      this.escapeTimer = 0;
      this.escapeWaterGapPx = 0;
      this.failReason = '';
      this.lastFailMode = '';
      this.activeCheckpoint = null;
      this.menuAnimTime = 0;
      this.lastWaterStatus = null;
      this.bannerToast = null;

      this.lastTimestamp = 0;
      this._rafId = null;
      this._loop = this._loop.bind(this);

      this._bindUI();
      this._onVisibilityChange = () => {
        if (typeof document !== 'undefined' && document.hidden && this.state === 'PLAYING') {
          this.setState('PAUSED');
        }
      };
      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('visibilitychange', this._onVisibilityChange);
      }
      this.ui.showScreen('MAIN_MENU');
    }

    _bindUI() {
      this.ui.bindCallbacks({
        onPlay: () => {
          const target = this.storage.isLevelUnlocked(2) && !this.storage.isLevelCompleted(2)
            ? 2
            : 1;
          this.startLevel(target);
        },
        onLevelSelect: () => this.setState('LEVEL_SELECT'),
        onInstructions: () => this.setState('INSTRUCTIONS'),
        onSettings: (returnTo) => {
          this.settingsReturnState = returnTo || 'MAIN_MENU';
          this.setState('SETTINGS');
        },
        onBackFromSettings: () => {
          this.setState(this.settingsReturnState);
        },
        onCredits: () => this.setState('CREDITS'),
        onMainMenu: () => {
          this.audio.startMusic('menu');
          this.setState('MAIN_MENU');
        },
        onStartLevel: (levelId) => {
          if (levelId === 2 && !this.storage.isLevelUnlocked(2)) return;
          this.startLevel(levelId);
        },
        onPause: () => {
          if (this.state === 'PLAYING') {
            this.setState('PAUSED');
          }
        },
        onResume: () => {
          if (this.state === 'PAUSED') {
            this.setState('PLAYING');
          }
        },
        onRestart: () => {
          this.startLevel(this.currentLevelId);
        },
        onRespawnCheckpoint: () => {
          this.respawnAtCheckpoint();
        }
      });
    }

    setState(nextState) {
      this.state = nextState;
      this.input.clearAll();

      const shouldPauseMusic =
        nextState === 'PAUSED' ||
        nextState === 'DROWNING' ||
        nextState === 'DEAD' ||
        nextState === 'GAME_OVER' ||
        (nextState === 'SETTINGS' && this.settingsReturnState === 'PAUSED');
      this.audio.setMusicPaused(shouldPauseMusic);

      if (nextState === 'PLAYING') {
        this.ui.showScreen('PLAYING');
        this.audio.startMusic(this.currentLevelId === 2 ? 'level2' : 'level1');
      } else if (nextState === 'PAUSED') {
        this.ui.showScreen('PAUSED');
      } else if (nextState === 'DROWNING' || nextState === 'DEAD') {
        this.ui.showScreen(nextState);
      } else {
        this.ui.showScreen(nextState);
        if (nextState === 'MAIN_MENU' || nextState === 'LEVEL_SELECT') {
          this.audio.startMusic('menu');
        }
      }
    }

    startLevel(levelId) {
      this.currentLevelId = levelId;
      this.level = new FE.LevelInstance(levelId);
      this.player.spawn(this.level.playerSpawn.x, this.level.playerSpawn.y);
      this.water.configure(this.level.def.water, this.level.worldWidth, this.level.worldHeight);
      this.objectives.configure(this.level.def);
      this.score.reset(this.level.playerSpawn.y);

      this.cameraY = clamp(
        this.player.y - this.viewHeight * 0.56,
        0,
        this.level.worldHeight - this.viewHeight
      );
      this.shakeTimer = 0;
      this.terminalTimer = 0;
      this.escapeTimer = 0;
      this.escapeWaterGapPx = 0;
      this.failReason = '';
      this.lastFailMode = '';
      this.activeCheckpoint = null;
      this.bannerToast = null;

      this.setState('PLAYING');
      const waterStatus = this.water.evaluatePlayer(this.player, 0);
      this.lastWaterStatus = waterStatus;
      this.ui.updateHUD(this.level, this.player, waterStatus, this.objectives, this.score);
    }

    triggerShake(magnitude, duration) {
      if (this.storage.getSettings().reducedMotion) return;
      this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
      this.shakeTimer = Math.max(this.shakeTimer, duration);
    }

    start() {
      this.lastTimestamp = performance.now();
      this._rafId = window.requestAnimationFrame(this._loop);
    }

    _loop(timestamp) {
      const rawDt = (timestamp - this.lastTimestamp) / 1000;
      this.lastTimestamp = timestamp;
      const dt = Math.min(rawDt, 0.05); // Clamp to protect physics on tab switch

      this.update(dt);
      this.render();
      this.input.endFrame();

      this._rafId = window.requestAnimationFrame(this._loop);
    }

    update(dt) {
      this.audio.update(dt);

      // Handle global shortcuts
      if (this.input.wasPausePressed()) {
        if (this.state === 'PLAYING') {
          this.audio.playUiClick();
          this.setState('PAUSED');
          return;
        } else if (this.state === 'PAUSED') {
          this.audio.playUiClick();
          this.setState('PLAYING');
          return;
        }
      }

      if (this.input.wasRestartPressed()) {
        if (this.state === 'PLAYING' || this.state === 'PAUSED' || this.state === 'GAME_OVER') {
          this.audio.playUiClick();
          this.startLevel(this.currentLevelId);
          return;
        }
      }

      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        if (this.shakeTimer === 0) this.shakeMagnitude = 0;
      }

      if (this.bannerToast) {
        this.bannerToast.life -= dt;
        if (this.bannerToast.life <= 0) this.bannerToast = null;
      }

      if (this.state === 'PLAYING') {
        this._updatePlaying(dt);
      } else if (this.state === 'ESCAPING') {
        this._updateEscaping(dt);
      } else if (this.state === 'DROWNING' || this.state === 'DEAD') {
        this._updateTerminalFail(dt);
      } else if (this.state === 'LEVEL_COMPLETE' || this.state === 'GAME_COMPLETE') {
        this.player.updateTerminalAnim(dt, 'victory');
        this.water.update(dt, false);
      } else if (this.state !== 'PAUSED') {
        this.menuAnimTime += dt;
      }
    }

    _updatePlaying(dt) {
      this.level.update(dt);

      // Spatial audio telegraph when nearby timed barriers ignite
      const playerCenterY = this.player.y + this.player.h * 0.5;
      for (const tb of this.level.timedBarriers) {
        if (tb.justActivated) {
          const distY = Math.abs(tb.y + tb.h * 0.5 - playerCenterY);
          if (distY < 560) {
            this.audio.playBarrierZap(1 - distY / 560);
            break;
          }
        }
      }

      const world = {
        leftWall: this.level.leftWall,
        rightWall: this.level.rightWall,
        solids: this.level.getAllSolids(this.objectives),
        platforms: this.level.platforms,
        movingPlatforms: this.level.movingPlatforms,
        ladders: this.level.ladders
      };

      const prevInWater = this.water.wasPlayerInWater;
      this.player.update(dt, this.input, world, this.audio);

      // Water update & collision evaluation
      this.water.update(dt, true);
      const waterStatus = this.water.evaluatePlayer(this.player, dt);
      this.player.inWater = waterStatus.inWater;
      this.player.submergedRatio = waterStatus.submergedRatio;
      this.lastWaterStatus = waterStatus;

      if (waterStatus.inWater && !prevInWater) {
        this.audio.playSplash();
      }
      if (waterStatus.dangerLevel === 'critical') {
        this.audio.playWarningBeep(true);
      } else if (waterStatus.dangerLevel === 'caution') {
        this.audio.playWarningBeep(false);
      }

      // Check drowning
      if (waterStatus.isDrowning) {
        this._beginFail('DROWNING', 'The rising floodwater overwhelmed you.');
        return;
      }

      // Check dynamic hazards (Level 2)
      const hazardFail = this.level.checkHazards(this.player.getRect());
      if (hazardFail) {
        this._beginFail('DEAD', hazardFail);
        return;
      }

      // Checkpoints
      for (const cp of this.level.checkpoints) {
        if (this.player.y + this.player.h <= cp.y + 4) {
          cp.reached = true;
          this.activeCheckpoint = cp;
          if (this.score.awardCheckpoint(cp.id, 150)) {
            this.audio.playCheckpoint();
            this.bannerToast = { text: cp.label, color: '#38bdf8', life: 2.0 };
          }
        }
      }

      // Check objectives & escape
      const prevOpenCount = this.objectives.lockedBarriers.filter((b) => b.open).length;
      const objEvents = this.objectives.update(dt, this.player.getRect());
      for (const completed of objEvents.completedObjectives) {
        this.score.awardObjective(350);
        this.audio.playObjective();
        this.triggerShake(4, 0.2);
        this.bannerToast = {
          text: `${completed.bannerText || completed.label + ' COMPLETE'} (+350)`,
          color: '#34d399',
          life: 2.2
        };
      }
      const newOpenCount = this.objectives.lockedBarriers.filter((b) => b.open).length;
      if (newOpenCount > prevOpenCount) {
        this.audio.playShutterUnlock();
      }

      if (objEvents.reachedEscape) {
        this._beginEscape(waterStatus.gapPx);
        return;
      }

      // Score & timer
      this.score.update(dt, this.player.y, true);

      // Smooth camera tracking
      const targetCamY = clamp(
        this.player.y - this.viewHeight * 0.56,
        0,
        this.level.worldHeight - this.viewHeight
      );
      this.cameraY = lerp(this.cameraY, targetCamY, Math.min(1, dt * 7.5));

      // Live HUD update
      this.ui.updateHUD(this.level, this.player, waterStatus, this.objectives, this.score);
    }

    canRespawnAtCheckpoint() {
      if (!this.activeCheckpoint || this.lastFailMode === 'DROWNING') return false;
      return this.water.surfaceY - this.activeCheckpoint.y >= 90;
    }

    respawnAtCheckpoint() {
      if (!this.canRespawnAtCheckpoint() || !this.level) return;
      const cp = this.activeCheckpoint;
      this.player.spawn(cp.spawnX, cp.spawnY);
      this.water.breath = this.water.maxBreath;
      this.water.wasPlayerInWater = false;
      this.shakeTimer = 0;
      this.terminalTimer = 0;
      this.failReason = '';
      this.cameraY = clamp(
        this.player.y - this.viewHeight * 0.56,
        0,
        this.level.worldHeight - this.viewHeight
      );
      this.bannerToast = { text: 'RESPAWNED AT CHECKPOINT', color: '#38bdf8', life: 1.8 };
      this.setState('PLAYING');
      const waterStatus = this.water.evaluatePlayer(this.player, 0);
      this.lastWaterStatus = waterStatus;
      this.ui.updateHUD(this.level, this.player, waterStatus, this.objectives, this.score);
    }

    _beginFail(mode, reason) {
      this.lastFailMode = mode;
      this.failReason = reason;
      this.terminalTimer = mode === 'DROWNING' ? 0.95 : 0.75;
      this.triggerShake(8, 0.35);

      if (mode === 'DROWNING') {
        this.audio.playDrown();
        this.water.spawnSplash(
          this.player.x + this.player.w * 0.5,
          this.water.getSurfaceYAt(this.player.x + this.player.w * 0.5),
          20,
          1.3
        );
      } else {
        this.audio.playHazardHit();
      }

      this.setState(mode);
    }

    _updateTerminalFail(dt) {
      this.water.update(dt, false); // Stop water rising on death!
      this.player.updateTerminalAnim(dt, this.state === 'DROWNING' ? 'drown' : 'dead');
      if (this.state === 'DROWNING') {
        this.water.spawnDrownBubbles(
          this.player.x + this.player.w * 0.5,
          this.player.y + 12,
          2
        );
      }

      this.terminalTimer -= dt;
      if (this.terminalTimer <= 0) {
        this.setState('GAME_OVER');
        this.ui.showGameOver(
          this.failReason,
          this.score.score,
          this.score.elapsedTime,
          this.canRespawnAtCheckpoint()
        );
      }
    }

    _beginEscape(waterGapPx) {
      this.audio.playLevelComplete();
      this.escapeWaterGapPx = waterGapPx;
      this.escapeTimer = 0.72;
      this.objectives.extracting = true;
      this.bannerToast = { text: 'EXTRACTION INITIATED!', color: '#34d399', life: 0.72 };
      this.setState('ESCAPING');
    }

    _updateEscaping(dt) {
      this.water.update(dt, false);
      this.objectives.update(dt, this.player.getRect());
      this.player.updateTerminalAnim(dt, 'victory');

      if (this.objectives.escapeZone) {
        const targetX =
          this.objectives.escapeZone.x +
          this.objectives.escapeZone.w * 0.5 -
          this.player.w * 0.5;
        this.player.x = lerp(this.player.x, targetX, Math.min(1, dt * 8));
      }

      this.escapeTimer -= dt;
      if (this.escapeTimer <= 0) {
        this._completeLevel(this.escapeWaterGapPx);
      }
    }

    _completeLevel(waterGapPx) {
      this.score.awardLevelComplete(this.currentLevelId, waterGapPx, this.level.parTimeSec);
      const finalScore = this.score.score;
      const finalTime = this.score.elapsedTime;
      const isNewRecord = this.storage.recordLevelClear(this.currentLevelId, finalScore, finalTime);

      if (this.currentLevelId === 1) {
        this.state = 'LEVEL_COMPLETE';
        this.ui.showLevelComplete(1, finalScore, finalTime, isNewRecord);
      } else {
        this.state = 'GAME_COMPLETE';
        const totalCampaign =
          this.storage.getBestScore(1) + this.storage.getBestScore(2);
        this.ui.showVictory(finalScore, finalTime, totalCampaign);
      }
    }

    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.viewWidth, this.viewHeight);

      if (!this.level || ['MAIN_MENU', 'LEVEL_SELECT', 'INSTRUCTIONS', 'CREDITS'].includes(this.state) ||
          (this.state === 'SETTINGS' && this.settingsReturnState === 'MAIN_MENU')) {
        this._renderMenuBackdrop(ctx);
        return;
      }

      ctx.save();
      let shakeX = 0;
      let shakeY = 0;
      if (this.shakeTimer > 0) {
        shakeX = (Math.random() - 0.5) * 2 * this.shakeMagnitude;
        shakeY = (Math.random() - 0.5) * 2 * this.shakeMagnitude;
      }
      ctx.translate(shakeX, -this.cameraY + shakeY);

      this.level.renderBackground(ctx, this.cameraY, this.viewWidth, this.viewHeight);
      this.level.renderGeometry(ctx, this.cameraY, this.viewHeight);
      this.objectives.render(ctx);
      this.player.render(ctx);
      this.water.render(ctx, this.cameraY, this.viewWidth, this.viewHeight);

      ctx.restore();

      // Render off-screen objective & upcoming hazard directional markers
      if (this.state === 'PLAYING') {
        this._renderObjectiveIndicators(ctx);
        this._renderHazardAlerts(ctx);
      }

      // Render checkpoint/objective toast banner
      if (this.bannerToast && (this.state === 'PLAYING' || this.state === 'ESCAPING')) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.bannerToast.life);
        ctx.font = 'bold 16px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        const text = this.bannerToast.text;
        const w = ctx.measureText(text).width + 34;
        ctx.fillStyle = 'rgba(8, 15, 26, 0.88)';
        ctx.fillRect(this.viewWidth * 0.5 - w * 0.5, 124, w, 34);
        ctx.strokeStyle = this.bannerToast.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(this.viewWidth * 0.5 - w * 0.5, 124, w, 34);
        ctx.fillStyle = this.bannerToast.color;
        ctx.fillText(text, this.viewWidth * 0.5, 146);
        ctx.restore();
      }
    }

    _renderObjectiveIndicators(ctx) {
      const targets = [];
      for (const obj of this.objectives.objectives) {
        if (!obj.completed) {
          targets.push({
            x: obj.x + obj.w * 0.5,
            y: obj.y + obj.h * 0.5,
            label: obj.shortTag,
            color: obj.color || '#f59e0b'
          });
        }
      }
      if (this.objectives.isEscapeUnlocked() && this.objectives.escapeZone) {
        const ez = this.objectives.escapeZone;
        targets.push({
          x: ez.x + ez.w * 0.5,
          y: ez.y + ez.h * 0.5,
          label: 'EXIT',
          color: '#34d399'
        });
      }

      for (const t of targets) {
        const screenY = t.y - this.cameraY;
        if (screenY >= 40 && screenY <= this.viewHeight - 40) continue;

        const clampedY = clamp(screenY, 74, this.viewHeight - 44);
        const clampedX = clamp(t.x, 90, this.viewWidth - 110);
        const arrow = screenY < 40 ? '▲' : '▼';

        ctx.save();
        ctx.fillStyle = 'rgba(8, 15, 26, 0.85)';
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(clampedX - 48, clampedY - 12, 96, 24, 6);
        } else {
          ctx.rect(clampedX - 48, clampedY - 12, 96, 24);
        }
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = t.color;
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${arrow} ${t.label}`, clampedX, clampedY + 4);
        ctx.restore();
      }
    }

    _renderHazardAlerts(ctx) {
      const alerts = this.level.getUpcomingHazardAlerts(this.cameraY);
      if (alerts.length === 0) return;

      const pulse = 0.65 + 0.35 * Math.sin(this.level.lightTime * 10);
      for (const a of alerts) {
        const clampedX = clamp(a.x, 120, this.viewWidth - 130);
        ctx.save();
        ctx.globalAlpha = a.urgent ? pulse : 0.82;
        ctx.fillStyle = 'rgba(24, 10, 14, 0.88)';
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(clampedX - 40, 56, 80, 20, 5);
        } else {
          ctx.rect(clampedX - 40, 56, 80, 20);
        }
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = a.color;
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`! ${a.label}`, clampedX, 69);
        ctx.restore();
      }
    }

    _renderMenuBackdrop(ctx) {
      const t = this.menuAnimTime;
      const grad = ctx.createLinearGradient(0, 0, 0, this.viewHeight);
      grad.addColorStop(0, '#040a14');
      grad.addColorStop(0.55, '#09182c');
      grad.addColorStop(1, '#082c4c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

      // Silhouette tower columns
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      for (let i = 0; i < 6; i++) {
        const bx = 90 + i * 210;
        const bh = 280 + ((i * 97) % 220);
        ctx.fillRect(bx, this.viewHeight - bh, 110, bh);
        // Emergency lit windows
        ctx.fillStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(245, 158, 11, 0.14)';
        for (let wy = this.viewHeight - bh + 24; wy < this.viewHeight - 160; wy += 36) {
          ctx.fillRect(bx + 18, wy, 28, 16);
          ctx.fillRect(bx + 62, wy, 28, 16);
        }
        ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      }

      // Animated rising flood wave across bottom of menu
      const baseWaterY = 540 + Math.sin(t * 0.7) * 18;
      ctx.beginPath();
      ctx.moveTo(0, this.viewHeight);
      for (let x = 0; x <= this.viewWidth; x += 20) {
        const y = baseWaterY + Math.sin(x * 0.015 + t * 2.2) * 8 + Math.cos(x * 0.03 - t * 1.5) * 4;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(this.viewWidth, this.viewHeight);
      ctx.closePath();

      const wGrad = ctx.createLinearGradient(0, baseWaterY, 0, this.viewHeight);
      wGrad.addColorStop(0, 'rgba(34, 211, 238, 0.5)');
      wGrad.addColorStop(1, 'rgba(3, 105, 161, 0.88)');
      ctx.fillStyle = wGrad;
      ctx.fill();

      ctx.beginPath();
      for (let x = 0; x <= this.viewWidth; x += 20) {
        const y = baseWaterY + Math.sin(x * 0.015 + t * 2.2) * 8 + Math.cos(x * 0.03 - t * 1.5) * 4;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(165, 243, 252, 0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  FE.Game = Game;
})(window.FloodEscape);
