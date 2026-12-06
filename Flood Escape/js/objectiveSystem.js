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
      this.activationEffects = [];
      this.escapeOpenProgress = 0;
      this.extracting = false;
    }

    configure(levelData) {
      this.objectives = (levelData.objectives || []).map((obj) => ({
        ...obj,
        completed: false
      }));
      this.escapeZone = levelData.escapeZone ? { ...levelData.escapeZone } : null;
      this.lockedBarriers = (levelData.lockedBarriers || []).map((b) => ({
        ...b,
        open: false,
        openProgress: 0
      }));
      this.pulseTime = 0;
      this.floatingTexts = [];
      this.activationEffects = [];
      this.escapeOpenProgress = 0;
      this.extracting = false;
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

      // Animate unlocking shutters
      for (const b of this.lockedBarriers) {
        if (b.open && b.openProgress < 1) {
          b.openProgress = Math.min(1, b.openProgress + dt * 2.4);
        }
      }
      if (this.isEscapeUnlocked() && this.escapeOpenProgress < 1) {
        this.escapeOpenProgress = Math.min(1, this.escapeOpenProgress + dt * 2.2);
      }

      // Update activation rings & sparks
      for (let i = this.activationEffects.length - 1; i >= 0; i--) {
        const fx = this.activationEffects[i];
        fx.life -= dt;
        if (fx.life <= 0) {
          this.activationEffects.splice(i, 1);
          continue;
        }
        fx.radius += 110 * dt;
        for (const sp of fx.sparks) {
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vy += 240 * dt;
        }
      }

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

          const sparks = [];
          for (let s = 0; s < 10; s++) {
            const ang = (Math.PI * 2 * s) / 10 + Math.random() * 0.3;
            const spd = 65 + Math.random() * 90;
            sparks.push({
              x: obj.x + obj.w * 0.5,
              y: obj.y + obj.h * 0.35,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 30
            });
          }
          this.activationEffects.push({
            x: obj.x + obj.w * 0.5,
            y: obj.y + obj.h * 0.5,
            radius: 10,
            life: 0.55,
            maxLife: 0.55,
            color: obj.color || '#34d399',
            sparks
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
      const doneCount = this.objectives.filter((o) => o.completed).length;
      const totalCount = this.objectives.length;
      const list = this.objectives.map((o) => ({
        label: o.hudLabel || o.label,
        done: o.completed
      }));
      const lockStatus = totalCount > 1
        ? `${doneCount}/${totalCount} SYSTEMS`
        : 'LOCKED';
      list.push({
        label: this.isEscapeUnlocked()
          ? `Reach ${this.escapeZone.label}`
          : `${this.escapeZone.label} (${lockStatus})`,
        done: false
      });
      return list;
    }

    render(ctx) {
      const pulse = 0.5 + 0.5 * Math.sin(this.pulseTime * 5);

      // Render locked & retracting security shutters
      for (const b of this.lockedBarriers) {
        if (b.open && b.openProgress >= 1) continue;
        const p = b.openProgress || 0;
        const isVertical = b.h >= b.w;
        ctx.save();
        if (isVertical) {
          const curH = Math.max(0, b.h * (1 - p));
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(b.x, b.y, b.w, curH);
          ctx.strokeStyle = b.open ? '#34d399' : '#f59e0b';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(b.x, b.y, b.w, curH);
          ctx.fillStyle = b.open ? 'rgba(52, 211, 153, 0.35)' : 'rgba(245, 158, 11, 0.35)';
          for (let sy = b.y + 8; sy < b.y + curH - 6; sy += 16) {
            ctx.fillRect(b.x + 3, sy, b.w - 6, 6);
          }
        } else {
          // Horizontal twin sliding blast doors
          const halfW = Math.max(0, (b.w * 0.5) * (1 - p));
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(b.x, b.y, halfW, b.h);
          ctx.fillRect(b.x + b.w - halfW, b.y, halfW, b.h);
          ctx.strokeStyle = b.open ? '#34d399' : '#f59e0b';
          ctx.lineWidth = 2.5;
          if (halfW > 1) {
            ctx.strokeRect(b.x, b.y, halfW, b.h);
            ctx.strokeRect(b.x + b.w - halfW, b.y, halfW, b.h);
          }

          // Dual-lock status indicators for ALL-objective airlocks
          if (b.unlockBy === 'ALL' && !b.open && this.objectives.length > 1) {
            const cx = b.x + b.w * 0.5;
            const cy = b.y + b.h * 0.5;
            const spacing = 42;
            this.objectives.forEach((obj, idx) => {
              const lx = cx + (idx - (this.objectives.length - 1) * 0.5) * spacing;
              ctx.beginPath();
              ctx.arc(lx, cy, 5.5, 0, Math.PI * 2);
              ctx.fillStyle = obj.completed ? '#34d399' : '#ef4444';
              ctx.fill();
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 1.5;
              ctx.stroke();
            });
          }
        }
        ctx.restore();
      }

      // Render objectives (terminals / relays / valves)
      for (const obj of this.objectives) {
        ctx.save();
        const cx = obj.x + obj.w * 0.5;
        const cy = obj.y + obj.h * 0.5;
        const accent = obj.completed ? '#10b981' : (obj.color || '#f59e0b');

        if (!obj.completed) {
          ctx.shadowColor = accent;
          ctx.shadowBlur = 12 + pulse * 10;
        }

        if (obj.kind === 'valve') {
          // Hydraulic pipe mount + rotating wheel
          ctx.fillStyle = '#334155';
          ctx.fillRect(cx - 5, obj.y + 18, 10, obj.h - 18);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(obj.x + 6, obj.y + obj.h - 10, obj.w - 12, 10);

          const wheelR = Math.min(obj.w, obj.h) * 0.36;
          const wheelAngle = obj.completed ? Math.PI * 0.75 : Math.sin(this.pulseTime * 2.5) * 0.25;
          ctx.save();
          ctx.translate(cx, obj.y + 18);
          ctx.rotate(wheelAngle);
          ctx.strokeStyle = accent;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
          ctx.stroke();
          for (let s = 0; s < 4; s++) {
            const a = (s * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * wheelR, Math.sin(a) * wheelR);
            ctx.stroke();
          }
          ctx.fillStyle = obj.completed ? '#34d399' : '#fef3c7';
          ctx.beginPath();
          ctx.arc(0, 0, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (obj.kind === 'relay') {
          // Power relay tower with capacitor coils & lightning emblem
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(obj.x + 3, obj.y + 4, obj.w - 6, obj.h - 4);
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(obj.x + 3, obj.y + 4, obj.w - 6, obj.h - 4);

          // Top coil insulator caps
          ctx.fillStyle = '#475569';
          ctx.fillRect(obj.x + 7, obj.y - 2, 8, 6);
          ctx.fillRect(obj.x + obj.w - 15, obj.y - 2, 8, 6);

          // Lightning bolt core
          ctx.fillStyle = obj.completed ? '#34d399' : '#7dd3fc';
          ctx.beginPath();
          ctx.moveTo(cx + 2, obj.y + 10);
          ctx.lineTo(cx - 6, cy + 1);
          ctx.lineTo(cx, cy + 1);
          ctx.lineTo(cx - 3, obj.y + obj.h - 10);
          ctx.lineTo(cx + 7, cy - 2);
          ctx.lineTo(cx + 1, cy - 2);
          ctx.closePath();
          ctx.fill();
        } else {
          // Console pedestal (Stairwell Override)
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);

          // Screen / indicator
          ctx.fillStyle = obj.completed ? '#34d399' : (obj.color || '#fbbf24');
          ctx.fillRect(obj.x + 6, obj.y + 6, obj.w - 12, obj.h * 0.45);
        }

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

        // Inner door glow & animated hatch leaves
        if (unlocked) {
          const grad = ctx.createLinearGradient(ez.x, ez.y, ez.x, ez.y + ez.h);
          grad.addColorStop(0, 'rgba(52, 211, 153, 0.8)');
          grad.addColorStop(1, 'rgba(6, 182, 212, 0.55)');
          ctx.fillStyle = grad;
          ctx.fillRect(ez.x + 5, ez.y + 5, ez.w - 10, ez.h - 10);

          // Sliding hatch leaves parting outward
          const leafW = Math.max(0, ((ez.w - 10) * 0.5) * (1 - this.escapeOpenProgress));
          if (leafW > 0.5) {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(ez.x + 5, ez.y + 5, leafW, ez.h - 10);
            ctx.fillRect(ez.x + ez.w - 5 - leafW, ez.y + 5, leafW, ez.h - 10);
          }

          if (this.extracting) {
            const beamGrad = ctx.createLinearGradient(ez.x, ez.y - 60, ez.x, ez.y + ez.h);
            beamGrad.addColorStop(0, 'rgba(110, 231, 183, 0)');
            beamGrad.addColorStop(1, 'rgba(110, 231, 183, 0.55)');
            ctx.fillStyle = beamGrad;
            ctx.fillRect(ez.x + 4, ez.y - 60, ez.w - 8, ez.h + 60);
          }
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

      // Render activation pulse rings & sparks
      for (const fx of this.activationEffects) {
        const alpha = Math.max(0, fx.life / fx.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = fx.color;
        for (const sp of fx.sparks) {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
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
