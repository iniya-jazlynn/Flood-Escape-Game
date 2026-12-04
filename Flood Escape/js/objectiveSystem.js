// js/objectiveSystem.js — Level Objectives, Interactive Consoles, & Escape Doors
window.FloodEscape = window.FloodEscape || {};

(function (FE) {
  const { aabbOverlap } = FE.Physics;

  class ObjectiveSystem {
    constructor() {
      this.objectives = [];
      this.escapeZone = null;
      this.lockedBarriers = [];
      this.pulseTime = 0;
      this.floatingTexts = [];
    }

    configure(levelData) {
      this.objectives = (levelData.objectives || []).map((obj) => ({
        ...obj,
        completed: false
      }));
      this.escapeZone = levelData.escapeZone ? { ...levelData.escapeZone } : null;
      this.lockedBarriers = (levelData.lockedBarriers || []).map((b) => ({
        ...b,
        open: false
      }));
      this.pulseTime = 0;
      this.floatingTexts = [];
    }

    areAllObjectivesComplete() {
      return this.objectives.every((o) => o.completed);
    }

    isEscapeUnlocked() {
      return this.areAllObjectivesComplete();
    }

    getSolidBarriers() {
      return this.lockedBarriers.filter((b) => !b.open);
    }

    update(dt, playerRect) {
      this.pulseTime += dt;

      // Update floating feedback texts
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= 32 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      const events = {
        completedObjectives: [],
        reachedEscape: false
      };

      // Check interactive objectives
      for (const obj of this.objectives) {
        if (obj.completed) continue;
        if (aabbOverlap(playerRect, { x: obj.x, y: obj.y, w: obj.w, h: obj.h })) {
          obj.completed = true;
          events.completedObjectives.push(obj);
          this.floatingTexts.push({
            x: obj.x + obj.w * 0.5,
            y: obj.y - 10,
            text: obj.bannerText || `${obj.label} ACTIVATED!`,
            color: '#34d399',
            life: 1.8
          });

          // Unlock any barrier tied to this objective or all objectives
          for (const b of this.lockedBarriers) {
            if (b.unlockBy === obj.id) {
              b.open = true;
            }
          }
          if (this.areAllObjectivesComplete()) {
            for (const b of this.lockedBarriers) {
              if (b.unlockBy === 'ALL') {
                b.open = true;
              }
            }
          }
        }
      }

      // Check escape destination
      if (this.escapeZone && this.isEscapeUnlocked()) {
        if (aabbOverlap(playerRect, this.escapeZone)) {
          events.reachedEscape = true;
        }
      }

      return events;
    }

    getHudList() {
      const list = this.objectives.map((o) => ({
        label: o.hudLabel || o.label,
        done: o.completed
      }));
      list.push({
        label: this.isEscapeUnlocked()
          ? `Reach ${this.escapeZone.label}`
          : `${this.escapeZone.label} (LOCKED)`,
        done: false
      });
      return list;
    }

    render(ctx) {
      const pulse = 0.5 + 0.5 * Math.sin(this.pulseTime * 5);

      // Render locked/unlocked security shutters
      for (const b of this.lockedBarriers) {
        if (b.open) continue;
        ctx.save();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(b.x, b.y, b.w, b.h);

        // Lock stripes
        ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
        for (let sy = b.y + 8; sy < b.y + b.h - 6; sy += 16) {
          ctx.fillRect(b.x + 3, sy, b.w - 6, 6);
        }
        ctx.restore();
      }

      // Render objectives (terminals / valves)
      for (const obj of this.objectives) {
        ctx.save();
        const cx = obj.x + obj.w * 0.5;
        const cy = obj.y + obj.h * 0.5;

        if (!obj.completed) {
          ctx.shadowColor = obj.color || '#f59e0b';
          ctx.shadowBlur = 12 + pulse * 10;
        }

        // Console pedestal
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
        ctx.strokeStyle = obj.completed ? '#10b981' : (obj.color || '#f59e0b');
        ctx.lineWidth = 2.5;
        ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);

        // Screen / indicator
        ctx.fillStyle = obj.completed ? '#34d399' : (obj.color || '#fbbf24');
        ctx.fillRect(obj.x + 6, obj.y + 6, obj.w - 12, obj.h * 0.45);

        // Floating tag
        ctx.shadowBlur = 0;
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = obj.completed ? '#6ee7b7' : '#fef3c7';
        ctx.fillText(
          obj.completed ? `${obj.shortTag} [OK]` : obj.shortTag,
          cx,
          obj.y - 8 - (obj.completed ? 0 : pulse * 4)
        );
        ctx.restore();
      }

      // Render Escape Destination Hatch / Helipad Airlock
      if (this.escapeZone) {
        const ez = this.escapeZone;
        const unlocked = this.isEscapeUnlocked();
        ctx.save();

        if (unlocked) {
          ctx.shadowColor = '#10b981';
          ctx.shadowBlur = 16 + pulse * 12;
        }

        // Frame
        ctx.fillStyle = unlocked ? '#064e3b' : '#1e293b';
        ctx.fillRect(ez.x, ez.y, ez.w, ez.h);
        ctx.strokeStyle = unlocked ? '#34d399' : '#64748b';
        ctx.lineWidth = 3;
        ctx.strokeRect(ez.x, ez.y, ez.w, ez.h);

        // Inner door glow
        if (unlocked) {
          const grad = ctx.createLinearGradient(ez.x, ez.y, ez.x, ez.y + ez.h);
          grad.addColorStop(0, 'rgba(52, 211, 153, 0.75)');
          grad.addColorStop(1, 'rgba(6, 182, 212, 0.5)');
          ctx.fillStyle = grad;
          ctx.fillRect(ez.x + 5, ez.y + 5, ez.w - 10, ez.h - 10);
        } else {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
          ctx.fillRect(ez.x + 5, ez.y + 5, ez.w - 10, ez.h - 10);
        }

        // EXIT sign above door
        ctx.shadowBlur = 0;
        ctx.fillStyle = unlocked ? '#059669' : '#7f1d1d';
        ctx.fillRect(ez.x + ez.w * 0.5 - 32, ez.y - 24, 64, 18);
        ctx.strokeStyle = unlocked ? '#a7f3d0' : '#fca5a5';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(ez.x + ez.w * 0.5 - 32, ez.y - 24, 64, 18);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(unlocked ? 'EXIT OPEN' : 'LOCKED', ez.x + ez.w * 0.5, ez.y - 11);
        ctx.restore();
      }

      // Render floating texts
      for (const ft of this.floatingTexts) {
        ctx.save();
        ctx.font = 'bold 13px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = ft.color;
        ctx.globalAlpha = Math.min(1, ft.life);
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }
  }

  FE.ObjectiveSystem = ObjectiveSystem;
})(window.FloodEscape);
