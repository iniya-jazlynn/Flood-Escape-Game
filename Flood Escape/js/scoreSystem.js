// js/scoreSystem.js — Survival Timer, Anti-Farm Altitude Scoring & Bonuses
window.FloodEscape = window.FloodEscape || {};

(function (FE) {
  class ScoreSystem {
    constructor() {
      this.score = 0;
      this.elapsedTime = 0;
      this.bestPlayerY = Infinity;
      this.startPlayerY = 0;
      this.triggeredCheckpoints = new Set();
      this.altitudeBuffer = 0;
    }

    reset(startY) {
      this.score = 0;
      this.elapsedTime = 0;
      this.startPlayerY = startY;
      this.bestPlayerY = startY;
      this.triggeredCheckpoints.clear();
      this.altitudeBuffer = 0;
    }

    update(dt, playerY, isPlaying) {
      if (!isPlaying) return;
      this.elapsedTime += dt;

      // Award altitude points only when surpassing highest reached point
      if (playerY < this.bestPlayerY) {
        const gainedPx = this.bestPlayerY - playerY;
        this.bestPlayerY = playerY;
        this.altitudeBuffer += gainedPx;
        const pts = Math.floor(this.altitudeBuffer / 8) * 2;
        if (pts > 0) {
          this.score += pts;
          this.altitudeBuffer %= 8;
        }
      }
    }

    awardCheckpoint(id, points = 150) {
      if (this.triggeredCheckpoints.has(id)) return false;
      this.triggeredCheckpoints.add(id);
      this.score += points;
      return true;
    }

    awardObjective(points = 350) {
      this.score += points;
    }

    awardLevelComplete(levelId, waterGapPx, parTimeSec) {
      const base = levelId === 1 ? 1000 : 1800;
      const timeDiff = Math.max(0, parTimeSec - this.elapsedTime);
      const timeBonus = Math.round(timeDiff * 20);
      const marginBonus = Math.max(0, Math.min(600, Math.round(waterGapPx * 0.8)));
      const totalBonus = base + timeBonus + marginBonus;
      this.score += totalBonus;
      return { base, timeBonus, marginBonus, totalBonus };
    }

    static formatTime(seconds) {
      const s = Math.max(0, seconds);
      const mins = Math.floor(s / 60);
      const secs = Math.floor(s % 60);
      const tenths = Math.floor((s * 10) % 10);
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
    }
  }

  FE.ScoreSystem = ScoreSystem;
})(window.FloodEscape);
