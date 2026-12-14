/**
 * Pixel Garden v9 - Swimming Fish Pond Manager (Perch, Carp, Golden Koi)
 */
(() => {
  "use strict";

  class FishPondManager {
    constructor(farmMap) {
      this.map = farmMap;
      // Map<fishId, { id, fish_type, x, y, facing, tx, ty, timer, animTimer, frame, ripples: [] }>
      this.entities = new Map();
    }

    syncFromServer(serverFish) {
      const activeIds = new Set();
      const b = this.map.pondBounds;

      for (const f of (serverFish || [])) {
        activeIds.add(f.id);
        if (!this.entities.has(f.id)) {
          const seed = (f.id * 73 + 29) % 100;
          const x = b.minX + ((seed % 10) / 10) * (b.maxX - b.minX);
          const y = b.minY + (Math.floor(seed / 10) / 10) * (b.maxY - b.minY);
          this.entities.set(f.id, {
            id: f.id,
            fish_type: f.fish_type,
            x,
            y,
            facing: seed % 2 === 0 ? "right" : "left",
            tx: x,
            ty: y,
            timer: 0.5 + (seed % 5) * 0.4,
            animTimer: 0,
            frame: 0,
            rippleTimer: 0.6 + Math.random() * 0.8,
            ripples: [],
          });
        }
      }

      for (const id of Array.from(this.entities.keys())) {
        if (!activeIds.has(id)) this.entities.delete(id);
      }
    }

    spawnSplash(fishId) {
      const ent = this.entities.get(fishId);
      if (!ent) return;
      ent.ripples.push({ r: 3, maxR: 18, life: 0.6, maxLife: 0.6 });
    }

    update(dt) {
      const b = this.map.pondBounds;
      for (const ent of this.entities.values()) {
        for (let i = ent.ripples.length - 1; i >= 0; i--) {
          const rp = ent.ripples[i];
          rp.life -= dt;
          rp.r = 3 + (rp.maxR - 3) * (1 - Math.max(0, rp.life / rp.maxLife));
          if (rp.life <= 0) ent.ripples.splice(i, 1);
        }

        ent.rippleTimer -= dt;
        if (ent.rippleTimer <= 0) {
          ent.rippleTimer = 1.1 + Math.random() * 1.4;
          ent.ripples.push({ r: 2, maxR: 12, life: 0.5, maxLife: 0.5 });
        }

        ent.timer -= dt;
        const speed = ent.fish_type === "perch" ? 1.1 : (ent.fish_type === "carp" ? 0.9 : 0.78);
        const dx = ent.tx - ent.x;
        const dy = ent.ty - ent.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 0.14 || ent.timer <= 0) {
          ent.tx = b.minX + Math.random() * (b.maxX - b.minX);
          ent.ty = b.minY + Math.random() * (b.maxY - b.minY);
          ent.timer = 2.0 + Math.random() * 2.5;
        } else {
          if (Math.abs(dx) > 0.02) ent.facing = dx >= 0 ? "right" : "left";
          ent.x = Math.max(b.minX, Math.min(b.maxX, ent.x + (dx / dist) * speed * dt));
          ent.y = Math.max(b.minY, Math.min(b.maxY, ent.y + (dy / dist) * speed * dt));
        }

        ent.animTimer += dt;
        if (ent.animTimer >= 0.28) {
          ent.animTimer = 0;
          ent.frame = (ent.frame + 1) % 2;
        }
      }
    }

    findAtWorldTile(tx, ty) {
      let best = null;
      let bestDist = 0.68;
      for (const ent of this.entities.values()) {
        const d = Math.hypot(tx - ent.x, ty - ent.y);
        if (d < bestDist) {
          bestDist = d;
          best = ent;
        }
      }
      return best;
    }

    buildDrawItems(liveFishMap, atlas, tilePx, scale, cxOff, cyOff, now, hoveredFishId) {
      const items = [];
      for (const ent of this.entities.values()) {
        const live = liveFishMap.get(ent.id);
        if (!live) continue;

        items.push({
          sortY: ent.y,
          draw: (ctx) => {
            const cx = Math.round(ent.x * tilePx - cxOff);
            const cy = Math.round(ent.y * tilePx - cyOff);
            if (cx < -tilePx * 2 || cx > ctx.canvas.width + tilePx * 2 || cy < -tilePx * 2 || cy > ctx.canvas.height + tilePx * 2) {
              return;
            }

            // Gentle water ripples
            for (const rp of ent.ripples) {
              ctx.save();
              ctx.globalAlpha = Math.max(0, rp.life / rp.maxLife) * 0.55;
              ctx.strokeStyle = "#b8ebff";
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.ellipse(cx, cy + 4, Math.round(rp.r), Math.round(rp.r * 0.45), 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            // Underwater shadow silhouette
            ctx.fillStyle = "rgba(18, 56, 98, 0.34)";
            ctx.beginPath();
            ctx.ellipse(cx, cy + 7, 13, 5, 0, 0, Math.PI * 2);
            ctx.fill();

            if (ent.id === hoveredFishId) {
              ctx.strokeStyle = "#fff6e3";
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.ellipse(cx, cy + 2, 18, 9, 0, 0, Math.PI * 2);
              ctx.stroke();
            }

            const spName = `fish_${ent.fish_type}_${ent.frame}`;
            const sp = ent.facing === "left" ? atlas.getFlipped(spName) : atlas.get(spName);
            if (!sp) return;

            const drawSize = ent.fish_type === "koi" ? Math.round(tilePx * 0.92) : Math.round(tilePx * 0.82);
            const bob = Math.round(Math.sin(now / 280 + ent.id * 1.7) * 2);
            const sx = Math.round(cx - drawSize / 2);
            const sy = Math.round(cy - drawSize / 2 + bob);

            ctx.drawImage(sp, sx, sy, drawSize, drawSize);

            if (live.ready) {
              const bubbleY = sy - 14 + Math.round(Math.sin(now / 230 + ent.id) * 2);
              ctx.fillStyle = "#3d2314";
              ctx.fillRect(cx - 11, bubbleY - 1, 22, 20);
              ctx.fillStyle = "#fff6d1";
              ctx.fillRect(cx - 10, bubbleY, 20, 18);
              const icon = atlas.get(`fish_${ent.fish_type}_0`);
              if (icon) ctx.drawImage(icon, cx - 8, bubbleY + 1, 16, 16);

              const spFrame = Math.floor(now / 260 + ent.id) % 2;
              const sparkle = atlas.get(spFrame === 0 ? "sparkle" : "sparkle_1");
              if (sparkle) ctx.drawImage(sparkle, cx + 6, bubbleY - 5, 13, 13);
            } else if (!live.is_fed) {
              const hungryIcon = atlas.get("icon_hungry");
              const bubbleY = sy - 12 + Math.round(Math.sin(now / 310 + ent.id) * 2);
              if (hungryIcon) ctx.drawImage(hungryIcon, cx - 9, bubbleY, 18, 18);
            } else {
              const barW = 28;
              const barH = 4;
              const bx = cx - barW / 2;
              const by = cy + 12;
              ctx.fillStyle = "#1b3d6b";
              ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
              ctx.fillStyle = "#295a91";
              ctx.fillRect(bx, by, barW, barH);
              ctx.fillStyle = live.boosted ? "#b4f078" : "#5cc8ff";
              ctx.fillRect(bx, by, Math.round(barW * live.progress), barH);
            }
          },
        });
      }
      return items;
    }
  }

  window.FishPondManager = FishPondManager;
})();
