// js/player.js — Responsive Player Physics, Animations & Procedural Survivalist Sprite
window.FloodEscape = window.FloodEscape || {};

(function (FE) {
  const { clamp, aabbOverlap } = FE.Physics;

  class Player {
    constructor() {
      this.w = 28;
      this.h = 44;
      this.x = 100;
      this.y = 100;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1; // 1 right, -1 left

      // Physics constants
      this.gravity = 1550;
      this.maxFallSpeed = 760;
      this.jumpVelocity = -625;
      this.maxSpeed = 295;
      this.groundAccel = 2400;
      this.groundDecel = 2600;
      this.airAccel = 1650;
      this.airDecel = 600;
      this.climbSpeed = 215;

      // State flags
      this.onGround = false;
      this.onLadder = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.dropThroughTimer = 0;
      this.dropThroughPlatform = null;
      this.ladderRegrabCooldown = 0;
      this.ridingPlatform = null;
      this._standingPlatformRef = null;
      this.inWater = false;
      this.submergedRatio = 0;
      this.jumpCutApplied = false;

      // Animation state
      this.animState = 'idle'; // idle | walk | run | jump | fall | climb | land | drown | dead | victory
      this.animTime = 0;
      this.landTimer = 0;
      this.squashX = 1;
      this.squashY = 1;
      this.dustParticles = [];
    }

    spawn(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;
      this.onGround = false;
      this.onLadder = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.dropThroughTimer = 0;
      this.dropThroughPlatform = null;
      this.ladderRegrabCooldown = 0;
      this.ridingPlatform = null;
      this._standingPlatformRef = null;
      this.inWater = false;
      this.submergedRatio = 0;
      this.jumpCutApplied = false;
      this.animState = 'idle';
      this.animTime = 0;
      this.landTimer = 0;
      this.squashX = 1;
      this.squashY = 1;
      this.dustParticles = [];
    }

    getRect() {
      return { x: this.x, y: this.y, w: this.w, h: this.h };
    }

    _spawnDust(count, vyBase = -40) {
      for (let i = 0; i < count; i++) {
        this.dustParticles.push({
          x: this.x + this.w * 0.5 + (Math.random() - 0.5) * 16,
          y: this.y + this.h - 2,
          vx: (Math.random() - 0.5) * 90,
          vy: vyBase - Math.random() * 45,
          r: 2 + Math.random() * 2.5,
          life: 0.25 + Math.random() * 0.2,
          maxLife: 0.45
        });
      }
    }

    update(dt, input, world, audio) {
      this.animTime += dt;
      this._updateDust(dt);

      // Smoothly recover squash & stretch
      this.squashX += (1 - this.squashX) * Math.min(1, dt * 14);
      this.squashY += (1 - this.squashY) * Math.min(1, dt * 14);

      if (this.landTimer > 0) {
        this.landTimer = Math.max(0, this.landTimer - dt);
      }
      if (this.dropThroughTimer > 0) {
        this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);
        if (this.dropThroughTimer === 0) {
          this.dropThroughPlatform = null;
        }
      }
      if (this.ladderRegrabCooldown > 0) {
        this.ladderRegrabCooldown = Math.max(0, this.ladderRegrabCooldown - dt);
      }

      const preMoveX = this.x;

      // Carry player with moving platform if standing on one
      if (this.onGround && this.ridingPlatform) {
        this.x += this.ridingPlatform.dx;
        this.y += this.ridingPlatform.dy;
      }

      // Input intent
      const moveDir = (input.isRight() ? 1 : 0) - (input.isLeft() ? 1 : 0);
      if (moveDir !== 0) {
        this.facing = moveDir;
      }

      if (input.wasJumpPressed()) {
        this.jumpBufferTimer = 0.12;
      } else {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }

      if (this.onGround) {
        this.coyoteTimer = 0.11;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }

      // Ladder detection (body overlap + top-ledge downward entry)
      const centerX = this.x + this.w * 0.5;
      const bodyRect = this.getRect();
      const ladder = world.ladders.find(
        (l) => aabbOverlap(bodyRect, l) && Math.abs(centerX - (l.x + l.w * 0.5)) < l.w * 0.85
      );
      const topEntryLadder = !ladder && this.onGround && input.isDownDir()
        ? world.ladders.find(
            (l) =>
              Math.abs(centerX - (l.x + l.w * 0.5)) < l.w * 0.85 &&
              this.y + this.h >= l.y - 4 &&
              this.y + this.h <= l.y + 8
          )
        : null;

      let activeLadder = ladder || null;
      if (this.ladderRegrabCooldown <= 0) {
        if (topEntryLadder) {
          activeLadder = topEntryLadder;
          this.onLadder = true;
          this.onGround = false;
          this.ridingPlatform = null;
          this.vy = 0;
          this.dropThroughTimer = 0.22;
          this.y = Math.max(this.y, topEntryLadder.y - this.h + 6);
        } else if (ladder && (input.isUp() || (this.onLadder && input.isDownDir()))) {
          if (!this.onLadder) {
            this.onLadder = true;
            this.vy = 0;
            this.vx = 0;
          }
        } else if (!ladder) {
          this.onLadder = false;
        }
      } else if (!ladder) {
        this.onLadder = false;
      }

      // Horizontal acceleration, snappy turnaround & deceleration
      const waterDrag = this.inWater ? 0.72 : 1.0;
      const targetMax = this.maxSpeed * waterDrag;
      const accel = this.onGround ? this.groundAccel : this.airAccel;
      const decel = this.onGround ? this.groundDecel : this.airDecel;
      const reversing = moveDir !== 0 && this.vx !== 0 && Math.sign(this.vx) !== moveDir;
      const effectiveAccel = reversing ? accel * (this.onGround ? 1.85 : 1.35) : accel;

      if (!this.onLadder) {
        if (moveDir !== 0) {
          if (Math.abs(this.vx) > targetMax && !reversing) {
            const bleed = Math.min(Math.abs(this.vx) - targetMax, decel * dt);
            this.vx -= Math.sign(this.vx) * bleed;
          } else {
            this.vx += moveDir * effectiveAccel * dt;
            this.vx = clamp(this.vx, -targetMax, targetMax);
          }
        } else {
          if (Math.abs(this.vx) <= decel * dt) {
            this.vx = 0;
          } else {
            this.vx -= Math.sign(this.vx) * decel * dt;
          }
        }
      }

      // Vertical movement: Ladder vs Normal Gravity
      if (this.onLadder && activeLadder) {
        const climbDir = (input.isDownDir() ? 1 : 0) - (input.isUp() ? 1 : 0);

        if (this.jumpBufferTimer > 0) {
          this.onLadder = false;
          this.ladderRegrabCooldown = 0.16;
          this.vy = this.jumpVelocity * 0.92;
          if (moveDir !== 0) {
            this.vx = moveDir * targetMax * 0.75;
          }
          this.jumpBufferTimer = 0;
          this.coyoteTimer = 0;
          this.jumpCutApplied = false;
          this.squashX = 0.82;
          this.squashY = 1.22;
          if (audio) audio.playJump();
        } else if (moveDir !== 0 && climbDir === 0) {
          // Clean horizontal step-off when pressing left/right without climbing
          this.onLadder = false;
          this.ladderRegrabCooldown = 0.14;
          this.vx = moveDir * targetMax * 0.55;
          this.vy = 0;
        } else {
          this.vx = 0;
          this.vy = climbDir * this.climbSpeed;
          const ladderCenter = activeLadder.x + activeLadder.w * 0.5;
          this.x += (ladderCenter - (this.x + this.w * 0.5)) * Math.min(1, dt * 14);

          // Smooth dismount onto top ledge when climbing up past ladder top
          if (climbDir < 0 && this.y + this.h + this.vy * dt <= activeLadder.y + 2) {
            this.y = activeLadder.y - this.h;
            this.vy = 0;
            this.onLadder = false;
            this.onGround = true;
            this.ladderRegrabCooldown = 0.14;
          } else if (climbDir > 0 && this.y + this.h >= activeLadder.y + activeLadder.h) {
            // Reached bottom of ladder
            this.onLadder = false;
            this.vy = 0;
          }
        }
      } else {
        // Drop through one-way static or moving platform
        if (this.onGround && input.isDownDir() && this._standingOnOneWay && this._standingPlatformRef) {
          this.dropThroughPlatform = this._standingPlatformRef;
          this.dropThroughTimer = 0.22;
          this.onGround = false;
          this.ridingPlatform = null;
          this.y += 2;
          this.vy = Math.max(this.vy, 65);
        }

        // Jump execution (coyote + buffer)
        if (this.jumpBufferTimer > 0 && (this.coyoteTimer > 0 || this.onGround)) {
          if (this.ridingPlatform && dt > 0) {
            const platVx = clamp(this.ridingPlatform.dx / dt, -180, 180);
            this.vx = clamp(this.vx + platVx * 0.45, -targetMax * 1.2, targetMax * 1.2);
          }
          this.vy = this.jumpVelocity * (this.inWater ? 0.86 : 1.0);
          this.onGround = false;
          this.ridingPlatform = null;
          this.jumpBufferTimer = 0;
          this.coyoteTimer = 0;
          this.jumpCutApplied = false;
          this.squashX = 0.8;
          this.squashY = 1.24;
          this._spawnDust(5, -25);
          if (audio) audio.playJump();
        }

        // Variable jump height cut on release + apex hang control
        const jumpCutFloor = this.jumpVelocity * (this.inWater ? 0.32 : 0.35);
        if (!input.isJumpHeld() && this.vy < 0) {
          this.jumpCutApplied = true;
          if (this.vy < jumpCutFloor) {
            this.vy *= Math.pow(0.32, dt * 14);
          }
        }

        let gravityScale = 1.0;
        if (this.jumpCutApplied && this.vy < 0) {
          gravityScale = 1.35;
        } else if (!this.onGround && input.isJumpHeld() && Math.abs(this.vy) < 95) {
          gravityScale = 0.72;
        }

        // Buoyancy & vertical water drag when wading
        if (this.inWater) {
          const dragFactor = 1 - Math.min(0.45, this.submergedRatio * 0.55);
          gravityScale *= this.vy > 0 ? 0.55 * dragFactor : 0.88;
        }

        const maxFall = this.inWater ? 340 : this.maxFallSpeed;

        // Gravity
        this.vy = Math.min(maxFall, this.vy + this.gravity * gravityScale * dt);
      }

      // Move X & resolve solid walls
      this.x += this.vx * dt;
      this.x = clamp(this.x, world.leftWall, world.rightWall - this.w);

      for (const s of world.solids) {
        if (aabbOverlap(this.getRect(), s)) {
          const prevRight = preMoveX + this.w;
          if (prevRight <= s.x + 2 || this.vx > 0) {
            this.x = s.x - this.w;
            this.vx = 0;
          } else if (preMoveX >= s.x + s.w - 2 || this.vx < 0) {
            this.x = s.x + s.w;
            this.vx = 0;
          } else {
            const pushLeft = this.x + this.w - s.x;
            const pushRight = s.x + s.w - this.x;
            if (pushLeft <= pushRight) {
              this.x = s.x - this.w;
            } else {
              this.x = s.x + s.w;
            }
            this.vx = 0;
          }
        }
      }

      // Move Y & resolve solids + platforms
      const wasOnGround = this.onGround;
      const prevTop = this.y;
      const prevBottom = this.y + this.h;
      this.y += this.vy * dt;
      this.onGround = false;
      this.ridingPlatform = null;
      this._standingOnOneWay = false;
      this._standingPlatformRef = null;

      if (this.y < 0) {
        this.y = 0;
        if (this.vy < 0) this.vy = 0;
      }

      // Solid walls/floors with anti-teleport overlap resolution & ceiling corner nudge
      for (const s of world.solids) {
        if (!aabbOverlap(this.getRect(), s)) continue;

        if (prevBottom <= s.y + 4 && this.vy >= 0) {
          this.y = s.y - this.h;
          if (!wasOnGround && this.vy > 180) {
            this._onLand(audio);
          }
          this.vy = 0;
          this.onGround = true;
        } else if (prevTop >= s.y + s.h - 4 && this.vy <= 0) {
          // Forgiving corner nudge when grazing a ceiling edge while jumping
          const nudgeTol = 7;
          const leftGraze = this.x + this.w - s.x;
          const rightGraze = s.x + s.w - this.x;
          let nudged = false;
          if (this.vy < 0 && leftGraze > 0 && leftGraze <= nudgeTol) {
            const testX = clamp(s.x - this.w, world.leftWall, world.rightWall - this.w);
            const testRect = { x: testX, y: this.y, w: this.w, h: this.h };
            if (!world.solids.some((other) => other !== s && aabbOverlap(testRect, other))) {
              this.x = testX;
              nudged = true;
            }
          } else if (this.vy < 0 && rightGraze > 0 && rightGraze <= nudgeTol) {
            const testX = clamp(s.x + s.w, world.leftWall, world.rightWall - this.w);
            const testRect = { x: testX, y: this.y, w: this.w, h: this.h };
            if (!world.solids.some((other) => other !== s && aabbOverlap(testRect, other))) {
              this.x = testX;
              nudged = true;
            }
          }
          if (!nudged) {
            this.y = s.y + s.h;
            this.vy = 0;
          }
        } else {
          // Embedded fallback: resolve toward nearest vertical face to prevent barrier teleportation
          const overlapTop = this.y + this.h - s.y;
          const overlapBottom = s.y + s.h - this.y;
          if (overlapTop <= overlapBottom) {
            this.y = s.y - this.h;
            if (this.vy > 0) this.vy = 0;
            this.onGround = true;
          } else {
            this.y = s.y + s.h;
            if (this.vy < 0) this.vy = 0;
          }
        }
      }

      // One-way static platforms
      if (!this.onLadder && this.vy >= 0) {
        for (const p of world.platforms) {
          if (this.dropThroughTimer > 0 && (!this.dropThroughPlatform || this.dropThroughPlatform === p)) {
            continue;
          }
          if (
            this.x + this.w > p.x + 2 &&
            this.x < p.x + p.w - 2 &&
            prevBottom <= p.y + 8 &&
            this.y + this.h >= p.y
          ) {
            this.y = p.y - this.h;
            if (!wasOnGround && this.vy > 180) {
              this._onLand(audio);
            }
            this.vy = 0;
            this.onGround = true;
            this._standingOnOneWay = true;
            this._standingPlatformRef = p;
            break;
          }
        }
      }

      // Moving platforms
      if (!this.onLadder && this.vy >= 0) {
        for (const mp of world.movingPlatforms) {
          const isOneWay = mp.oneWay !== false;
          if (isOneWay && this.dropThroughTimer > 0 && (!this.dropThroughPlatform || this.dropThroughPlatform === mp)) {
            continue;
          }
          if (
            this.x + this.w > mp.x + 2 &&
            this.x < mp.x + mp.w - 2 &&
            prevBottom <= mp.y + Math.max(10, Math.abs(mp.dy) + 8) &&
            this.y + this.h >= mp.y
          ) {
            this.y = mp.y - this.h;
            if (!wasOnGround && this.vy > 180) {
              this._onLand(audio);
            }
            this.vy = 0;
            this.onGround = true;
            this.ridingPlatform = mp;
            this._standingOnOneWay = isOneWay;
            this._standingPlatformRef = mp;
            break;
          }
        }
      }

      // Determine animation state
      if (this.onLadder) {
        this.animState = 'climb';
      } else if (!this.onGround) {
        this.animState = this.vy < 0 ? 'jump' : 'fall';
      } else if (this.landTimer > 0) {
        this.animState = 'land';
      } else if (Math.abs(this.vx) > 210) {
        this.animState = 'run';
      } else if (Math.abs(this.vx) > 15) {
        this.animState = 'walk';
      } else {
        this.animState = 'idle';
      }

      // Footstep audio trigger
      if (this.onGround && (this.animState === 'walk' || this.animState === 'run')) {
        const strideRate = this.animState === 'run' ? 14 : 9;
        const prevCycle = Math.floor((this.animTime - dt) * strideRate);
        const curCycle = Math.floor(this.animTime * strideRate);
        if (curCycle !== prevCycle && curCycle % 2 === 0 && audio) {
          audio.playFootstep();
        }
      }
    }

    _onLand(audio) {
      this.landTimer = 0.1;
      this.squashX = 1.22;
      this.squashY = 0.8;
      this._spawnDust(6, -30);
      if (audio) audio.playLand();
    }

    _updateDust(dt) {
      for (let i = this.dustParticles.length - 1; i >= 0; i--) {
        const d = this.dustParticles[i];
        d.life -= dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.life <= 0) this.dustParticles.splice(i, 1);
      }
    }

    updateTerminalAnim(dt, mode) {
      this.animTime += dt;
      this._updateDust(dt);
      this.animState = mode; // 'drown' | 'dead' | 'victory'
      if (mode === 'drown') {
        this.y += 22 * dt;
      }
    }

    render(ctx) {
      // Render dust puffs
      for (const d of this.dustParticles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, d.life / d.maxLife) * 0.55;
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      const cx = this.x + this.w * 0.5;
      const bottomY = this.y + this.h;
      ctx.translate(cx, bottomY);
      ctx.scale(this.facing * this.squashX, this.squashY);

      if (this.animState === 'dead') {
        ctx.rotate(-0.45);
        ctx.globalAlpha = 0.85;
      } else if (this.animState === 'drown') {
        ctx.rotate(Math.sin(this.animTime * 10) * 0.16);
      }

      const t = this.animTime;
      let bobY = 0;
      let legSwing = 0;
      let armSwing = 0;

      if (this.animState === 'idle') {
        bobY = Math.sin(t * 3.2) * 1.2;
      } else if (this.animState === 'walk') {
        bobY = Math.abs(Math.sin(t * 9)) * -2;
        legSwing = Math.sin(t * 9) * 6;
        armSwing = -legSwing * 0.7;
      } else if (this.animState === 'run') {
        bobY = Math.abs(Math.sin(t * 14)) * -3.5;
        legSwing = Math.sin(t * 14) * 9;
        armSwing = -legSwing * 0.85;
      } else if (this.animState === 'jump') {
        legSwing = 5;
        armSwing = -8;
      } else if (this.animState === 'fall') {
        legSwing = -3;
        armSwing = -11;
      } else if (this.animState === 'climb') {
        legSwing = Math.sin(t * 10) * 4;
        armSwing = Math.cos(t * 10) * 6;
      } else if (this.animState === 'drown') {
        armSwing = Math.sin(t * 16) * 12;
        legSwing = Math.cos(t * 14) * 6;
      } else if (this.animState === 'victory') {
        bobY = Math.abs(Math.sin(t * 6)) * -4;
        armSwing = -14;
      }

      // Oxygen / Emergency Pack behind torso
      ctx.fillStyle = '#334155';
      ctx.fillRect(-12, -31 + bobY, 7, 16);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-11, -28 + bobY, 3, 9);

      // Back Leg
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-5 - legSwing * 0.5, -14, 6, 14);
      // Front Leg
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0 + legSwing * 0.5, -14, 6, 14);
      // Boots
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-6 - legSwing * 0.5, -4, 8, 4);
      ctx.fillRect(-1 + legSwing * 0.5, -4, 8, 4);

      // Torso (High-visibility survival rescue jacket)
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(-8, -31 + bobY, 16, 18);
      // Reflective stripe
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-8, -21 + bobY, 16, 3);

      // Front Arm
      ctx.save();
      ctx.translate(2, -28 + bobY);
      ctx.rotate(armSwing * 0.06);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(-2, 0, 5, 13);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-2, 11, 5, 4);
      ctx.restore();

      // Helmet & Visor
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(-8, -44 + bobY, 17, 14, 5);
      ctx.fill();

      // Cyan glowing visor
      ctx.fillStyle = this.animState === 'dead' ? '#ef4444' : '#22d3ee';
      ctx.fillRect(1, -40 + bobY, 8, 6);

      // Headlamp beam cone (subtle)
      if (this.animState !== 'dead') {
        const beam = ctx.createLinearGradient(9, -37 + bobY, 75, -37 + bobY);
        beam.addColorStop(0, 'rgba(103, 232, 249, 0.25)');
        beam.addColorStop(1, 'rgba(103, 232, 249, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(9, -39 + bobY);
        ctx.lineTo(75, -52 + bobY);
        ctx.lineTo(75, -22 + bobY);
        ctx.lineTo(9, -35 + bobY);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  FE.Player = Player;
})(window.FloodEscape);
