// js/hazards.js — Dynamic Hazards & Moving Platforms for Flood Escape
window.FloodEscape = window.FloodEscape || {};

(function (FE) {
  const { circleRectOverlap, capsuleRectOverlap, aabbOverlap } = FE.Physics;

  class MovingPlatform {
    constructor(cfg) {
      this.x = cfg.x;
      this.y = cfg.y;
      this.startX = cfg.x;
      this.startY = cfg.y;
      this.endX = cfg.endX !== undefined ? cfg.endX : cfg.x;
      this.endY = cfg.endY !== undefined ? cfg.endY : cfg.y;
      this.w = cfg.w;
      this.h = cfg.h || 18;
      this.speed = cfg.speed || 1.2; // cycles/radian speed
      this.phase = cfg.phase || 0;
      this.dwellStretch = cfg.dwellStretch !== undefined ? cfg.dwellStretch : 1.18;
      this.time = 0;
      this.dx = 0;
      this.dy = 0;
      this.isDwelling = false;
      this.oneWay = cfg.oneWay !== false;
    }

    update(dt) {
      const prevX = this.x;
      const prevY = this.y;
      this.time += dt * this.speed;
      // Smooth oscillation with gentle endpoint dwell
      const stretched = Math.max(-1, Math.min(1, -Math.cos(this.time + this.phase) * this.dwellStretch));
      const s = (stretched + 1) * 0.5;
      const t = s * s * (3 - 2 * s);
      this.x = this.startX + (this.endX - this.startX) * t;
      this.y = this.startY + (this.endY - this.startY) * t;
      this.dx = this.x - prevX;
      this.dy = this.y - prevY;
      this.isDwelling = Math.abs(this.dx) + Math.abs(this.dy) < 0.02;
    }

    render(ctx) {
      // Guide rail & endpoint stops
      ctx.save();
      const sx = this.startX + this.w * 0.5;
      const sy = this.startY + this.h * 0.5;
      const ex = this.endX + this.w * 0.5;
      const ey = this.endY + this.h * 0.5;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.arc(ex, ey, 4, 0, Math.PI * 2);
      ctx.fill();

      // Platform chassis
      const grad = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.h);
      grad.addColorStop(0, '#334155');
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
      ctx.fillRect(this.x, this.y, this.w, this.h);

      // Top trim & safety rim
      ctx.fillStyle = this.isDwelling ? '#fbbf24' : '#38bdf8';
      ctx.fillRect(this.x, this.y, this.w, 3);

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(this.x, this.y, this.w, this.h);

      // Indicator LEDs
      ctx.fillStyle = this.isDwelling ? '#fbbf24' : '#22d3ee';
      ctx.beginPath();
      ctx.arc(this.x + 10, this.y + this.h * 0.55, 3, 0, Math.PI * 2);
      ctx.arc(this.x + this.w - 10, this.y + this.h * 0.55, 3, 0, Math.PI * 2);
      ctx.fill();

      // Directional motion chevron in center
      const cx = this.x + this.w * 0.5;
      const cy = this.y + this.h * 0.58;
      if (!this.isDwelling && (Math.abs(this.dx) > 0.02 || Math.abs(this.dy) > 0.02)) {
        const angle = Math.atan2(this.dy, this.dx);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-4, -3.5);
        ctx.lineTo(3, 0);
        ctx.lineTo(-4, 3.5);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  class TimedBarrier {
    constructor(cfg) {
      this.x = cfg.x;
      this.y = cfg.y;
      this.w = cfg.w;
      this.h = cfg.h;
      this.offDuration = cfg.offDuration || 1.7;
      this.warnDuration = cfg.warnDuration || 0.85;
      this.onDuration = cfg.onDuration || 1.4;
      this.cycleLength = this.offDuration + this.warnDuration + this.onDuration;
      this.timer = (cfg.offset || 0) % this.cycleLength;
      this.state = 'off'; // 'off' | 'warn' | 'on'
      this.phaseProgress = 0;
      this.justActivated = false;
      this.orientation = cfg.w >= cfg.h ? 'horizontal' : 'vertical';
    }

    update(dt) {
      const prevState = this.state;
      this.timer = (this.timer + dt) % this.cycleLength;
      if (this.timer < this.offDuration) {
        this.state = 'off';
        this.phaseProgress = this.timer / this.offDuration;
      } else if (this.timer < this.offDuration + this.warnDuration) {
        this.state = 'warn';
        this.phaseProgress = (this.timer - this.offDuration) / this.warnDuration;
      } else {
        this.state = 'on';
        this.phaseProgress = (this.timer - this.offDuration - this.warnDuration) / this.onDuration;
      }
      this.justActivated = prevState !== 'on' && this.state === 'on';
    }

    checkCollision(playerRect) {
      if (this.state !== 'on') return false;
      // Slightly inset hitbox for fairness
      const inset = 3;
      const hazardRect = {
        x: this.x + inset,
        y: this.y + inset,
        w: Math.max(4, this.w - inset * 2),
        h: Math.max(4, this.h - inset * 2)
      };
      return aabbOverlap(playerRect, hazardRect);
    }

    render(ctx, time) {
      ctx.save();
      // Emitter sockets at ends
      ctx.fillStyle = '#334155';
      if (this.orientation === 'horizontal') {
        ctx.fillRect(this.x - 4, this.y - 4, 8, this.h + 8);
        ctx.fillRect(this.x + this.w - 4, this.y - 4, 8, this.h + 8);
      } else {
        ctx.fillRect(this.x - 4, this.y - 4, this.w + 8, 8);
        ctx.fillRect(this.x - 4, this.y + this.h - 4, this.w + 8, 8);
      }

      // Socket charge status indicator bar
      const statusColor =
        this.state === 'on' ? '#ef4444' : this.state === 'warn' ? '#fbbf24' : '#38bdf8';
      const fillRatio = this.state === 'on' ? 1 - this.phaseProgress : this.phaseProgress;
      ctx.fillStyle = statusColor;
      if (this.orientation === 'horizontal') {
        const barH = Math.max(3, (this.h + 4) * fillRatio);
        ctx.fillRect(this.x - 2, this.y + this.h + 2 - barH, 4, barH);
        ctx.fillRect(this.x + this.w - 2, this.y + this.h + 2 - barH, 4, barH);
      } else {
        const barW = Math.max(4, (this.w + 4) * fillRatio);
        ctx.fillRect(this.x - 2, this.y - 2, barW, 4);
        ctx.fillRect(this.x - 2, this.y + this.h - 2, barW, 4);
      }

      if (this.state === 'off') {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
        ctx.setLineDash([4, 6]);
        ctx.strokeRect(this.x, this.y, this.w, this.h);
      } else if (this.state === 'warn') {
        const pulse = 0.4 + 0.5 * Math.abs(Math.sin(time * 18));
        ctx.fillStyle = `rgba(245, 158, 11, ${pulse * (0.28 + 0.3 * this.phaseProgress)})`;
        ctx.fillRect(this.x, this.y, this.w, this.h);
        ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x, this.y, this.w, this.h);

        // Converging telegraph beam along center axis
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.4 + 0.5 * this.phaseProgress})`;
        ctx.lineWidth = 1.5 + this.phaseProgress * 2;
        ctx.beginPath();
        if (this.orientation === 'horizontal') {
          ctx.moveTo(this.x, this.y + this.h * 0.5);
          ctx.lineTo(this.x + this.w, this.y + this.h * 0.5);
        } else {
          ctx.moveTo(this.x + this.w * 0.5, this.y);
          ctx.lineTo(this.x + this.w * 0.5, this.y + this.h);
        }
        ctx.stroke();
      } else {
        // Active lethal plasma/steam arc
        const flicker = 0.8 + 0.2 * Math.sin(time * 40);
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 16;
        ctx.fillStyle = `rgba(239, 68, 68, ${0.85 * flicker})`;
        ctx.fillRect(this.x, this.y, this.w, this.h);

        ctx.fillStyle = 'rgba(254, 226, 226, 0.9)';
        if (this.orientation === 'horizontal') {
          ctx.fillRect(this.x, this.y + this.h * 0.35, this.w, this.h * 0.3);
        } else {
          ctx.fillRect(this.x + this.w * 0.35, this.y, this.w * 0.3, this.h);
        }

        // Crackling plasma arc centerline
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const segs = 5;
        for (let i = 0; i <= segs; i++) {
          const frac = i / segs;
          const jitter = i === 0 || i === segs ? 0 : Math.sin(time * 48 + i * 2.7) * 3.5;
          const px = this.orientation === 'horizontal'
            ? this.x + this.w * frac
            : this.x + this.w * 0.5 + jitter;
          const py = this.orientation === 'horizontal'
            ? this.y + this.h * 0.5 + jitter
            : this.y + this.h * frac;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  class RotatingHazard {
    constructor(cfg) {
      this.cx = cfg.cx;
      this.cy = cfg.cy;
      this.radius = cfg.radius || 32;
      this.speed = cfg.speed || 2.8; // rad/s
      this.angle = cfg.angle || 0;
      this.blades = cfg.blades || 4;
      this.type = cfg.type || 'saw'; // 'saw' | 'sweep'
    }

    update(dt) {
      this.angle += this.speed * dt;
    }

    checkCollision(playerRect) {
      if (this.type === 'saw') {
        return circleRectOverlap(this.cx, this.cy, this.radius * 0.82, playerRect);
      }
      // Exact continuous capsule-to-AABB collision across full double-arm sweep
      if (circleRectOverlap(this.cx, this.cy, 11, playerRect)) return true;
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);
      const x1 = this.cx - cos * this.radius;
      const y1 = this.cy - sin * this.radius;
      const x2 = this.cx + cos * this.radius;
      const y2 = this.cy + sin * this.radius;
      return capsuleRectOverlap(x1, y1, x2, y2, 6, playerRect);
    }

    render(ctx) {
      ctx.save();
      ctx.translate(this.cx, this.cy);

      // Subtle danger radius ring + rotational direction arcs
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.rotate(this.angle);

      // Motion blur trail arcs
      const dir = this.speed >= 0 ? 1 : -1;
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.28)';
      ctx.lineWidth = 2;
      for (let b = 0; b < 2; b++) {
        const startA = b * Math.PI - dir * 0.55;
        const endA = b * Math.PI;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius * 0.94, Math.min(startA, endA), Math.max(startA, endA));
        ctx.stroke();
      }

      if (this.type === 'saw') {
        // Serrated hazard rotor
        const teeth = 10;
        ctx.beginPath();
        for (let i = 0; i < teeth * 2; i++) {
          const r = i % 2 === 0 ? this.radius : this.radius * 0.72;
          const a = (i / (teeth * 2)) * Math.PI * 2;
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = '#991b1b';
        ctx.fill();
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Inner rotor ring
        ctx.beginPath();
        ctx.arc(0, 0, this.radius * 0.48, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(252, 165, 165, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        // Sweeping double-arm hazard bar
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-this.radius, -6, this.radius * 2, 12);
        ctx.fillStyle = '#fef2f2';
        ctx.fillRect(-this.radius + 4, -2, this.radius * 2 - 8, 4);
        ctx.shadowBlur = 0;
      }

      // Central hub & bolt
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();

      ctx.restore();
    }
  }

  class MovingHazardBlock {
    constructor(cfg) {
      this.x = cfg.x;
      this.y = cfg.y;
      this.startX = cfg.x;
      this.startY = cfg.y;
      this.endX = cfg.endX !== undefined ? cfg.endX : cfg.x;
      this.endY = cfg.endY !== undefined ? cfg.endY : cfg.y;
      this.w = cfg.w || 42;
      this.h = cfg.h || 42;
      this.speed = cfg.speed || 1.8;
      this.phase = cfg.phase || 0;
      this.time = 0;
      this.dx = 0;
      this.dy = 0;
    }

    update(dt) {
      const prevX = this.x;
      const prevY = this.y;
      this.time += dt * this.speed;
      const t = 0.5 - 0.5 * Math.cos(this.time + this.phase);
      this.x = this.startX + (this.endX - this.startX) * t;
      this.y = this.startY + (this.endY - this.startY) * t;
      this.dx = this.x - prevX;
      this.dy = this.y - prevY;
    }

    checkCollision(playerRect) {
      const inset = 4;
      return aabbOverlap(playerRect, {
        x: this.x + inset,
        y: this.y + inset,
        w: this.w - inset * 2,
        h: this.h - inset * 2
      });
    }

    render(ctx) {
      ctx.save();
      const sx = this.startX + this.w * 0.5;
      const sy = this.startY + this.h * 0.5;
      const ex = this.endX + this.w * 0.5;
      const ey = this.endY + this.h * 0.5;

      // Track line & bumper end-caps
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.24)';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
      ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Hazard body
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(this.x, this.y, this.w, this.h);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(this.x, this.y, this.w, this.h);

      // Caution header/footer stripes
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(this.x + 4, this.y + 4, this.w - 8, 5);
      ctx.fillRect(this.x + 4, this.y + this.h - 9, this.w - 8, 5);

      // Leading-edge direction telegraph bar
      ctx.fillStyle = '#fecaca';
      if (Math.abs(this.dx) >= Math.abs(this.dy)) {
        if (this.dx > 0.04) {
          ctx.fillRect(this.x + this.w - 4, this.y + 3, 3, this.h - 6);
        } else if (this.dx < -0.04) {
          ctx.fillRect(this.x + 1, this.y + 3, 3, this.h - 6);
        }
      } else if (this.dy > 0.04) {
        ctx.fillRect(this.x + 3, this.y + this.h - 4, this.w - 6, 3);
      } else if (this.dy < -0.04) {
        ctx.fillRect(this.x + 3, this.y + 1, this.w - 6, 3);
      }

      // Pulsing center warning core
      const coreR = 4.2 + 1.6 * Math.abs(Math.sin(this.time * 3.5));
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.arc(this.x + this.w * 0.5, this.y + this.h * 0.5, coreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  FE.Hazards = {
    MovingPlatform,
    TimedBarrier,
    RotatingHazard,
    MovingHazardBlock
  };
})(window.FloodEscape);
