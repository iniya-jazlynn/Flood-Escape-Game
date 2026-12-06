// js/ui.js — Screen Navigation, Settings Binding & Live HUD Updates
window.FloodEscape = window.FloodEscape || {};

(function (FE) {
  const { ScoreSystem } = FE;

  class UIManager {
    constructor(storage, audio) {
      this.storage = storage;
      this.audio = audio;

      this.screens = {
        MAIN_MENU: document.getElementById('screen-main-menu'),
        LEVEL_SELECT: document.getElementById('screen-level-select'),
        INSTRUCTIONS: document.getElementById('screen-instructions'),
        SETTINGS: document.getElementById('screen-settings'),
        CREDITS: document.getElementById('screen-credits'),
        PAUSED: document.getElementById('screen-pause'),
        GAME_OVER: document.getElementById('screen-gameover'),
        LEVEL_COMPLETE: document.getElementById('screen-level-complete'),
        GAME_COMPLETE: document.getElementById('screen-victory')
      };

      this.hudEl = document.getElementById('hud');
      this.dangerVignette = document.getElementById('danger-vignette');

      // HUD fields
      this.hudLevelName = document.getElementById('hud-level-name');
      this.hudFloorLabel = document.getElementById('hud-floor-label');
      this.hudObjectiveText = document.getElementById('hud-objective-text');
      this.hudWarningBanner = document.getElementById('hud-warning-banner');
      this.hudWarningText = document.getElementById('hud-warning-text');
      this.hudBreathBar = document.getElementById('hud-breath-bar');
      this.hudBreathFill = document.getElementById('hud-breath-fill');
      this.hudTimer = document.getElementById('hud-timer');
      this.hudScore = document.getElementById('hud-score');
      this.hudWaterHeight = document.getElementById('hud-water-height');
      this.hudWaterGap = document.getElementById('hud-water-gap');
      this.hudWaterSpeed = document.getElementById('hud-water-speed');
      this.hudWaterStatus = document.getElementById('hud-water-status');
      this.gaugeWaterFill = document.getElementById('gauge-water-fill');
      this.gaugeCheckpoints = document.getElementById('gauge-checkpoints');
      this.gaugePlayerMarker = document.getElementById('gauge-player-marker');
      this.gaugeExitMarker = document.getElementById('gauge-exit-marker');

      // Settings controls
      this.musicSlider = document.getElementById('setting-music-vol');
      this.sfxSlider = document.getElementById('setting-sfx-vol');
      this.valMusicVol = document.getElementById('val-music-vol');
      this.valSfxVol = document.getElementById('val-sfx-vol');
      this.btnToggleMute = document.getElementById('btn-toggle-mute');
      this.btnToggleMotion = document.getElementById('btn-toggle-motion');
      this.btnFullscreen = document.getElementById('btn-toggle-fullscreen');

      this._lastObjMarkup = '';
      this._lastCpMarkup = '';
      this._initSettingsUI();
    }

    _initSettingsUI() {
      const s = this.storage.getSettings();
      this.musicSlider.value = Math.round(s.musicVolume * 100);
      this.sfxSlider.value = Math.round(s.sfxVolume * 100);
      this.valMusicVol.textContent = `${this.musicSlider.value}%`;
      this.valSfxVol.textContent = `${this.sfxSlider.value}%`;
      this._syncMuteButton(s.muted);
      const prefersReduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this._syncMotionButton(Boolean(s.reducedMotion || prefersReduced));

      this.musicSlider.addEventListener('input', () => {
        const vol = Number(this.musicSlider.value) / 100;
        this.valMusicVol.textContent = `${this.musicSlider.value}%`;
        this.storage.updateSettings({ musicVolume: vol });
        this.audio.applySettings();
      });

      this.sfxSlider.addEventListener('input', () => {
        const vol = Number(this.sfxSlider.value) / 100;
        this.valSfxVol.textContent = `${this.sfxSlider.value}%`;
        this.storage.updateSettings({ sfxVolume: vol });
        this.audio.applySettings();
      });

      this.btnToggleMute.addEventListener('click', () => {
        const nextMuted = !this.storage.getSettings().muted;
        this.storage.updateSettings({ muted: nextMuted });
        this._syncMuteButton(nextMuted);
        this.audio.applySettings();
        this.audio.playUiClick();
      });

      if (this.btnToggleMotion) {
        this.btnToggleMotion.addEventListener('click', () => {
          const nextMotion = !this.storage.getSettings().reducedMotion;
          this.storage.updateSettings({ reducedMotion: nextMotion });
          this._syncMotionButton(nextMotion);
          this.audio.playUiClick();
        });
      }

      this.btnFullscreen.addEventListener('click', () => {
        this.audio.playUiClick();
        const shell = document.getElementById('stage-container');
        if (!document.fullscreenElement) {
          shell.requestFullscreen().catch(() => {});
        } else {
          document.exitFullscreen().catch(() => {});
        }
      });
    }

    _syncMuteButton(muted) {
      this.btnToggleMute.textContent = muted ? 'ON' : 'OFF';
      this.btnToggleMute.setAttribute('aria-pressed', String(muted));
      this.btnToggleMute.classList.toggle('active', muted);
    }

    _syncMotionButton(reduced) {
      if (this.btnToggleMotion) {
        this.btnToggleMotion.textContent = reduced ? 'ON' : 'OFF';
        this.btnToggleMotion.setAttribute('aria-pressed', String(reduced));
        this.btnToggleMotion.classList.toggle('active', reduced);
      }
      if (typeof document !== 'undefined' && document.body && document.body.classList) {
        document.body.classList.toggle('reduced-motion', reduced);
      }
    }

    bindCallbacks(actions) {
      const click = (id, fn) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('click', () => {
          if (typeof el.blur === 'function') el.blur();
          this.audio.playUiClick();
          fn();
        });
      };

      click('btn-play', actions.onPlay);
      click('btn-level-select', actions.onLevelSelect);
      click('btn-how-to-play', actions.onInstructions);
      click('btn-settings', () => actions.onSettings('MAIN_MENU'));
      click('btn-credits', actions.onCredits);

      click('btn-start-l1', () => actions.onStartLevel(1));
      click('btn-start-l2', () => actions.onStartLevel(2));
      click('btn-back-from-levels', actions.onMainMenu);
      click('btn-back-from-instructions', actions.onMainMenu);
      click('btn-back-from-settings', actions.onBackFromSettings);
      click('btn-back-from-credits', actions.onMainMenu);

      click('btn-reset-progress', () => {
        this.storage.resetProgress();
        this.refreshProgressionViews();
      });

      click('btn-hud-pause', actions.onPause);
      click('btn-resume', actions.onResume);
      click('btn-pause-restart', actions.onRestart);
      click('btn-pause-settings', () => actions.onSettings('PAUSED'));
      click('btn-pause-menu', actions.onMainMenu);

      click('btn-respawn-checkpoint', actions.onRespawnCheckpoint);
      click('btn-retry', actions.onRestart);
      click('btn-go-menu', actions.onMainMenu);

      click('btn-next-level', () => actions.onStartLevel(2));
      click('btn-lc-replay', actions.onRestart);
      click('btn-lc-menu', actions.onMainMenu);

      click('btn-vic-replay', () => actions.onStartLevel(1));
      click('btn-vic-levels', actions.onLevelSelect);
      click('btn-vic-menu', actions.onMainMenu);
    }

    showScreen(stateName) {
      Object.entries(this.screens).forEach(([key, el]) => {
        if (!el) return;
        el.classList.toggle('hidden', key !== stateName);
      });

      const showHud =
        stateName === 'PLAYING' ||
        stateName === 'PAUSED' ||
        stateName === 'ESCAPING' ||
        stateName === 'DROWNING' ||
        stateName === 'DEAD';
      this.hudEl.classList.toggle('hidden', !showHud);

      if (stateName !== 'PLAYING' && stateName !== 'DROWNING') {
        this.dangerVignette.classList.add('hidden');
      }

      if (stateName === 'MAIN_MENU' || stateName === 'LEVEL_SELECT') {
        this.refreshProgressionViews();
      }
    }

    refreshProgressionViews() {
      const l1Score = this.storage.getBestScore(1);
      const l1Time = this.storage.getBestTime(1);
      const l2Score = this.storage.getBestScore(2);
      const l2Time = this.storage.getBestTime(2);
      const l1Done = this.storage.isLevelCompleted(1);
      const l2Done = this.storage.isLevelCompleted(2);
      const l2Unlocked = this.storage.isLevelUnlocked(2);

      const summary = document.getElementById('menu-best-summary');
      const total = l1Score + l2Score;
      summary.textContent = total > 0
        ? `CAMPAIGN BEST: ${total} PTS  •  L1 ${l1Done ? 'CLEARED' : 'OPEN'}  •  L2 ${l2Done ? 'CLEARED' : l2Unlocked ? 'UNLOCKED' : 'LOCKED'}`
        : 'NEW SAVE FILE READY — COMPLETE LEVEL 1 TO UNLOCK LEVEL 2';

      document.getElementById('l1-best-score').textContent = l1Score > 0 ? l1Score : '--';
      document.getElementById('l1-best-time').textContent = l1Time !== null ? ScoreSystem.formatTime(l1Time) : '--';
      document.getElementById('l2-best-score').textContent = l2Score > 0 ? l2Score : '--';
      document.getElementById('l2-best-time').textContent = l2Time !== null ? ScoreSystem.formatTime(l2Time) : '--';

      const l1Badge = document.getElementById('l1-status-badge');
      l1Badge.textContent = l1Done ? 'COMPLETED' : 'UNLOCKED';
      l1Badge.className = `status-badge ${l1Done ? 'completed' : 'unlocked'}`;

      const l2Badge = document.getElementById('l2-status-badge');
      const btnL2 = document.getElementById('btn-start-l2');
      if (l2Unlocked) {
        l2Badge.textContent = l2Done ? 'COMPLETED' : 'UNLOCKED';
        l2Badge.className = `status-badge ${l2Done ? 'completed' : 'unlocked'}`;
        btnL2.disabled = false;
        btnL2.textContent = 'DEPLOY LEVEL 2';
      } else {
        l2Badge.textContent = 'LOCKED';
        l2Badge.className = 'status-badge locked';
        btnL2.disabled = true;
        btnL2.textContent = 'COMPLETE L1 TO UNLOCK';
      }
    }

    updateHUD(level, player, waterStatus, objectiveSystem, scoreSystem) {
      this.hudLevelName.textContent = level.name;
      this.hudTimer.textContent = ScoreSystem.formatTime(scoreSystem.elapsedTime);
      this.hudScore.textContent = String(scoreSystem.score).padStart(4, '0');

      // Current floor sector readout
      if (this.hudFloorLabel && level.def.floors && level.def.floors.length > 0) {
        const feetY = player.y + player.h;
        let currentFloor = level.def.floors[0].label;
        for (const fl of level.def.floors) {
          if (feetY <= fl.y + 12) {
            currentFloor = fl.label;
          }
        }
        this.hudFloorLabel.textContent = currentFloor;
      }

      // Objective checklist
      const items = objectiveSystem.getHudList();
      const markup = items
        .map(
          (item) =>
            `<div class="obj-item ${item.done ? 'done' : ''}"><span class="obj-dot"></span><span>${item.label}</span></div>`
        )
        .join('');
      if (markup !== this._lastObjMarkup) {
        this.hudObjectiveText.innerHTML = markup;
        this._lastObjMarkup = markup;
      }

      // Water metrics & vertical gauge
      const minSurface = level.def.escapeZone.y;
      const maxSurface = level.def.water.startY;
      const span = Math.max(1, maxSurface - minSurface);

      const waterPct = Math.max(0, Math.min(100, ((maxSurface - waterStatus.localSurface) / span) * 100));
      const playerPct = Math.max(2, Math.min(98, ((maxSurface - (player.y + player.h)) / span) * 100));
      const exitPct = Math.max(4, Math.min(96, ((maxSurface - (level.def.escapeZone.y + level.def.escapeZone.h)) / span) * 100));

      this.gaugeWaterFill.style.height = `${waterPct.toFixed(1)}%`;
      this.gaugePlayerMarker.style.bottom = `${playerPct.toFixed(1)}%`;
      this.gaugeExitMarker.style.bottom = `${exitPct.toFixed(1)}%`;

      if (this.gaugeCheckpoints) {
        const cpMarkup = level.checkpoints
          .map((cp) => {
            const cpPct = Math.max(4, Math.min(95, ((maxSurface - cp.y) / span) * 100));
            return `<div class="gauge-cp-tick ${cp.reached ? 'reached' : ''}" style="bottom:${cpPct.toFixed(1)}%"></div>`;
          })
          .join('');
        if (cpMarkup !== this._lastCpMarkup) {
          this.gaugeCheckpoints.innerHTML = cpMarkup;
          this._lastCpMarkup = cpMarkup;
        }
      }

      this.hudWaterHeight.textContent = `${waterStatus.waterHeightMeters.toFixed(1)}m`;
      const sign = waterStatus.gapMeters >= 0 ? '+' : '';
      this.hudWaterGap.textContent = `${sign}${waterStatus.gapMeters.toFixed(1)}m`;
      if (this.hudWaterSpeed) {
        this.hudWaterSpeed.textContent = `${(waterStatus.riseSpeedMetersPerSec || 0).toFixed(2)}m/s`;
      }

      if (this.hudBreathBar && this.hudBreathFill) {
        const showBreath = waterStatus.breathRatio !== undefined && waterStatus.breathRatio < 0.99;
        this.hudBreathBar.classList.toggle('hidden', !showBreath);
        if (showBreath) {
          this.hudBreathFill.style.width = `${Math.max(0, Math.min(100, waterStatus.breathRatio * 100)).toFixed(1)}%`;
        }
      }

      this.hudWaterGap.className = `metric-val mono ${
        waterStatus.dangerLevel === 'critical'
          ? 'danger'
          : waterStatus.dangerLevel === 'caution'
          ? 'caution'
          : 'safe'
      }`;

      this.hudWaterStatus.textContent =
        waterStatus.dangerLevel === 'critical'
          ? 'CRITICAL'
          : waterStatus.dangerLevel === 'caution'
          ? 'CAUTION'
          : 'SAFE';
      this.hudWaterStatus.className = `water-status-pill ${waterStatus.dangerLevel}`;

      // Warning banner & red screen edge vignette
      if (waterStatus.dangerLevel === 'critical') {
        this.hudWarningBanner.classList.remove('hidden');
        this.hudWarningBanner.classList.add('critical');
        this.hudWarningText.textContent = 'FLOOD CRITICAL — CLIMB NOW!';
        this.dangerVignette.classList.remove('hidden');
      } else if (waterStatus.dangerLevel === 'caution') {
        this.hudWarningBanner.classList.remove('hidden', 'critical');
        this.hudWarningText.textContent = 'WARNING: WATER APPROACHING';
        this.dangerVignette.classList.add('hidden');
      } else {
        this.hudWarningBanner.classList.add('hidden');
        this.dangerVignette.classList.add('hidden');
      }
    }

    showGameOver(reason, score, timeSec, canRespawn = false) {
      document.getElementById('gameover-reason').textContent = reason;
      document.getElementById('go-score').textContent = score;
      document.getElementById('go-time').textContent = ScoreSystem.formatTime(timeSec);
      const respawnBtn = document.getElementById('btn-respawn-checkpoint');
      if (respawnBtn) {
        respawnBtn.classList.toggle('hidden', !canRespawn);
      }
      this.showScreen('GAME_OVER');
    }

    showLevelComplete(levelId, score, timeSec, isNewRecord) {
      document.getElementById('lc-title').textContent = `LEVEL ${levelId} COMPLETE`;
      document.getElementById('lc-subtitle').textContent =
        'You outclimbed the floodwater and reached the Emergency Hatch!';
      document.getElementById('lc-score').textContent = score;
      document.getElementById('lc-time').textContent = ScoreSystem.formatTime(timeSec);
      document.getElementById('lc-record-badge').classList.toggle('hidden', !isNewRecord);
      document.getElementById('btn-next-level').classList.toggle('hidden', levelId !== 1);
      this.showScreen('LEVEL_COMPLETE');
    }

    showVictory(l2Score, timeSec, totalCampaignScore) {
      document.getElementById('vic-score').textContent = l2Score;
      document.getElementById('vic-time').textContent = ScoreSystem.formatTime(timeSec);
      document.getElementById('vic-total-score').textContent = totalCampaignScore;
      this.showScreen('GAME_COMPLETE');
    }
  }

  FE.UIManager = UIManager;
})(window.FloodEscape);
