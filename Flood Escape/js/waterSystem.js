// js/waterSystem.js — Dynamic Rising Floodwater Simulation & Visual FX
window.FloodEscape = window.FloodEscape || {};

(function (FE) {
  const { clamp } = FE.Physics;

  class WaterSystem {
    constructor() {
      this.worldWidth = 1280;
      this.worldHeight = 2600;
      this.surfaceY = 2500;
      this.startY = 2500;
      this.minY = 80;
      this.baseSpeed = 24;
      this.maxSpeed = 38;
      this.accelPerSec = 0.25;
      this.graceDuration = 1.5;
      this.currentSpeed = 24;
      this.elapsed = 0;
      this.waveTime = 0;
      this.active = false;

      // Particle & ripple pools
      this.ambientBubbles = [];
      this.splashParticles = [];
      this.ripples = [];
      this.playerSplashCooldown = 0;
      this.wasPlayerInWater = false;
      this.maxBreath = 1.15;
      this.breath = this.maxBreath;
      this._bodyGrad = null;
      this._rayGrad = null;
      this._gradCtx = null;
    }

    configure(config, worldWidth, worldHeight) {
      this.worldWidth = worldWidth;
      this.worldHeight = worldHeight;
      this.startY = config.startY;
      this.surfaceY = config.startY;
      this.minY = config.minY !== undefined ? config.minY : 60;
      this.baseSpeed = config.baseSpeed;
      this.maxSpeed = config.maxSpeed;
      this.accelPerSec = config.accelPerSec || 0;
      this.graceDuration = config.graceDuration !== undefined ? config.graceDuration : 1.5;
      this.currentSpeed = this.graceDuration > 0 ? this.baseSpeed * 0.35 : this.baseSpeed;
      this.elapsed = 0;
      this.waveTime = 0;
      this.active = true;

      this.ambientBubbles = [];
      this.splashParticles = [];
      this.ripples = [];
      this.playerSplashCooldown = 0;
      this.wasPlayerInWater = false;
      this.breath = this.maxBreath;

      for (let i = 0; i < 42; i++) {
        this.ambientBubbles.push(this._createAmbientBubble(true));
      }
    }

    _createAmbientBubble(randomY) {
      const y = randomY
        ? this.surfaceY + 12 + Math.random() * Math.max(80, this.worldHeight - this.surfaceY)
        : this.worldHeight - Math.random() * 40;
      return {
        x: Math.random() * this.worldWidth,
        y,
        r: 1.8 + Math.random() * 3.8,
        speed: 28 + Math.random() * 46,
        wobblePhase: Math.random() * Math.PI * 2,
        alpha: 0.2 + Math.random() * 0.45
      };
    }

    spawnSplash(x, y, count = 14, intensity = 1) {
      const maxParticles = 140;
      for (let i = 0; i < count; i++) {
        if (this.splashParticles.length >= maxParticles) {
          this.splashParticles.shift();
        }
        const angle = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76;
        const speed = (90 + Math.random() * 190) * intensity;
        const life = 0.45 + Math.random() * 0.4;
        this.splashParticles.push({
          x: x + (Math.random() - 0.5) * 20,
          y: y + (Math.random() - 0.5) * 6,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 2 + Math.random() * 3.2,
          life,
          maxLife: life,
          isBubble: Math.random() < 0.25
        });
      }
    }

    spawnDrownBubbles(x, y, count = 4) {
      const maxParticles = 140;
      for (let i = 0; i < count; i++) {
        if (this.splashParticles.length >= maxParticles) {
          this.splashParticles.shift();
        }
        const life = 0.7 + Math.random() * 0.5;
        this.splashParticles.push({
          x: x + (Math.random() - 0.5) * 22,
          y: y + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 28,
          vy: -45 - Math.random() * 65,
          r: 2.2 + Math.random() * 3.5,
          life,
          maxLife: life,
          isBubble: true
        });
      }
    }

    addRipple(x, strength = 10) {
      if (this.ripples.length >= 10) {
        this.ripples.shift();
      }
      this.ripples.push({
        x,
        age: 0,
        maxAge: 1.15,
        amplitude: clamp(strength, 3, 18),
        speed: 135
      });
    }

    getWaveOffsetAt(x) {
      const t = this.waveTime;
      let offset =
        Math.sin(x * 0.022 + t * 3.4) * 4.5 +
        Math.cos(x * 0.045 - t * 2.3) * 2.4;

      for (let i = 0; i < this.ripples.length; i++) {
        const r = this.ripples[i];
        const dist = Math.abs(x - r.x);
        const front = r.age * r.speed;
        if (dist <= front + 65) {
          const decay = 1 - r.age / r.maxAge;
          const env = Math.exp(-((dist - front * 0.45) * (dist - front * 0.45)) / 2400) * decay;
          offset += Math.sin((dist - front) * 0.16) * r.amplitude * env;
        }
      }
      return offset;
    }

    _traceSmoothWave(ctx, step, getYAtX, moveToStart = true) {
      let prevX = 0;
      let prevY = getYAtX(0);
      if (moveToStart) {
        ctx.moveTo(prevX, prevY);
      } else {
        ctx.lineTo(prevX, prevY);
      }
      for (let x = step; x <= this.worldWidth + step; x += step) {
        const curX = Math.min(x, this.worldWidth);
        const curY = getYAtX(curX);
        const midX = (prevX + curX) * 0.5;
        const midY = (prevY + curY) * 0.5;
        ctx.quadraticCurveTo(prevX, prevY, midX, midY);
        prevX = curX;
        prevY = curY;
      }
      ctx.lineTo(prevX, prevY);
    }

    getSurfaceYAt(x) {
      return this.surfaceY + this.getWaveOffsetAt(x);
    }

    update(dt, isRising) {
      this.waveTime += dt;
      if (this.playerSplashCooldown > 0) {
        this.playerSplashCooldown = Math.max(0, this.playerSplashCooldown - dt);
      }

      if (isRising && this.active) {
        this.elapsed += dt;
        if (this.graceDuration > 0 && this.elapsed < this.graceDuration) {
          const ramp = 0.35 + 0.65 * (this.elapsed / this.graceDuration);
          this.currentSpeed = this.baseSpeed * ramp;
        } else {
          const postGrace = Math.max(0, this.elapsed - this.graceDuration);
          this.currentSpeed = Math.min(
            this.maxSpeed,
            this.baseSpeed + postGrace * this.accelPerSec
          );
        }
        this.surfaceY = Math.max(this.minY, this.surfaceY - this.currentSpeed * dt);
      }

      // Update interactive surface ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        this.ripples[i].age += dt;
        if (this.ripples[i].age >= this.ripples[i].maxAge) {
          this.ripples.splice(i, 1);
        }
      }

      // Update ambient underwater bubbles
      for (let i = 0; i < this.ambientBubbles.length; i++) {
        const b = this.ambientBubbles[i];
        b.y -= b.speed * dt;
        b.x += Math.sin(this.waveTime * 2.5 + b.wobblePhase) * 14 * dt;
        if (b.y < this.surfaceY + 4) {
          this.ambientBubbles[i] = this._createAmbientBubble(false);
        }
      }

      // Update splash & bubble particles
      for (let i = this.splashParticles.length - 1; i >= 0; i--) {
        const p = this.splashParticles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.splashParticles.splice(i, 1);
          continue;
        }
        if (p.isBubble) {
          p.x += p.vx * dt + Math.sin(this.waveTime * 6 + i) * 12 * dt;
          p.y += p.vy * dt;
          if (p.y < this.surfaceY) {
            this.splashParticles.splice(i, 1);
          }
        } else {
          p.vy += 680 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.vy > 0 && p.y >= this.surfaceY + 4) {
            this.splashParticles.splice(i, 1);
          }
        }
      }
    }

    evaluatePlayer(player, dt) {
      const centerX = player.x + player.w * 0.5;
      const localSurface = this.getSurfaceYAt(centerX);
      const feetY = player.y + player.h;
      const gapPx = localSurface - feetY; // positive = player safely above water
      const submergedPx = feetY - localSurface;
      const submergedRatio = clamp(submergedPx / player.h, 0, 1);

      const inWater = submergedRatio > 0.04;
      if (inWater && !this.wasPlayerInWater) {
        this.spawnSplash(centerX, localSurface, 16, 1.15);
        this.addRipple(centerX, 12);
      } else if (!inWater && this.wasPlayerInWater) {
        this.addRipple(centerX, 7);
      } else if (inWater && this.playerSplashCooldown <= 0 && Math.abs(player.vx) > 20) {
        this.spawnSplash(centerX, localSurface, 4, 0.55);
        this.addRipple(centerX, 5);
        this.playerSplashCooldown = 0.16;
      }
      if (inWater && Math.random() < dt * 10) {
        this.spawnDrownBubbles(centerX, Math.max(localSurface + 6, player.y + player.h * 0.4), 1);
      }
      this.wasPlayerInWater = inWater;

      let dangerLevel = 'safe';
      if (gapPx <= 90 || submergedRatio >= 0.55) {
        dangerLevel = 'critical';
      } else if (gapPx <= 200) {
        dangerLevel = 'caution';
      }

      // Breath grace before drowning when chest/head is submerged (>= 55%)
      const isSubmergedCritical = submergedRatio >= 0.55;
      if (isSubmergedCritical) {
        const drainRate = submergedRatio >= 0.85 ? 1.45 : 0.9;
        this.breath = Math.max(0, this.breath - drainRate * dt);
      } else {
        const recoverRate = inWater ? 0.65 : 1.5;
        this.breath = Math.min(this.maxBreath, this.breath + recoverRate * dt);
      }

      const isDrowning = isSubmergedCritical && this.breath <= 0;

      return {
        localSurface,
        gapPx,
        gapMeters: gapPx / 40,
        waterHeightMeters: Math.max(0, (this.startY - this.surfaceY) / 40),
        riseSpeedMetersPerSec: this.currentSpeed / 40,
        submergedRatio,
        breathRatio: this.breath / this.maxBreath,
        isSubmergedCritical,
        inWater,
        isDrowning,
        dangerLevel
      };
    }

    _ensureGradients(ctx) {
      if (this._gradCtx === ctx && this._bodyGrad && this._rayGrad) return;
      this._gradCtx = ctx;

      const bodyGrad = ctx.createLinearGradient(0, 0, 0, 480);
      bodyGrad.addColorStop(0, 'rgba(34, 211, 238, 0.62)');
      bodyGrad.addColorStop(0.18, 'rgba(14, 165, 233, 0.72)');
      bodyGrad.addColorStop(0.55, 'rgba(3, 105, 161, 0.84)');
      bodyGrad.addColorStop(1, 'rgba(7, 36, 72, 0.93)');
      this._bodyGrad = bodyGrad;

      const rayGrad = ctx.createLinearGradient(0, 0, 90, 340);
      rayGrad.addColorStop(0, 'rgba(103, 232, 249, 0.14)');
      rayGrad.addColorStop(1, 'rgba(103, 232, 249, 0)');
      this._rayGrad = rayGrad;
    }

    render(ctx, cameraY, viewWidth, viewHeight) {
      const visibleTop = cameraY - 40;
      const visibleBottom = cameraY + viewHeight + 40;

      if (this.surfaceY > visibleBottom) {
        return; // Water is entirely below viewport
      }

      this._ensureGradients(ctx);
      const drawTop = Math.max(visibleTop, this.surfaceY - 24);
      const step = 16;

      // Back wave layer (darker cyan)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, visibleBottom);
      const getBackY = (x) =>
        this.surfaceY -
        3 +
        Math.sin(x * 0.018 - this.waveTime * 2.5 + 1.2) * 5.2 +
        Math.cos(x * 0.036 + this.waveTime * 1.9) * 2.5;
      this._traceSmoothWave(ctx, step, getBackY, false);
      ctx.lineTo(this.worldWidth, visibleBottom);
      ctx.closePath();
      ctx.fillStyle = 'rgba(14, 116, 144, 0.45)';
      ctx.fill();

      // Main floodwater body in surface-relative space for zero per-frame gradient allocations
      ctx.save();
      ctx.translate(0, this.surfaceY);
      const relBottom = visibleBottom - this.surfaceY;
      const getRelWaveY = (x) => this.getWaveOffsetAt(x);

      ctx.beginPath();
      ctx.moveTo(0, relBottom);
      this._traceSmoothWave(ctx, step, getRelWaveY, false);
      ctx.lineTo(this.worldWidth, relBottom);
      ctx.closePath();
      ctx.fillStyle = this._bodyGrad;
      ctx.fill();

      // Underwater caustic light shafts (positive modulo wrap + cached gradient)
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = this._rayGrad;
      const wrapSpan = this.worldWidth + 240;
      for (let i = 0; i < 6; i++) {
        const rawX = i * 250 + this.waveTime * 22 * (i % 2 === 0 ? 1 : -0.7);
        const baseX = (((rawX % wrapSpan) + wrapSpan) % wrapSpan) - 120;
        if (baseX > this.worldWidth + 20 || baseX + 150 < -20) continue;
        ctx.save();
        ctx.translate(baseX, 0);
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(58, -10);
        ctx.lineTo(145, 360);
        ctx.lineTo(35, 360);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Ambient underwater bubbles culled to visible viewport
      ctx.lineWidth = 0.8;
      for (let i = 0; i < this.ambientBubbles.length; i++) {
        const b = this.ambientBubbles[i];
        if (b.y < drawTop || b.y > visibleBottom) continue;
        ctx.beginPath();
        ctx.arc(b.x, b.y - this.surfaceY, b.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(186, 230, 253, ${b.alpha})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${b.alpha * 0.8})`;
        ctx.stroke();
      }
      ctx.restore();

      // Fast two-pass glowing foam crest along front surface (avoids expensive shadowBlur)
      const getFrontY = (x) => this.getSurfaceYAt(x);
      ctx.beginPath();
      this._traceSmoothWave(ctx, step, getFrontY, true);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.28)';
      ctx.lineWidth = 7;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(207, 250, 254, 0.94)';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Render splash & drown bubble particles culled to viewport
      ctx.lineWidth = 1;
      for (let i = 0; i < this.splashParticles.length; i++) {
        const p = this.splashParticles[i];
        if (p.y < visibleTop || p.y > visibleBottom) continue;
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        if (p.isBubble) {
          ctx.fillStyle = `rgba(186, 230, 253, ${alpha * 0.65})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(165, 243, 252, ${alpha * 0.9})`;
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  FE.WaterSystem = WaterSystem;
})(window.FloodEscape);
