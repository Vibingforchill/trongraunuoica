/**
 * Pixel Garden v7 - Delivery Truck Controller & Renderer
 * Drives East along the Southern village road (row 21.65) when loaded,
 * sells wholesale off-screen, then returns West to the dock with coins!
 */
(() => {
  "use strict";

  class DeliveryTruck {
    constructor(farmMap) {
      this.map = farmMap;
      this.dockX = 23.6;
      this.roadY = 21.85;
      this.exitX = 42.5; // Off-screen East beyond 40-col map

      this.x = this.dockX;
      this.y = this.roadY;
      this.facing = "right";
      this.state = "parked"; // 'parked' | 'departing' | 'away' | 'returning' | 'arrived'
      this.loaded = false;
      this.visible = true;

      this.animTimer = 0;
      this.frame = 0;
      this.smokeTimer = 0;
      this.smoke = [];
      this.wasArrived = false;
      this.onJustArrived = null;
    }

    update(dt, liveShipment) {
      // Update exhaust smoke particles
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const s = this.smoke[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        if (s.life <= 0) this.smoke.splice(i, 1);
      }

      if (!liveShipment) {
        this.x = this.dockX;
        this.y = this.roadY;
        this.facing = "right";
        this.state = "parked";
        this.loaded = false;
        this.visible = true;
        this.frame = 0;
        this.wasArrived = false;
        return;
      }

      if (liveShipment.arrived) {
        this.x = this.dockX;
        this.y = this.roadY;
        this.facing = "right";
        this.state = "arrived";
        this.loaded = false;
        this.visible = true;
        this.frame = 0;
        if (!this.wasArrived) {
          this.wasArrived = true;
          if (this.onJustArrived) this.onJustArrived(liveShipment);
        }
        return;
      }

      this.wasArrived = false;
      const p = liveShipment.progress; // 0.0 -> 1.0

      if (p < 0.42) {
        // Phase 1: Driving East (loaded with crops/products!)
        const t = p / 0.42;
        const ease = t * t * (3 - 2 * t);
        this.x = this.dockX + (this.exitX - this.dockX) * ease;
        this.facing = "right";
        this.state = "departing";
        this.loaded = true;
        this.visible = true;
      } else if (p < 0.58) {
        // Phase 2: Selling wholesale at city market off-screen
        this.x = this.exitX;
        this.facing = "left";
        this.state = "away";
        this.loaded = false;
        this.visible = false;
      } else {
        // Phase 3: Returning West (empty bed, bringing back coins!)
        const t = (p - 0.58) / 0.42;
        const ease = t * t * (3 - 2 * t);
        this.x = this.exitX - (this.exitX - this.dockX) * ease;
        this.facing = "left";
        this.state = "returning";
        this.loaded = false;
        this.visible = true;
      }

      if (this.visible) {
        this.animTimer += dt;
        if (this.animTimer >= 0.11) {
          this.animTimer = 0;
          this.frame = (this.frame + 1) % 2;
        }
        this.smokeTimer += dt;
        if (this.smokeTimer >= 0.14) {
          this.smokeTimer = 0;
          this.spawnSmoke();
        }
      }
    }

    spawnSmoke() {
      const tilePx = this.map.tileSize;
      // Exhaust pipe is at the rear of the truck
      const rearOffsetTiles = this.facing === "right" ? -1.05 : 1.05;
      this.smoke.push({
        x: (this.x + rearOffsetTiles) * tilePx,
        y: (this.y - 0.18) * tilePx,
        vx: (this.facing === "right" ? -14 : 14) + (Math.random() - 0.5) * 6,
        vy: -10 - Math.random() * 8,
        size: 3 + Math.floor(Math.random() * 3),
        life: 0.55 + Math.random() * 0.2,
        maxLife: 0.75,
      });
    }

    isPointInside(tx, ty) {
      if (!this.visible) return false;
      return Math.abs(tx - this.x) <= 1.25 && Math.abs(ty - (this.y - 0.3)) <= 0.75;
    }

    draw(ctx, atlas, tilePx, scale, cxOff, cyOff, now, liveShipment, isHovered) {
      // 1. Exhaust smoke puffs
      for (const s of this.smoke) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife) * 0.65;
        ctx.fillStyle = "#e6e1d8";
        const sx = Math.round(s.x * scale - cxOff);
        const sy = Math.round(s.y * scale - cyOff);
        ctx.fillRect(sx, sy, s.size * scale * 0.5, s.size * scale * 0.5);
        ctx.restore();
      }

      if (!this.visible) return;

      const baseName = this.loaded ? `truck_loaded_r_${this.frame}` : `truck_r_${this.frame}`;
      const sp = this.facing === "left" ? atlas.getFlipped(baseName) : atlas.get(baseName);
      if (!sp) return;

      const drawW = sp.width * scale;  // 32 * 3 = 96 px (2 tiles wide)
      const drawH = sp.height * scale; // 16 * 3 = 48 px (1 tile tall)
      const sx = Math.round(this.x * tilePx - drawW / 2 - cxOff);
      const sy = Math.round(this.y * tilePx - drawH + 3 * scale - cyOff);

      if (sx < -drawW - 40 || sx > ctx.canvas.width + 40 || sy < -drawH - 40 || sy > ctx.canvas.height + 40) {
        return;
      }

      if (isHovered && (this.state === "parked" || this.state === "arrived")) {
        ctx.strokeStyle = "#fff6e3";
        ctx.lineWidth = 3;
        ctx.strokeRect(sx - 2, sy - 2, drawW + 4, drawH + 4);
      }

      ctx.drawImage(sp, sx, sy, drawW, drawH);

      const cx = Math.round(this.x * tilePx - cxOff);

      // Bouncing golden coin payout bubble when truck returns with coins!
      if (this.state === "arrived" && liveShipment) {
        const bob = Math.round(Math.sin(now / 220) * 3);
        const label = `+${liveShipment.total_payout} xu!`;
        ctx.font = "bold 12px Courier New, monospace";
        ctx.textAlign = "center";
        const w = ctx.measureText(label).width + 26;
        const bx = Math.round(cx - w / 2);
        const by = sy - 26 + bob;

        ctx.fillStyle = "#3d2314";
        ctx.fillRect(bx - 2, by - 2, w + 4, 22);
        ctx.fillStyle = "#ffe680";
        ctx.fillRect(bx, by, w, 18);

        const coinSp = atlas.get("icon_coin");
        if (coinSp) ctx.drawImage(coinSp, bx + 4, by + 1, 16, 16);

        ctx.fillStyle = "#3d2314";
        ctx.fillText(label, cx + 8, by + 13);

        const spFrame = Math.floor(now / 260) % 2;
        const sparkle = atlas.get(spFrame === 0 ? "sparkle" : "sparkle_1");
        if (sparkle) ctx.drawImage(sparkle, bx + w - 8, by - 7, 15, 15);
      } else if (this.state === "departing" || this.state === "returning") {
        // Small countdown tag while driving
        const rem = Math.max(1, Math.ceil(liveShipment.remaining_sec));
        const tag = this.state === "departing" ? `Giao hàng... ${rem}s` : `Đang về... ${rem}s`;
        ctx.font = "bold 10px Courier New, monospace";
        ctx.textAlign = "center";
        const w = ctx.measureText(tag).width + 10;
        ctx.fillStyle = "rgba(38, 22, 12, 0.85)";
        ctx.fillRect(Math.round(cx - w / 2), sy - 16, w, 14);
        ctx.fillStyle = "#b8ebff";
        ctx.fillText(tag, cx, sy - 6);
      }
    }

    drawHeadlights(ctx, tilePx, scale, cxOff, cyOff) {
      if (!this.visible) return;
      const drawW = 32 * scale;
      const frontX = this.x * tilePx + (this.facing === "right" ? drawW * 0.45 : -drawW * 0.45) - cxOff;
      const frontY = this.y * tilePx - 6 * scale - cyOff;
      if (frontX < -140 || frontX > ctx.canvas.width + 140 || frontY < -140 || frontY > ctx.canvas.height + 140) {
        return;
      }

      const dir = this.facing === "right" ? 1 : -1;
      const coneLen = this.state === "parked" ? 65 : 115;
      const grad = ctx.createRadialGradient(frontX, frontY, 4, frontX + dir * coneLen * 0.55, frontY, coneLen);
      grad.addColorStop(0, "rgba(255, 240, 155, 0.55)");
      grad.addColorStop(0.5, "rgba(255, 215, 110, 0.22)");
      grad.addColorStop(1, "rgba(255, 215, 110, 0)");

      ctx.save();
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(frontX, frontY - 6);
      ctx.lineTo(frontX + dir * coneLen, frontY - 34);
      ctx.lineTo(frontX + dir * coneLen, frontY + 34);
      ctx.lineTo(frontX, frontY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  window.DeliveryTruck = DeliveryTruck;
})();
