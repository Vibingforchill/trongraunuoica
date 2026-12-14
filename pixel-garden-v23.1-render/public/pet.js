/**
 * Pixel Garden v12 - Companion Pets AI & Renderer (Cậu Vàng & Mèo Mướp)
 * Active pets follow the farmer across the 40x30 world, bounce happily,
 * show floating affection hearts & a glowing golden paw bubble when holding a gift!
 */
(() => {
  "use strict";

  class CompanionPetsManager {
    constructor(farmMap) {
      this.map = farmMap;
      // Map<petType, { pet_type, x, y, facing, frame, animTimer, hopTimer, hearts: [] }>
      this.entities = new Map();
    }

    syncFromServer(serverPets, playerX, playerY) {
      const activeTypes = new Set();
      for (const p of (serverPets || [])) {
        if (!p.active) continue;
        activeTypes.add(p.pet_type);
        if (!this.entities.has(p.pet_type)) {
          const ox = p.pet_type === "dog" ? -0.9 : 0.9;
          const sx = Math.max(2.5, Math.min(this.map.cols - 2.5, (playerX || 18.5) + ox));
          const sy = Math.max(2.5, Math.min(this.map.rows - 2.5, (playerY || 9.5) + 0.5));
          this.entities.set(p.pet_type, {
            pet_type: p.pet_type,
            x: sx,
            y: sy,
            facing: "right",
            frame: 0,
            animTimer: 0,
            hearts: [],
          });
        }
      }
      for (const key of Array.from(this.entities.keys())) {
        if (!activeTypes.has(key)) this.entities.delete(key);
      }
    }

    spawnHearts(petType, count = 4) {
      const ent = this.entities.get(petType);
      if (!ent) return;
      for (let i = 0; i < count; i++) {
        ent.hearts.push({
          ox: (Math.random() - 0.5) * 18,
          oy: -10 - Math.random() * 8,
          vy: -24 - Math.random() * 14,
          life: 0.9 + Math.random() * 0.3,
          maxLife: 1.2,
        });
      }
    }

    update(dt, player) {
      if (!player) return;
      for (const ent of this.entities.values()) {
        for (let i = ent.hearts.length - 1; i >= 0; i--) {
          const h = ent.hearts[i];
          h.oy += h.vy * dt;
          h.life -= dt;
          if (h.life <= 0) ent.hearts.splice(i, 1);
        }

        // Offset behind/beside farmer so dog & cat never overlap
        let offX = ent.pet_type === "dog" ? -0.85 : 0.85;
        let offY = 0.55;
        if (player.facing === "up") offY = 0.85;
        else if (player.facing === "down") offY = -0.65;
        else if (player.facing === "left") offX = ent.pet_type === "dog" ? 0.85 : 1.35;
        else if (player.facing === "right") offX = ent.pet_type === "dog" ? -0.85 : -1.35;

        const targetX = player.x + offX;
        const targetY = player.y + offY;
        const dx = targetX - ent.x;
        const dy = targetY - ent.y;
        const dist = Math.hypot(dx, dy);

        // If somehow too far away, gently catch up faster
        if (dist > 7.5) {
          ent.x = targetX;
          ent.y = targetY;
        } else if (dist > 0.32) {
          const speed = dist > 2.2 ? 5.2 : 3.6;
          const step = Math.min(dist, speed * dt);
          const nx = ent.x + (dx / dist) * step;
          const ny = ent.y + (dy / dist) * step;
          if (Math.abs(dx) > 0.03) ent.facing = dx >= 0 ? "right" : "left";
          // Pets are nimble & can squeeze slightly around edges
          ent.x = Math.max(2.0, Math.min(this.map.cols - 2.0, nx));
          ent.y = Math.max(2.0, Math.min(this.map.rows - 2.0, ny));

          ent.animTimer += dt;
          if (ent.animTimer >= 0.16) {
            ent.animTimer = 0;
            ent.frame = (ent.frame + 1) % 2;
          }
        } else {
          ent.frame = 0;
          ent.animTimer = 0;
        }
      }
    }

    findAtWorldTile(tx, ty) {
      let best = null;
      let bestDist = 0.65;
      for (const ent of this.entities.values()) {
        const d = Math.hypot(tx - ent.x, ty - (ent.y - 0.12));
        if (d < bestDist) {
          bestDist = d;
          best = ent;
        }
      }
      return best;
    }

    findNearestToPlayer(px, py, maxDist = 2.1) {
      let best = null;
      let bestDist = maxDist;
      for (const ent of this.entities.values()) {
        const d = Math.hypot(px - ent.x, py - ent.y);
        if (d < bestDist) {
          bestDist = d;
          best = ent;
        }
      }
      return best;
    }

    buildDrawItems(livePetMap, atlas, tilePx, scale, cxOff, cyOff, now, hoveredPetType) {
      const items = [];
      for (const ent of this.entities.values()) {
        const live = livePetMap.get(ent.pet_type);
        if (!live) continue;

        items.push({
          sortY: ent.y,
          draw: (ctx) => {
            const spName = `${ent.pet_type}_${ent.frame}`;
            const sp = ent.facing === "left" ? atlas.getFlipped(spName) : atlas.get(spName);
            if (!sp) return;

            const drawSize = Math.round(tilePx * 0.86);
            const cx = Math.round(ent.x * tilePx - cxOff);
            const sx = Math.round(cx - drawSize / 2);
            const sy = Math.round(ent.y * tilePx - drawSize + 5 - cyOff);

            if (sx < -tilePx * 2 || sx > ctx.canvas.width + tilePx * 2 || sy < -tilePx * 2 || sy > ctx.canvas.height + tilePx * 2) {
              return;
            }

            if (ent.pet_type === hoveredPetType) {
              ctx.strokeStyle = "#fff6e3";
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.ellipse(cx, Math.round(ent.y * tilePx - cyOff), 15, 7, 0, 0, Math.PI * 2);
              ctx.stroke();
            }

            const bob = live.gift_ready ? Math.round(Math.sin(now / 180) * 2.5) : 0;
            ctx.drawImage(sp, sx, sy + bob, drawSize, drawSize);

            if (live.gift_ready) {
              const bubbleY = sy - 18 + Math.round(Math.sin(now / 210) * 2.5);
              ctx.fillStyle = "#3d2314";
              ctx.fillRect(cx - 11, bubbleY - 1, 22, 20);
              ctx.fillStyle = "#ffe866";
              ctx.fillRect(cx - 10, bubbleY, 20, 18);
              const paw = atlas.get("icon_paw");
              if (paw) ctx.drawImage(paw, cx - 8, bubbleY + 1, 16, 16);

              const spFrame = Math.floor(now / 240) % 2;
              const sparkle = atlas.get(spFrame === 0 ? "sparkle" : "sparkle_1");
              if (sparkle) ctx.drawImage(sparkle, cx + 6, bubbleY - 6, 13, 13);
            }

            const heartSp = atlas.get("icon_heart");
            if (heartSp) {
              for (const h of ent.hearts) {
                ctx.save();
                ctx.globalAlpha = Math.max(0, h.life / h.maxLife);
                ctx.drawImage(heartSp, Math.round(cx + h.ox - 7), Math.round(sy + h.oy), 14, 14);
                ctx.restore();
              }
            }
          },
        });
      }
      return items;
    }
  }

  window.CompanionPetsManager = CompanionPetsManager;
})();
