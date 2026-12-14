/**
 * Pixel Garden v6 - Chibi Farmer Controller & Animation State Machine
 * Supports WASD/Arrows, Click-to-Walk/Interact, smooth wall sliding,
 * 4-direction walk/idle/action animations, eye blinking & footstep dust.
 */
(() => {
  "use strict";

  class FarmerPlayer {
    constructor(farmMap, sfx) {
      this.map = farmMap;
      this.sfx = sfx;

      // Tile coordinates (foot position)
      this.x = 18.5;
      this.y = 9.5;
      this.facing = "down";
      this.gender = "male";

      this.speed = 4.3; // tiles per second
      this.speedBuff = 1.0;
      this.animState = "idle";
      this.walkTimer = 0;
      this.walkFrame = 0;
      this.idleTimer = 0;
      this.actionTimer = 0;
      this.actionTool = null;

      this.keys = new Set();
      this.moveTarget = null; // { x, y, stopDist, onArrive }
      this.dust = [];
      this.stepSoundCooldown = 0;

      // Position persistence debounce
      this.posDirty = false;
      this.stoppedTime = 0;
      this.onSavePosition = null;
    }

    applyServerPlayer(p) {
      if (!p) return;
      if (p.gender === "male" || p.gender === "female") this.gender = p.gender;
      if (typeof p.pos_x === "number" && typeof p.pos_y === "number") {
        if (this.map.isFootWalkable(p.pos_x, p.pos_y)) {
          this.x = p.pos_x;
          this.y = p.pos_y;
        } else {
          this.x = 18.5;
          this.y = 9.5;
        }
      }
      if (p.facing) this.facing = p.facing;
    }

    setSpeedBuff(mult) {
      this.speedBuff = typeof mult === "number" && mult > 0 ? mult : 1.0;
    }

    setGender(gender) {
      if (gender === "male" || gender === "female") this.gender = gender;
    }

    setMoveTarget(tx, ty, stopDist = 0.25, onArrive = null) {
      this.moveTarget = { x: tx, y: ty, stopDist, onArrive };
    }

    clearMoveTarget() {
      this.moveTarget = null;
    }

    triggerAction(tool, targetCol = null, targetRow = null) {
      if (targetCol !== null && targetRow !== null) {
        const dx = targetCol + 0.5 - this.x;
        const dy = targetRow + 0.5 - this.y;
        if (Math.abs(dx) > Math.abs(dy)) {
          this.facing = dx >= 0 ? "right" : "left";
        } else {
          this.facing = dy >= 0 ? "down" : "up";
        }
      }
      this.actionTool = tool;
      this.actionTimer = 0.24;
      this.animState = "action";
    }

    getFacingTile() {
      let dc = 0;
      let dr = 0;
      if (this.facing === "left") dc = -1;
      else if (this.facing === "right") dc = 1;
      else if (this.facing === "up") dr = -1;
      else dr = 1;
      return {
        col: Math.floor(this.x) + dc,
        row: Math.floor(this.y) + dr,
      };
    }

    update(dt) {
      this.idleTimer += dt;
      if (this.stepSoundCooldown > 0) this.stepSoundCooldown -= dt;

      // Update dust particles
      for (let i = this.dust.length - 1; i >= 0; i--) {
        const d = this.dust[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.life -= dt;
        if (d.life <= 0) this.dust.splice(i, 1);
      }

      // Action animation timer
      if (this.actionTimer > 0) {
        this.actionTimer -= dt;
        if (this.actionTimer <= 0) {
          this.actionTimer = 0;
          this.actionTool = null;
          this.animState = "idle";
        }
      }

      // 1. Check keyboard input (cancels click-to-walk)
      let vx = 0;
      let vy = 0;
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) vy -= 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) vy += 1;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) vx -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) vx += 1;

      if (vx !== 0 || vy !== 0) {
        this.moveTarget = null;
        const len = Math.hypot(vx, vy);
        vx /= len;
        vy /= len;
      } else if (this.moveTarget) {
        const dx = this.moveTarget.x - this.x;
        const dy = this.moveTarget.y - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= this.moveTarget.stopDist) {
          const cb = this.moveTarget.onArrive;
          this.moveTarget = null;
          if (cb) cb();
        } else {
          vx = dx / dist;
          vy = dy / dist;
        }
      }

      // 2. Apply movement with independent X/Y collision sliding
      let moved = false;
      if (vx !== 0 || vy !== 0) {
        if (Math.abs(vx) > Math.abs(vy)) {
          this.facing = vx > 0 ? "right" : "left";
        } else {
          this.facing = vy > 0 ? "down" : "up";
        }

        const onFastRoad = this.map.isFastRoadTile(Math.floor(this.x), Math.floor(this.y));
        const curSpeed = (onFastRoad ? this.speed * 1.22 : this.speed) * this.speedBuff;
        const stepX = vx * curSpeed * dt;
        const stepY = vy * curSpeed * dt;
        const oldX = this.x;
        const oldY = this.y;

        if (this.map.isFootWalkable(this.x + stepX, this.y)) {
          this.x += stepX;
        }
        if (this.map.isFootWalkable(this.x, this.y + stepY)) {
          this.y += stepY;
        }

        moved = Math.hypot(this.x - oldX, this.y - oldY) > 0.001;

        // If blocked while auto-walking, cancel move target cleanly
        if (!moved && this.moveTarget) {
          this.moveTarget = null;
        }
      }

      // 3. Animation state & footstep FX
      if (moved) {
        if (this.actionTimer <= 0) this.animState = "walk";
        this.walkTimer += dt;
        if (this.walkTimer >= 0.13) {
          this.walkTimer = 0;
          this.walkFrame = (this.walkFrame + 1) % 4;
          if (this.walkFrame === 0 || this.walkFrame === 2) {
            this.spawnDust();
            if (this.stepSoundCooldown <= 0 && this.sfx) {
              const onRoad = this.map.isRoadTile(Math.floor(this.x), Math.floor(this.y));
              this.sfx.playStep(onRoad);
              this.stepSoundCooldown = 0.22;
            }
          }
        }
        this.posDirty = true;
        this.stoppedTime = 0;
      } else {
        if (this.actionTimer <= 0) {
          this.animState = "idle";
          this.walkFrame = 0;
          this.walkTimer = 0;
        }
        if (this.posDirty) {
          this.stoppedTime += dt;
          if (this.stoppedTime >= 1.2) {
            this.posDirty = false;
            this.stoppedTime = 0;
            if (this.onSavePosition) {
              this.onSavePosition(this.x, this.y, this.facing);
            }
          }
        }
      }
    }

    spawnDust() {
      const tilePx = this.map.tileSize;
      for (let i = 0; i < 2; i++) {
        this.dust.push({
          x: this.x * tilePx + (Math.random() - 0.5) * 6,
          y: this.y * tilePx + 1,
          vx: (Math.random() - 0.5) * 10,
          vy: -4 - Math.random() * 6,
          life: 0.28 + Math.random() * 0.12,
          maxLife: 0.4,
        });
      }
    }

    draw(ctx, atlas, scale, camX, camY) {
      const tilePx = this.map.tileSize * scale;

      // Draw footstep dust in world space
      for (const d of this.dust) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, d.life / d.maxLife) * 0.65;
        ctx.fillStyle = "#e8d2ae";
        const sx = Math.round(d.x * scale - camX);
        const sy = Math.round(d.y * scale - camY);
        ctx.fillRect(sx, sy, scale, scale);
        ctx.restore();
      }

      // Compute current sprite frame
      let frame = 0;
      let blink = false;
      if (this.animState === "walk") {
        frame = this.walkFrame;
      } else if (this.animState === "action") {
        frame = this.actionTimer > 0.12 ? 0 : 1;
      } else {
        frame = Math.floor(this.idleTimer / 0.48) % 2;
        const blinkCycle = this.idleTimer % 3.8;
        blink = blinkCycle > 3.62;
      }

      const sprite = atlas.getFarmerFrame(this.gender, this.facing, this.animState, frame, blink);
      const drawW = 16 * scale;
      const drawH = 24 * scale;
      // Anchor foot at (this.x, this.y)
      const screenX = Math.round(this.x * tilePx - drawW / 2 - camX);
      const screenY = Math.round(this.y * tilePx - drawH + 3 * scale - camY);

      ctx.drawImage(sprite, screenX, screenY, drawW, drawH);

      // Show mini tool icon briefly during action animation
      if (this.animState === "action" && this.actionTool) {
        let iconName = null;
        if (this.actionTool === "water") iconName = "icon_water";
        else if (this.actionTool === "harvest") iconName = "icon_harvest";
        else if (this.actionTool === "fertilizer") iconName = "icon_fertilizer";
        else if (this.actionTool === "pesticide") iconName = "icon_pesticide";
        else if (this.actionTool === "shovel") iconName = "icon_shovel";
        else if (this.actionTool === "feed") iconName = "icon_feed";
        else if (this.actionTool === "rod") iconName = "icon_rod";
        else if (this.actionTool.startsWith("seed_")) iconName = "crop_seed";
        const icon = iconName ? atlas.get(iconName) : null;
        if (icon) {
          let ox = 0;
          let oy = 10 * scale;
          if (this.facing === "left") ox = -9 * scale;
          else if (this.facing === "right") ox = 9 * scale;
          else if (this.facing === "up") oy = 2 * scale;
          else oy = 13 * scale;
          ctx.drawImage(icon, screenX + ox + 2 * scale, screenY + oy, 10 * scale, 10 * scale);
        }
      }
    }
  }

  window.FarmerPlayer = FarmerPlayer;
})();
