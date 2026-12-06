// js/storage.js — Persistent localStorage state for settings & level progression
window.FloodEscape = window.FloodEscape || {};

(function (FE) {
  const STORAGE_KEY = 'g0158_flood_escape_save_v1';

  const DEFAULT_DATA = {
    unlockedLevel: 1,
    completedLevels: { 1: false, 2: false },
    bestScores: { 1: 0, 2: 0 },
    bestTimes: { 1: null, 2: null },
    settings: {
      musicVolume: 0.7,
      sfxVolume: 0.8,
      muted: false,
      reducedMotion: false
    }
  };

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  class StorageManager {
    constructor() {
      this.data = this.load();
    }

    load() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return cloneDefaults();
        const parsed = JSON.parse(raw);
        const def = cloneDefaults();
        return {
          unlockedLevel: Math.max(1, Math.min(2, Number(parsed.unlockedLevel) || 1)),
          completedLevels: { ...def.completedLevels, ...(parsed.completedLevels || {}) },
          bestScores: { ...def.bestScores, ...(parsed.bestScores || {}) },
          bestTimes: { ...def.bestTimes, ...(parsed.bestTimes || {}) },
          settings: { ...def.settings, ...(parsed.settings || {}) }
        };
      } catch (_) {
        return cloneDefaults();
      }
    }

    save() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (_) {
        // Ignore storage quota or private mode failures gracefully
      }
    }

    getSettings() {
      return this.data.settings;
    }

    updateSettings(partial) {
      this.data.settings = { ...this.data.settings, ...partial };
      this.save();
    }

    isLevelUnlocked(levelId) {
      return levelId <= this.data.unlockedLevel;
    }

    isLevelCompleted(levelId) {
      return Boolean(this.data.completedLevels[levelId]);
    }

    getBestScore(levelId) {
      return this.data.bestScores[levelId] || 0;
    }

    getBestTime(levelId) {
      return this.data.bestTimes[levelId];
    }

    recordLevelClear(levelId, score, timeSec) {
      let isNewRecord = false;
      this.data.completedLevels[levelId] = true;
      if (levelId === 1 && this.data.unlockedLevel < 2) {
        this.data.unlockedLevel = 2;
      }

      if (score > (this.data.bestScores[levelId] || 0)) {
        this.data.bestScores[levelId] = score;
        isNewRecord = true;
      }

      const prevTime = this.data.bestTimes[levelId];
      if (prevTime === null || prevTime === undefined || timeSec < prevTime) {
        this.data.bestTimes[levelId] = timeSec;
        isNewRecord = true;
      }

      this.save();
      return isNewRecord;
    }

    resetProgress() {
      const savedSettings = { ...this.data.settings };
      this.data = cloneDefaults();
      this.data.settings = savedSettings;
      this.save();
    }
  }

  FE.StorageManager = StorageManager;
})(window.FloodEscape);
